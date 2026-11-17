/**
 * Filas offline (SyncEngine) cujas falhas aparecem no Modo Campo.
 * O Modo Campo é onde fica o botão de sincronizar, então é ali que o usuário
 * vê e decide o que fazer com registros que o servidor recusou.
 */
import type { FalhaDeSync, SyncEngineItem, SyncResult } from '@/lib/SyncEngine';
import { distributionSync } from '@/services/DistributionSync';
import { transferSync } from '@/services/TransferSync';
import { mortalitySync } from '@/features/mortality/services/mortalitySync';
import { confinementSync } from '@/features/confinement/services/confinementSync';
import { replacementSync } from '@/features/replacement/services/replacementSync';

/** O pedaço do SyncEngine que a tela de falhas usa. */
export interface EngineComFalhas {
  getFailedItems(): Promise<FalhaDeSync<SyncEngineItem>[]>;
  getFailedCount(): Promise<number>;
  retryFailedItem(id: string): Promise<SyncResult | null>;
  discardFailedItem(id: string): Promise<void>;
}

export interface FilaDeSync {
  id: string;
  rotulo: string;
  engine: EngineComFalhas;
}

export const FILAS_DE_SYNC: readonly FilaDeSync[] = [
  { id: 'abastecimento', rotulo: 'Abastecimento', engine: distributionSync },
  { id: 'transferencia', rotulo: 'Transferência', engine: transferSync },
  { id: 'morte', rotulo: 'Morte', engine: mortalitySync },
  { id: 'confinamento', rotulo: 'Confinamento', engine: confinementSync },
  { id: 'reposicao', rotulo: 'Reposição', engine: replacementSync },
];

/** Soma das falhas de todas as filas. */
export async function contarFalhasDeSync(): Promise<number> {
  const contagens = await Promise.all(FILAS_DE_SYNC.map((f) => f.engine.getFailedCount()));
  return contagens.reduce((total, n) => total + n, 0);
}
