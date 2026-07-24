/**
 * Proxy module — delegates to the unified DistributionSync engine.
 * Kept for backward compatibility. All new code should import from
 * '@/services/DistributionSync' directly.
 */
import { distributionSync } from '@/services/DistributionSync';
import type { PendingDistribution } from '@/services/DistributionSync';

export type { PendingDistribution };

export const PENDING_QUEUE_KEY = 'pending_distributions_queue';
export const MAX_RETRIES = 5;
export const BASE_RETRY_DELAY_MS = 30000;
export const MAX_QUEUE_SIZE = 200;

export function validatePendingDistribution(data: Omit<PendingDistribution, 'id'>): string | null {
  return distributionSync.validate(data);
}

export async function addPendingDistribution(data: Omit<PendingDistribution, 'id' | 'retryCount' | 'lastAttempt' | 'syncError' | 'createdAt'>): Promise<string | null> {
  return distributionSync.addDistribution(data);
}

export async function getPendingDistributions(): Promise<PendingDistribution[]> {
  return distributionSync.getQueue();
}

export async function getPendingCount(): Promise<number> {
  return distributionSync.getPendingCount();
}

export async function clearPendingDistributions(): Promise<void> {
  return distributionSync.clearQueue();
}

export async function removePendingDistribution(id: string): Promise<void> {
  return distributionSync.removeItem(id);
}

export async function syncPendingData(): Promise<{ synced: number; failed: number; total: number }> {
  return distributionSync.processQueue();
}

export async function forceSyncPendingData(): Promise<{ synced: number; failed: number; total: number }> {
  return distributionSync.forceSyncAll();
}

export async function getQueueStatus(): Promise<{
  total: number;
  ready: number;
  inBackoff: number;
  maxRetriesExceeded: number;
  oldestItem: PendingDistribution | null;
}> {
  const status = await distributionSync.getQueueStatus();
  const queue = await distributionSync.getQueue();
  return {
    total: status.total,
    ready: status.ready,
    inBackoff: status.inBackoff,
    maxRetriesExceeded: status.maxRetriesExceeded,
    oldestItem: status.oldestItem
      ? queue.find((i) => i.id === status.oldestItem!.id) || null
      : null,
  };
}

export function setupOfflineSyncListeners() {
  // Legacy: no-op. Global listeners are set up via SyncEngine.setupGlobalListeners()
  // in App.tsx. Kept for backward compat.
}
