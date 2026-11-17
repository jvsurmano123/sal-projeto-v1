/**
 * Testes de integração offline → online pela outbox única.
 *
 * Fluxos completos de campo com a outbox de verdade (`criarOutbox`), os
 * executores reais e o Supabase simulado:
 * - abastecimentos lançados sem sinal sobem quando a rede volta;
 * - morte com chave de idempotência (lançar de novo não duplica);
 * - batida offline → online;
 * - vários tipos misturados sobem na ordem do lançamento, uma vez cada.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { executoresSuplementosConfinamentoReposicao } from '@/lib/outbox/executores/suplementosConfinamentoReposicao';
import { ErroPermanente } from '@/lib/outbox/erros';
import { classificarErroDeSync } from '@/lib/outbox/classificacao';
import type { PayloadMorte } from '@/lib/outbox/executores/rebanho';
import { resetIdbStore, mockSupabase } from './setup';
import { abastecimento, montarOutboxDeTeste, simularSupabase } from './outbox/outboxDeTeste';

beforeEach(() => {
  resetIdbStore();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

/* ───────────────────────────────────────────────────────────────
   Fluxo 1: Abastecimento offline → online
   ─────────────────────────────────────────────────────────────── */

describe('Integração: abastecimento offline → online', () => {
  it('3 abastecimentos lançados sem sinal ficam guardados e sobem todos quando a rede volta', async () => {
    const escritas = simularSupabase();
    const { outbox, ambiente } = montarOutboxDeTeste();

    ambiente.internet = false;
    await outbox.enfileirar('abastecimento', abastecimento('lote-a', 100));
    await outbox.enfileirar('abastecimento', abastecimento('lote-b', 200));
    await outbox.enfileirar('abastecimento', abastecimento('lote-c', 300));
    await outbox.processarAgora();

    expect(escritas).toHaveLength(0);
    expect((await outbox.contarPendencias()).aguardando).toBe(3);

    ambiente.internet = true;
    await outbox.processarAgora();

    expect(escritas.map((e) => e.alvo)).toEqual(['distributions', 'distributions', 'distributions']);
    expect((await outbox.contarPendencias()).total).toBe(0);
  });

  it('o insert leva o id do item como chave (reenviar não duplica a linha)', async () => {
    simularSupabase();
    const { outbox } = montarOutboxDeTeste();

    const item = await outbox.enfileirar('abastecimento', abastecimento('lote-a', 100));
    await outbox.processarAgora();

    const insert = mockSupabase.from.mock.results[0].value.insert;
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ id: item.id, lot_id: 'lote-a' }));
  });
});

/* ───────────────────────────────────────────────────────────────
   Fluxo 2: Morte offline → online com idempotência
   ─────────────────────────────────────────────────────────────── */

describe('Integração: morte offline → online com idempotência', () => {
  const morte: PayloadMorte = {
    farm_id: 'farm-1',
    input: {
      lot_id: 'lot-death-1',
      quantity: 2,
      death_date: '2026-07-24',
      cause: 'doenca',
      cause_details: 'Febre aftosa',
      idempotency_key: 'chave-morte-1',
    },
    registered_by: 'user-1',
    registered_by_name: 'User One',
  } as PayloadMorte;

  it('lançar a mesma morte duas vezes (mesma chave) guarda um item só', async () => {
    const { outbox, ambiente } = montarOutboxDeTeste();
    ambiente.internet = false;

    await outbox.enfileirar('morte', morte, { id: 'chave-morte-1' });
    await outbox.enfileirar('morte', morte, { id: 'chave-morte-1' });

    const itens = await outbox.listarPendencias();
    expect(itens).toHaveLength(1);
    expect(itens[0].id).toBe('chave-morte-1');
  });

  it('o envio usa a chave como p_idempotency_key', async () => {
    const escritas = simularSupabase();
    const { outbox } = montarOutboxDeTeste();

    await outbox.enfileirar('morte', morte, { id: 'chave-morte-1' });
    await outbox.processarAgora();

    expect(mockSupabase.rpc).toHaveBeenCalledWith(
      'registrar_morte',
      expect.objectContaining({ p_idempotency_key: 'chave-morte-1', p_lot_id: 'lot-death-1', p_quantity: 2 }),
    );
    expect(escritas).toHaveLength(1);
    expect((await outbox.contarPendencias()).total).toBe(0);
  });
});

/* ───────────────────────────────────────────────────────────────
   Fluxo 3: Batida offline → online
   ─────────────────────────────────────────────────────────────── */

describe('Integração: batida offline → online', () => {
  const batchInput = {
    farm_id: 'farm-1',
    supplement_id: 'supp-1',
    batch_name: 'Batida Teste',
    batch_date: '2026-07-24',
    total_cost: 500,
    bags_produced: 10,
    bag_weight_kg: 25,
    notes: null as string | null,
    created_by: 'user-1',
    ingredients: [
      { ingredient_id: 'ing-1', quantity_used: 50, unit_cost_at_time: 5 },
      { ingredient_id: 'ing-2', quantity_used: 30, unit_cost_at_time: 8.33 },
    ],
  };

  const executorBatida = executoresSuplementosConfinamentoReposicao.find((e) => e.tipo === 'batida')!;
  const item = {
    id: 'chave-batida-1', seq: 1, tipo: 'batida', payload: batchInput, estado: 'pendente' as const,
    tentativas: 0, proximaTentativa: 0, criadoEm: Date.now(),
  };

  it('sem rede, o envio da batida não é recusado de vez (a outbox tenta de novo)', async () => {
    mockSupabase.rpc.mockResolvedValue({ data: null, error: { message: 'TypeError: Failed to fetch' } });

    const erro = await executorBatida.executar(batchInput, item, { tentativa: 1 }).catch((e: unknown) => e);

    expect(erro).not.toBeInstanceOf(ErroPermanente);
    expect(classificarErroDeSync(erro)).toBe('sem-rede');
  });

  it('com rede, a batida pendente sobe via RPC criar_batida com a mesma chave', async () => {
    mockSupabase.rpc.mockResolvedValue({
      data: { success: true, batch_id: 'batch-synced-1' },
      error: null,
    });

    await executorBatida.executar(batchInput, item, { tentativa: 1 });

    expect(mockSupabase.rpc).toHaveBeenCalledWith('criar_batida', {
      p_dados: expect.objectContaining({ idempotency_key: 'chave-batida-1', farm_id: 'farm-1' }),
    });
  });
});

/* ───────────────────────────────────────────────────────────────
   Fluxo 4: Vários tipos misturados
   ─────────────────────────────────────────────────────────────── */

describe('Integração: vários tipos lançados sem sinal', () => {
  it('abastecimento, morte, reposição, confinamento e transferência sobem na ordem do lançamento, uma vez cada', async () => {
    const escritas = simularSupabase();
    const { outbox, ambiente, execucoes } = montarOutboxDeTeste();
    ambiente.internet = false;

    await outbox.enfileirar('abastecimento', abastecimento('lot-parallel-1', 100));
    await outbox.enfileirar('morte', {
      farm_id: 'farm-1',
      input: { lot_id: 'lot-p1', quantity: 1, death_date: '2026-07-24', cause: 'doenca' },
      registered_by: 'user-1',
      registered_by_name: 'User One',
    });
    await outbox.enfileirar('reposicao', {
      acao: 'salvar',
      dados: { farm_id: 'farm-1', retiro_id: 'ret-1', year: 2026, month: 7, num_animals: 50 },
    });
    await outbox.enfileirar('confinamento', {
      acao: 'salvar',
      dados: { farm_id: 'farm-1', retiro_id: 'ret-1', year: 2026, month: 7, num_animals: 100 },
    });
    await outbox.enfileirar('transferencia', {
      id: 'transfer-p1',
      pasture_origem_id: 'past-1',
      pasture_origem_nome: 'Pasto A',
      retiro_origem_nome: 'Retiro A',
      tipo: 'total',
      quantidade_total: 50,
      destinos: [{ pasture_destino_id: 'past-2', pasture_destino_nome: 'Pasto B', quantidade: 50 }],
      usuario_id: 'user-1',
      usuario_nome: 'User One',
      farm_id: 'farm-1',
      status: 'pendente',
      created_at: new Date().toISOString(),
    }, { id: 'transfer-p1' });

    expect((await outbox.contarPendencias()).aguardando).toBe(5);

    ambiente.internet = true;
    await outbox.processarAgora();
    await outbox.processarAgora(); // um segundo passe não reenvia nada

    expect(execucoes.map((e) => e.tipo)).toEqual(['abastecimento', 'morte', 'reposicao', 'confinamento', 'transferencia']);
    expect(escritas.map((e) => e.alvo)).toEqual([
      'distributions',
      'registrar_morte',
      'replacement_data',
      'confinement_data',
      'executar_transferencia',
    ]);
    expect(escritas[4].chave).toBe('transfer-p1');
    expect((await outbox.contarPendencias()).total).toBe(0);
  });
});
