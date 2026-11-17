import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { criarOutbox, type OpcoesOutbox } from '@/lib/outbox/processador';
import { ArmazemDexie, criarBancoOutbox, type BancoOutbox } from '@/lib/outbox/armazemDexie';
import { criarTravaMemoria } from '@/lib/outbox/trava';
import type { AmbienteOutbox } from '@/lib/outbox/ambiente';
import type { Executor, ItemOutbox } from '@/lib/outbox/tipos';

// Testes sobre o IndexedDB (fake-indexeddb). Sem fake timers: o
// fake-indexeddb agenda tarefas com setImmediate.

type AmbienteFalso = AmbienteOutbox & { internet: boolean };

function criarAmbiente(): AmbienteFalso {
  const amb: AmbienteFalso = {
    internet: true,
    async temInternet() {
      return amb.internet;
    },
    async sessaoPronta() {
      return true;
    },
    agora: () => Date.now(),
  };
  return amb;
}

function executor(tipo: string, executar: (p: unknown, item: ItemOutbox) => Promise<void>): Executor {
  return { tipo, rotulo: tipo, descrever: () => '', executar };
}

const bancos: BancoOutbox[] = [];
function abrirBanco(nome: string) {
  const db = criarBancoOutbox(nome);
  bancos.push(db);
  return db;
}

let paradas: Array<() => void> = [];

function montar(db: BancoOutbox, over: Partial<OpcoesOutbox>) {
  let n = 0;
  return criarOutbox({
    armazem: ArmazemDexie.deBanco(db),
    ambiente: criarAmbiente(),
    trava: criarTravaMemoria('outbox', new Set()),
    janela: new EventTarget(),
    documento: null,
    canal: null,
    aleatorio: () => 0,
    estimarEspaco: async () => undefined,
    gerarId: () => `${db.name}-${++n}`,
    ...over,
  });
}

let nomeBanco = '';
beforeEach(() => {
  nomeBanco = `outbox-teste-${Math.random().toString(36).slice(2)}`;
  paradas = [];
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(async () => {
  paradas.forEach((p) => p());
  for (const db of bancos.splice(0)) db.close();
  vi.restoreAllMocks();
});

describe('armazém Dexie', () => {
  it('usa o esquema reservado e seq crescente e único', async () => {
    const db = abrirBanco(nomeBanco);
    const armazem = ArmazemDexie.deBanco(db);
    const seqs = await Promise.all(Array.from({ length: 20 }, () => armazem.proximoSeq()));
    expect(new Set(seqs).size).toBe(20);
    expect([...seqs].sort((a, b) => a - b)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    await db.open();
    expect(db.tables.map((t) => t.name).sort()).toEqual(['outbox', 'outbox_meta']);
    const outbox = db.table('outbox').schema;
    expect(outbox.primKey.keyPath).toBe('id');
    expect(outbox.indexes.map((i) => i.name).sort()).toEqual(['[farmId+usuarioId]', 'estado', 'seq', 'tipo']);
    expect(outbox.indexes.find((i) => i.name === 'seq')?.unique).toBe(true);
    expect(db.table('outbox_meta').schema.primKey.keyPath).toBe('chave');
  });

  it('atualizar com undefined apaga o campo', async () => {
    const armazem = ArmazemDexie.deBanco(abrirBanco(nomeBanco));
    await armazem.inserirSeAusente({
      id: 'a',
      seq: 1,
      tipo: 'morte',
      payload: {},
      estado: 'falhou',
      tentativas: 3,
      proximaTentativa: 0,
      criadoEm: 1,
      erro: { classe: 'permanente', mensagem: 'x', em: 1 },
    });
    expect(await armazem.inserirSeAusente({ id: 'a' } as ItemOutbox)).toBe(false);
    await armazem.atualizar('a', { estado: 'pendente', erro: undefined });
    const item = await armazem.obter('a');
    expect(item).toMatchObject({ estado: 'pendente', tentativas: 3 });
    expect('erro' in item!).toBe(false);
  });
});

// ─── 3. App fechado no meio do envio ───────────────────────────────────────

describe('recuperação', () => {
  it('item `enviando` volta a pendente na nova instância e é reenviado com o MESMO id', async () => {
    const idsVistosA: string[] = [];
    const dbA = abrirBanco(nomeBanco);
    const abaA = montar(dbA, {
      executores: [
        executor('morte', async (_p, item) => {
          idsVistosA.push(item.id);
          await new Promise(() => {}); // o app "fecha" aqui, no meio do envio
        }),
      ],
    });
    const item = await abaA.enfileirar('morte', { qtd: 1 }, { id: 'morte-fixa-1' });
    const armazemA = ArmazemDexie.deBanco(dbA);
    await vi.waitFor(async () => expect((await armazemA.obter(item.id))?.estado).toBe('enviando'));
    expect(idsVistosA).toEqual(['morte-fixa-1']);
    dbA.close();

    // App reaberto: novo Dexie sobre o mesmo banco, nova instância, nova trava.
    const idsVistosB: Array<{ id: string; tentativa: number }> = [];
    const dbB = abrirBanco(nomeBanco);
    const abaB = montar(dbB, {
      executores: [
        executor('morte', async (_p, it) => {
          idsVistosB.push({ id: it.id, tentativa: it.tentativas });
        }),
      ],
    });
    paradas.push(abaB.iniciar());
    await abaB.pronto();
    await abaB.processarAgora();
    expect(idsVistosB).toEqual([{ id: 'morte-fixa-1', tentativa: 0 }]);
    expect(await ArmazemDexie.deBanco(dbB).contar()).toBe(0);
  });
});

// ─── 4. Duas abas ──────────────────────────────────────────────────────────

describe('trava entre abas', () => {
  it('duas instâncias no mesmo banco e mesma trava: cada item executado uma única vez', async () => {
    const execucoes = new Map<string, number>();
    const exec = executor('abastecimento', async (_p, item) => {
      execucoes.set(item.id, (execucoes.get(item.id) ?? 0) + 1);
      await new Promise((r) => setTimeout(r, 1));
    });
    const travas = new Set<string>();
    const ambienteA = criarAmbiente();
    const ambienteB = criarAmbiente();
    ambienteA.internet = false;
    ambienteB.internet = false;
    const abaA = montar(abrirBanco(nomeBanco), {
      executores: [exec],
      ambiente: ambienteA,
      trava: criarTravaMemoria('outbox', travas),
      gerarId: (() => {
        let n = 0;
        return () => `A-${++n}`;
      })(),
    });
    const abaB = montar(abrirBanco(nomeBanco), {
      executores: [exec],
      ambiente: ambienteB,
      trava: criarTravaMemoria('outbox', travas),
      gerarId: (() => {
        let n = 0;
        return () => `B-${++n}`;
      })(),
    });

    for (let i = 0; i < 10; i++) {
      await abaA.enfileirar('abastecimento', { i });
      await abaB.enfileirar('abastecimento', { i });
    }
    ambienteA.internet = true;
    ambienteB.internet = true;

    // As duas abas tentam ao mesmo tempo, várias vezes; B ainda lança mais
    // itens enquanto A está processando.
    const tarefas = [abaA.processarAgora(), abaB.processarAgora()];
    for (let i = 10; i < 15; i++) {
      tarefas.push(abaB.enfileirar('abastecimento', { i }).then(() => undefined));
      tarefas.push(abaA.processarAgora(), abaB.processarAgora());
    }
    await Promise.all(tarefas);
    await Promise.all([abaA.processarAgora(), abaB.processarAgora()]);

    expect(execucoes.size).toBe(25);
    expect([...execucoes.values()].every((n) => n === 1)).toBe(true);
    expect(await ArmazemDexie.deBanco(bancos[0]).contar()).toBe(0);
  });
});
