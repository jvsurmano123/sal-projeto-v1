/**
 * Issue #36: efeitos otimistas de item `falhou` não contam cabeças nem
 * bloqueiam pasto. Ao falhar o efeito é desfeito; "Tentar de novo" reaplica.
 * Usa a outbox de verdade, com os executores reais e o Supabase simulado.
 */
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resetIdbStore } from '../setup';
import { criarBancoLocalFalso } from '@/lib/outbox/otimista';
import { mapaLoteAtivoPorPasto } from '@/entities/lots/loteDoPasto';
import { montarOutboxDeTeste, simularSupabase } from './outboxDeTeste';

const LOTE_NOVO = {
  id: 'lote-novo',
  farm_id: 'fazenda-1',
  name: 'Recria nova',
  pasture_id: 'pasto-1',
  animal_count: 30,
};

const MORTE = {
  farm_id: 'fazenda-1',
  registered_by: 'u1',
  registered_by_name: 'Peão',
  input: { lot_id: 'L1', quantity: 4, death_date: '2026-11-10', cause: 'doenca' },
};

type Lote = { id: string; animal_count?: number | null; pasture_id?: string | null; _pendentes?: string[] };

const ERRO_PASTO = { code: '23505', message: 'duplicate key value violates unique constraint "lots_um_ativo_por_pasto"' };
const ERRO_RLS = { code: '42501', message: 'new row violates row-level security policy' };

beforeEach(() => {
  resetIdbStore();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('item falho deixa de contar (issue #36)', () => {
  it('lote_criar recusado com PASTO_OCUPADO: some do banco local, da visão e libera o pasto', async () => {
    simularSupabase((alvo) => (alvo === 'lots' ? ERRO_PASTO : null));
    const banco = criarBancoLocalFalso({ lots: [{ id: 'L1', name: 'Servidor', animal_count: 50 }] });
    const { outbox, ambiente } = montarOutboxDeTeste({ bancoLocal: banco });
    ambiente.internet = false;

    const item = await outbox.enfileirar('lote_criar', { lote: LOTE_NOVO });
    expect(banco.linha('lots', 'lote-novo')).toMatchObject({ _otimista: true });
    ambiente.internet = true;
    await outbox.processarAgora();

    expect((await outbox.listarPendencias())[0]).toMatchObject({ id: item.id, estado: 'falhou' });
    // Efeito desfeito no banco local.
    expect(banco.linha('lots', 'lote-novo')).toBeUndefined();
    // Fora da visão e das regras de pasto ocupado / total de animais.
    expect(await outbox.efeitosPendentes()).toEqual([]);
    expect(await outbox.efeitosPendentes({ incluirFalhos: true })).toHaveLength(1);
    const visao = await outbox.aplicarVisaoOtimista<Lote>([{ id: 'L1', animal_count: 50, pasture_id: 'pasto-2' }]);
    expect(visao.map((l) => l.id)).toEqual(['L1']);
    expect(mapaLoteAtivoPorPasto(visao as never).get('pasto-1')).toBeUndefined();
    expect(visao.reduce((s, l) => s + (l.animal_count ?? 0), 0)).toBe(50);
  });

  it('o reaplicador do pacote de campo não ressuscita o item falho', async () => {
    simularSupabase((alvo) => (alvo === 'lots' ? ERRO_PASTO : null));
    const banco = criarBancoLocalFalso();
    const { outbox, ambiente } = montarOutboxDeTeste({ bancoLocal: banco });
    ambiente.internet = false;
    await outbox.enfileirar('lote_criar', { lote: LOTE_NOVO });
    ambiente.internet = true;
    await outbox.processarAgora();

    await outbox.reaplicarEfeitosPendentes();
    expect(banco.linha('lots', 'lote-novo')).toBeUndefined();
  });

  it('morte recusada devolve as cabeças ao lote (e Tentar de novo volta a descontar)', async () => {
    let recusar = true;
    simularSupabase((alvo) => (alvo === 'registrar_morte' && recusar ? ERRO_RLS : null));
    const banco = criarBancoLocalFalso({ lots: [{ id: 'L1', name: 'Servidor', animal_count: 50 }] });
    const { outbox, ambiente } = montarOutboxDeTeste({ bancoLocal: banco });
    ambiente.internet = false;

    const item = await outbox.enfileirar('morte', MORTE);
    expect(banco.linha('lots', 'L1')).toMatchObject({ animal_count: 46, _pendentes: [item.id] });
    ambiente.internet = true;
    await outbox.processarAgora();

    expect((await outbox.listarPendencias())[0]).toMatchObject({ estado: 'falhou' });
    expect(banco.linha('lots', 'L1')).toMatchObject({ animal_count: 50, _pendentes: [] });
    // Visão sobre dados do servidor: continua 50.
    expect((await outbox.aplicarVisaoOtimista<Lote>([{ id: 'L1', animal_count: 50 }]))[0].animal_count).toBe(50);
    // Pacote de campo regravou a linha: reaplicar também não desconta.
    await banco.gravar('lots', { id: 'L1', name: 'Servidor', animal_count: 50 });
    await outbox.reaplicarEfeitosPendentes();
    expect(banco.linha('lots', 'L1')).toMatchObject({ animal_count: 50 });

    // Tentar de novo: reaplica o efeito (e o envio, agora aceito, confirma).
    recusar = false;
    ambiente.internet = false;
    await outbox.tentarDeNovo(item.id);
    expect(banco.linha('lots', 'L1')).toMatchObject({ animal_count: 46, _pendentes: [item.id] });
    expect((await outbox.aplicarVisaoOtimista<Lote>([{ id: 'L1', animal_count: 50 }]))[0].animal_count).toBe(46);
    ambiente.internet = true;
    await outbox.processarAgora();
    expect(banco.linha('lots', 'L1')).toMatchObject({ animal_count: 46, _pendentes: [] });
  });

  it('descartar item que já falhou não desconta duas vezes', async () => {
    simularSupabase((alvo) => (alvo === 'registrar_morte' ? ERRO_RLS : null));
    const banco = criarBancoLocalFalso({ lots: [{ id: 'L1', name: 'Servidor', animal_count: 50 }] });
    const { outbox, ambiente } = montarOutboxDeTeste({ bancoLocal: banco });
    ambiente.internet = false;
    const item = await outbox.enfileirar('morte', MORTE);
    ambiente.internet = true;
    await outbox.processarAgora();
    await outbox.descartar(item.id);
    expect(banco.linha('lots', 'L1')).toMatchObject({ animal_count: 50 });
  });
  it('item pendente que depende de item falho: fica pendente, não é enviado e seu efeito é no-op sobre o lote inexistente', async () => {
    const chamadas: string[] = [];
    simularSupabase((alvo) => {
      chamadas.push(alvo);
      return alvo === 'lots' ? ERRO_PASTO : null;
    });
    const banco = criarBancoLocalFalso();
    const { outbox, ambiente } = montarOutboxDeTeste({ bancoLocal: banco });
    ambiente.internet = false;
    await outbox.enfileirar('lote_criar', { lote: LOTE_NOVO });
    const morte = await outbox.enfileirar('morte', {
      ...MORTE,
      input: { ...MORTE.input, lot_id: 'lote-novo', quantity: 3 },
    });
    ambiente.internet = true;
    await outbox.processarAgora();

    const pendencias = await outbox.listarPendencias();
    expect(pendencias.find((p) => p.id === morte.id)).toMatchObject({ estado: 'pendente' });
    // A morte do lote que não existe não foi enviada ao servidor.
    expect(chamadas).not.toContain('registrar_morte');
    // O lote fantasma não volta: o efeito da morte do dependente não cria nada.
    expect(banco.linha('lots', 'lote-novo')).toBeUndefined();
    await outbox.reaplicarEfeitosPendentes();
    expect(banco.linha('lots', 'lote-novo')).toBeUndefined();
  });
});
