import React, { useState, useEffect } from 'react';
import { RefreshCw, CheckCircle2, Clock, WifiOff } from 'lucide-react';
import { distributionSync } from '../services/DistributionSync';

const SyncStatus: React.FC<{ isCollapsed?: boolean }> = ({ isCollapsed }) => {
  const [status, setStatus] = useState<'idle' | 'syncing' | 'backoff'>('idle');
  const [pendingCount, setPendingCount] = useState(0);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [showSuccess, setShowSuccess] = useState(false);

  useEffect(() => {
    const updatePending = async () => {
      const count = await distributionSync.getPendingCount();
      setPendingCount(count);
    };

    const handleStatusChange = (e: any) => {
      const newStatus = e.detail?.status;
      if (newStatus) {
        setStatus(newStatus);
        if (newStatus === 'idle' && status === 'syncing') {
          setShowSuccess(true);
          setTimeout(() => setShowSuccess(false), 3000);
        }
      }
      updatePending();
    };

    const handleSyncCompleted = () => {
      updatePending();
    };

    const handleConnectivity = () => {
      setIsOnline(navigator.onLine);
      updatePending();
    };

    updatePending();
    window.addEventListener('sync-status-change', handleStatusChange);
    window.addEventListener('sync-completed', handleSyncCompleted);
    window.addEventListener('online', handleConnectivity);
    window.addEventListener('offline', handleConnectivity);

    return () => {
      window.removeEventListener('sync-status-change', handleStatusChange);
      window.removeEventListener('sync-completed', handleSyncCompleted);
      window.removeEventListener('online', handleConnectivity);
      window.removeEventListener('offline', handleConnectivity);
    };
  }, [status]);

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
