/**
 * Issue #15: a outbox não mistura donos. Itens de um usuário/fazenda só são
 * enviados, listados, contados, descartados ou corrigidos por esse mesmo
 * usuário/fazenda. Itens de outra identidade ficam congelados (voltam quando o
 * dono volta) e itens antigos sem dono não sobem sozinhos.
 */
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { criarOutbox, type IdentidadeOutbox, type OpcoesOutbox, type Outbox } from '@/lib/outbox/processador';
import { ArmazemMemoria } from '@/lib/outbox/armazemMemoria';
import { criarTravaMemoria } from '@/lib/outbox/trava';
import type { AmbienteOutbox } from '@/lib/outbox/ambiente';
import type { Executor, ItemOutbox } from '@/lib/outbox/tipos';

type P = { n: number };

const U1_FAZ_A: IdentidadeOutbox = { usuarioId: 'u1', farmId: 'farmA' };
const U2_FAZ_A: IdentidadeOutbox = { usuarioId: 'u2', farmId: 'farmA' };
const U3_FAZ_B: IdentidadeOutbox = { usuarioId: 'u3', farmId: 'farmB' };

function montar(inicial: IdentidadeOutbox | null) {
  const enviados: number[] = [];
  const executor: Executor = {
    tipo: 'abastecimento',
    rotulo: 'Abastecimento',
    descrever: (p: P) => `lançamento ${p.n}`,
    validarCorrecao: () => null,
    async executar(payload: P) {
      enviados.push(payload.n);
    },
  };
  const ambiente: AmbienteOutbox = {
    temInternet: async () => true,
    sessaoPronta: async () => true,
    agora: () => Date.now(),
  };
  let quem: IdentidadeOutbox | null = inicial;
  let contador = 0;
  const opcoes: OpcoesOutbox = {
    armazem: new ArmazemMemoria(),
    ambiente,
    trava: criarTravaMemoria('outbox', new Set()),
    executores: [executor],
    janela: new EventTarget(),
    documento: null,
    canal: null,
    aleatorio: () => 0,
    estimarEspaco: async () => undefined,
    gerarId: () => `id-${++contador}`,
    identidade: () => quem,
  };
  const outbox: Outbox = criarOutbox(opcoes);
  return {
    outbox,
    armazem: opcoes.armazem as ArmazemMemoria,
    enviados,
    entrar: (i: IdentidadeOutbox | null) => {
      quem = i;
      outbox.definirIdentidade(() => quem);
    },
  };
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe('envio: só o dono sobe a própria fila', () => {
  it('com a identidade de outro usuário (mesma fazenda) o executor NÃO é chamado, e o dono volta a enviar', async () => {
    const { outbox, enviados, entrar } = montar(U1_FAZ_A);
    await outbox.enfileirar('abastecimento', { n: 1 });
    await outbox.processarAgora();
    // (o enfileirar já tenta enviar; o item do u1 saiu — então enfileira offline-like abaixo)
    enviados.length = 0;

    entrar(null);
    await outbox.enfileirar('abastecimento', { n: 2 }, { usuarioId: 'u1', farmId: 'farmA' });
    entrar(U2_FAZ_A);
    await outbox.processarAgora();
    expect(enviados).toEqual([]);

    entrar(U1_FAZ_A);
    await outbox.processarAgora();
    expect(enviados).toEqual([2]);
  });

  it('usuário de outra fazenda também não envia a fila alheia', async () => {
    const { outbox, enviados, entrar } = montar(null);
    await outbox.enfileirar('abastecimento', { n: 1 }, { usuarioId: 'u1', farmId: 'farmA' });
    entrar(U3_FAZ_B);
    await outbox.processarAgora();
    expect(enviados).toEqual([]);
  });

  it('sem ninguém logado (identidade nula) nada é enviado, e ao entrar o dono envia', async () => {
    const { outbox, enviados, entrar } = montar(null);
    await outbox.enfileirar('abastecimento', { n: 1 }, { usuarioId: 'u1', farmId: 'farmA' });
    await outbox.processarAgora();
    expect(enviados).toEqual([]);
    entrar(U1_FAZ_A);
    await outbox.processarAgora();
    expect(enviados).toEqual([1]);
  });

  it('definirIdentidade(null) depois de configurada congela a fila (não volta a "sem escopo")', async () => {
    const { outbox, enviados } = montar(null);
    await outbox.enfileirar('abastecimento', { n: 1 }, { usuarioId: 'u1', farmId: 'farmA' });
    outbox.definirIdentidade(() => U1_FAZ_A);
    outbox.definirIdentidade(null);
    await outbox.processarAgora();
    expect(enviados).toEqual([]);
    expect((await outbox.contarPendencias()).total).toBe(0);
  });
});

describe('leitura: listar, contar, exportar e efeitos só mostram o escopo atual', () => {
  async function comDuasFilas() {
    const ctx = montar(null);
    await ctx.outbox.enfileirar('abastecimento', { n: 1 }, { usuarioId: 'u1', farmId: 'farmA' });
    await ctx.outbox.enfileirar('abastecimento', { n: 2 }, { usuarioId: 'u1', farmId: 'farmA' });
    await ctx.outbox.enfileirar('abastecimento', { n: 3 }, { usuarioId: 'u3', farmId: 'farmB' });
    // deixa o envio disparado pelo enfileirar assentar (sem ninguém logado, nada sobe)
    await ctx.outbox.processarAgora();
    return ctx;
  }

  it('listarPendencias e contarPendencias só devolvem o escopo atual', async () => {
    const { outbox, entrar } = await comDuasFilas();
    entrar(U2_FAZ_A);
    expect(await outbox.listarPendencias()).toEqual([]);
    expect((await outbox.contarPendencias()).total).toBe(0);

    entrar(U1_FAZ_A);
    const lista = await outbox.listarPendencias();
    expect(lista.map((i) => (i.payload as P).n)).toEqual([1, 2]);
    expect((await outbox.contarPendencias()).total).toBe(2);

    entrar(U3_FAZ_B);
    expect((await outbox.listarPendencias()).map((i) => (i.payload as P).n)).toEqual([3]);
  });

  it('exportarPendencias não vaza itens de outro dono', async () => {
    const { outbox, entrar } = await comDuasFilas();
    entrar(U2_FAZ_A);
    const json = JSON.parse(await outbox.exportarPendencias());
    expect(json.total).toBe(0);
    expect(json.itens).toEqual([]);
  });

  it('a assinatura (badge) é avisada ao trocar de identidade e mostra só o escopo novo', async () => {
    const { outbox, entrar } = await comDuasFilas();
    entrar(U1_FAZ_A);
    const totais: number[] = [];
    outbox.assinarPendencias((r) => totais.push(r.total));
    await vi.waitFor(() => expect(totais.at(-1)).toBe(2));
    entrar(U2_FAZ_A);
    await vi.waitFor(() => expect(totais.at(-1)).toBe(0));
  });
});

describe('descartar / corrigir / tentarDeNovo de item alheio', () => {
  it('lançam erro claro e não alteram o item', async () => {
    const { outbox, armazem, entrar } = montar(null);
    const item = await outbox.enfileirar('abastecimento', { n: 7 }, { usuarioId: 'u1', farmId: 'farmA' });
    await outbox.processarAgora();
    entrar(U2_FAZ_A);

    await expect(outbox.descartar(item.id)).rejects.toThrow(/não encontrado/i);
    await expect(outbox.corrigir(item.id, { n: 99 })).rejects.toThrow(/não encontrado/i);
    await expect(outbox.tentarDeNovo(item.id)).rejects.toThrow(/não encontrado/i);

    const intacto = (await armazem.obter(item.id)) as ItemOutbox<P>;
    expect(intacto.payload).toEqual({ n: 7 });
    expect(intacto.estado).toBe('pendente');
  });

  it('o dono continua podendo descartar o próprio item', async () => {
    const { outbox, entrar } = montar(null);
    const item = await outbox.enfileirar('abastecimento', { n: 7 }, { usuarioId: 'u1', farmId: 'farmA' });
    await outbox.processarAgora();
    entrar(U1_FAZ_A);
    const r = await outbox.descartar(item.id);
    expect(r.descartados).toEqual([item.id]);
  });
});

describe('itens sem dono (migrados de versões antigas)', () => {
  async function comOrfao() {
    const ctx = montar(null);
    // Item "antigo": gravado direto no armazém, sem usuarioId nem farmId.
    await ctx.armazem.inserirSeAusente({
      id: 'antigo-1', seq: await ctx.armazem.proximoSeq(), tipo: 'abastecimento', payload: { n: 5 },
      estado: 'pendente', tentativas: 0, proximaTentativa: 0, criadoEm: Date.now(),
    } as ItemOutbox);
    return ctx;
  }

  it('não sobem sozinhos nem aparecem na lista; são contados à parte', async () => {
    const { outbox, enviados, entrar } = await comOrfao();
    entrar(U1_FAZ_A);
    await outbox.processarAgora();
    expect(enviados).toEqual([]);
    expect(await outbox.listarPendencias()).toEqual([]);
    expect(await outbox.contarItensSemDono()).toBe(1);
  });

  it('só sobem depois de adotados explicitamente pela identidade atual', async () => {
    const { outbox, enviados, entrar } = await comOrfao();
    entrar(U1_FAZ_A);
    expect(await outbox.adotarItensSemDono()).toBe(1);
    expect(await outbox.contarItensSemDono()).toBe(0);
    await outbox.processarAgora();
    expect(enviados).toEqual([5]);
  });

  it('sem ninguém logado, adotar não faz nada', async () => {
    const { outbox } = await comOrfao();
    expect(await outbox.adotarItensSemDono()).toBe(0);
    expect(await outbox.contarItensSemDono()).toBe(1);
  });
});

describe('compatibilidade: sem identidade configurada a outbox não escopa (testes e uso simples)', () => {
  it('envia tudo', async () => {
    const enviados: number[] = [];
    const ex: Executor = { tipo: 'abastecimento', rotulo: 'A', descrever: () => '', async executar(p: P) { enviados.push(p.n); } };
    const outbox = criarOutbox({
      armazem: new ArmazemMemoria(),
      ambiente: { temInternet: async () => true, sessaoPronta: async () => true, agora: () => Date.now() },
      trava: criarTravaMemoria('outbox', new Set()),
      executores: [ex], janela: new EventTarget(), documento: null, canal: null, estimarEspaco: async () => undefined,
    });
    await outbox.enfileirar('abastecimento', { n: 1 }, { usuarioId: 'qualquer', farmId: 'x' });
    await outbox.processarAgora();
    expect(enviados).toEqual([1]);
  });
});
