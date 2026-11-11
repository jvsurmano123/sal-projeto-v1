/**
 * Arquivamento de lotes (migração 0028 / ADR 0001).
 *
 * Cobre a parte do front: regra de lote ativo/arquivado, o serviço que chama
 * excluir_lote/desarquivar_lote (online, offline e fila de sincronização) e os
 * componentes de confirmação e de lista de arquivados. As regras do banco são
 * testadas em supabase/tests/arquivamento_de_lotes.sql.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { resetIdbStore, mockSupabase } from './setup';
import { isLoteArquivado, lotesAtivos, lotesArquivados } from '@/entities/lots/arquivamento';
import { herdService, LoteRecusadoError } from '@/features/herd/services/herdService';
import { DeleteLotDialog } from '@/features/herd/components/DeleteLotDialog';
import { ArchivedLotsTab } from '@/features/herd/components/ArchivedLotsTab';
import type { Lot } from '@/types';

vi.mock('sonner', () => ({
  toast: { warning: vi.fn(), success: vi.fn(), info: vi.fn(), error: vi.fn() },
}));
import { toast } from 'sonner';

const QUEUE_KEY = 'hermes_offline_queue';

function definirOnline(valor: boolean) {
  Object.defineProperty(navigator, 'onLine', { get: () => valor, configurable: true });
}

function filaAtual(): Array<{ entity: string; action: string; payload: Record<string, unknown> }> {
  return JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]');
}

function lote(parcial: Partial<Lot>): Lot {
  return {
    id: parcial.id ?? 'lote',
    farm_id: 'fazenda-1',
    name: parcial.name ?? 'Lote',
    pasture_id: parcial.pasture_id ?? 'pasto-1',
    supplement_id: null,
    animal_count: parcial.animal_count ?? 0,
    ...parcial,
  };
}

beforeEach(() => {
  resetIdbStore();
  localStorage.clear();
  definirOnline(true);
});

afterEach(() => {
  definirOnline(true);
});

// ─── Regra de lote ativo/arquivado ───────────────────────────────────────────

describe('entities/lots/arquivamento', () => {
  const ativo = lote({ id: 'a', arquivado_em: null });
  const semCampo = lote({ id: 'b' }); // cache antigo, sem a coluna nova
  const antigo = lote({ id: 'c', arquivado_em: '2026-11-01T10:00:00Z' });
  const recente = lote({ id: 'd', arquivado_em: '2026-11-10T10:00:00Z' });

  it('considera arquivado só quem tem arquivado_em', () => {
    expect(isLoteArquivado(ativo)).toBe(false);
    expect(isLoteArquivado(semCampo)).toBe(false);
    expect(isLoteArquivado(recente)).toBe(true);
    expect(isLoteArquivado(null)).toBe(false);
  });

  it('lotesAtivos tira os arquivados e mantém a ordem', () => {
    expect(lotesAtivos([ativo, antigo, semCampo, recente]).map((l) => l.id)).toEqual(['a', 'b']);
    expect(lotesAtivos(undefined)).toEqual([]);
  });

  it('lotesArquivados lista do mais recente para o mais antigo', () => {
    expect(lotesArquivados([antigo, ativo, recente]).map((l) => l.id)).toEqual(['d', 'c']);
  });
});

// ─── Serviço: excluir_lote / desarquivar_lote ────────────────────────────────

describe('herdService.delete', () => {
  it('online: envia motivo aparado e devolve que o lote foi arquivado', async () => {
    mockSupabase.rpc.mockResolvedValue({
      data: { success: true, code: 'LOTE_ARQUIVADO', message: 'Lote arquivado: saiu das listas, mas o histórico continua nos relatórios.', arquivado: true },
      error: null,
    });

    const resultado = await herdService.delete('fazenda-1', 'lote-1', '  vendido  ');

    expect(mockSupabase.rpc).toHaveBeenCalledWith('excluir_lote', { p_lot_id: 'lote-1', p_motivo: 'vendido' });
    expect(resultado).toEqual({
      code: 'LOTE_ARQUIVADO',
      message: 'Lote arquivado: saiu das listas, mas o histórico continua nos relatórios.',
      arquivado: true,
      offline: false,
    });
  });

  it('online: lote sem histórico volta como excluído e motivo vazio vira null', async () => {
    mockSupabase.rpc.mockResolvedValue({
      data: { success: true, code: 'LOTE_EXCLUIDO', message: 'Lote excluído.', arquivado: false },
      error: null,
    });

    const resultado = await herdService.delete('fazenda-1', 'lote-1', '   ');

    expect(mockSupabase.rpc).toHaveBeenCalledWith('excluir_lote', { p_lot_id: 'lote-1', p_motivo: null });
    expect(resultado.arquivado).toBe(false);
    expect(resultado.code).toBe('LOTE_EXCLUIDO');
  });

  it('online: recusa do banco vira LoteRecusadoError com a mensagem do banco', async () => {
    mockSupabase.rpc.mockResolvedValue({
      data: { success: false, code: 'LOTE_COM_ANIMAIS', message: 'O lote ainda tem 12 animal(is).' },
      error: null,
    });

    const promessa = herdService.delete('fazenda-1', 'lote-1');

    await expect(promessa).rejects.toBeInstanceOf(LoteRecusadoError);
    await expect(promessa).rejects.toMatchObject({ code: 'LOTE_COM_ANIMAIS', message: 'O lote ainda tem 12 animal(is).' });
  });

  it('online: erro de rede é repassado como está', async () => {
    const falha = new Error('Failed to fetch');
    mockSupabase.rpc.mockResolvedValue({ data: null, error: falha });

    await expect(herdService.delete('fazenda-1', 'lote-1')).rejects.toBe(falha);
  });

  it('offline: enfileira a exclusão com o motivo e avisa que ficou pendente', async () => {
    definirOnline(false);

    const resultado = await herdService.delete('fazenda-1', 'lote-1', ' abatido ');

    expect(mockSupabase.rpc).not.toHaveBeenCalled();
    expect(resultado.offline).toBe(true);
    expect(resultado.code).toBe('PENDENTE_OFFLINE');
    expect(filaAtual()).toEqual([
      expect.objectContaining({
        entity: 'lot',
        action: 'delete',
        payload: { id: 'lote-1', farm_id: 'fazenda-1', motivo: 'abatido' },
      }),
    ]);
  });
});

describe('herdService.syncOfflineQueue (exclusão pendente)', () => {
  async function enfileirarExclusao(motivo?: string) {
    definirOnline(false);
    await herdService.delete('fazenda-1', 'lote-1', motivo);
    definirOnline(true);
  }

  it('envia o motivo guardado e tira a operação da fila quando o banco aceita', async () => {
    await enfileirarExclusao('vendido');
    mockSupabase.rpc.mockResolvedValue({ data: { success: true, code: 'LOTE_ARQUIVADO', message: 'ok', arquivado: true }, error: null });

    const resultado = await herdService.syncOfflineQueue();

    expect(mockSupabase.rpc).toHaveBeenCalledWith('excluir_lote', { p_lot_id: 'lote-1', p_motivo: 'vendido' });
    expect(resultado).toMatchObject({ synced: 1, failed: 0 });
    expect(filaAtual()).toEqual([]);
  });

  it('recusa definitiva (lote com animais) sai da fila e avisa o usuário', async () => {
    await enfileirarExclusao();
    mockSupabase.rpc.mockResolvedValue({
      data: { success: false, code: 'LOTE_COM_ANIMAIS', message: 'O lote ainda tem 3 animal(is).' },
      error: null,
    });

    const resultado = await herdService.syncOfflineQueue();

    expect(resultado).toMatchObject({ synced: 1, failed: 0 });
    expect(filaAtual()).toEqual([]);
    expect(toast.warning).toHaveBeenCalledWith('Exclusão de lote não aplicada: O lote ainda tem 3 animal(is).');
  });

  it('lote que já não existe sai da fila sem aviso', async () => {
    await enfileirarExclusao();
    mockSupabase.rpc.mockResolvedValue({
      data: { success: false, code: 'LOTE_NAO_ENCONTRADO', message: 'Lote não encontrado.' },
      error: null,
    });

    await herdService.syncOfflineQueue();

    expect(filaAtual()).toEqual([]);
    expect(toast.warning).not.toHaveBeenCalled();
  });

  it('falha de rede mantém a operação na fila para tentar de novo', async () => {
    await enfileirarExclusao();
    mockSupabase.rpc.mockResolvedValue({ data: null, error: new Error('Failed to fetch') });

    const resultado = await herdService.syncOfflineQueue();

    expect(resultado).toMatchObject({ synced: 0, failed: 1 });
    expect(filaAtual()).toHaveLength(1);
  });
});

describe('herdService.desarquivar', () => {
  it('exige conexão', async () => {
    definirOnline(false);
    await expect(herdService.desarquivar('lote-1')).rejects.toThrow('Conecte-se à internet para desarquivar o lote.');
    expect(mockSupabase.rpc).not.toHaveBeenCalled();
  });

  it('chama desarquivar_lote e devolve a mensagem do banco', async () => {
    mockSupabase.rpc.mockResolvedValue({
      data: { success: true, code: 'LOTE_DESARQUIVADO', message: 'Lote desarquivado: voltou para as listas.' },
      error: null,
    });

    const resultado = await herdService.desarquivar('lote-1');

    expect(mockSupabase.rpc).toHaveBeenCalledWith('desarquivar_lote', { p_lot_id: 'lote-1' });
    expect(resultado).toEqual({ code: 'LOTE_DESARQUIVADO', message: 'Lote desarquivado: voltou para as listas.' });
  });

  it('recusa (não é admin) vira LoteRecusadoError', async () => {
    mockSupabase.rpc.mockResolvedValue({
      data: { success: false, code: 'PERMISSAO_NEGADA', message: 'Apenas administradores podem desarquivar lotes.' },
      error: null,
    });

    await expect(herdService.desarquivar('lote-1')).rejects.toMatchObject({ code: 'PERMISSAO_NEGADA' });
  });
});

// ─── Componentes ─────────────────────────────────────────────────────────────

describe('DeleteLotDialog', () => {
  it('fica fechado sem lote', () => {
    render(<DeleteLotDialog lot={null} isSubmitting={false} onCancel={vi.fn()} onConfirm={vi.fn()} />);
    expect(screen.queryByText(/Excluir o lote/)).not.toBeInTheDocument();
  });

  it('explica arquivamento, avisa sobre animais e envia o motivo digitado', () => {
    const onConfirm = vi.fn();
    render(
      <DeleteLotDialog
        lot={{ id: 'l1', name: 'Novilhas 3', animal_count: 12 }}
        isSubmitting={false}
        onCancel={vi.fn()}
        onConfirm={onConfirm}
      />,
    );

    expect(screen.getByText('Excluir o lote Novilhas 3?')).toBeInTheDocument();
    expect(screen.getByText(/será\s+arquivado/)).toBeInTheDocument();
    expect(screen.getByText(/ainda tem 12 animais/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Motivo (opcional)'), { target: { value: 'vendido' } });
    fireEvent.click(screen.getByRole('button', { name: 'Excluir lote' }));

    expect(onConfirm).toHaveBeenCalledWith('vendido');
  });

  it('não mostra aviso de animais em lote zerado e permite cancelar', () => {
    const onCancel = vi.fn();
    render(
      <DeleteLotDialog lot={{ id: 'l1', name: 'Vazio', animal_count: 0 }} isSubmitting={false} onCancel={onCancel} onConfirm={vi.fn()} />,
    );

    expect(screen.queryByText(/ainda tem/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onCancel).toHaveBeenCalled();
  });

  it('zera o motivo ao trocar de lote', () => {
    const { rerender } = render(
      <DeleteLotDialog lot={{ id: 'l1', name: 'A', animal_count: 0 }} isSubmitting={false} onCancel={vi.fn()} onConfirm={vi.fn()} />,
    );
    fireEvent.change(screen.getByLabelText('Motivo (opcional)'), { target: { value: 'vendido' } });

    rerender(
      <DeleteLotDialog lot={{ id: 'l2', name: 'B', animal_count: 0 }} isSubmitting={false} onCancel={vi.fn()} onConfirm={vi.fn()} />,
    );

    expect(screen.getByLabelText('Motivo (opcional)')).toHaveValue('');
  });

  it('trava os botões enquanto exclui', () => {
    render(
      <DeleteLotDialog lot={{ id: 'l1', name: 'A', animal_count: 0 }} isSubmitting onCancel={vi.fn()} onConfirm={vi.fn()} />,
    );
    expect(screen.getByRole('button', { name: 'Excluindo...' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDisabled();
  });
});

describe('ArchivedLotsTab', () => {
  const arquivado = {
    ...lote({ id: 'x', name: 'Bois 2024', arquivado_em: '2026-11-10T13:45:00Z', motivo_arquivamento: 'vendido' }),
    pastures: { name: 'Pasto do Córrego' },
  };

  it('mostra estado vazio', () => {
    render(<ArchivedLotsTab lots={[]} isAdmin restoringId={null} onRestore={vi.fn()} />);
    expect(screen.getByText('Nenhum lote arquivado.')).toBeInTheDocument();
  });

  it('lista lote, pasto e motivo; admin pode desarquivar', () => {
    const onRestore = vi.fn();
    render(<ArchivedLotsTab lots={[arquivado]} isAdmin restoringId={null} onRestore={onRestore} />);

    expect(screen.getByText('Bois 2024')).toBeInTheDocument();
    expect(screen.getByText('Pasto do Córrego')).toBeInTheDocument();
    expect(screen.getByText('vendido')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Desarquivar/ }));
    expect(onRestore).toHaveBeenCalledWith(arquivado);
  });

  it('quem não é admin só vê a lista', () => {
    render(<ArchivedLotsTab lots={[arquivado]} isAdmin={false} restoringId={null} onRestore={vi.fn()} />);
    expect(screen.queryByRole('button', { name: /Desarquivar/ })).not.toBeInTheDocument();
  });
});
