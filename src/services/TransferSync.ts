import { toast } from 'sonner';
import { supabase } from '@/lib/supabase';
import { SyncEngine, type FalhaDeSync } from '@/lib/SyncEngine';
import type { SyncQueueItem } from '@/types';
import {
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

/** Evento disparado quando a lista de transferências recusadas muda. */
export const TRANSFER_FALHA_EVENT = 'transfer:sync-falha';

/**
 * Prefixo do `code` das recusas do servidor. O SyncEngine lê o `code` do erro e o
 * compara com `nonRetryableErrorPatterns`; o prefixo separa a recusa de regra de
 * negócio dos códigos do Postgres/PostgREST (ex.: XX000, PGRST116), que podem ser temporários.
 */
const PREFIXO_RECUSA = 'RECUSA:';

/**
 * Erro de regra de negócio vindo do RPC. A mensagem é só o texto em pt-BR (é ela
 * que aparece na lista de falhas do Modo Campo); o código do servidor fica em
 * `codigoServidor` e, com prefixo, em `code` (vai para `FalhaDeSync.codigo`).
 */
export class TransferenciaRecusadaError extends Error {
  readonly code: string;
  readonly codigoServidor: string;
  readonly mensagemUsuario: string;

  constructor(codigoServidor: string, mensagemUsuario: string) {
    super(mensagemUsuario);
    this.name = 'TransferenciaRecusadaError';
    this.code = `${PREFIXO_RECUSA}${codigoServidor}`;
    this.codigoServidor = codigoServidor;
    this.mensagemUsuario = mensagemUsuario;
  }
}

/**
 * Qualquer recusa com código do servidor (ex.: QUANTIDADE_INSUFICIENTE, NAO_ENCONTRADO,
 * SEM_APROVADOR) é definitiva: repetir não muda o resultado. A única exceção é
 * NAO_AUTENTICADO, tratada como falta de sessão (não conta tentativa).
 */
const padraoRecusaDoServidor = /^RECUSA:[A-Z][A-Z0-9_]+$/;

/** Falhas gravadas por versões antigas: `erroOriginal` = "CODIGO: texto". */
const padraoRecusaLegada = /^([A-Z][A-Z0-9_]+): ([\s\S]*)$/;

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
        padraoRecusaDoServidor,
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
    // Recusas de regra de negócio lançam TransferenciaRecusadaError (não-retryável):
    // o SyncEngine move o item para a fila de falhas e chama avisarFalha/onPermanentFailure.
    return this.enviar(item);
  }

  private async enviar(item: SyncQueueItem): Promise<boolean> {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) throw new Error('Sem sessão ativa');

    const t = item.payload;
    const { data, error, status } = await supabase.rpc(
      'executar_transferencia',
      montarParametrosExecucao(t, session.user.id)
    );

    if (error) {
      // Mantém status HTTP e código do PostgREST para o SyncEngine classificar
      // (ex.: 502/503/504 = temporário; 401 = sem sessão; 42501 = sem permissão).
      throw Object.assign(new Error(mensagemDoErro(error) || 'Erro no servidor'), {
        status: status || undefined,
        code: (error as { code?: string }).code || undefined,
      });
    }

    const resp = data as RespostaExecutarTransferencia | null;

    // Concluída, aguardando aprovação ou reenvio de algo já aplicado: sai da fila.
    if (resp?.success || isJaProcessada(resp)) {
      return true;
    }

    if (resp?.code === 'NAO_AUTENTICADO') {
      throw new Error('Sem sessão ativa');
    }

    if (resp?.code) {
      throw new TransferenciaRecusadaError(
        resp.code,
        resp?.message || mensagemPadrao(resp.code)
      );
    }

    throw new Error(resp?.message || 'Falha na sincronização');
  }

  // ─── Falhas definitivas (visíveis ao usuário) ───────────────────────────
  // Ficam na fila de falhas do SyncEngine (a mesma usada pelo Modo Campo);
  // aqui só adaptamos o formato e o texto para a tela de transferências.

  private paraFalhaTransferencia(f: FalhaDeSync<SyncQueueItem>): FalhaSincronizacaoTransferencia {
    const t = f.item.payload;
    // O código fica em campo separado; o texto mostrado ao usuário não leva o código.
    const legada = padraoRecusaLegada.exec(f.erroOriginal);
    const code = f.codigo?.startsWith(PREFIXO_RECUSA)
      ? f.codigo.slice(PREFIXO_RECUSA.length)
      : legada
        ? legada[1]
        : f.codigo;
    return {
      id: f.item.id,
      transferencia_id: t.id,
      code,
      message: legada ? legada[2] : f.motivo,
      falhou_em: f.falhouEm,
      pasture_origem_nome: t.pasture_origem_nome,
      lote_origem_nome: t.lote_origem_nome ?? null,
      quantidade_total: t.quantidade_total,
      destinos_nomes:
        t.retiro_destino_nome ||
        (t.destinos ?? []).map((d) => d.pasture_destino_nome).join(', '),
      criada_em: t.created_at,
    };
  }

  protected avisarFalha(f: FalhaDeSync<SyncQueueItem>): void {
    const falha = this.paraFalhaTransferencia(f);
    const origem = falha.pasture_origem_nome ? ` de ${falha.pasture_origem_nome}` : '';
    try {
      toast.error(`Transferência offline${origem} não foi aplicada`, {
        id: `sync-falha-${falha.id}`,
        description: falha.message,
        duration: 15000,
      });
    } catch {
      /* sem UI (testes/SW) */
    }
  }

  protected async onPermanentFailure(f: FalhaDeSync<SyncQueueItem>): Promise<void> {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(TRANSFER_FALHA_EVENT, { detail: this.paraFalhaTransferencia(f) })
      );
    }
  }

  async listarFalhas(): Promise<FalhaSincronizacaoTransferencia[]> {
    const falhas = await this.getFailedItems();
    return falhas.map((f) => this.paraFalhaTransferencia(f));
  }

  async dispensarFalha(id: string): Promise<void> {
    await this.discardFailedItem(id);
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
