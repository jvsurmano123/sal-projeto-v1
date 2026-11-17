import { supabase } from '../lib/supabase';
import type { Transferencia, TransferenciaDestino, TransferenciaAprovacao } from '../types';
import { checkConnectivity } from '../utils/offline';
import {
  descartar,
  enfileirar,
  listarPendencias,
  processarAgora,
  type ItemOutboxVisivel,
} from '../lib/outbox';
import { resultadoDaTransferencia } from '../lib/outbox/executores/campoETransferencia';
import { mensagemDeErroAoSalvar } from '../lib/outbox/mensagensAoSalvar';
import {
  mensagemPadrao,
  montarDestinosPayload,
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

/** Quanto tempo o assistente espera um envio que já começou (estado `enviando`). */
const ESPERA_MAXIMA_ENVIO_MS = 8000;
const INTERVALO_CONSULTA_ENVIO_MS = 250;

const esperar = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

async function itemDaOutbox(id: string): Promise<ItemOutboxVisivel | undefined> {
  return (await listarPendencias()).find((i) => i.id === id);
}

/**
 * Situação de uma transferência que já saiu da outbox. Primeiro a resposta da
 * RPC guardada pelo executor (se o envio foi nesta aba); senão, o registro no
 * servidor; em último caso, a regra do assistente (outro retiro = aprovação).
 */
async function statusDaTransferenciaEnviada(t: Transferencia): Promise<StatusResultadoTransferencia> {
  const local = resultadoDaTransferencia(t.id);
  if (local) return local;
  try {
    const { data, error } = await supabase
      .from('transferencias')
      .select('status')
      .eq('id', t.id)
      .maybeSingle();
    const status = (data as { status?: string } | null)?.status;
    if (!error && status) {
      return status === 'aguardando_aprovacao' || status === 'parcialmente_aprovada'
        ? 'aguardando_aprovacao'
        : 'concluida';
    }
  } catch {
    /* cai na regra abaixo */
  }
  return t.retiro_destino_id ? 'aguardando_aprovacao' : 'concluida';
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
   * A transferência continua na outbox com o MESMO id: o servidor é idempotente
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
  /**
   * Cria a transferência SEMPRE pela outbox (mesmo online): ela grava no
   * aparelho e envia na hora. O id da transferência é o id do item (chave de
   * idempotência, `p_transferencia_id`).
   *
   * Online, espera o primeiro envio para mostrar o resultado real:
   * - subiu → `concluida` ou `aguardando_aprovacao`;
   * - recusada pelo servidor → erro com a mensagem; o item é descartado da
   *   outbox porque o usuário já viu a recusa e vai refazer no assistente;
   * - não deu para enviar agora (rede caiu, 5xx, fila na frente, sem sessão)
   *   → `offline`: continua guardada e sobe sozinha depois.
   */
  async criarTransferencia(
    params: CriarTransferenciaParams
  ): Promise<TransferenciaResult> {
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

    try {
      await enfileirar('transferencia', transferencia, {
        id: transferencia.id,
        usuarioId: params.usuarioId || undefined,
        farmId: params.farmId || undefined,
      });
    } catch (err: unknown) {
      // Outbox cheia / sem espaço: NADA foi salvo e o usuário precisa saber.
      return { success: false, error: mensagemDeErroAoSalvar(err) };
    }

    const guardada: TransferenciaResult = { success: true, transferencia, offline: true };
    if (!(await checkConnectivity())) return guardada;

    try {
      return await this.acompanharEnvio(transferencia);
    } catch (err) {
      console.error('[Transferência] Erro ao acompanhar o envio:', err);
      // Está guardada na outbox; sobe sozinha depois.
      return guardada;
    }
  },

  /** Dispara o envio e devolve o resultado do item na outbox (ver `criarTransferencia`). */
  async acompanharEnvio(transferencia: Transferencia): Promise<TransferenciaResult> {
    await processarAgora();
    const limite = Date.now() + ESPERA_MAXIMA_ENVIO_MS;
    let item = await itemDaOutbox(transferencia.id);
    // Outro disparo (o do próprio `enfileirar`) pode estar enviando: espera um pouco.
    while (item?.estado === 'enviando' && Date.now() < limite) {
      await esperar(INTERVALO_CONSULTA_ENVIO_MS);
      item = await itemDaOutbox(transferencia.id);
    }

    if (!item) {
      const status = await statusDaTransferenciaEnviada(transferencia);
      return {
        success: true,
        status,
        transferencia: { ...transferencia, status, synced_at: new Date().toISOString() },
      };
    }

    if (item.estado === 'falhou') {
      const erro = item.erro;
      await descartar(transferencia.id);
      return {
        success: false,
        error: erro?.mensagem || mensagemPadrao(erro?.codigo),
        code: erro?.codigo,
      };
    }

    // Ainda na outbox (rede caiu no meio, 5xx, sem sessão, fila na frente).
    return {
      success: true,
      transferencia,
      offline: true,
      incerto: !!item.erro,
    };
  },

  /** Envia agora as pendências da outbox (todos os tipos, em ordem). */
  async sincronizarPendentes(): Promise<{
    processados: number;
    sucesso: number;
    falha: number;
  }> {
    const antes = await listarPendencias();
    const aguardando = antes.filter((i) => i.estado !== 'falhou');
    await processarAgora();
    const depois = new Map((await listarPendencias()).map((i) => [i.id, i]));
    let sucesso = 0;
    let falha = 0;
    for (const i of aguardando) {
      const agora = depois.get(i.id);
      if (!agora) sucesso++;
      else if (agora.estado === 'falhou') falha++;
    }
    return { processados: sucesso + falha, sucesso, falha };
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

  /** Transferências ainda na outbox (tentando subir ou recusadas). */
  async getPendingCount(): Promise<number> {
    return (await listarPendencias()).filter((i) => i.tipo === 'transferencia').length;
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
