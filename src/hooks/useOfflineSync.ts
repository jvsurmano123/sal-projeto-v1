import { useState, useEffect, useCallback } from 'react';
import { TransferService } from '../services/transferService';
import { checkConnectivity, onConnectivityChanged } from '../utils/offline';

export interface OfflineSyncState {
  isOnline: boolean;
  pendingCount: number;
  isSyncing: boolean;
  lastSyncResult: { synced: number; failed: number } | null;
}

export function useOfflineSync(): OfflineSyncState & {
  forceSync: () => Promise<void>;
} {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [pendingCount, setPendingCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncResult, setLastSyncResult] = useState<{
    synced: number;
    failed: number;
  } | null>(null);

  const fetchPendingCount = useCallback(async () => {
    const count = await TransferService.getPendingCount();
    setPendingCount(count);
  }, []);

  const fetchOnlineStatus = useCallback(async () => {
    const online = await checkConnectivity();
    setIsOnline(online);
  }, []);

  const forceSync = useCallback(async () => {
    if (isSyncing) return;
    setIsSyncing(true);
    try {
      const result = await TransferService.sincronizarPendentes();
      setLastSyncResult({ synced: result.sucesso, failed: result.falha });
      await fetchPendingCount();
      await fetchOnlineStatus();
    } catch (err) {
      console.error('Erro ao sincronizar:', err);
    } finally {
      setIsSyncing(false);
    }
  }, [isSyncing, fetchPendingCount, fetchOnlineStatus]);

  useEffect(() => {
    fetchPendingCount();
    fetchOnlineStatus();

    const cleanup = onConnectivityChanged(async (online) => {
      setIsOnline(online);
      if (online) {
        await fetchPendingCount();
        // Auto-sync on reconnect
        forceSync();
      }
    });

    const handleSyncQueued = () => fetchPendingCount();
    const handleSyncCompleted = () => fetchPendingCount();
    const handleSyncStatusChange = (e: CustomEvent) => {
      setIsSyncing(e.detail.status === 'syncing');
    };

    window.addEventListener('transfer-sync-queued', handleSyncQueued);
    window.addEventListener('transfer-sync-completed', handleSyncCompleted);
    window.addEventListener(
      'transfer-sync-status-change',
      handleSyncStatusChange as EventListener
    );

    return () => {
      cleanup();
      window.removeEventListener('transfer-sync-queued', handleSyncQueued);
      window.removeEventListener('transfer-sync-completed', handleSyncCompleted);
      window.removeEventListener(
        'transfer-sync-status-change',
        handleSyncStatusChange as EventListener
      );
    };
  }, [fetchPendingCount, fetchOnlineStatus, forceSync]);

  return {
    isOnline,
    pendingCount,
    isSyncing,
    lastSyncResult,
    forceSync,
  };
}
