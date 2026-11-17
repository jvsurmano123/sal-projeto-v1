/**
 * Arquivamento de lotes (migrações 0028 e 0030 / ADR 0001 e 0003).
 *
 * Cobre a parte do front: regra de lote ativo/arquivado, a saída dos animais
 * zerados na reconstrução de rebanho, o serviço que chama
 * excluir_lote/desarquivar_lote (online, offline e fila de sincronização) e os
 * componentes de confirmação e de lista de arquivados. As regras do banco são
 * testadas em supabase/tests/arquivamento_de_lotes.sql.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, renderHook, screen, fireEvent, waitFor } from '@testing-library/react';
import { resetIdbStore, mockSupabase } from './setup';
import {
  isLoteArquivado,
  lotesAtivos,
  lotesArquivados,
  animaisAoArquivar,
  comSaidaDoArquivamento,
} from '@/entities/lots/arquivamento';
import { herdService, LoteRecusadoError } from '@/features/herd/services/herdService';
import { DeleteLotDialog } from '@/features/herd/components/DeleteLotDialog';
import { ArchivedLotsTab } from '@/features/herd/components/ArchivedLotsTab';
import { useMonthlyConsumption } from '@/features/dashboard/hooks/useMonthlyConsumption';
import type { Lot, Profile } from '@/types';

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
  vi.useRealTimers();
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

  it('animaisAoArquivar só vale para lote arquivado', () => {
    expect(animaisAoArquivar(lote({ arquivado_em: '2026-11-10T10:00:00Z', animais_ao_arquivar: 12 }))).toBe(12);
    expect(animaisAoArquivar(lote({ arquivado_em: '2026-11-10T10:00:00Z' }))).toBe(0); // cache antigo
    expect(animaisAoArquivar(lote({ arquivado_em: null, animais_ao_arquivar: 5 }))).toBe(0);
    expect(animaisAoArquivar(null)).toBe(0);
  });
});

describe('comSaidaDoArquivamento', () => {
  const depois = { pasture_origem_id: 'pasto-9', quantidade_total: 20, destinos: [{ pasture_destino_id: 'pasto-1', quantidade: 20 }], created_at: '2026-11-15T10:00:00Z' };
  const antes = { pasture_origem_id: 'pasto-1', quantidade_total: 4, destinos: [{ pasture_destino_id: 'pasto-7', quantidade: 4 }], created_at: '2026-11-05T10:00:00Z' };

  it('lote ativo fica com as mesmas transferências', () => {
    const ativo = lote({ arquivado_em: null });
    expect(comSaidaDoArquivamento(ativo, [depois, antes])).toEqual([depois, antes]);
  });

  it('lote arquivado ganha a saída dos animais zerados e perde as transferências posteriores', () => {
    const arquivado = lote({ pasture_id: 'pasto-1', arquivado_em: '2026-11-11T12:00:00Z', animais_ao_arquivar: 10 });

    expect(comSaidaDoArquivamento(arquivado, [depois, antes])).toEqual([
      { pasture_origem_id: 'pasto-1', quantidade_total: 10, destinos: [], created_at: '2026-11-11T12:00:00Z' },
      antes,
    ]);
  });

  it('lote arquivado sem animais só perde as transferências posteriores', () => {
    const arquivado = lote({ arquivado_em: '2026-11-11T12:00:00Z', animais_ao_arquivar: 0 });
    expect(comSaidaDoArquivamento(arquivado, [depois, antes])).toEqual([antes]);
  });
});

// ─── Reconstrução de rebanho com lote zerado (consumo médio do dashboard) ────

describe('useMonthlyConsumption com lote arquivado com animais', () => {
  function consulta(data: unknown[]) {
    const builder: Record<string, unknown> = {};
    for (const metodo of ['select', 'eq', 'in', 'gte', 'lte', 'order']) builder[metodo] = vi.fn(() => builder);
    // Consultas paginadas (`buscarTodasAsPaginas`) pedem `.range(de, ate)`.
    let intervalo: [number, number] | null = null;
    builder.range = vi.fn((de: number, ate: number) => {
      intervalo = [de, ate];
      return builder;
    });
    builder.then = (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
      Promise.resolve({ data: intervalo ? data.slice(intervalo[0], intervalo[1] + 1) : data, error: null }).then(
        resolve,
        reject,
      );
    return builder;
  }

  it('conta os animais do lote até o dia do arquivamento e ignora as transferências de outro lote no pasto', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 20, 12, 0, 0)); // 20/11/2026

    const dados: Record<string, unknown[]> = {
      // Lote A: 10 animais, zerado e arquivado em 11/11 ao meio-dia
      lots: [
        { id: 'A', animal_count: 0, pasture_id: 'pasto-1', supplement_id: 's1', created_at: '2026-10-01T00:00:00', arquivado_em: '2026-11-11T12:00:00', animais_ao_arquivar: 10 },
        // Lote B: chegou ao mesmo pasto em 15/11 por transferência, com 20 animais
        { id: 'B', animal_count: 20, pasture_id: 'pasto-1', supplement_id: 's1', created_at: '2026-11-15T10:00:00', arquivado_em: null, animais_ao_arquivar: 0 },
      ],
      supplements: [{ id: 's1', consumption_g_day: 100 }],
      transferencias: [
        { pasture_origem_id: 'pasto-2', quantidade_total: 20, destinos: [{ pasture_destino_id: 'pasto-1', quantidade: 20 }], created_at: '2026-11-15T10:00:00' },
      ],
      distributions: [
        { id: 'd1', lot_id: 'A', amount_delivered_kg: 50, delivery_date: '2026-11-05' },
        { id: 'd2', lot_id: 'B', amount_delivered_kg: 30, delivery_date: '2026-11-18' },
      ],
    };
    mockSupabase.from.mockImplementation((tabela: string) => consulta(dados[tabela] ?? []));

    const { result } = renderHook(() => useMonthlyConsumption({ farm_id: 'fazenda-1' } as Profile));

    await waitFor(() => expect(result.current.loading).toBe(false));
    // A: 10 animais de 1 a 11/11 = 110 animal-dias. B: 20 animais de 16 a 20/11 = 100.
    // Sem a correção, A ficava com 0 (começa zerado) e saía da conta.
    expect(result.current.totalAnimalDays).toBe(210);
    expect(result.current.totalDeliveredKg).toBe(80);
    expect(result.current.actualGramsPerHeadDay).toBe(Math.round((80 * 1000) / 210));
    expect(result.current.expectedGramsPerHeadDay).toBe(100);
  });
});

// ─── Serviço: excluir_lote / desarquivar_lote ────────────────────────────────

describe('herdService.delete', () => {
  it('online: envia motivo aparado, sem zerar, e devolve que o lote foi arquivado', async () => {
    mockSupabase.rpc.mockResolvedValue({
      data: { success: true, code: 'LOTE_ARQUIVADO', message: 'Lote arquivado: saiu das listas, mas o histórico continua nos relatórios.', arquivado: true, animais_zerados: 0 },
      error: null,
    });

    const resultado = await herdService.delete('fazenda-1', 'lote-1', '  vendido  ');

    expect(mockSupabase.rpc).toHaveBeenCalledWith('excluir_lote', { p_lot_id: 'lote-1', p_motivo: 'vendido', p_zerar_animais: false });
    expect(resultado).toEqual({
      code: 'LOTE_ARQUIVADO',
      message: 'Lote arquivado: saiu das listas, mas o histórico continua nos relatórios.',
      arquivado: true,
      animaisZerados: 0,
      offline: false,
    });
  });

  it('online: com a confirmação, pede para zerar e devolve quantos animais foram zerados', async () => {
    mockSupabase.rpc.mockResolvedValue({
      data: { success: true, code: 'LOTE_ARQUIVADO', message: 'Lote arquivado e quantidade zerada (12 animais). O histórico continua nos relatórios.', arquivado: true, animais_zerados: 12 },
      error: null,
    });

    const resultado = await herdService.delete('fazenda-1', 'lote-1', 'abatido', true);

    expect(mockSupabase.rpc).toHaveBeenCalledWith('excluir_lote', { p_lot_id: 'lote-1', p_motivo: 'abatido', p_zerar_animais: true });
    expect(resultado).toMatchObject({ code: 'LOTE_ARQUIVADO', arquivado: true, animaisZerados: 12, offline: false });
  });

  it('online: lote sem histórico volta como excluído e motivo vazio vira null', async () => {
    mockSupabase.rpc.mockResolvedValue({
      data: { success: true, code: 'LOTE_EXCLUIDO', message: 'Lote excluído.', arquivado: false },
      error: null,
    });

    const resultado = await herdService.delete('fazenda-1', 'lote-1', '   ');

    expect(mockSupabase.rpc).toHaveBeenCalledWith('excluir_lote', { p_lot_id: 'lote-1', p_motivo: null, p_zerar_animais: false });
    expect(resultado.arquivado).toBe(false);
    expect(resultado.animaisZerados).toBe(0);
    expect(resultado.code).toBe('LOTE_EXCLUIDO');
  });

  it('online: recusa do banco vira LoteRecusadoError com a mensagem do banco', async () => {
    mockSupabase.rpc.mockResolvedValue({
      data: { success: false, code: 'LOTE_COM_ANIMAIS', message: 'O lote ainda tem 12 animais. Para arquivar, confirme que a quantidade será zerada.' },
      error: null,
    });

    const promessa = herdService.delete('fazenda-1', 'lote-1');

    await expect(promessa).rejects.toBeInstanceOf(LoteRecusadoError);
    await expect(promessa).rejects.toMatchObject({
      code: 'LOTE_COM_ANIMAIS',
      message: 'O lote ainda tem 12 animais. Para arquivar, confirme que a quantidade será zerada.',
    });
  });

  it('online: erro de rede é repassado como está', async () => {
    const falha = new Error('Failed to fetch');
    mockSupabase.rpc.mockResolvedValue({ data: null, error: falha });

    await expect(herdService.delete('fazenda-1', 'lote-1')).rejects.toBe(falha);
  });

  it('offline: enfileira a exclusão com o motivo e a confirmação, e avisa que ficou pendente', async () => {
    definirOnline(false);

    const resultado = await herdService.delete('fazenda-1', 'lote-1', ' abatido ', true);

    expect(mockSupabase.rpc).not.toHaveBeenCalled();
    expect(resultado.offline).toBe(true);
    expect(resultado.code).toBe('PENDENTE_OFFLINE');
    expect(filaAtual()).toEqual([
      expect.objectContaining({
        entity: 'lot',
        action: 'delete',
        payload: { id: 'lote-1', farm_id: 'fazenda-1', motivo: 'abatido', zerar_animais: true },
      }),
    ]);
  });
});

describe('herdService.syncOfflineQueue (exclusão pendente)', () => {
  async function enfileirarExclusao(motivo?: string, zerarAnimais?: boolean) {
    definirOnline(false);
    await herdService.delete('fazenda-1', 'lote-1', motivo, zerarAnimais);
    definirOnline(true);
  }

  it('envia o motivo guardado e tira a operação da fila quando o banco aceita', async () => {
    await enfileirarExclusao('vendido');
    mockSupabase.rpc.mockResolvedValue({ data: { success: true, code: 'LOTE_ARQUIVADO', message: 'ok', arquivado: true }, error: null });

    const resultado = await herdService.syncOfflineQueue();

    expect(mockSupabase.rpc).toHaveBeenCalledWith('excluir_lote', { p_lot_id: 'lote-1', p_motivo: 'vendido', p_zerar_animais: false });
    expect(resultado).toMatchObject({ synced: 1, failed: 0 });
    expect(filaAtual()).toEqual([]);
  });

  it('envia a confirmação de zerar animais dada offline', async () => {
    await enfileirarExclusao('abatido', true);
    mockSupabase.rpc.mockResolvedValue({ data: { success: true, code: 'LOTE_ARQUIVADO', message: 'ok', arquivado: true, animais_zerados: 7 }, error: null });

    await herdService.syncOfflineQueue();

    expect(mockSupabase.rpc).toHaveBeenCalledWith('excluir_lote', { p_lot_id: 'lote-1', p_motivo: 'abatido', p_zerar_animais: true });
    expect(filaAtual()).toEqual([]);
  });

  it('operação enfileirada antes da mudança (sem o campo) vai sem confirmação', async () => {
    await enfileirarExclusao('vendido', true);
    const fila = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]');
    delete fila[0].payload.zerar_animais;
    localStorage.setItem(QUEUE_KEY, JSON.stringify(fila));
    mockSupabase.rpc.mockResolvedValue({ data: { success: true, code: 'LOTE_ARQUIVADO', message: 'ok', arquivado: true }, error: null });

    await herdService.syncOfflineQueue();

    expect(mockSupabase.rpc).toHaveBeenCalledWith('excluir_lote', { p_lot_id: 'lote-1', p_motivo: 'vendido', p_zerar_animais: false });
  });

  it('recusa definitiva (lote com animais) sai da fila e avisa o usuário', async () => {
    await enfileirarExclusao();
    mockSupabase.rpc.mockResolvedValue({
      data: { success: false, code: 'LOTE_COM_ANIMAIS', message: 'O lote ainda tem 3 animais. Para arquivar, confirme que a quantidade será zerada.' },
      error: null,
    });

    const resultado = await herdService.syncOfflineQueue();

    expect(resultado).toMatchObject({ synced: 1, failed: 0 });
    expect(filaAtual()).toEqual([]);
    expect(toast.warning).toHaveBeenCalledWith(
      'Exclusão de lote não aplicada: O lote ainda tem 3 animais. Para arquivar, confirme que a quantidade será zerada.',
    );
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
      data: { success: true, code: 'LOTE_DESARQUIVADO', message: 'Lote desarquivado: voltou para as listas.', animais_restaurados: 0 },
      error: null,
    });

    const resultado = await herdService.desarquivar('lote-1');

    expect(mockSupabase.rpc).toHaveBeenCalledWith('desarquivar_lote', { p_lot_id: 'lote-1' });
    expect(resultado).toEqual({ code: 'LOTE_DESARQUIVADO', message: 'Lote desarquivado: voltou para as listas.', animaisRestaurados: 0 });
  });

  it('devolve quantos animais voltaram para o lote', async () => {
    mockSupabase.rpc.mockResolvedValue({
      data: { success: true, code: 'LOTE_DESARQUIVADO', message: 'Lote desarquivado: voltou para as listas com 12 animais.', animais_restaurados: 12 },
      error: null,
    });

    const resultado = await herdService.desarquivar('lote-1');

    expect(resultado.animaisRestaurados).toBe(12);
    expect(resultado.message).toBe('Lote desarquivado: voltou para as listas com 12 animais.');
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

  it('lote com animais: só libera "Zerar e arquivar" depois da confirmação e envia o motivo', () => {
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
    expect(screen.getByText(/é\s+arquivado/)).toBeInTheDocument();
    expect(screen.getByText(/ainda tem 12 animais/)).toBeInTheDocument();
    expect(screen.getByText(/\(12 → 0\)/)).toBeInTheDocument();

    const botao = screen.getByRole('button', { name: 'Zerar e arquivar' });
    expect(botao).toBeDisabled();

    fireEvent.click(screen.getByRole('checkbox', { name: 'Zerar a quantidade (12 animais) e arquivar o lote' }));
    expect(botao).toBeEnabled();

    fireEvent.change(screen.getByLabelText('Motivo (opcional)'), { target: { value: 'vendido' } });
    fireEvent.click(botao);

    expect(onConfirm).toHaveBeenCalledWith('vendido', true);
  });

  it('desmarcar a confirmação trava o botão de novo', () => {
    render(
      <DeleteLotDialog lot={{ id: 'l1', name: 'A', animal_count: 1 }} isSubmitting={false} onCancel={vi.fn()} onConfirm={vi.fn()} />,
    );
    const confirmacao = screen.getByRole('checkbox', { name: 'Zerar a quantidade (1 animal) e arquivar o lote' });

    fireEvent.click(confirmacao);
    fireEvent.click(confirmacao);

    expect(screen.getByRole('button', { name: 'Zerar e arquivar' })).toBeDisabled();
  });

  it('quem não pode zerar animais vê o aviso e não consegue confirmar', () => {
    const onConfirm = vi.fn();
    render(
      <DeleteLotDialog
        lot={{ id: 'l1', name: 'A', animal_count: 5 }}
        isSubmitting={false}
        podeZerarAnimais={false}
        onCancel={vi.fn()}
        onConfirm={onConfirm}
      />,
    );

    expect(screen.getByText('Só administrador ou capataz do retiro pode zerar os animais de um lote.')).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Zerar e arquivar' })).toBeDisabled();
  });

  it('lote sem animais: sem confirmação extra, envia sem zerar e permite cancelar', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(
      <DeleteLotDialog lot={{ id: 'l1', name: 'Vazio', animal_count: 0 }} isSubmitting={false} onCancel={onCancel} onConfirm={onConfirm} />,
    );

    expect(screen.queryByText(/ainda tem/)).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Excluir lote' }));
    expect(onConfirm).toHaveBeenCalledWith('', false);

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onCancel).toHaveBeenCalled();
  });

  it('zera o motivo e a confirmação ao trocar de lote', () => {
    const { rerender } = render(
      <DeleteLotDialog lot={{ id: 'l1', name: 'A', animal_count: 3 }} isSubmitting={false} onCancel={vi.fn()} onConfirm={vi.fn()} />,
    );
    fireEvent.change(screen.getByLabelText('Motivo (opcional)'), { target: { value: 'vendido' } });
    fireEvent.click(screen.getByRole('checkbox'));

    rerender(
      <DeleteLotDialog lot={{ id: 'l2', name: 'B', animal_count: 3 }} isSubmitting={false} onCancel={vi.fn()} onConfirm={vi.fn()} />,
    );

    expect(screen.getByLabelText('Motivo (opcional)')).toHaveValue('');
    expect(screen.getByRole('checkbox')).not.toBeChecked();
    expect(screen.getByRole('button', { name: 'Zerar e arquivar' })).toBeDisabled();
  });

  it('trava os botões enquanto exclui ou arquiva', () => {
    const { rerender } = render(
      <DeleteLotDialog lot={{ id: 'l1', name: 'A', animal_count: 0 }} isSubmitting onCancel={vi.fn()} onConfirm={vi.fn()} />,
    );
    expect(screen.getByRole('button', { name: 'Excluindo...' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDisabled();

    rerender(
      <DeleteLotDialog lot={{ id: 'l1', name: 'A', animal_count: 4 }} isSubmitting onCancel={vi.fn()} onConfirm={vi.fn()} />,
    );
    expect(screen.getByRole('button', { name: 'Arquivando...' })).toBeDisabled();
  });
});

describe('ArchivedLotsTab', () => {
  const arquivado = {
    ...lote({ id: 'x', name: 'Bois 2024', arquivado_em: '2026-11-10T13:45:00Z', motivo_arquivamento: 'vendido' }),
    pastures: { name: 'Pasto do Córrego' },
  };
  const arquivadoComAnimais = {
    ...lote({ id: 'y', name: 'Garrotes', arquivado_em: '2026-11-11T09:00:00Z', animais_ao_arquivar: 12 }),
    pastures: { name: 'Pasto da Ponte' },
  };

  it('mostra estado vazio', () => {
    render(<ArchivedLotsTab lots={[]} isAdmin restoringId={null} onRestore={vi.fn()} />);
    expect(screen.getByText('Nenhum lote arquivado.')).toBeInTheDocument();
  });

  it('lista lote, pasto e motivo; admin desarquiva lote sem animais direto', () => {
    const onRestore = vi.fn();
    render(<ArchivedLotsTab lots={[arquivado]} isAdmin restoringId={null} onRestore={onRestore} />);

    expect(screen.getByText('Bois 2024')).toBeInTheDocument();
    expect(screen.getByText('Pasto do Córrego')).toBeInTheDocument();
    expect(screen.getByText('vendido')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Desarquivar/ }));
    expect(onRestore).toHaveBeenCalledWith(arquivado);
  });

  it('mostra os animais zerados e pede confirmação antes de devolvê-los', () => {
    const onRestore = vi.fn();
    render(<ArchivedLotsTab lots={[arquivadoComAnimais]} isAdmin restoringId={null} onRestore={onRestore} />);

    expect(screen.getByRole('cell', { name: '12' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Desarquivar/ }));
    expect(onRestore).not.toHaveBeenCalled();
    expect(screen.getByText('Desarquivar o lote Garrotes?')).toBeInTheDocument();
    expect(screen.getByText(/volta para as listas com 12 animais/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Desarquivar com 12 animais' }));
    expect(onRestore).toHaveBeenCalledWith(arquivadoComAnimais);
  });

  it('cancelar a confirmação não desarquiva', () => {
    const onRestore = vi.fn();
    render(<ArchivedLotsTab lots={[arquivadoComAnimais]} isAdmin restoringId={null} onRestore={onRestore} />);

    fireEvent.click(screen.getByRole('button', { name: /Desarquivar/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(onRestore).not.toHaveBeenCalled();
    expect(screen.queryByText('Desarquivar o lote Garrotes?')).not.toBeInTheDocument();
  });

  it('quem não é admin só vê a lista', () => {
    render(<ArchivedLotsTab lots={[arquivado]} isAdmin={false} restoringId={null} onRestore={vi.fn()} />);
    expect(screen.queryByRole('button', { name: /Desarquivar/ })).not.toBeInTheDocument();
  });
});
