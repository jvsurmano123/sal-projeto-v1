/**
 * Issue #34 (proposta 3): não deixa ajustar a quantidade de um lote enquanto
 * houver lançamento pendente que mexe nas cabeças do MESMO lote (morte,
 * nascimento, transferência, outro ajuste). A edição dos demais campos segue livre.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resetIdbStore } from '../setup';

vi.mock('@/lib/outbox', () => import('./outboxFalsa'));

import { efeitosPendentes, enfileirar, itensDaOutbox, itensDoTipo, limparOutboxFalsa } from './outboxFalsa';
import { herdService } from '@/features/herd/services/herdService';
import { LoteRecusadoError } from '@/features/herd/services/herdService';

const MORTE = (lote: string) => ({
  farm_id: 'fazenda-1',
  registered_by: 'u1',
  registered_by_name: 'Peão',
  input: { lot_id: lote, quantity: 5, death_date: '2026-11-10', cause: 'doenca' },
});

const AJUSTE = { nova_quantidade: 90, motivo: 'contagem', quantidade_base: 95 };

beforeEach(() => {
  resetIdbStore();
  limparOutboxFalsa();
});

describe('ajuste de quantidade com lançamento pendente no mesmo lote', () => {
  it('morte pendente no lote: recusa o ajuste, com mensagem clara, e não enfileira nada', async () => {
    await enfileirar('morte', MORTE('lote-1'));
    const antes = itensDaOutbox.length;

    const erro = await herdService
      .update('fazenda-1', 'lote-1', { name: 'X' }, { ajuste: AJUSTE })
      .catch((e) => e);

    expect(erro).toBeInstanceOf(LoteRecusadoError);
    expect(erro.code).toBe('AJUSTE_COM_PENDENCIA');
    expect(erro.message).toMatch(/aguardando envio/i);
    expect(itensDaOutbox).toHaveLength(antes);
    expect(itensDoTipo('lote_ajustar_quantidade')).toHaveLength(0);
    expect(itensDoTipo('lote_editar')).toHaveLength(0);
  });

  it('nascimento, transferência e outro ajuste pendentes no lote também bloqueiam', async () => {
    await enfileirar('nascimento', {
      farm_id: 'fazenda-1',
      input: { pasture_id: 'p1', birth_date: '2026-11-10', details: [{ breed_id: 'r', sex: 'macho', quantity: 2 }] },
      registered_by: 'u1',
      registered_by_name: 'x',
      lote_previsto_id: 'lote-1',
    });
    await expect(
      herdService.update('fazenda-1', 'lote-1', { name: 'X' }, { ajuste: AJUSTE }),
    ).rejects.toMatchObject({ code: 'AJUSTE_COM_PENDENCIA' });

    limparOutboxFalsa();
    await enfileirar('lote_ajustar_quantidade', { lote_id: 'lote-1', nova_quantidade: 50, motivo: 'm' });
    await expect(
      herdService.update('fazenda-1', 'lote-1', { name: 'X' }, { ajuste: AJUSTE }),
    ).rejects.toMatchObject({ code: 'AJUSTE_COM_PENDENCIA' });
  });

  it('pendência de OUTRO lote, ou item que falhou de vez, não bloqueia', async () => {
    await enfileirar('morte', MORTE('lote-2'));
    const falho = await enfileirar('morte', MORTE('lote-1'));
    falho.estado = 'falhou';

    await herdService.update('fazenda-1', 'lote-1', { name: 'X' }, { ajuste: AJUSTE });
    expect(itensDoTipo('lote_ajustar_quantidade')).toHaveLength(1);
  });

  it('lote_editar pendente sem animal_count e lote criado offline não bloqueiam o ajuste', async () => {
    await enfileirar('lote_editar', { lote_id: 'lote-1', campos: { name: 'Outro nome' } });
    await enfileirar('lote_criar', { lote: { id: 'lote-1', farm_id: 'fazenda-1', name: 'X', pasture_id: null, animal_count: 10 } });
    await herdService.update('fazenda-1', 'lote-1', { name: 'X' }, { ajuste: AJUSTE });
    expect(itensDoTipo('lote_ajustar_quantidade')).toHaveLength(1);
  });

  it('a guarda pede os efeitos INCLUINDO os de itens bloqueados por raiz falha (#36 × #34)', async () => {
    efeitosPendentes.mockClear();
    await herdService.update('fazenda-1', 'lote-1', { name: 'X' }, { ajuste: AJUSTE });
    expect(efeitosPendentes).toHaveBeenCalledWith({ incluirBloqueados: true });
  });

  it('editar só os campos (sem ajuste) continua livre mesmo com morte pendente', async () => {
    await enfileirar('morte', MORTE('lote-1'));
    await herdService.update('fazenda-1', 'lote-1', { name: 'Novo nome' });
    expect(itensDoTipo('lote_editar')).toHaveLength(1);
  });
});
