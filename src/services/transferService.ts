import { supabase } from '../lib/supabase';
import type { Transferencia, TransferenciaDestino, SyncQueueItem, TransferenciaAprovacao } from '../types';
import { SyncService } from './syncService';
import { checkConnectivity } from '../utils/offline';
import {
  isJaProcessada,
  isResultadoIncerto,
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

/** Quantas transferências o histórico carrega por vez. */
export const TAMANHO_PAGINA_TRANSFERENCIAS = 50;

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
   * O envio pode ou não ter sido aplicado no servidor (rede caiu, timeout, 502/503/504).
   * Nesse caso a transferência vai para a fila com o MESMO id: o servidor é idempotente
   * por `p_transferencia_id` e o reenvio volta como TRANSFERENCIA_JA_PROCESSADA.
   */
  incerto?: boolean;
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
  /** Status da transferência depois da resposta (`falha` quando a aplicação deu errado no servidor). */
  status?: string;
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
    // Resultado incerto (rede caiu, timeout, 502/503/504): guarda na fila com o MESMO id.
    // Se o servidor chegou a aplicar, o reenvio volta como TRANSFERENCIA_JA_PROCESSADA (sucesso).
    // Refazer pelo assistente geraria um id novo e poderia duplicar a transferência.
    if (!resultado.success && resultado.incerto) {
      return this.salvarOffline(transferencia);
    }
    return resultado;
  },

  async executarOnline(
    transferencia: Transferencia
  ): Promise<TransferenciaResult> {
    try {
      const { data, error, status } = await supabase.rpc(
        'executar_transferencia',
        montarParametrosExecucao(transferencia, transferencia.usuario_id)
      );

      if (error) {
        const mensagem = error.message || 'Erro ao executar transferência';
        return {
          success: false,
          error: mensagem,
          code: error.code || undefined,
          incerto: isResultadoIncerto(status, mensagem, error.code),
        };
      }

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
        // Exceção no envio (fetch abortado, timeout etc.): não dá para saber se o servidor aplicou.
        incerto: isResultadoIncerto(0, message),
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

  /**
   * Transferências da fazenda, da mais recente para a mais antiga, em páginas.
   * Filtra por `farm_id` explicitamente (além da RLS). Para a próxima página,
   * passe em `antesDe` o `created_at` do último item recebido.
   */
  async listarTransferencias(opcoes: {
    farmId: string;
    usuarioId?: string;
    limite?: number;
    antesDe?: string;
  }): Promise<Transferencia[]> {
    const { farmId, usuarioId, limite = TAMANHO_PAGINA_TRANSFERENCIAS, antesDe } = opcoes;
    if (!farmId) return [];

    let query = supabase
      .from('transferencias')
      .select(`*`)
      .eq('farm_id', farmId)
      .order('created_at', { ascending: false })
      .limit(limite);

    if (usuarioId) {
      query = query.eq('usuario_id', usuarioId);
    }
    if (antesDe) {
      query = query.lt('created_at', antesDe);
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

  /**
   * Quantas aprovações estão esperando este usuário. Com `farmId`, conta só as
   * transferências daquela fazenda (filtro explícito, além da RLS).
   */
  async contarAprovacoesPendentes(
    profileId: string,
    retiroIds?: string[] | null,
    farmId?: string | null
  ): Promise<number> {
    let query = supabase
      .from('transferencias_aprovacoes')
      .select(
        farmId ? 'id, transferencia:transferencias!inner(farm_id)' : '*',
        { count: 'exact', head: true }
      )
      .eq('status', 'pendente')
      .or(buildPendingApprovalsOrFilter(profileId, retiroIds));
    if (farmId) query = query.eq('transferencia.farm_id', farmId);

    const { count, error } = await query;

    if (error) {
      console.error('Erro ao contar aprovações pendentes:', error);
      return 0;
    }

    return count || 0;
  },

  /** Aprovações pendentes. Com `farmId`, só as transferências daquela fazenda. */
  async listarAprovacoesPendentes(
    profileId: string,
    retiroIds?: string[] | null,
    farmId?: string | null
  ): Promise<TransferenciaAprovacao[]> {
    let query = supabase
      .from('transferencias_aprovacoes')
      .select(
        farmId
          ? `*, transferencia:transferencias!inner(*)`
          : `*, transferencia:transferencias(*)`
      )
      .eq('status', 'pendente')
      .or(buildPendingApprovalsOrFilter(profileId, retiroIds));
    if (farmId) query = query.eq('transferencia.farm_id', farmId);

    const { data, error } = await query.order('created_at', { ascending: false });

    if (error) throw error;

    return (data || []) as unknown as TransferenciaAprovacao[];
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
      status: resp.status,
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
