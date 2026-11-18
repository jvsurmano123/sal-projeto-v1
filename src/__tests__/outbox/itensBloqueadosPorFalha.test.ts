/**
 * Issue #36: item `pendente` que depende de item `falhou` (ex.: transferência
 * sobre um `lote_criar` recusado) não pode contar cabeças enquanto não for
 * enviado. Ao falhar a raiz, o efeito dos dependentes também sai; ao tentar de
 * novo / corrigir a raiz, volta; ao descartar a raiz, nada é descontado duas vezes.
 */
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mockSupabase, resetIdbStore } from '../setup';
import { criarBancoLocalFalso } from '@/lib/outbox/otimista';
import { ErroTemporario } from '@/lib/outbox/erros';
import { ArmazemMemoria } from '@/lib/outbox/armazemMemoria';
import { montarOutboxDeTeste, simularSupabase } from './outboxDeTeste';

const LOTE_NOVO = { id: 'lote-novo', farm_id: 'f1', name: 'Novo', pasture_id: 'pasto-1', animal_count: 30 };
const ERRO_PASTO = { code: '23505', message: 'duplicate key value violates unique constraint "lots_um_ativo_por_pasto"' };

/** Transferência de 10 do lote criado offline para o lote existente L2. */
const TRANSFERENCIA = {
  farm_id: 'f1',
  lote_origem_id: 'lote-novo',
  quantidade_total: 10,
  tipo: 'parcial',
  destinos: [{ pasture_destino_id: 'p2', lote_destino_id: 'L2', quantidade: 10 }],
} as never;

type Lote = { id: string; animal_count?: number | null };

beforeEach(() => {
  resetIdbStore();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

async function cenario(opcoes: { aceitarLote?: { valor: boolean } } = {}) {
  const aceitar = opcoes.aceitarLote ?? { valor: false };
  simularSupabase((alvo) => (alvo === 'lots' && !aceitar.valor ? ERRO_PASTO : null));
  const banco = criarBancoLocalFalso({ lots: [{ id: 'L2', name: 'Destino', animal_count: 50 }] });
  const montado = montarOutboxDeTeste({ bancoLocal: banco });
  montado.ambiente.internet = false;
  const raiz = await montado.outbox.enfileirar('lote_criar', { lote: LOTE_NOVO });
  const transf = await montado.outbox.enfileirar('transferencia', TRANSFERENCIA);
  return { ...montado, banco, raiz, transf, aceitar };
}

describe('dependente de item falho não conta cabeças (issue #36)', () => {
  it('antes de falhar o efeito do dependente conta; ao falhar a raiz, o do dependente sai junto', async () => {
    const { outbox, ambiente, banco, raiz, transf } = await cenario();
    expect(banco.linha('lots', 'L2')).toMatchObject({ animal_count: 60, _pendentes: [transf.id] });

    ambiente.internet = true;
    await outbox.processarAgora();

    const pend = await outbox.listarPendencias();
    expect(pend.find((p) => p.id === raiz.id)).toMatchObject({ estado: 'falhou' });
    expect(pend.find((p) => p.id === transf.id)).toMatchObject({ estado: 'pendente', bloqueadoPor: raiz.id });
    // O destino volta a mostrar o que o servidor tem.
    expect(banco.linha('lots', 'L2')).toMatchObject({ animal_count: 50, _pendentes: [] });
    expect(await outbox.efeitosPendentes()).toEqual([]);
    expect((await outbox.aplicarVisaoOtimista<Lote>([{ id: 'L2', animal_count: 50 }]))[0].animal_count).toBe(50);
    // O pacote de campo também não ressuscita.
    await outbox.reaplicarEfeitosPendentes();
    expect(banco.linha('lots', 'L2')).toMatchObject({ animal_count: 50 });
  });

  it('Tentar de novo na raiz devolve o efeito do dependente (uma vez só) e tudo sobe', async () => {
    const { outbox, ambiente, banco, raiz, aceitar } = await cenario();
    ambiente.internet = true;
    await outbox.processarAgora();
    expect(banco.linha('lots', 'L2')).toMatchObject({ animal_count: 50 });

    aceitar.valor = true;
    ambiente.internet = false;
    await outbox.tentarDeNovo(raiz.id);
    expect(banco.linha('lots', 'L2')).toMatchObject({ animal_count: 60 });
    expect(banco.linha('lots', 'lote-novo')).toMatchObject({ _otimista: true });

    ambiente.internet = true;
    await outbox.processarAgora();
    expect(await outbox.listarPendencias()).toHaveLength(0);
    expect(banco.linha('lots', 'L2')).toMatchObject({ animal_count: 60, _pendentes: [] });
  });

  it('descartar a raiz leva o dependente junto e não desconta duas vezes', async () => {
    const { outbox, ambiente, banco, raiz } = await cenario();
    ambiente.internet = true;
    await outbox.processarAgora();
    await outbox.descartar(raiz.id);
    expect(await outbox.listarPendencias()).toHaveLength(0);
    expect(banco.linha('lots', 'L2')).toMatchObject({ animal_count: 50 });
  });

  it('item novo que depende de raiz falha já nasce sem efeito', async () => {
    const { outbox, ambiente, banco } = await cenario();
    ambiente.internet = true;
    await outbox.processarAgora();
    ambiente.internet = false;
    await outbox.enfileirar('transferencia', { ...(TRANSFERENCIA as object), quantidade_total: 5, destinos: [{ pasture_destino_id: 'p2', lote_destino_id: 'L2', quantidade: 5 }] } as never);
    expect(banco.linha('lots', 'L2')).toMatchObject({ animal_count: 50 });
  });
});

describe('raiz corrigida e autocorreção', () => {
  it('Corrigir a raiz devolve o efeito do dependente', async () => {
    const { outbox, ambiente, banco, raiz, transf } = await cenario();
    ambiente.internet = true;
    await outbox.processarAgora();
    expect(banco.linha('lots', 'L2')).toMatchObject({ animal_count: 50 });
    ambiente.internet = false;
    await outbox.corrigir(raiz.id, { lote: { ...LOTE_NOVO, pasture_id: 'pasto-9' } });
    expect(banco.linha('lots', 'L2')).toMatchObject({ animal_count: 60, _pendentes: [transf.id] });
    const pend = await outbox.listarPendencias();
    expect(pend.every((p) => p.estado === 'pendente' && !p.bloqueadoPor)).toBe(true);
  });

  it('descartar só o dependente bloqueado não mexe na raiz falha nem no destino', async () => {
    const { outbox, ambiente, banco, raiz, transf } = await cenario();
    ambiente.internet = true;
    await outbox.processarAgora();
    await outbox.descartar(transf.id);
    expect((await outbox.listarPendencias()).map((p) => p.id)).toEqual([raiz.id]);
    expect(banco.linha('lots', 'L2')).toMatchObject({ animal_count: 50 });
  });

  it('efeito de item falho que ficou gravado (desfazer falhou na hora) sai no reaplicador do pacote', async () => {
    const armazem = new ArmazemMemoria();
    const banco = criarBancoLocalFalso({ lots: [{ id: 'L1', animal_count: 50 }] });
    const { outbox, ambiente } = montarOutboxDeTeste({ armazem, bancoLocal: banco });
    ambiente.internet = false;
    const morte = await outbox.enfileirar('morte', {
      farm_id: 'f1', registered_by: 'u', registered_by_name: 'x',
      input: { lot_id: 'L1', quantity: 4, death_date: '2026-11-10', cause: 'doenca' },
    });
    expect(banco.linha('lots', 'L1')).toMatchObject({ animal_count: 46 });
    // O item virou `falhou` mas o efeito ficou gravado (o desfazer não rodou).
    await armazem.atualizar(morte.id, { estado: 'falhou' });
    await outbox.reaplicarEfeitosPendentes();
    expect(banco.linha('lots', 'L1')).toMatchObject({ animal_count: 50, _pendentes: [] });
  });
});

describe('falha por estouro de tentativas também devolve o efeito (issue #36)', () => {
  it('morte que esgota as tentativas temporárias vira falhou e o lote volta ao valor do servidor', async () => {
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: { user: { id: 'u' } } } });
    mockSupabase.rpc.mockRejectedValue(new ErroTemporario('instável'));
    const banco = criarBancoLocalFalso({ lots: [{ id: 'L1', animal_count: 50 }] });
    let agora = 1_000_000;
    const { outbox, ambiente } = montarOutboxDeTeste({ bancoLocal: banco, maxTentativasTemporario: 2, relogio: () => agora });
    ambiente.internet = false;
    await outbox.enfileirar('morte', {
      farm_id: 'f1', registered_by: 'u', registered_by_name: 'x',
      input: { lot_id: 'L1', quantity: 4, death_date: '2026-11-10', cause: 'doenca' },
    });
    expect(banco.linha('lots', 'L1')).toMatchObject({ animal_count: 46 });
    ambiente.internet = true;
    for (let i = 0; i < 3; i++) {
      await outbox.processarAgora();
      agora += 3_600_000;
    }
    expect((await outbox.listarPendencias())[0]).toMatchObject({ estado: 'falhou' });
    expect(banco.linha('lots', 'L1')).toMatchObject({ animal_count: 50, _pendentes: [] });
  });
});
