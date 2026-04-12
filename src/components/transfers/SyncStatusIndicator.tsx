import React from 'react';
import { useOfflineSync } from '../../hooks/useOfflineSync';
import { Wifi, WifiOff, RefreshCw } from 'lucide-react';

const SyncStatusIndicator: React.FC = () => {
  const { isOnline, pendingCount, isSyncing, forceSync } = useOfflineSync();

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        padding: '6px 12px',
        borderRadius: '20px',
        background: isOnline
          ? 'var(--success, #2E7D32)'
          : 'var(--error, #C62828)',
        color: 'white',
        fontSize: '12px',
        fontWeight: 600,
        cursor: isOnline && pendingCount > 0 ? 'pointer' : 'default',
      }}
      onClick={() => {
        if (isOnline && pendingCount > 0) {
          forceSync();
        }
      }}
      role="status"
      aria-label={
        isOnline
          ? `Online. ${pendingCount} transferncia(s) pendente(s)`
          : 'Offline. Dados sero sincronizados quando reconectar.'
      }
    >
      {isSyncing ? (
        <RefreshCw size={14} className="spin" />
      ) : isOnline ? (
        <Wifi size={14} />
      ) : (
        <WifiOff size={14} />
      )}
      <span>
        {isOnline ? 'Online' : 'Offline'}
      </span>
      {pendingCount > 0 && (
        <span
          style={{
            background: 'rgba(255,255,255,0.3)',
            borderRadius: '10px',
            padding: '2px 6px',
            fontSize: '11px',
            fontWeight: 700,
          }}
        >
          {pendingCount}
        </span>
      )}
    </div>
  );
};

export default SyncStatusIndicator;
