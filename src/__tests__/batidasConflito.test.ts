/**
 * Batidas pela outbox: a tela grava na outbox (nada é descartado) e o executor
 * `batida` transforma a recusa do servidor em falha permanente — que fica em
 * "Pendências com problema" (substitui a antiga lista `batch_conflicts_queue`).
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mockSupabase } from './setup';

const fila = vi.hoisted(() => ({ itens: [] as Array<{ id: string; tipo: string; payload: unknown; opcoes?: unknown }> }));

vi.mock('@/lib/outbox', () => ({
  enfileirar: vi.fn(async (tipo: string, payload: unknown, opcoes?: { id?: string }) => {
    const id = opcoes?.id ?? `item-${fila.itens.length + 1}`;
    fila.itens.push({ id, tipo, payload, opcoes });
    return { id, seq: fila.itens.length, tipo, payload, estado: 'pendente', tentativas: 0, proximaTentativa: 0, criadoEm: Date.now() };
  }),
}));

import { enfileirar } from '@/lib/outbox';
import { supplementsService } from '@/features/supplements/services/supplementsService';
import { executoresSuplementosConfinamentoReposicao } from '@/lib/outbox/executores/suplementosConfinamentoReposicao';
import { ErroPermanente } from '@/lib/outbox/erros';
import { classificarErroDeSync } from '@/lib/outbox/classificacao';
import type { ItemOutbox } from '@/lib/outbox/tipos';

const entrada = {
  farm_id: 'farm-1',
  supplement_id: 'supp-1',
  batch_name: 'Batida 7',
  batch_date: '2026-11-17',
  total_cost: 100,
  bags_produced: 4,
  bag_weight_kg: 25,
  notes: null,
  created_by: 'test-user-id',
  ingredients: [{ ingredient_id: 'ing-1', quantity_used: 100, unit_cost_at_time: 1000 }],
};

const executorBatida = executoresSuplementosConfinamentoReposicao.find((e) => e.tipo === 'batida')!;

function enviar(item: ItemOutbox) {
  return executorBatida.executar(item.payload, item, { tentativa: 1 });
}

describe('batidas pela outbox', () => {
  beforeEach(() => {
    fila.itens = [];
    vi.mocked(enfileirar).mockClear();
    mockSupabase.rpc.mockReset();
  });

  it('registrar grava na outbox (tipo batida, fazenda e usuário), sem chamar o servidor', async () => {
    const item = await supplementsService.registrarBatida(entrada);

    expect(enfileirar).toHaveBeenCalledWith('batida', entrada, { farmId: 'farm-1', usuarioId: 'test-user-id' });
    expect(item.tipo).toBe('batida');
    expect(mockSupabase.rpc).not.toHaveBeenCalled();
  });

  it('ESTOQUE_INSUFICIENTE no envio vira falha permanente com o motivo do servidor (não some)', async () => {
    const item = await supplementsService.registrarBatida(entrada);
    mockSupabase.rpc.mockResolvedValue({
      data: { success: false, code: 'ESTOQUE_INSUFICIENTE', message: 'Estoque insuficiente de Milho (faltam 40 kg).' },
      error: null,
    });

    const erro = await enviar(item).catch((e) => e);

    expect(erro).toBeInstanceOf(ErroPermanente);
    expect(erro.codigo).toBe('ESTOQUE_INSUFICIENTE');
    expect(erro.message).toContain('Estoque insuficiente de Milho');
  });

  it('falha de rede não é permanente: a outbox tenta de novo', async () => {
    const item = await supplementsService.registrarBatida(entrada);
    mockSupabase.rpc.mockResolvedValue({ data: null, error: { message: 'TypeError: Failed to fetch' } });

    const erro = await enviar(item).catch((e) => e);

    expect(erro).not.toBeInstanceOf(ErroPermanente);
    expect(classificarErroDeSync(erro)).toBe('sem-rede');
  });

  it('tentar de novo usa a mesma idempotency_key (o estoque não é debitado 2x)', async () => {
    const item = await supplementsService.registrarBatida(entrada);
    mockSupabase.rpc.mockResolvedValueOnce({ data: { success: false, code: 'ESTOQUE_INSUFICIENTE', message: 'sem estoque' }, error: null });
    await enviar(item).catch(() => undefined);

    mockSupabase.rpc.mockResolvedValueOnce({ data: { success: true, code: 'BATIDA_CRIADA', batch_id: 'b-1' }, error: null });
    await enviar(item);
    mockSupabase.rpc.mockResolvedValueOnce({ data: { success: true, code: 'IDEMPOTENT', batch_id: 'b-1' }, error: null });
    await enviar(item);

    const chaves = mockSupabase.rpc.mock.calls.map(
      (c: unknown[]) => (c[1] as { p_dados: { idempotency_key: string } }).p_dados.idempotency_key,
    );
    expect(chaves).toEqual([item.id, item.id, item.id]);
  });

  it('PERMISSAO_NEGADA devolve a mensagem real do servidor', async () => {
    const item = await supplementsService.registrarBatida(entrada);
    mockSupabase.rpc.mockResolvedValue({
      data: { success: false, code: 'PERMISSAO_NEGADA', message: 'Você não pode registrar batidas para outra fazenda.' },
      error: null,
    });
    const erro = await enviar(item).catch((e) => e);
    expect(erro).toBeInstanceOf(ErroPermanente);
    expect(erro.message).toBe('Você não pode registrar batidas para outra fazenda.');
  });

  it('envia farm_id e created_by; quantidade 0 é recusada antes de gravar', async () => {
    const item = await supplementsService.registrarBatida(entrada);
    mockSupabase.rpc.mockResolvedValue({ data: { success: true, batch_id: 'b-2' }, error: null });
    await enviar(item);
    const [, params] = mockSupabase.rpc.mock.calls[0];
    expect(params.p_dados.farm_id).toBe('farm-1');
    expect(params.p_dados.created_by).toBe('test-user-id');

    await expect(
      supplementsService.registrarBatida({
        ...entrada,
        ingredients: [{ ingredient_id: 'ing-1', quantity_used: 0, unit_cost_at_time: 1 }],
      }),
    ).rejects.toThrow(/maior que zero/);
    expect(enfileirar).toHaveBeenCalledTimes(1);
  });

  it('outbox cheia: o erro chega à tela (nada é descartado em silêncio)', async () => {
    const { ErroOutboxCheia } = await import('@/lib/outbox/erros');
    vi.mocked(enfileirar).mockRejectedValueOnce(new ErroOutboxCheia(5000));
    await expect(supplementsService.registrarBatida(entrada)).rejects.toThrow(/5000 lançamentos aguardando envio/);
  });
});

describe('suplementos pela outbox', () => {
  beforeEach(() => {
    fila.itens = [];
    vi.mocked(enfileirar).mockClear();
    mockSupabase.from.mockReset();
  });

  it('cadastro usa o id do suplemento como id do item; exclusão usa outro id', async () => {
    const criado = await supplementsService.create('farm-1', ' Sal ', 80, 'user-1');
    await supplementsService.delete(criado.id, 'Sal');

    const [cad, exc] = fila.itens;
    expect(cad.tipo).toBe('suplemento');
    expect(cad.id).toBe(criado.id);
    expect(cad.payload).toEqual({ acao: 'criar', id: criado.id, farm_id: 'farm-1', name: 'Sal', consumption_g_day: 80 });
    expect(exc.payload).toEqual({ acao: 'excluir', id: criado.id, nome: 'Sal' });
    expect(exc.id).not.toBe(criado.id);
    expect(mockSupabase.from).not.toHaveBeenCalled();
  });

  it('nome vazio é recusado antes de gravar', async () => {
    await expect(supplementsService.create('farm-1', '   ', 80)).rejects.toThrow(/nome/);
    expect(enfileirar).not.toHaveBeenCalled();
  });
});
