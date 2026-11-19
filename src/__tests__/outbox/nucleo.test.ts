import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { classificarErroDeSync } from '@/lib/outbox/classificacao';
import { criarOutbox, type OpcoesOutbox, type Outbox } from '@/lib/outbox/processador';
import { ArmazemMemoria } from '@/lib/outbox/armazemMemoria';
import { criarTravaMemoria } from '@/lib/outbox/trava';
import { criarBancoLocalFalso } from '@/lib/outbox/otimista';
import type { AmbienteOutbox } from '@/lib/outbox/ambiente';
import type { Executor, ItemOutbox, MigradorFilaAntiga, ItemMigrado } from '@/lib/outbox/tipos';
import {
  ErroCorrecaoInvalida,
  ErroOutboxCheia,
  ErroPermanente,
  ErroSemEspaco,
  ErroSemSessao,
  ErroTemporario,
} from '@/lib/outbox/erros';
import { EVENTO_DADOS_ENVIADOS, LIMITE_OUTBOX, MAX_TENTATIVAS_TEMPORARIO } from '@/lib/outbox/constantes';

/** Payload dos executores falsos (cada teste usa só parte dos campos). */
type PT = {
  n?: number;
  loteId: string;
  nome: string;
  qtd: number;
  origem: string;
  destino: string;
  pastoId: string;
  data: string;
};

// ─── Ajudantes ─────────────────────────────────────────────────────────────

type AmbienteFalso = AmbienteOutbox & { internet: boolean; sessao: boolean };

function criarAmbiente(): AmbienteFalso {
  const amb: AmbienteFalso = {
    internet: true,
    sessao: true,
    async temInternet() {
      return amb.internet;
    },
    async sessaoPronta() {
      return amb.sessao;
    },
    agora: () => Date.now(),
  };
  return amb;
}

class DocumentoFalso extends EventTarget {
  visibilityState = 'visible';
}

interface Chamada {
  id: string;
  seq: number;
  tipo: string;
  payload: PT;
  tentativasNoItem: number;
}

/** Executor falso: registra as chamadas e roda `comportamento` (que pode lançar). */
function executorFalso(
  tipo: string,
  chamadas: Chamada[],
  extra: Partial<Executor> & { comportamento?: (p: PT, item: ItemOutbox) => Promise<void> | void } = {},
): Executor {
  const { comportamento, ...resto } = extra;
  return {
    tipo,
    rotulo: `Rótulo ${tipo}`,
    descrever: (p: PT) => `descrição ${p?.n ?? ''}`.trim(),
    async executar(payload: PT, item: ItemOutbox) {
      chamadas.push({ id: item.id, seq: item.seq, tipo, payload, tentativasNoItem: item.tentativas });
      await comportamento?.(payload, item);
    },
    ...resto,
  };
}

function montar(over: Partial<OpcoesOutbox> = {}) {
  const armazem = (over.armazem as ArmazemMemoria) ?? new ArmazemMemoria();
  const ambiente = (over.ambiente as AmbienteFalso) ?? criarAmbiente();
  const janela = new EventTarget();
  const documento = new DocumentoFalso();
  let contador = 0;
  const outbox = criarOutbox({
    armazem,
    ambiente,
    trava: criarTravaMemoria('outbox', new Set()),
    janela,
    documento,
    canal: null,
    aleatorio: () => 0,
    estimarEspaco: async () => undefined,
    gerarId: () => `id-${++contador}`,
    ...over,
  });
  return { outbox, armazem, ambiente, janela, documento };
}

let pararAtivos: Array<() => void> = [];
function iniciar(outbox: Outbox) {
  const parar = outbox.iniciar();
  pararAtivos.push(parar);
  return parar;
}

beforeEach(() => {
  pararAtivos = [];
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  pararAtivos.forEach((p) => p());
  vi.useRealTimers();
  vi.restoreAllMocks();
});

// ─── 1. FIFO com backoff ───────────────────────────────────────────────────

describe('FIFO estrito por seq', () => {
  it('item em backoff segura os seguintes; depois saem na ordem', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-17T12:00:00Z'));
    const chamadas: Chamada[] = [];
    let falhar = true;
    const ex = executorFalso('abastecimento', chamadas, {
      comportamento: (p) => {
        if (p.n === 1 && falhar) throw new ErroTemporario('Servidor ocupado. Tente de novo.', 'CONFLITO_TENTE_NOVAMENTE');
      },
    });
    const { outbox, armazem, ambiente } = montar({ executores: [ex] });

    ambiente.internet = false;
    const a = await outbox.enfileirar('abastecimento', { n: 1 });
    const b = await outbox.enfileirar('abastecimento', { n: 2 });
    const c = await outbox.enfileirar('abastecimento', { n: 3 });
    expect([a.seq, b.seq, c.seq]).toEqual([1, 2, 3]);
    await outbox.processarAgora();
    expect(chamadas).toHaveLength(0);

    ambiente.internet = true;
    await outbox.processarAgora();
    expect(chamadas.map((x) => x.payload.n)).toEqual([1]);
    const emEspera = await armazem.obter(a.id);
    expect(emEspera?.tentativas).toBe(1);
    expect(emEspera?.estado).toBe('pendente');
    expect(emEspera?.erro?.classe).toBe('temporario');
    expect(emEspera?.proximaTentativa).toBe(Date.now() + 30_000);

    // Ainda em backoff: ninguém sai (nem o 2º, nem o 3º).
    await vi.advanceTimersByTimeAsync(29_000);
    await outbox.processarAgora();
    expect(chamadas.map((x) => x.payload.n)).toEqual([1]);

    // 2ª falha dobra o atraso.
    await vi.advanceTimersByTimeAsync(1_000);
    await outbox.processarAgora();
    expect(chamadas.map((x) => x.payload.n)).toEqual([1, 1]);
    const dobrado = await armazem.obter(a.id);
    expect(dobrado?.tentativas).toBe(2);
    expect(dobrado!.proximaTentativa - Date.now()).toBe(60_000);

    falhar = false;
    await vi.advanceTimersByTimeAsync(60_000);
    await outbox.processarAgora();
    expect(chamadas.map((x) => x.payload.n)).toEqual([1, 1, 1, 2, 3]);
    expect(await armazem.contar()).toBe(0);
  });

  it('backoff tem teto de 30 minutos', async () => {
    const { atrasoDeBackoff } = await import('@/lib/outbox/processador');
    expect(atrasoDeBackoff(1, () => 0)).toBe(30_000);
    expect(atrasoDeBackoff(2, () => 0)).toBe(60_000);
    expect(atrasoDeBackoff(20, () => 0.99)).toBe(30 * 60_000);
    expect(atrasoDeBackoff(1, () => 0.5)).toBe(31_500);
  });
});

// ─── 1b. Teto de tentativas de erro temporário (issue #53) ─────────────────

describe('teto de tentativas de erro temporário', () => {
  it('o teto padrão é 8', () => {
    expect(MAX_TENTATIVAS_TEMPORARIO).toBe(8);
  });

  it('executor que sempre lança: tentativas 1..N-1 seguram a fila; a N-ésima manda para falhou e os seguintes sobem', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-17T12:00:00Z'));
    const chamadas: Chamada[] = [];
    const ex = executorFalso('abastecimento', chamadas, {
      comportamento: (p) => {
        if (p.n === 1) throw new Error('boom');
      },
    });
    const { outbox, armazem } = montar({ executores: [ex] });
    const a = await outbox.enfileirar('abastecimento', { n: 1 });
    await outbox.enfileirar('abastecimento', { n: 2 });
    await outbox.processarAgora();

    for (let t = 1; t < MAX_TENTATIVAS_TEMPORARIO; t++) {
      const emEspera = await armazem.obter(a.id);
      expect(emEspera?.estado).toBe('pendente');
      expect(emEspera?.tentativas).toBe(t);
      expect(emEspera?.erro?.classe).toBe('temporario');
      expect(emEspera?.erro?.mensagem).toMatch(/\S/);
      // Fila parada: o 2º nunca passou na frente.
      expect(chamadas.filter((c) => c.payload.n === 2)).toHaveLength(0);
      await vi.advanceTimersByTimeAsync(31 * 60_000);
      await outbox.processarAgora();
    }

    const falhou = await armazem.obter(a.id);
    expect(falhou?.estado).toBe('falhou');
    expect(falhou?.tentativas).toBe(MAX_TENTATIVAS_TEMPORARIO);
    expect(falhou?.erro?.classe).toBe('temporario');
    // Preserva o motivo real do último erro e não culpa a conexão (erro de rede nem conta tentativa).
    expect(falhou?.erro?.mensagem).toMatch(
      new RegExp(`^Não foi possível enviar depois de ${MAX_TENTATIVAS_TEMPORARIO} tentativas\\. Último motivo: \\S`),
    );
    expect(falhou?.erro?.mensagem).not.toMatch(/conex/i);
    expect(falhou?.erro?.mensagem).toContain('boom');
    // O seguinte subiu.
    expect(chamadas.filter((c) => c.payload.n === 1)).toHaveLength(MAX_TENTATIVAS_TEMPORARIO);
    expect(chamadas.filter((c) => c.payload.n === 2)).toHaveLength(1);
    expect(await armazem.contar()).toBe(1);
  });

  it('o teto é injetável', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-17T12:00:00Z'));
    const chamadas: Chamada[] = [];
    const ex = executorFalso('abastecimento', chamadas, {
      comportamento: () => {
        throw new Error('boom');
      },
    });
    const { outbox, armazem } = montar({ executores: [ex], maxTentativasTemporario: 2 });
    const a = await outbox.enfileirar('abastecimento', { n: 1 });
    await outbox.processarAgora();
    expect((await armazem.obter(a.id))?.estado).toBe('pendente');
    await vi.advanceTimersByTimeAsync(31 * 60_000);
    await outbox.processarAgora();
    const f = await armazem.obter(a.id);
    expect(f?.estado).toBe('falhou');
    expect(f?.erro?.mensagem).toContain('depois de 2 tentativas');
    expect(f?.erro?.mensagem).toContain('boom');
  });

  it('sem-rede não conta tentativa: offline nunca esgota o teto', async () => {
    const chamadas: Chamada[] = [];
    const ex = executorFalso('abastecimento', chamadas, {
      comportamento: () => {
        throw new TypeError('Failed to fetch');
      },
    });
    const { outbox, armazem } = montar({ executores: [ex], maxTentativasTemporario: 2 });
    const a = await outbox.enfileirar('abastecimento', { n: 1 });
    for (let i = 0; i < 5; i++) await outbox.processarAgora();
    const item = await armazem.obter(a.id);
    expect(item?.estado).toBe('pendente');
    expect(item?.tentativas).toBe(0);
  });
});

// ─── 2. Dependência que falhou ─────────────────────────────────────────────

describe('dependências', () => {
  it('falha permanente bloqueia só os descendentes (inclusive transitivos)', async () => {
    const chamadas: Chamada[] = [];
    const ex = executorFalso('morte', chamadas, {
      comportamento: (p) => {
        if (p.n === 1) throw new ErroPermanente('Quantidade insuficiente no lote.', 'QUANTIDADE_INSUFICIENTE');
      },
    });
    const { outbox, ambiente } = montar({ executores: [ex] });
    ambiente.internet = false;
    const a = await outbox.enfileirar('morte', { n: 1 });
    const b = await outbox.enfileirar('morte', { n: 2 }, { dependeDe: [a.id] });
    const c = await outbox.enfileirar('morte', { n: 3 }, { dependeDe: [b.id] });
    const d = await outbox.enfileirar('morte', { n: 4 });

    ambiente.internet = true;
    await outbox.processarAgora();
    expect(chamadas.map((x) => x.payload.n)).toEqual([1, 4]);

    const lista = await outbox.listarPendencias();
    expect(lista.map((i) => i.id)).toEqual([a.id, b.id, c.id]);
    expect(lista[0].estado).toBe('falhou');
    expect(lista[1].bloqueadoPor).toBe(a.id);
    expect(lista[2].bloqueadoPor).toBe(a.id);
    expect(lista[0].rotulo).toBe('Rótulo morte');
    expect(lista[1].descricao).toBe('descrição 2');
    expect(lista.find((i) => i.id === d.id)).toBeUndefined();

    const resumo = await outbox.contarPendencias();
    expect(resumo).toMatchObject({ aguardando: 2, comProblema: 1, total: 3, bloqueados: 2 });

    // Processar de novo não envia os bloqueados.
    await outbox.processarAgora();
    expect(chamadas.map((x) => x.payload.n)).toEqual([1, 4]);
  });
});

// ─── 5. 300 itens em 3 dias sem sinal ──────────────────────────────────────

describe('dias sem sinal', () => {
  it('300 itens lançados ao longo de 3 dias sobem todos, uma vez, em ordem', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-01T06:00:00Z'));
    const chamadas: Chamada[] = [];
    const sucessos: Chamada[] = [];
    let redeCaida = false;
    const ex = executorFalso('abastecimento', chamadas, {
      comportamento: (p, item) => {
        if (redeCaida) throw new TypeError('Failed to fetch');
        sucessos.push({ id: item.id, seq: item.seq, tipo: item.tipo, payload: p, tentativasNoItem: item.tentativas });
      },
    });
    const { outbox, armazem, ambiente, janela, documento } = montar({ executores: [ex] });
    const enviadosEvt = vi.fn();
    janela.addEventListener(EVENTO_DADOS_ENVIADOS, enviadosEvt);

    ambiente.internet = false;
    iniciar(outbox);
    await outbox.pronto();

    const TRES_DIAS = 3 * 24 * 60 * 60_000;
    const passo = TRES_DIAS / 300;
    for (let i = 0; i < 300; i++) {
      await outbox.enfileirar('abastecimento', { n: i });
      if (i % 25 === 0) {
        // Peão guarda e tira o celular do bolso.
        documento.visibilityState = 'hidden';
        documento.dispatchEvent(new Event('visibilitychange'));
        documento.visibilityState = 'visible';
        documento.dispatchEvent(new Event('visibilitychange'));
      }
      if (i === 150) {
        // Um sinal fraco que "parece" internet mas o fetch falha.
        ambiente.internet = true;
        redeCaida = true;
        await vi.advanceTimersByTimeAsync(5 * 60_000);
        const primeiro = (await armazem.listarPorSeq())[0];
        expect(primeiro.tentativas).toBe(0);
        expect(primeiro.erro?.classe).toBe('sem-rede');
        expect(primeiro.estado).toBe('pendente');
        ambiente.internet = false;
        redeCaida = false;
      }
      await vi.advanceTimersByTimeAsync(passo);
    }
    expect(sucessos).toHaveLength(0);
    expect(chamadas.length).toBeGreaterThan(0); // só as tentativas sem rede
    expect(new Set(chamadas.map((c) => c.payload.n))).toEqual(new Set([0])); // sempre o 1º, segurando os outros
    expect(await armazem.contar()).toBe(300);
    expect((await armazem.listarPorSeq()).every((i) => i.tentativas === 0)).toBe(true);

    // Volta a rede.
    ambiente.internet = true;
    janela.dispatchEvent(new Event('online'));
    await vi.advanceTimersByTimeAsync(0);
    await outbox.processarAgora();

    expect(sucessos).toHaveLength(300);
    expect(new Set(sucessos.map((s) => s.id)).size).toBe(300);
    const seqs = sucessos.map((s) => s.seq);
    expect(seqs).toEqual([...seqs].sort((x, y) => x - y));
    expect(sucessos.map((s) => s.payload.n)).toEqual(Array.from({ length: 300 }, (_, i) => i));
    expect(sucessos.every((s) => s.tentativasNoItem === 0)).toBe(true);
    expect(await armazem.contar()).toBe(0);
    expect(enviadosEvt).toHaveBeenCalled();
  }, 30_000);

  it('disparos: online, visibilitychange e 60 s com o app visível', async () => {
    vi.useFakeTimers();
    const chamadas: Chamada[] = [];
    const ex = executorFalso('abastecimento', chamadas);
    const { outbox, ambiente, janela, documento } = montar({ executores: [ex] });
    ambiente.internet = false;
    const parar = iniciar(outbox);
    await outbox.pronto();
    await outbox.enfileirar('abastecimento', { n: 1 });
    await vi.advanceTimersByTimeAsync(0);

    ambiente.internet = true;
    janela.dispatchEvent(new Event('online'));
    await vi.advanceTimersByTimeAsync(0);
    expect(chamadas).toHaveLength(1);

    ambiente.internet = false;
    await outbox.enfileirar('abastecimento', { n: 2 });
    ambiente.internet = true;
    documento.visibilityState = 'hidden';
    await vi.advanceTimersByTimeAsync(120_000); // escondido: o intervalo não processa
    expect(chamadas).toHaveLength(1);
    documento.visibilityState = 'visible';
    documento.dispatchEvent(new Event('visibilitychange'));
    await vi.advanceTimersByTimeAsync(0);
    expect(chamadas).toHaveLength(2);

    ambiente.internet = false;
    await outbox.enfileirar('abastecimento', { n: 3 });
    ambiente.internet = true;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(chamadas).toHaveLength(3);

    // Depois de parar, nada dispara.
    parar();
    ambiente.internet = false;
    await outbox.enfileirar('abastecimento', { n: 4 });
    ambiente.internet = true;
    janela.dispatchEvent(new Event('online'));
    await vi.advanceTimersByTimeAsync(180_000);
    expect(chamadas).toHaveLength(3);
  });
});

// ─── 6. Migração das filas antigas ─────────────────────────────────────────

describe('migração', () => {
  function migradorFalso(nome: string, itens: ItemMigrado[]) {
    const m = {
      nome,
      quebrado: false,
      itens,
      limpezas: 0,
      async ler() {
        if (m.quebrado) throw new Error('IDB corrompido');
        return structuredClone(m.itens);
      },
      async limpar() {
        m.limpezas++;
      },
    };
    return m satisfies MigradorFilaAntiga;
  }

  it('ordem por criadoEm, falhou entra em falhou, idempotente e nada é limpo se um falhar', async () => {
    const chamadas: Chamada[] = [];
    const ex = executorFalso('morte', chamadas);
    const normal = migradorFalso('normal', [
      { id: 'n-3', tipo: 'morte', payload: { n: 3 }, criadoEm: 3_000 },
      { id: 'n-1', tipo: 'morte', payload: { n: 1 }, criadoEm: 1_000 },
    ]);
    const falhas = migradorFalso('falhas', [
      {
        id: 'f-2',
        tipo: 'morte',
        payload: { n: 2 },
        criadoEm: 2_000,
        falhou: { mensagem: 'Quantidade insuficiente no lote.', codigo: 'QUANTIDADE_INSUFICIENTE' },
      },
    ]);
    const quebrado = migradorFalso('quebrado', [{ id: 'q-0', tipo: 'morte', payload: { n: 0 }, criadoEm: 500 }]);
    quebrado.quebrado = true;

    const { outbox, armazem, ambiente } = montar({
      executores: [ex],
      migradores: [normal, falhas, quebrado],
    });
    ambiente.internet = false;

    await outbox.migrar();
    let fila = await armazem.listarPorSeq();
    expect(fila.map((i) => i.id)).toEqual(['n-1', 'f-2', 'n-3']);
    expect(fila.map((i) => i.estado)).toEqual(['pendente', 'falhou', 'pendente']);
    expect(fila[1].erro).toMatchObject({
      classe: 'permanente',
      mensagem: 'Quantidade insuficiente no lote.',
      codigo: 'QUANTIDADE_INSUFICIENTE',
    });
    expect(normal.limpezas + falhas.limpezas + quebrado.limpezas).toBe(0);

    // Rodar de novo (ainda quebrado) não duplica nem limpa.
    await outbox.migrar();
    expect(await armazem.contar()).toBe(3);
    expect(normal.limpezas + falhas.limpezas + quebrado.limpezas).toBe(0);

    // Um item migrado já subiu e saiu da outbox; a fila antiga ainda o tem.
    await armazem.remover('n-1');

    quebrado.quebrado = false;
    await outbox.migrar();
    fila = await armazem.listarPorSeq();
    expect(fila.map((i) => i.id)).toEqual(['f-2', 'n-3', 'q-0']); // n-1 NÃO volta
    expect([normal.limpezas, falhas.limpezas, quebrado.limpezas]).toEqual([1, 1, 1]);

    // Fila antiga que não apagou de verdade: nova instância, mesmo armazém → não duplica.
    const outra = montar({ armazem, executores: [ex], migradores: [normal, falhas, quebrado] });
    outra.ambiente.internet = false;
    iniciar(outra.outbox);
    await outra.outbox.pronto();
    expect((await armazem.listarPorSeq()).map((i) => i.id)).toEqual(['f-2', 'n-3', 'q-0']);
  });

  it('iniciar migra antes de processar (itens antigos sobem primeiro)', async () => {
    const chamadas: Chamada[] = [];
    const ex = executorFalso('morte', chamadas);
    const antigo = migradorFalso('antigo', [{ id: 'velho', tipo: 'morte', payload: { n: 0 }, criadoEm: 1 }]);
    const { outbox } = montar({ executores: [ex], migradores: [antigo] });
    iniciar(outbox);
    await outbox.enfileirar('morte', { n: 1 });
    await outbox.pronto();
    await outbox.processarAgora();
    expect(chamadas.map((c) => c.id)).toEqual(['velho', 'id-1']);
  });
});

// ─── 7. Limite e idempotência ──────────────────────────────────────────────

describe('limite e idempotência', () => {
  it(`com ${LIMITE_OUTBOX} itens, enfileirar lança ErroOutboxCheia`, async () => {
    const chamadas: Chamada[] = [];
    const ex = executorFalso('abastecimento', chamadas);
    const { outbox, armazem, ambiente } = montar({ executores: [ex] });
    ambiente.internet = false;
    for (let i = 1; i <= LIMITE_OUTBOX; i++) {
      armazem.itens.set(`x-${i}`, {
        id: `x-${i}`,
        seq: i,
        tipo: 'abastecimento',
        payload: { n: i },
        estado: 'pendente',
        tentativas: 0,
        proximaTentativa: 0,
        criadoEm: i,
      });
    }
    await expect(outbox.enfileirar('abastecimento', { n: 0 })).rejects.toBeInstanceOf(ErroOutboxCheia);
    expect(await armazem.contar()).toBe(LIMITE_OUTBOX);
    // Id existente: devolve o existente mesmo com a fila cheia.
    const existente = await outbox.enfileirar('abastecimento', { n: 999 }, { id: 'x-7' });
    expect(existente.payload).toEqual({ n: 7 });
  });

  it('enfileirar com id existente devolve o existente (sem duplicar)', async () => {
    const chamadas: Chamada[] = [];
    const ex = executorFalso('transferencia', chamadas);
    const { outbox, armazem, ambiente } = montar({ executores: [ex] });
    ambiente.internet = false;
    const um = await outbox.enfileirar('transferencia', { n: 1 }, { id: 'transf-1', farmId: 'f1', usuarioId: 'u1' });
    const dois = await outbox.enfileirar('transferencia', { n: 2 }, { id: 'transf-1' });
    expect(dois).toEqual(um);
    expect(um).toMatchObject({ farmId: 'f1', usuarioId: 'u1', estado: 'pendente', tentativas: 0 });
    expect(await armazem.contar()).toBe(1);
  });

  it('sem espaço no aparelho lança ErroSemEspaco; tipo sem executor é recusado', async () => {
    const chamadas: Chamada[] = [];
    const ex = executorFalso('abastecimento', chamadas);
    const { outbox, armazem } = montar({
      executores: [ex],
      estimarEspaco: async () => ({ quota: 10_000_000, usage: 9_500_000 }),
    });
    await expect(outbox.enfileirar('abastecimento', { n: 1 })).rejects.toBeInstanceOf(ErroSemEspaco);
    await expect(outbox.enfileirar('desconhecido', { n: 1 })).rejects.toThrow(/sem executor/);
    expect(await armazem.contar()).toBe(0);
  });
});

// ─── 8. Dependência automática, descarte e efeito otimista ─────────────────

describe('dependência automática e efeito otimista', () => {
  function executoresDoRebanho(chamadas: Chamada[]): Executor[] {
    return [
      executorFalso('lote_criar', chamadas, {
        entidadesCriadas: (p: PT) => [p.loteId],
        efeitos: (p: PT) => [{ tipo: 'lote_novo', lote: { id: p.loteId, name: p.nome, animal_count: p.qtd } }],
      }),
      executorFalso('morte', chamadas, {
        entidadesUsadas: (p: PT) => [p.loteId],
        efeitos: (p: PT) => [{ tipo: 'animais_lote', loteId: p.loteId, delta: -p.qtd }],
      }),
      executorFalso('transferencia', chamadas, {
        entidadesUsadas: (p: PT) => [p.origem, p.destino],
        efeitos: (p: PT) => [
          { tipo: 'animais_lote', loteId: p.origem, delta: -p.qtd },
          { tipo: 'animais_lote', loteId: p.destino, delta: p.qtd },
        ],
      }),
      executorFalso('abastecimento', chamadas, {
        efeitos: (p: PT) => [{ tipo: 'pasto_abastecido', pastoId: p.pastoId, data: p.data }],
      }),
      executorFalso('lote_editar', chamadas, {
        efeitos: (p: PT) => [{ tipo: 'lote_alterado', loteId: p.loteId, campos: { name: p.nome } }],
      }),
      executorFalso('lote_excluir', chamadas, {
        efeitos: (p: PT) => [{ tipo: 'lote_removido', loteId: p.loteId }],
      }),
    ];
  }

  it('cria/usa geram dependência; descartar remove dependentes e desfaz efeitos; visão não conta duas vezes', async () => {
    const chamadas: Chamada[] = [];
    const banco = criarBancoLocalFalso({ lots: [{ id: 'L1', name: 'Recria', animal_count: 50 }] });
    const { outbox, ambiente } = montar({ executores: executoresDoRebanho(chamadas), bancoLocal: banco });
    ambiente.internet = false;

    const criar = await outbox.enfileirar('lote_criar', { loteId: 'L2', nome: 'Engorda', qtd: 10 });
    const morte = await outbox.enfileirar('morte', { loteId: 'L2', qtd: 1 });
    const transf = await outbox.enfileirar('transferencia', { origem: 'L1', destino: 'L2', qtd: 5 });
    const outraMorte = await outbox.enfileirar('morte', { loteId: 'L1', qtd: 2 });
    const neto = await outbox.enfileirar('morte', { loteId: 'L1', qtd: 1 }, { dependeDe: [morte.id] });

    expect(criar.cria).toEqual(['L2']);
    expect(morte.usa).toEqual(['L2']);
    expect(morte.dependeDe).toEqual([criar.id]);
    expect(transf.dependeDe).toEqual([criar.id]);
    expect(outraMorte.dependeDe).toBeUndefined();

    // Efeitos gravados no banco local.
    expect(banco.linha('lots', 'L1')).toMatchObject({ animal_count: 42 });
    expect(banco.linha('lots', 'L2')).toMatchObject({ animal_count: 14, _otimista: true });
    expect(banco.linha('lots', 'L2')?._pendentes).toEqual([criar.id, morte.id, transf.id]);

    // Visão sobre as linhas do banco local: já gravadas → não conta de novo.
    const doBanco = [banco.linha('lots', 'L1')!, banco.linha('lots', 'L2')!] as Array<{ id: string; animal_count?: number | null; _pendentes?: string[] }>;
    const visaoBanco = await outbox.aplicarVisaoOtimista(doBanco);
    expect(visaoBanco.map((l) => [l.id, l.animal_count])).toEqual([
      ['L1', 42],
      ['L2', 14],
    ]);
    // Visão sobre dados do servidor (sem `_pendentes`): calcula tudo.
    const visaoServidor = await outbox.aplicarVisaoOtimista<{ id: string; animal_count: number; _pendentes?: string[] }>([{ id: 'L1', animal_count: 50 }]);
    expect(visaoServidor.map((l) => [l.id, l.animal_count])).toEqual([
      ['L1', 42],
      ['L2', 14],
    ]);
    expect(visaoServidor[1]._pendentes).toEqual([criar.id, morte.id, transf.id]);

    // Descartar o lote criado leva junto morte, transferência e o neto.
    const { descartados } = await outbox.descartar(criar.id);
    expect(descartados).toEqual([criar.id, morte.id, transf.id, neto.id]);
    expect(banco.linha('lots', 'L2')).toBeUndefined();
    expect(banco.linha('lots', 'L1')).toMatchObject({ animal_count: 48, _pendentes: [outraMorte.id] });
    expect((await outbox.listarPendencias()).map((i) => i.id)).toEqual([outraMorte.id]);

    // Sucesso: o efeito fica, a marca de pendente sai.
    ambiente.internet = true;
    await outbox.processarAgora();
    expect(chamadas.map((c) => c.id)).toEqual([outraMorte.id]);
    expect(banco.linha('lots', 'L1')).toMatchObject({ animal_count: 48, _pendentes: [] });
    expect(await outbox.aplicarVisaoOtimista([{ id: 'L1', animal_count: 48 }])).toEqual([
      { id: 'L1', animal_count: 48 },
    ]);
  });

  it('abastecimento, edição e exclusão de lote: aplicar, desfazer e reaplicar', async () => {
    const chamadas: Chamada[] = [];
    const banco = criarBancoLocalFalso({ lots: [{ id: 'L1', name: 'Recria', animal_count: 50 }] });
    const { outbox, ambiente } = montar({ executores: executoresDoRebanho(chamadas), bancoLocal: banco });
    ambiente.internet = false;

    const abast = await outbox.enfileirar('abastecimento', { pastoId: 'P1', data: '2026-11-17' });
    expect(await outbox.pastosAbastecidosPendentes('2026-11-17')).toEqual(new Set(['P1']));
    expect(await outbox.pastosAbastecidosPendentes('2026-11-16')).toEqual(new Set());
    // Não grava linha incompleta em `distribuicoes` (relatórios leem a tabela).
    expect(banco.tabelas.get('distribuicoes')?.size ?? 0).toBe(0);

    const editar = await outbox.enfileirar('lote_editar', { loteId: 'L1', nome: 'Recria 2' });
    expect(banco.linha('lots', 'L1')).toMatchObject({ name: 'Recria 2' });
    const excluir = await outbox.enfileirar('lote_excluir', { loteId: 'L1' });
    expect(banco.linha('lots', 'L1')).toMatchObject({ _removido: true });
    expect(await outbox.aplicarVisaoOtimista([{ id: 'L1', animal_count: 50 }])).toEqual([]);

    // Banco local regravou a linha com o dado do servidor: reaplicar recoloca tudo, uma vez só.
    await banco.gravar('lots', { id: 'L1', name: 'Recria', animal_count: 50 });
    await outbox.reaplicarEfeitosPendentes();
    await outbox.reaplicarEfeitosPendentes();
    expect(banco.linha('lots', 'L1')).toMatchObject({ name: 'Recria 2', _removido: true });
    expect(banco.linha('lots', 'L1')?._pendentes).toEqual([editar.id, excluir.id]);

    await outbox.descartar(excluir.id);
    expect(banco.linha('lots', 'L1')?._removido).toBeUndefined();
    await outbox.descartar(editar.id);
    expect(banco.linha('lots', 'L1')).toMatchObject({ name: 'Recria', _pendentes: [] });

    ambiente.internet = true;
    await outbox.processarAgora();
    expect(chamadas.map((c) => c.id)).toEqual([abast.id]);
    expect(banco.tabelas.get('distribuicoes')?.size ?? 0).toBe(0);
    expect(await outbox.pastosAbastecidosPendentes('2026-11-17')).toEqual(new Set());
  });

  it('sem banco local, aplicar/desfazer são no-op e a visão otimista funciona', async () => {
    const chamadas: Chamada[] = [];
    const { outbox, ambiente } = montar({ executores: executoresDoRebanho(chamadas) });
    ambiente.internet = false;
    const m = await outbox.enfileirar('morte', { loteId: 'L1', qtd: 3 });
    expect(await outbox.aplicarVisaoOtimista([{ id: 'L1', animal_count: 10 }])).toEqual([
      { id: 'L1', animal_count: 7, _pendentes: [m.id] },
    ]);
    expect(await outbox.efeitosPendentes()).toEqual([
      { tipo: 'animais_lote', loteId: 'L1', delta: -3, itemId: m.id },
    ]);
    await outbox.descartar(m.id);
    expect(await outbox.aplicarVisaoOtimista([{ id: 'L1', animal_count: 10 }])).toEqual([
      { id: 'L1', animal_count: 10 },
    ]);
  });
});

// ─── 9. Erros ──────────────────────────────────────────────────────────────

describe('classificação de erros', () => {
  it('ErroSemSessao e sem-rede não contam tentativa e seguram a fila', async () => {
    const chamadas: Chamada[] = [];
    let erro: unknown = new ErroSemSessao();
    const ex = executorFalso('morte', chamadas, {
      comportamento: (p) => {
        if (p.n === 1 && erro) throw erro;
      },
    });
    const { outbox, armazem, ambiente } = montar({ executores: [ex] });
    ambiente.internet = false;
    const a = await outbox.enfileirar('morte', { n: 1 });
    await outbox.enfileirar('morte', { n: 2 });

    // Sem sessão no ambiente: nem tenta.
    ambiente.internet = true;
    ambiente.sessao = false;
    await outbox.processarAgora();
    expect(chamadas).toHaveLength(0);

    ambiente.sessao = true;
    await outbox.processarAgora();
    expect(chamadas.map((c) => c.payload.n)).toEqual([1]);
    let item = await armazem.obter(a.id);
    expect(item).toMatchObject({ estado: 'pendente', tentativas: 0, proximaTentativa: 0 });
    expect(item?.erro).toMatchObject({ classe: 'sem-sessao', codigo: 'NAO_AUTENTICADO' });

    erro = new TypeError('Failed to fetch');
    await outbox.processarAgora();
    item = await armazem.obter(a.id);
    expect(item).toMatchObject({ estado: 'pendente', tentativas: 0 });
    expect(item?.erro?.classe).toBe('sem-rede');
    expect(chamadas.map((c) => c.payload.n)).toEqual([1, 1]);

    erro = null;
    await outbox.processarAgora();
    expect(chamadas.map((c) => c.payload.n)).toEqual([1, 1, 1, 2]);
    expect(await armazem.contar()).toBe(0);
  });

  it('permanente vai para falhou com mensagem pt-BR, nunca some, e tentarDeNovo volta a pendente', async () => {
    vi.useFakeTimers();
    const chamadas: Chamada[] = [];
    let recusar = true;
    const ex = executorFalso('morte', chamadas, {
      comportamento: (p) => {
        if (p.n === 1 && recusar) throw new ErroPermanente('Quantidade insuficiente no lote.', 'QUANTIDADE_INSUFICIENTE');
        if (p.n === 2 && recusar) throw { code: '23503', message: 'insert violates foreign key constraint' };
      },
    });
    const { outbox, armazem } = montar({ executores: [ex] });
    iniciar(outbox);
    const a = await outbox.enfileirar('morte', { n: 1 });
    const b = await outbox.enfileirar('morte', { n: 2 });
    await outbox.enfileirar('morte', { n: 3 });
    await outbox.processarAgora();

    const falhaA = await armazem.obter(a.id);
    expect(falhaA).toMatchObject({ estado: 'falhou', tentativas: 0 });
    expect(falhaA?.erro).toMatchObject({
      classe: 'permanente',
      mensagem: 'Quantidade insuficiente no lote.',
      codigo: 'QUANTIDADE_INSUFICIENTE',
    });
    const falhaB = await armazem.obter(b.id);
    expect(falhaB?.erro).toMatchObject({
      classe: 'permanente',
      mensagem: 'O registro aponta para um lote ou pasto que não existe mais.',
      codigo: '23503',
      detalhe: 'insert violates foreign key constraint',
    });
    expect(chamadas.map((c) => c.payload.n)).toEqual([1, 2, 3]);

    // Um dia depois, com disparos rodando, continua lá e não é reenviado.
    await vi.advanceTimersByTimeAsync(24 * 60 * 60_000);
    expect((await armazem.listarPorSeq()).map((i) => i.id)).toEqual([a.id, b.id]);
    expect(chamadas).toHaveLength(3);
    const exportado = JSON.parse(await outbox.exportarPendencias());
    expect(exportado).toMatchObject({ versao: 1, total: 2 });
    expect(exportado.itens[0]).toMatchObject({ id: a.id, rotulo: 'Rótulo morte', estado: 'falhou' });

    recusar = false;
    await outbox.tentarDeNovo(a.id);
    await outbox.processarAgora();
    expect(await armazem.obter(a.id)).toBeUndefined();
    expect((await armazem.obter(b.id))?.estado).toBe('falhou');
  }, 30_000);

  it('tipo sem executor (ex.: vindo da migração) vai para falhou', async () => {
    const { outbox, armazem } = montar({
      migradores: [
        {
          nome: 'velho',
          ler: async () => [{ id: 'v1', tipo: 'tipo_que_nao_existe', payload: {}, criadoEm: 1 }],
          limpar: async () => {},
        },
      ],
    });
    await outbox.migrar();
    await outbox.processarAgora();
    expect(await armazem.obter('v1')).toMatchObject({
      estado: 'falhou',
      erro: { classe: 'permanente', codigo: 'TIPO_SEM_EXECUTOR' },
    });
  });

  it('corrigir valida pelo executor e volta para pendente', async () => {
    const chamadas: Chamada[] = [];
    const editavel = executorFalso('morte', chamadas, {
      comportamento: (p) => {
        if (p.qtd > 5) throw new ErroPermanente('Quantidade insuficiente no lote.', 'QUANTIDADE_INSUFICIENTE');
      },
      validarCorrecao: (p: PT) => (p.qtd > 0 ? null : 'Informe pelo menos 1 animal.'),
    });
    const fixo = executorFalso('nascimento', chamadas, {
      comportamento: () => {
        throw new ErroPermanente('Lote arquivado.', 'LOTE_ARQUIVADO');
      },
    });
    const { outbox, armazem } = montar({ executores: [editavel, fixo] });
    const m = await outbox.enfileirar('morte', { qtd: 9 });
    const n = await outbox.enfileirar('nascimento', { qtd: 1 });
    await outbox.processarAgora();
    expect((await armazem.obter(m.id))?.estado).toBe('falhou');

    await expect(outbox.corrigir(n.id, { qtd: 2 })).rejects.toBeInstanceOf(ErroCorrecaoInvalida);
    await expect(outbox.corrigir(m.id, { qtd: 0 })).rejects.toThrow('Informe pelo menos 1 animal.');
    expect((await armazem.obter(m.id))?.payload).toEqual({ qtd: 9 });

    await outbox.corrigir(m.id, { qtd: 2 });
    await outbox.processarAgora();
    expect(await armazem.obter(m.id)).toBeUndefined();
    expect(chamadas.filter((c) => c.id === m.id).map((c) => c.payload.qtd)).toEqual([9, 2]);
  });
});

// ─── corrigir() recalcula dependeDe (issue #55) ────────────────────────────

describe('corrigir recalcula dependeDe', () => {
  type PL = { loteId?: string; qtd?: number };
  function exs(chamadas: Chamada[], comportamento: Parameters<typeof executorFalso>[2] = {}) {
    const criador = executorFalso('lote_criar', chamadas, {
      entidadesCriadas: (p: PL) => (p.loteId ? [p.loteId] : []),
      ...comportamento,
    });
    const morte = executorFalso('morte', chamadas, {
      entidadesUsadas: (p: PL) => (p.loteId ? [p.loteId] : []),
      validarCorrecao: () => null,
    });
    return [criador, morte];
  }

  it('dependência automática antiga some quando o payload novo não usa mais a entidade', async () => {
    const chamadas: Chamada[] = [];
    const { outbox, armazem, ambiente } = montar({
      executores: exs(chamadas, {
        comportamento: () => {
          throw new ErroPermanente('Pasto ocupado.', 'PASTO_OCUPADO');
        },
      }),
    });
    ambiente.internet = false;
    const a = await outbox.enfileirar('lote_criar', { loteId: 'L1' });
    const b = await outbox.enfileirar('morte', { loteId: 'L1', qtd: 9 });
    expect((await armazem.obter(b.id))?.dependeDe).toEqual([a.id]);
    await armazem.atualizar(b.id, { estado: 'falhou' });

    await outbox.corrigir(b.id, { loteId: 'L2', qtd: 1 });
    expect((await armazem.obter(b.id))?.dependeDe).toBeUndefined();

    ambiente.internet = true;
    await outbox.processarAgora();
    // A falhou, mas B (que já não usa A) subiu.
    expect((await armazem.obter(a.id))?.estado).toBe('falhou');
    expect(await armazem.obter(b.id)).toBeUndefined();
    expect(chamadas.some((c) => c.id === b.id)).toBe(true);
  });

  it('não deixa dependeDe órfão (id que já saiu da fila)', async () => {
    const chamadas: Chamada[] = [];
    const morte = executorFalso('morte', chamadas, {
      validarCorrecao: () => null,
      comportamento: (p: PL) => {
        if ((p.qtd ?? 0) > 5) throw new ErroPermanente('Quantidade insuficiente.', 'QUANTIDADE_INSUFICIENTE');
      },
    });
    const { outbox, armazem } = montar({ executores: [morte] });
    const a = await outbox.enfileirar('morte', { qtd: 1 });
    const b = await outbox.enfileirar('morte', { qtd: 9 }, { dependeDe: [a.id] });
    await outbox.processarAgora();
    expect(await armazem.obter(a.id)).toBeUndefined(); // A subiu e saiu da fila
    expect((await armazem.obter(b.id))?.estado).toBe('falhou');
    expect((await armazem.obter(b.id))?.dependeDe).toEqual([a.id]);

    await outbox.corrigir(b.id, { qtd: 2 });
    const depois = await armazem.obter(b.id);
    expect(depois?.dependeDe).toBeUndefined();
    expect(depois?.dependeDeExplicito).toBeUndefined();
  });

  it('mantém dependências explícitas e recalcula as automáticas', async () => {
    const chamadas: Chamada[] = [];
    const { outbox, armazem, ambiente } = montar({ executores: exs(chamadas) });
    ambiente.internet = false;
    const x = await outbox.enfileirar('lote_criar', { loteId: 'LX' });
    const a = await outbox.enfileirar('lote_criar', { loteId: 'L1' });
    const b = await outbox.enfileirar('morte', { loteId: 'L1', qtd: 1 }, { dependeDe: [x.id] });
    expect((await armazem.obter(b.id))?.dependeDe).toEqual([x.id, a.id]);
    await armazem.atualizar(b.id, { estado: 'falhou' });

    // Troca de lote: a automática (A) sai, a explícita (X) fica.
    await outbox.corrigir(b.id, { loteId: 'LX2', qtd: 1 });
    expect((await armazem.obter(b.id))?.dependeDe).toEqual([x.id]);

    // Volta a usar L1: a automática (A) reaparece, a explícita continua.
    await armazem.atualizar(b.id, { estado: 'falhou' });
    await outbox.corrigir(b.id, { loteId: 'L1', qtd: 1 });
    expect((await armazem.obter(b.id))?.dependeDe).toEqual([x.id, a.id]);
  });

  it('item legado (sem dependeDeExplicito): só o que não é automática do usa antigo é explícito', async () => {
    const chamadas: Chamada[] = [];
    const { outbox, armazem, ambiente } = montar({ executores: exs(chamadas) });
    ambiente.internet = false;
    const x = await outbox.enfileirar('lote_criar', { loteId: 'LX' });
    const a = await outbox.enfileirar('lote_criar', { loteId: 'L1' });
    const b = await outbox.enfileirar('morte', { loteId: 'L1', qtd: 1 }, { dependeDe: [x.id] });
    // Simula item gravado antes do campo existir.
    await armazem.atualizar(b.id, { estado: 'falhou', dependeDeExplicito: undefined });

    await outbox.corrigir(b.id, { loteId: 'LX2', qtd: 1 });
    expect((await armazem.obter(b.id))?.dependeDe).toEqual([x.id]);
    expect(a.id).toBeTruthy();
  });
});

// ─── Notificação ───────────────────────────────────────────────────────────

describe('notificação', () => {
  it('assinarPendencias recebe o resumo a cada mudança, inclusive de outra aba', async () => {
    // Canal falso ligando duas "abas".
    const canais: Array<{ onmessage: ((e: MessageEvent) => void) | null }> = [];
    const fabrica = () => {
      const canal = {
        onmessage: null as ((e: MessageEvent) => void) | null,
        postMessage(msg: unknown) {
          for (const outro of canais) if (outro !== canal) outro.onmessage?.({ data: msg } as MessageEvent);
        },
        close() {
          canais.splice(canais.indexOf(canal), 1);
        },
      };
      canais.push(canal);
      return canal;
    };
    const armazem = new ArmazemMemoria();
    const chamadas: Chamada[] = [];
    const ex = executorFalso('morte', chamadas);
    const abaA = montar({ armazem, executores: [ex], canal: fabrica });
    const abaB = montar({ armazem, executores: [ex], canal: fabrica });
    abaA.ambiente.internet = false;
    abaB.ambiente.internet = false;
    iniciar(abaA.outbox);
    iniciar(abaB.outbox);
    await abaA.outbox.pronto();
    await abaB.outbox.pronto();

    const vistosEmB: number[] = [];
    abaB.outbox.assinarPendencias((r) => vistosEmB.push(r.total));
    await vi.waitFor(() => expect(vistosEmB[0]).toBe(0));

    await abaA.outbox.enfileirar('morte', { n: 1 });
    await vi.waitFor(() => expect(vistosEmB.at(-1)).toBe(1));
  });
});

describe('timeout do fetch conta como sem rede', () => {
  it('TimeoutError/AbortError (DOMException ou mensagem do postgrest-js) viram sem-rede', () => {
    expect(classificarErroDeSync(new DOMException('A requisição passou de 20000 ms sem resposta.', 'TimeoutError'))).toBe('sem-rede');
    expect(classificarErroDeSync(new DOMException('The operation was aborted.', 'AbortError'))).toBe('sem-rede');
    expect(
      classificarErroDeSync({ message: 'TimeoutError: A requisição passou de 20000 ms sem resposta.', code: '' }),
    ).toBe('sem-rede');
    expect(classificarErroDeSync({ message: 'AbortError: signal is aborted without reason' })).toBe('sem-rede');
  });
  it('contarPendencias informa quantos itens estão em envio agora (usado pelo aviso de atualização, #7)', async () => {
    const chamadas: Chamada[] = [];
    let liberar!: () => void;
    const { outbox, ambiente } = montar();
    ambiente.internet = false;
    outbox.registrarExecutores([
      executorFalso('morte', chamadas, { comportamento: () => new Promise<void>((r) => (liberar = r)) }),
    ]);
    await outbox.enfileirar('morte', { n: 1 });
    await outbox.enfileirar('morte', { n: 2 });
    expect(await outbox.contarPendencias()).toMatchObject({ aguardando: 2, emEnvio: 0 });

    ambiente.internet = true;
    const processando = outbox.processarAgora();
    await vi.waitFor(async () => expect((await outbox.contarPendencias()).emEnvio).toBe(1));
    // Item em voo e item na fila: os dois continuam contados, nada some.
    expect(await outbox.contarPendencias()).toMatchObject({ aguardando: 2, emEnvio: 1 });

    liberar();
    await vi.waitFor(() => expect(chamadas.length).toBe(2));
    liberar();
    await processando;
    expect(await outbox.contarPendencias()).toMatchObject({ aguardando: 0, emEnvio: 0 });
  });
});
