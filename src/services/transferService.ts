import { supabase } from '../lib/supabase';
import type { Transferencia, TransferenciaDestino, SyncQueueItem, TransferenciaAprovacao } from '../types';
import { SyncService } from './syncService';
import { checkConnectivity } from '../utils/offline';
import {
  isErroDeRede,
  isJaProcessada,
  mensagemPadrao,
  montarDestinosPayload,
  montarParametrosExecucao,
  statusDoResultado,
  type RespostaExecutarTransferencia,
  type StatusResultadoTransferencia,
} from '../features/transfers/lib/executarTransferenciaRpc';

/** Inclui aprovações onde o usuário é o capataz_id OU é capataz do retiro destino (retiro_capatazes). */
function buildPendingApprovalsOrFilter(
  profileId: string,
  retiroIds?: string[] | null
): string {
  const ids = retiroIds?.filter(Boolean) ?? [];
  if (ids.length > 0) {
    return `capataz_id.eq.${profileId},retiro_destino_id.in.(${ids.join(',')})`;
  }
  return `capataz_id.eq.${profileId}`;
}

export interface CriarTransferenciaParams {
  pastureOrigemId: string;
  tipo: 'total' | 'parcial';
  quantidadeTotal: number;
  destinos: TransferenciaDestino[];
  usuarioId: string;
  usuarioNome: string;
  farmId: string;
  retiroOrigemNome?: string;
  pastureOrigemNome?: string;
  retiroDestinoId?: string;
  retiroDestinoNome?: string;
  /** `lote_id` do pasto de origem, vindo de `listar_pastures_disponiveis`. */
  loteOrigemId?: string | null;
  /** Nome do lote de origem (para histórico local e telas). */
  loteOrigemNome?: string | null;
}

export interface TransferenciaResult {
  success: boolean;
  transferencia?: Transferencia;
  offline?: boolean;
  error?: string;
  code?: string;
  /**
   * Situação real quando `success` é true e não é offline.
   * `aguardando_aprovacao`: foi para os capatazes do retiro de destino; os animais ainda não foram movidos.
   */
  status?: StatusResultadoTransferencia;
}

export interface RespostaAprovacao {
  success: boolean;
  message: string;
  code?: string;
  error?: string;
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
      retiro_origem_nome: params.retiroOrigemNome,
      pasture_origem_nome: params.pastureOrigemNome,
      retiro_destino_id: params.retiroDestinoId,
      retiro_destino_nome: params.retiroDestinoNome,
      lote_origem_id: params.loteOrigemId ?? null,
      lote_origem_nome: params.loteOrigemNome ?? null,
      status: 'pendente',
      created_at: new Date().toISOString(),
    };

    if (!isOnline) {
      return this.salvarOffline(transferencia);
    }

    const resultado = await this.executarOnline(transferencia);
    // Caiu a conexão no meio do envio: guarda na fila com o MESMO id.
    // Se o servidor chegou a aplicar, o reenvio volta como TRANSFERENCIA_JA_PROCESSADA (sucesso).
    if (!resultado.success && !resultado.code && isErroDeRede(resultado.error)) {
      return this.salvarOffline(transferencia);
    }
    return resultado;
  },

  async executarOnline(
    transferencia: Transferencia
  ): Promise<TransferenciaResult> {
    try {
      const { data, error } = await supabase.rpc(
        'executar_transferencia',
        montarParametrosExecucao(transferencia, transferencia.usuario_id)
      );

      if (error) throw error;

      const resp = data as RespostaExecutarTransferencia | null;

      if (resp?.success || isJaProcessada(resp)) {
        const status = statusDoResultado(resp!);
        return {
          success: true,
          code: resp!.code,
          status,
          transferencia: {
            ...transferencia,
            lote_origem_id: resp!.lote_origem_id ?? transferencia.lote_origem_id,
            status,
            synced_at: new Date().toISOString(),
          },
        };
      }

      return {
        success: false,
        error: resp?.message || mensagemPadrao(resp?.code),
        code: resp?.code,
      };
    } catch (err: unknown) {
      const message =
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message: unknown }).message)
          : '';
      return {
        success: false,
        error: message || 'Erro ao executar transferência',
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
    } catch (err: unknown) {
      return {
        success: false,
        error: err instanceof Error && err.message ? err.message : 'Erro ao salvar offline',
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
      .select(`*`)
      .order('created_at', { ascending: false });

    if (usuarioId) {
      query = query.eq('usuario_id', usuarioId);
    }

    const { data, error } = await query;
    if (error) throw error;

    return (data || []) as Transferencia[];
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

  async excluirTransferencia(id: string): Promise<void> {
    const { error } = await supabase
      .from('transferencias')
      .delete()
      .eq('id', id);

    if (error) throw error;
  },

  /**
   * Desfaz os efeitos da transferência nos lotes (apenas admin; validado no servidor).
   */
  async desfazerTransferencia(id: string): Promise<{
    success: boolean;
    message?: string;
    code?: string;
  }> {
    const { data, error } = await supabase.rpc('reverter_transferencia', {
      p_transferencia_id: id,
    });
    if (error) throw error;
    return (data || {}) as {
      success: boolean;
      message?: string;
      code?: string;
    };
  },

  async getPendingCount(): Promise<number> {
    return SyncService.getPendingCount();
  },

  async contarAprovacoesPendentes(
    profileId: string,
    retiroIds?: string[] | null
  ): Promise<number> {
    const { count, error } = await supabase
      .from('transferencias_aprovacoes')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'pendente')
      .or(buildPendingApprovalsOrFilter(profileId, retiroIds));

    if (error) {
      console.error('Erro ao contar aprovações pendentes:', error);
      return 0;
    }

    return count || 0;
  },

  async listarAprovacoesPendentes(
    profileId: string,
    retiroIds?: string[] | null
  ): Promise<TransferenciaAprovacao[]> {
    const { data, error } = await supabase
      .from('transferencias_aprovacoes')
      .select(`
        *,
        transferencia:transferencias(*)
      `)
      .eq('status', 'pendente')
      .or(buildPendingApprovalsOrFilter(profileId, retiroIds))
      .order('created_at', { ascending: false });

    if (error) throw error;
    
    return (data || []) as TransferenciaAprovacao[];
  },

  async responderAprovacao(
    aprovacaoId: string,
    status: 'aprovada' | 'rejeitada',
    motivo: string,
    usuarioId: string,
    destinosAlocados?: TransferenciaDestino[]
  ): Promise<RespostaAprovacao> {
    const { data, error } = await supabase.rpc('responder_aprovacao_transferencia', {
      p_aprovacao_id: aprovacaoId,
      p_status: status,
      p_motivo: motivo,
      p_respondido_por: usuarioId,
      p_destinos_alocados: destinosAlocados ? montarDestinosPayload(destinosAlocados) : null,
    });

    if (error) throw error;
    const resp = (data || {}) as Partial<RespostaAprovacao>;
    return {
      success: !!resp.success,
      code: resp.code,
      message: resp.message || (resp.success ? '' : mensagemPadrao(resp.code)),
    };
  },

  subscribeApprovals(
    profileId: string,
    retiroIds: string[] | undefined,
    callback: () => void
  ) {
    const channelId = `approvals_${profileId}_${Math.random().toString(36).substring(7)}`;
    const channel = supabase.channel(channelId);
    const handler = () => callback();

    channel.on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'transferencias_aprovacoes',
        filter: `capataz_id=eq.${profileId}`,
      },
      handler
    );

    for (const rid of retiroIds ?? []) {
      if (!rid) continue;
      channel.on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'transferencias_aprovacoes',
          filter: `retiro_destino_id=eq.${rid}`,
        },
        handler
      );
    }

    channel.subscribe();
    return channel;
  }
};
