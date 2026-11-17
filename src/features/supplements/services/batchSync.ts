/**
 * @deprecated Batidas agora vão pela outbox única (`supplementsService.registrarBatida`,
 * executor `batida` em `@/lib/outbox/executores/suplementosConfinamentoReposicao`).
 *
 * A fila `pending_batches_queue` e a lista `batch_conflicts_queue` deixaram de
 * existir: a migração (`@/lib/outbox/migracao/suplementosConfinamentoReposicao`)
 * leva o que houver para a outbox, e as recusas do servidor ficam em
 * "Pendências com problema". Este módulo só sobra para o `App.tsx` antigo; a
 * integração o remove.
 */
import type {
  IngredienteBatida,
  PayloadBatida,
} from '@/lib/outbox/executores/suplementosConfinamentoReposicao';

/** @deprecated Use `IngredienteBatida`. */
export type BatchIngredientData = IngredienteBatida;
/** @deprecated Use `PayloadBatida`. */
export type CreateBatchInput = PayloadBatida;

export const batchSync = {
  /**
   * @deprecated A outbox envia sozinha (online, app visível, a cada 60 s).
   * Não faz nada; mantido para a chamada do `App.tsx`.
   */
  async syncPendingBatches(): Promise<{ synced: number; failed: number }> {
    return { synced: 0, failed: 0 };
  },
};
