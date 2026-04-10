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

  return (
    <div 
      className={`sync-status-container ${isCollapsed ? 'collapsed' : ''}`}
      style={{
        padding: isCollapsed ? '8px 0' : '12px',
        background: status === 'syncing' ? 'rgba(118, 171, 61, 0.05)' : 'rgba(255, 171, 0, 0.05)',
        border: `1px solid ${status === 'syncing' ? 'rgba(118, 171, 61, 0.2)' : 'rgba(255, 171, 0, 0.2)'}`,
        borderRadius: '12px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: isCollapsed ? 'center' : 'stretch',
        gap: '4px',
        marginTop: '12px',
        transition: 'all 0.3s ease',
        cursor: 'default'
      }}
    >
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: isCollapsed ? 'center' : 'space-between',
        gap: '8px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {status === 'syncing' ? (
            <RefreshCw size={14} className="spin" color="var(--primary-neon)" />
          ) : showSuccess ? (
            <CheckCircle2 size={14} color="var(--primary-neon)" />
          ) : !isOnline ? (
            <WifiOff size={14} color="var(--accent-brown)" />
          ) : (
            <Clock size={14} color="var(--accent-brown)" />
          )}
          
          {!isCollapsed && (
            <span style={{ 
              fontSize: '0.7rem', 
              fontWeight: 800, 
              color: status === 'syncing' || showSuccess ? 'var(--primary-neon)' : 'var(--accent-brown)',
              textTransform: 'uppercase',
              letterSpacing: '0.05em'
            }}>
              {status === 'syncing' ? 'Sincronizando' : 
               showSuccess ? 'Sincronizado' : 
               !isOnline ? 'Aguardando Rede' : 'Pendente'}
            </span>
          )}
        </div>
        
        {!isCollapsed && pendingCount > 0 && (
          <span style={{ 
            fontSize: '0.65rem', 
            fontWeight: 900, 
            background: 'rgba(0,0,0,0.05)', 
            padding: '2px 6px', 
            borderRadius: '4px',
            color: 'var(--primary-dark)'
          }}>
            {pendingCount}
          </span>
        )}
      </div>
      
      {!isCollapsed && (
        <p style={{ 
          fontSize: '0.6rem', 
          color: 'var(--support-green-light)', 
          margin: 0,
          fontWeight: 600
        }}>
          {status === 'syncing' ? 'Enviando dados para nuvem...' : 
           showSuccess ? 'Tudo atualizado!' :
           !isOnline ? 'Dados salvos localmente.' :
           'Tentando reconectar...'}
        </p>
      )}
    </div>
  );
};

export default SyncStatus;
