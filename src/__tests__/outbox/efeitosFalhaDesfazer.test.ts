import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { criarOutbox } from '@/lib/outbox/processador';
import { ArmazemMemoria } from '@/lib/outbox/armazemMemoria';
import { criarTravaMemoria } from '@/lib/outbox/trava';
import { criarBancoLocalFalso } from '@/lib/outbox/otimista';
import type { Executor } from '@/lib/outbox/tipos';

type P = { loteId: string; qtd: number };

const MSG = 'Não foi possível desfazer o lançamento no aparelho. Tente de novo.';

const dupla: Executor = {
  tipo: 'transferencia',
  rotulo: 'Dupla',
  descrever: () => 'dupla',
  async executar() {},
  validarCorrecao: () => null,
  efeitos: (p: P) => [
    { tipo: 'animais_lote', loteId: 'L1', delta: -p.qtd },
    { tipo: 'animais_lote', loteId: 'L2', delta: p.qtd },
  ],
} as unknown as Executor;

const morte: Executor = {
  tipo: 'morte',
  rotulo: 'Morte',
  descrever: (p: P) => `morte ${p.qtd}`,
  async executar() {},
  validarCorrecao: () => null,
  efeitos: (p: P) => [{ tipo: 'animais_lote', loteId: p.loteId, delta: -p.qtd }],
} as unknown as Executor;

function montar() {
  const banco = criarBancoLocalFalso({ lots: [
      { id: 'L1', name: 'Recria', animal_count: 50 },
      { id: 'L2', name: 'Cria', animal_count: 10 },
    ] });
  // `falharEm`: nº de gravações que ainda passam antes de UMA falha (null = nunca falha).
  let falharEm: number | null = null;
  let sempre = false; // toda gravação falha (inclusive a reaplicação best-effort)
  const bancoComFalha = {
    ...banco,
    async gravar(...args: Parameters<typeof banco.gravar>) {
      if (sempre) throw new Error('QuotaExceededError');
      if (falharEm !== null) {
        if (falharEm <= 0) {
          falharEm = null; // falha uma única vez (a reversão best-effort passa)
          throw new Error('QuotaExceededError');
        }
        falharEm--;
      }
      return banco.gravar(...args);
    },
  };
  const armazem = new ArmazemMemoria();
  let n = 0;
  const outbox = criarOutbox({
    armazem,
    ambiente: {
      temInternet: async () => false,
      sessaoPronta: async () => true,
      agora: () => Date.now(),
    },
    trava: criarTravaMemoria('outbox', new Set()),
    janela: new EventTarget(),
    documento: null,
    canal: null,
    aleatorio: () => 0,
    estimarEspaco: async () => undefined,
    gerarId: () => `id-${++n}`,
    executores: [morte, dupla],
    bancoLocal: bancoComFalha,
  });
  return { outbox, armazem, banco, quebrar: (v: boolean | number) => {
      sempre = false;
      falharEm = v === true ? 0 : v === false ? null : v;
    },
    quebrarSempre: (v: boolean) => (sempre = v),
  };
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe('falha ao desfazer efeito otimista (issue #57)', () => {
  it('descartar: desfazer falha -> rejeita, item continua na fila e efeito/marca permanecem', async () => {
    const { outbox, armazem, banco, quebrar } = montar();
    const item = await outbox.enfileirar('morte', { loteId: 'L1', qtd: 3 });
    expect(banco.linha('lots', 'L1')).toMatchObject({ animal_count: 47, _pendentes: [item.id] });

    quebrar(true);
    await expect(outbox.descartar(item.id)).rejects.toThrow(MSG);
    quebrar(false);

    expect(await armazem.obter(item.id)).toBeDefined();
    expect(banco.linha('lots', 'L1')).toMatchObject({ animal_count: 47, _pendentes: [item.id] });
  });

  it('descartar em cadeia: se o 2º desfazer falha, nada é removido e o 1º efeito é refeito', async () => {
    const { outbox, armazem, banco, quebrar } = montar();
    const a = await outbox.enfileirar('morte', { loteId: 'L1', qtd: 1 });
    const b = await outbox.enfileirar('morte', { loteId: 'L1', qtd: 2 }, { dependeDe: [a.id] });
    expect(banco.linha('lots', 'L1')).toMatchObject({ animal_count: 47 });

    // O desfazer de `b` (ordem inversa) passa; o de `a` falha.
    quebrar(1);
    await expect(outbox.descartar(a.id)).rejects.toThrow(MSG);
    quebrar(false);
    expect(await armazem.listarPorSeq()).toHaveLength(2);
    expect(banco.linha('lots', 'L1')).toMatchObject({ animal_count: 47, _pendentes: [a.id, b.id] });
  });

  it('corrigir: desfazer falha -> erro chega ao usuário; payload e efeito antigos permanecem', async () => {
    const { outbox, armazem, banco, quebrar } = montar();
    const item = await outbox.enfileirar('morte', { loteId: 'L1', qtd: 3 });

    quebrar(true);
    await expect(outbox.corrigir(item.id, { loteId: 'L1', qtd: 5 })).rejects.toThrow(MSG);
    quebrar(false);

    expect((await armazem.obter(item.id))?.payload).toEqual({ loteId: 'L1', qtd: 3 });
    expect(banco.linha('lots', 'L1')).toMatchObject({ animal_count: 47, _pendentes: [item.id] });
  });

  it('corrigir: se gravar o payload novo falhar, o erro sobe e item e efeito antigos ficam intactos (o armazém vem primeiro)', async () => {
    const { outbox, armazem, banco } = montar();
    const item = await outbox.enfileirar('morte', { loteId: 'L1', qtd: 3 });
    vi.spyOn(armazem, 'atualizarSeNaoEnviando').mockRejectedValueOnce(new Error('falha idb'));

    await expect(outbox.corrigir(item.id, { loteId: 'L1', qtd: 5 })).rejects.toThrow('falha idb');

    expect((await armazem.obter(item.id))?.payload).toEqual({ loteId: 'L1', qtd: 3 });
    expect(banco.linha('lots', 'L1')).toMatchObject({ animal_count: 47, _pendentes: [item.id] });
  });

  it('descartar: se o desfazer falha, os itens removidos são RECRIADOS (mesmos id e seq) e a fila volta como estava', async () => {
    const { outbox, armazem, banco, quebrar } = montar();
    const a = await outbox.enfileirar('morte', { loteId: 'L1', qtd: 1 });
    const b = await outbox.enfileirar('morte', { loteId: 'L1', qtd: 2 }, { dependeDe: [a.id] });
    const antes = await armazem.listarPorSeq();
    quebrar(1);
    await expect(outbox.descartar(a.id)).rejects.toThrow(MSG);
    quebrar(false);
    expect(await armazem.listarPorSeq()).toEqual(antes);
    expect(banco.linha('lots', 'L1')).toMatchObject({ animal_count: 47, _pendentes: [a.id, b.id] });
  });

  it('descartar com 2 efeitos: se o 2º desfazer falha, o 1º é reaplicado e o item é recriado', async () => {
    const { outbox, armazem, banco, quebrar } = montar();
    const item = await outbox.enfileirar('transferencia', { loteId: 'L1', qtd: 3 });
    expect(banco.linha('lots', 'L1')).toMatchObject({ animal_count: 47 });
    expect(banco.linha('lots', 'L2')).toMatchObject({ animal_count: 13 });
    quebrar(1); // desfaz L2 (ordem inversa), falha em L1
    await expect(outbox.descartar(item.id)).rejects.toThrow(MSG);
    quebrar(false);
    expect(await armazem.obter(item.id)).toBeDefined();
    expect(banco.linha('lots', 'L1')).toMatchObject({ animal_count: 47, _pendentes: [item.id] });
    expect(banco.linha('lots', 'L2')).toMatchObject({ animal_count: 13, _pendentes: [item.id] });
  });

  it('corrigir com 2 efeitos: se o 2º desfazer falha, o 1º é reaplicado e o item volta ao payload antigo', async () => {
    const { outbox, armazem, banco, quebrar } = montar();
    const item = await outbox.enfileirar('transferencia', { loteId: 'L1', qtd: 3 });
    quebrar(1);
    await expect(outbox.corrigir(item.id, { loteId: 'L1', qtd: 5 })).rejects.toThrow(MSG);
    quebrar(false);
    expect((await armazem.obter(item.id))?.payload).toEqual({ loteId: 'L1', qtd: 3 });
    expect(banco.linha('lots', 'L1')).toMatchObject({ animal_count: 47, _pendentes: [item.id] });
    expect(banco.linha('lots', 'L2')).toMatchObject({ animal_count: 13, _pendentes: [item.id] });
  });

  it('corrigir: rollback restaura estado, dependeDe, tentativas e erro (item em falhou)', async () => {
    const { outbox, armazem, banco, quebrar } = montar();
    const dep = await outbox.enfileirar('morte', { loteId: 'L1', qtd: 1 });
    const item = await outbox.enfileirar('morte', { loteId: 'L1', qtd: 3 }, { dependeDe: [dep.id] });
    await armazem.atualizar(item.id, {
      estado: 'falhou',
      tentativas: 3,
      proximaTentativa: 12345,
      erro: { mensagem: 'x', classe: 'permanente', em: 1 } as never,
    });
    const antes = await armazem.obter(item.id);
    quebrar(true);
    await expect(outbox.corrigir(item.id, { loteId: 'L1', qtd: 5 })).rejects.toThrow(MSG);
    quebrar(false);
    expect(await armazem.obter(item.id)).toEqual(antes);
    expect(banco.linha('lots', 'L1')).toMatchObject({ animal_count: 46 });
  });

  it('corrigir: rollback que não restaura (item já enviando) NÃO manda "tentar de novo"', async () => {
    const { outbox, armazem, quebrar } = montar();
    const item = await outbox.enfileirar('morte', { loteId: 'L1', qtd: 3 });
    const real = armazem.atualizarSeNaoEnviando.bind(armazem);
    let n = 0;
    vi.spyOn(armazem, 'atualizarSeNaoEnviando').mockImplementation(async (...a) =>
      ++n === 2 ? 'enviando' : real(...a),
    );
    quebrar(true);
    const erro = await outbox.corrigir(item.id, { loteId: 'L1', qtd: 5 }).catch((e) => e);
    expect(erro).toBeInstanceOf(Error);
    expect((erro as Error).message).not.toMatch(/Tente de novo/);
    expect((erro as Error).message).toMatch(/enviada agora/);
  });

  it('falha também na reaplicação: corrigir e descartar mantêm o item na fila (o boot reaplica) e sobem o erro', async () => {
    const { outbox, armazem, quebrar, quebrarSempre } = montar();
    const item = await outbox.enfileirar('transferencia', { loteId: 'L1', qtd: 3 });
    quebrar(1);
    quebrarSempre(true); // desfazer do 2º falha E a reaplicação também
    await expect(outbox.corrigir(item.id, { loteId: 'L1', qtd: 5 })).rejects.toThrow(MSG);
    await expect(outbox.descartar(item.id)).rejects.toThrow(MSG);
    quebrarSempre(false);
    expect((await armazem.obter(item.id))?.payload).toEqual({ loteId: 'L1', qtd: 3 });
  });

  it('descartar: se a recriação dos itens também falha, a mensagem diz a verdade (sem "tente de novo")', async () => {
    const { outbox, armazem, quebrar } = montar();
    const item = await outbox.enfileirar('morte', { loteId: 'L1', qtd: 3 });
    vi.spyOn(armazem, 'inserirSeAusente').mockRejectedValue(new Error('idb caiu'));
    quebrar(true);
    const erro = await outbox.descartar(item.id).catch((e) => e);
    quebrar(false);
    expect((erro as Error).message).not.toMatch(/Tente de novo/);
    expect((erro as Error).message).toMatch(/removidos da fila/);
    expect(await armazem.obter(item.id)).toBeUndefined();
  });

  it('caminho feliz: corrigir e descartar continuam funcionando', async () => {
    const { outbox, armazem, banco } = montar();
    const item = await outbox.enfileirar('morte', { loteId: 'L1', qtd: 3 });
    await outbox.corrigir(item.id, { loteId: 'L1', qtd: 5 });
    expect(banco.linha('lots', 'L1')).toMatchObject({ animal_count: 45, _pendentes: [item.id] });
    await outbox.descartar(item.id);
    expect(await armazem.obter(item.id)).toBeUndefined();
    expect(banco.linha('lots', 'L1')).toMatchObject({ animal_count: 50, _pendentes: [] });
  });
});
