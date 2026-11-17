import { get, update } from 'idb-keyval';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase';
import { SyncEngine } from '@/lib/SyncEngine';
import type { SyncQueueItem } from '@/types';
import {
  CODIGOS_NAO_RETRYAVEIS,
  isCodigoNaoRetryavel,
  isJaProcessada,
  mensagemPadrao,
  montarParametrosExecucao,
  type RespostaExecutarTransferencia,
} from '@/features/transfers/lib/executarTransferenciaRpc';

export interface ProcessarFilaOutput {
  processados: number;
  sucesso: number;
  falha: number;
  erros: { item_id: string; error: string }[];
}

/** Transferência offline que o servidor recusou e saiu da fila sem ser aplicada. */
export interface FalhaSincronizacaoTransferencia {
  id: string;
  transferencia_id: string;
  code?: string;
  message: string;
  falhou_em: string;
  pasture_origem_nome?: string;
  lote_origem_nome?: string | null;
  quantidade_total: number;
  destinos_nomes: string;
  criada_em: string;
}

/** Chave no IndexedDB com as falhas definitivas, para o usuário ver e dispensar. */
export const TRANSFER_FALHAS_KEY = 'transfer_sync_falhas';
/** Evento disparado quando uma transferência offline é recusada em definitivo. */
export const TRANSFER_FALHA_EVENT = 'transfer:sync-falha';
const MAX_FALHAS = 50;

/**
 * Erro de regra de negócio vindo do RPC. A mensagem começa com o código
 * para casar com `nonRetryableErrorPatterns` do SyncEngine.
 */
export class TransferenciaRecusadaError extends Error {
  readonly code: string;
  readonly mensagemUsuario: string;

  constructor(code: string, mensagemUsuario: string) {
    super(`${code}: ${mensagemUsuario}`);
    this.name = 'TransferenciaRecusadaError';
    this.code = code;
    this.mensagemUsuario = mensagemUsuario;
  }
}

const padraoCodigosNaoRetryaveis = new RegExp(`^(${CODIGOS_NAO_RETRYAVEIS.join('|')}):`);

function mensagemDoErro(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (err && typeof err === 'object' && 'message' in err) {
    return String((err as { message: unknown }).message);
  }
  return String(err);
}

/**
 * Sync engine for transfer records.
 * Calls the `executar_transferencia` RPC for each item.
 */
export class TransferSync extends SyncEngine<SyncQueueItem> {
  private static _instance: TransferSync;

  static getInstance(): TransferSync {
    if (!this._instance) {
      this._instance = new TransferSync();
    }
    return this._instance;
  }

  private constructor() {
    super({
      storageKey: 'transfer_sync_queue',
      maxRetries: 5,
      baseRetryMs: 30000,
      maxRetryMs: 3_600_000, // 1h (was broken at 60s in original code)
      maxQueueSize: 100,
      nonRetryableErrorPatterns: [
        padraoCodigosNaoRetryaveis,
        /^4\d\d$/,
        /violates foreign key/,
        /violates not-null/,
        /validation.*fail/i,
        /não permitido/i,
        /já registrado/i,
        /invalid input/i,
      ],
      initialSyncOnLoad: true,
    });
  }

  /**
   * Adds a transfer item to the sync queue.
   */
  async addTransfer(item: SyncQueueItem): Promise<string> {
    return this.addItem(item);
  }

  /**
   * Envia um item da fila. Retorna true quando o servidor aplicou (ou já tinha aplicado),
   * lança erro quando deve tentar de novo, e lança erro não-retryável (registrado para o usuário)
   * quando a transferência foi recusada por regra de negócio.
   */
  protected async syncItem(item: SyncQueueItem): Promise<boolean> {
    try {
      return await this.enviar(item);
    } catch (err) {
      if (this.isNonRetryableError(err)) {
        await this.registrarFalha(item, err);
      }
      throw err;
    }
  }

  private async enviar(item: SyncQueueItem): Promise<boolean> {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) throw new Error('Sem sessão ativa');

    const t = item.payload;
    const { data, error } = await supabase.rpc(
      'executar_transferencia',
      montarParametrosExecucao(t, session.user.id)
    );

    if (error) throw new Error(mensagemDoErro(error) || 'Erro no servidor');

    const resp = data as RespostaExecutarTransferencia | null;

    // Concluída, aguardando aprovação ou reenvio de algo já aplicado: sai da fila.
    if (resp?.success || isJaProcessada(resp)) {
      return true;
    }

    if (isCodigoNaoRetryavel(resp?.code)) {
      throw new TransferenciaRecusadaError(
        resp!.code!,
        resp?.message || mensagemPadrao(resp?.code)
      );
    }

    throw new Error(resp?.message || 'Falha na sincronização');
  }

  // ─── Falhas definitivas (visíveis ao usuário) ───────────────────────────

  private async registrarFalha(item: SyncQueueItem, err: unknown): Promise<void> {
    const t = item.payload;
    const message =
      err instanceof TransferenciaRecusadaError ? err.mensagemUsuario : mensagemDoErro(err);
    const falha: FalhaSincronizacaoTransferencia = {
      id: item.id,
      transferencia_id: t.id,
      code: err instanceof TransferenciaRecusadaError ? err.code : undefined,
      message,
      falhou_em: new Date().toISOString(),
      pasture_origem_nome: t.pasture_origem_nome,
      lote_origem_nome: t.lote_origem_nome ?? null,
      quantidade_total: t.quantidade_total,
      destinos_nomes:
        t.retiro_destino_nome ||
        (t.destinos ?? []).map((d) => d.pasture_destino_nome).join(', '),
      criada_em: t.created_at,
    };

    try {
      await update(TRANSFER_FALHAS_KEY, (val: unknown) => {
        const atual = Array.isArray(val) ? (val as FalhaSincronizacaoTransferencia[]) : [];
        return [falha, ...atual.filter((f) => f.id !== falha.id)].slice(0, MAX_FALHAS);
      });
    } catch (e) {
      console.error('[TransferSync] Não foi possível registrar a falha:', e);
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(TRANSFER_FALHA_EVENT, { detail: falha }));
    }

    const origem = falha.pasture_origem_nome ? ` de ${falha.pasture_origem_nome}` : '';
    toast.error(`Transferência offline${origem} não foi aplicada`, {
      description: message,
      duration: 15000,
    });
  }

  async listarFalhas(): Promise<FalhaSincronizacaoTransferencia[]> {
    try {
      const val = await get<FalhaSincronizacaoTransferencia[]>(TRANSFER_FALHAS_KEY);
      return Array.isArray(val) ? val : [];
    } catch {
      return [];
    }
  }

  async dispensarFalha(id: string): Promise<void> {
    await update(TRANSFER_FALHAS_KEY, (val: unknown) => {
      const atual = Array.isArray(val) ? (val as FalhaSincronizacaoTransferencia[]) : [];
      return atual.filter((f) => f.id !== id);
    });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(TRANSFER_FALHA_EVENT, { detail: { id } }));
    }
  }

  // ─── Legacy API for backward compat ─────────────────────────────────────

  async listarPendentes(): Promise<SyncQueueItem[]> {
    return this.getQueue();
  }

  async removerDaFila(id: string): Promise<void> {
    return this.removeItem(id);
  }

  async processarFila(): Promise<ProcessarFilaOutput> {
    const result = await this.processQueue();
    return {
      processados: result.synced + result.failed,
      sucesso: result.synced,
      falha: result.failed,
      erros: [],
    };
  }
}

// Singleton export
export const transferSync = TransferSync.getInstance();
