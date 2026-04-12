import { supabase } from '../lib/supabase';
import type { Transferencia, TransferenciaDestino, SyncQueueItem } from '../types';
import { SyncService } from './syncService';
import { checkConnectivity } from '../utils/offline';

export interface CriarTransferenciaParams {
  pastureOrigemId: string;
  tipo: 'total' | 'parcial';
  quantidadeTotal: number;
  destinos: TransferenciaDestino[];
  usuarioId: string;
  usuarioNome: string;
  farmId: string;
}

export interface TransferenciaResult {
  success: boolean;
  transferencia?: Transferencia;
  offline?: boolean;
  error?: string;
  code?: string;
}

export const TransferService = {
  async criarTransferencia(
    params: CriarTransferenciaParams
  ): Promise<TransferenciaResult> {
    const isOnline = await checkConnectivity();

    const transferencia: Transferencia = {
      id: crypto.randomUUID(),
      pasture_origem_id: params.pastureOrigemId,
      tipo: params.tipo,
      quantidade_total: params.quantidadeTotal,
      destinos: params.destinos,
      usuario_id: params.usuarioId,
      usuario_nome: params.usuarioNome,
      farm_id: params.farmId,
      status: isOnline ? 'pendente' : 'pendente',
      created_at: new Date().toISOString(),
    };

    if (isOnline) {
      return this.executarOnline(transferencia);
    } else {
      return this.salvarOffline(transferencia);
    }
  },

  async executarOnline(
    transferencia: Transferencia
  ): Promise<TransferenciaResult> {
    try {
      const { data, error } = await supabase.rpc('executar_transferencia', {
        p_transferencia_id: transferencia.id,
        p_pasture_origem_id: transferencia.pasture_origem_id,
        p_tipo: transferencia.tipo,
        p_quantidade_total: transferencia.quantidade_total,
        p_destinos: transferencia.destinos as unknown as any[],
        p_usuario_id: transferencia.usuario_id,
        p_usuario_nome: transferencia.usuario_nome,
        p_farm_id: transferencia.farm_id,
      });

      if (error) throw error;

      if (data?.success) {
        return {
          success: true,
          transferencia: {
            ...transferencia,
            status: 'concluida',
            synced_at: new Date().toISOString(),
          },
        };
      } else {
        return {
          success: false,
          error: data?.message || 'Falha na transferência',
          code: data?.code,
        };
      }
    } catch (err: any) {
      return {
        success: false,
        error: err.message || 'Erro ao executar transferência',
      };
    }
  },

  async salvarOffline(
    transferencia: Transferencia
  ): Promise<TransferenciaResult> {
    try {
      const queueItem: SyncQueueItem = {
        id: crypto.randomUUID(),
        tipo: 'transferencia',
        payload: transferencia,
        tentativas: 0,
        max_tentativas: 5,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      await SyncService.adicionarFila(queueItem);

      return {
        success: true,
        transferencia,
        offline: true,
      };
    } catch (err: any) {
      return {
        success: false,
        error: err.message || 'Erro ao salvar offline',
      };
    }
  },

  async sincronizarPendentes(): Promise<{
    processados: number;
    sucesso: number;
    falha: number;
  }> {
    const result = await SyncService.processarFila();
    return {
      processados: result.processados,
      sucesso: result.sucesso,
      falha: result.falha,
    };
  },

  async listarTransferencias(
    usuarioId?: string
  ): Promise<Transferencia[]> {
    let query = supabase
      .from('transferencias')
      .select(`
        *,
        pastures!transferencias_pasture_origem_id_fkey(name)
      `)
      .order('created_at', { ascending: false });

    if (usuarioId) {
      query = query.eq('usuario_id', usuarioId);
    }

    const { data, error } = await query;
    if (error) throw error;

    // Mapear os dados para incluir o nome do pasto de origem
    return (data || []).map((t: any) => ({
      ...t,
      pasto_origem_nome: t.pastures?.name || 'Desconhecido'
    })) as Transferencia[];
  },

  async obterTransferencia(id: string): Promise<Transferencia | null> {
    const { data, error } = await supabase
      .from('transferencias')
      .select('*')
      .eq('id', id)
      .single();
    if (error) throw error;
    return data as Transferencia | null;
  },

  async getPendingCount(): Promise<number> {
    return SyncService.getPendingCount();
  },
};
