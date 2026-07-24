import React, { useState, useEffect, useRef } from 'react';
import { RefreshCw, CheckCircle2, Clock, WifiOff } from 'lucide-react';
import { distributionSync } from '../services/DistributionSync';
import { mortalitySync } from '../features/mortality/services/mortalitySync';
import { confinementSync } from '../features/confinement/services/confinementSync';
import { transferSync } from '../services/TransferSync';
import { batchSync } from '../features/supplements/services/batchSync';
import { SYNC_EVENTS } from '@/lib/SyncEngine';

const engines = [distributionSync, mortalitySync, confinementSync, transferSync] as const;

const SyncStatus: React.FC<{ isCollapsed?: boolean }> = ({ isCollapsed }) => {
  const [status, setStatus] = useState<'idle' | 'syncing' | 'backoff'>('idle');
  const [pendingCount, setPendingCount] = useState(0);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [showSuccess, setShowSuccess] = useState(false);
  const syncingCountRef = useRef(0);

  const updateAllPending = async () => {
    const counts = await Promise.all([
      ...engines.map((e) => e.getPendingCount()),
      batchSync.getPendingCount(),
    ]);
    const total = counts.reduce((sum, c) => sum + c, 0);
    setPendingCount(total);
  };

  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const handleStatusChange = (e: any) => {
      const newStatus = e.detail?.status as 'idle' | 'syncing' | 'backoff' | undefined;
      if (!newStatus) return;

      if (newStatus === 'syncing') {
        syncingCountRef.current++;
        setStatus('syncing');
      } else {
        syncingCountRef.current = Math.max(0, syncingCountRef.current - 1);
        if (syncingCountRef.current === 0) {
          setShowSuccess(true);
          setTimeout(() => setShowSuccess(false), 3000);
          setStatus(newStatus);
        }
      }
      updateAllPending();
    };

    const handleSyncEvent = () => {
      updateAllPending();
    };

    const handleConnectivity = () => {
      setIsOnline(navigator.onLine);
      updateAllPending();
    };

    // Initial fetch — deferred to avoid cascading renders in the effect body
    queueMicrotask(updateAllPending);

    // SyncEngine events (distributionSync, mortalitySync, confinementSync, transferSync)
    for (const event of [SYNC_EVENTS.QUEUED, SYNC_EVENTS.COMPLETED]) {
      window.addEventListener(event, handleSyncEvent);
    }
    window.addEventListener(SYNC_EVENTS.STATUS_CHANGE, handleStatusChange);

    // batchSync custom events
    window.addEventListener('batch:queued', handleSyncEvent);
    window.addEventListener('batch:sync-completed', handleSyncEvent);

    // Connectivity
    window.addEventListener('online', handleConnectivity);
    window.addEventListener('offline', handleConnectivity);

    return () => {
      for (const event of [SYNC_EVENTS.QUEUED, SYNC_EVENTS.COMPLETED]) {
        window.removeEventListener(event, handleSyncEvent);
      }
      window.removeEventListener(SYNC_EVENTS.STATUS_CHANGE, handleStatusChange);
      window.removeEventListener('batch:queued', handleSyncEvent);
      window.removeEventListener('batch:sync-completed', handleSyncEvent);
      window.removeEventListener('online', handleConnectivity);
      window.removeEventListener('offline', handleConnectivity);
    };
  }, []);

  if (pendingCount === 0 && !showSuccess) return null;

  const isSyncing = status === 'syncing';
  const isSuccess = showSuccess;
  const stateColor = isSyncing || isSuccess ? 'text-signal' : 'text-signal';
  const borderColor = isSyncing ? 'border-signal/20' : 'border';
  const bgColor = isSyncing ? 'bg-signal/5' : 'bg-muted/5';

  return (
    <div
      className={`flex flex-col gap-1 mx-2 rounded-xl border transition-all duration-300 cursor-default ${
        isCollapsed ? 'items-center p-1.5' : 'p-3'
      } ${borderColor} ${bgColor}`}
    >
      <div
        className={`flex items-center gap-2 ${
          isCollapsed ? 'justify-center' : 'justify-between'
        }`}
      >
        <div className="flex items-center gap-2">
          {isSyncing ? (
            <RefreshCw size={14} className="animate-spin text-signal" />
          ) : isSuccess ? (
            <CheckCircle2 size={14} className="text-signal" />
          ) : !isOnline ? (
            <WifiOff size={14} className="text-signal" />
          ) : (
            <Clock size={14} className="text-signal" />
          )}

          {!isCollapsed && (
            <span
              className={`text-[0.7rem] font-extrabold uppercase tracking-wider ${stateColor}`}
            >
              {isSyncing
                ? 'Sincronizando'
                : isSuccess
                ? 'Sincronizado'
                : !isOnline
                ? 'Aguardando Rede'
                : 'Pendente'}
            </span>
          )}
        </div>

        {!isCollapsed && pendingCount > 0 && (
          <span className="text-[0.65rem] font-black bg-sidebar-accent px-1.5 py-0.5 rounded text-sidebar-accent-foreground">
            {pendingCount}
          </span>
        )}
      </div>

      {!isCollapsed && (
        <p className="text-[0.6rem] font-semibold text-muted-foreground m-0">
          {isSyncing
            ? 'Enviando dados para nuvem...'
            : isSuccess
            ? 'Tudo atualizado!'
            : !isOnline
            ? 'Dados salvos localmente.'
            : 'Tentando reconectar...'}
        </p>
      )}
    </div>
  );
};

export default SyncStatus;
