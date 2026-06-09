import React, { useState, useEffect } from 'react';
import { RefreshCw, CheckCircle2, Clock, WifiOff } from 'lucide-react';
import { getPendingCount } from '../lib/offlineSync';

const SyncStatus: React.FC<{ isCollapsed?: boolean }> = ({ isCollapsed }) => {
  const [status, setStatus] = useState<'idle' | 'syncing' | 'backoff'>('idle');
  const [pendingCount, setPendingCount] = useState(0);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [showSuccess, setShowSuccess] = useState(false);

  useEffect(() => {
    const updatePending = async () => {
      const count = await getPendingCount();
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
  const stateColor = isSyncing || isSuccess ? 'text-green-400' : 'text-amber-400';
  const borderColor = isSyncing ? 'border-green-500/20' : 'border-amber-500/20';
  const bgColor = isSyncing ? 'bg-green-500/5' : 'bg-amber-500/5';

  return (
    <div
      className={`flex flex-col gap-1 mt-3 rounded-xl border p-3 transition-all duration-300 cursor-default ${
        isCollapsed ? 'items-center px-0' : ''
      } ${borderColor} ${bgColor}`}
    >
      <div
        className={`flex items-center gap-2 ${
          isCollapsed ? 'justify-center' : 'justify-between'
        }`}
      >
        <div className="flex items-center gap-2">
          {isSyncing ? (
            <RefreshCw size={14} className="animate-spin text-green-400" />
          ) : isSuccess ? (
            <CheckCircle2 size={14} className="text-green-400" />
          ) : !isOnline ? (
            <WifiOff size={14} className="text-amber-400" />
          ) : (
            <Clock size={14} className="text-amber-400" />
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
          <span className="text-[0.65rem] font-black bg-black/5 px-1.5 py-0.5 rounded text-[var(--primary-dark)]">
            {pendingCount}
          </span>
        )}
      </div>

      {!isCollapsed && (
        <p className="text-[0.6rem] font-semibold text-[var(--support-green-light)] m-0">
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
