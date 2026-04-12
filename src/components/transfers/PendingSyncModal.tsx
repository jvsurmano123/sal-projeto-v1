import React, { useEffect, useState } from 'react';
import type { SyncQueueItem } from '../../types';
import { SyncService } from '../../services/syncService';
import { X, WifiOff, Clock } from 'lucide-react';
import { useOfflineSync } from '../../hooks/useOfflineSync';

interface PendingSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const PendingSyncModal: React.FC<PendingSyncModalProps> = ({ isOpen, onClose }) => {
  const [pendingItems, setPendingItems] = useState<SyncQueueItem[]>([]);
  const { isOnline, forceSync } = useOfflineSync();

  useEffect(() => {
    if (isOpen) {
      loadPendingItems();
    }
  }, [isOpen]);

  useEffect(() => {
    const handleSyncQueued = () => loadPendingItems();
    const handleSyncCompleted = () => loadPendingItems();
    window.addEventListener('transfer-sync-queued', handleSyncQueued);
    window.addEventListener('transfer-sync-completed', handleSyncCompleted);
    return () => {
      window.removeEventListener('transfer-sync-queued', handleSyncQueued);
      window.removeEventListener('transfer-sync-completed', handleSyncCompleted);
    };
  }, []);

  const loadPendingItems = async () => {
    const items = await SyncService.listarPendentes();
    setPendingItems(items);
  };

  if (!isOpen) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0, 0, 0, 0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: 'var(--bg-primary, #FFFFFF)',
          borderRadius: '12px',
          padding: '24px',
          maxWidth: '480px',
          width: '90%',
          maxHeight: '80vh',
          overflow: 'auto',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '20px',
          }}
        >
          <h3
            style={{
              margin: 0,
              fontSize: '18px',
              fontWeight: 700,
              color: 'var(--text-primary, #000000)',
            }}
          >
            Transferncias Pendentes
          </h3>
          <button
            onClick={onClose}
            style={{
              border: 'none',
              background: 'transparent',
              cursor: 'pointer',
              color: 'var(--text-secondary, #616161)',
              padding: '4px',
            }}
          >
            <X size={20} />
          </button>
        </div>

        {!isOnline && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '12px',
              borderRadius: '8px',
              background: 'var(--bg-secondary, #F5F5F5)',
              marginBottom: '16px',
              color: 'var(--warning, #EF6C00)',
              fontSize: '14px',
              fontWeight: 600,
            }}
          >
            <WifiOff size={16} />
            Dispositivo offline
          </div>
        )}

        {pendingItems.length === 0 ? (
          <p
            style={{
              textAlign: 'center',
              color: 'var(--text-secondary, #616161)',
              padding: '32px 0',
            }}
          >
            Nenhuma transferncia pendente de sincronizao.
          </p>
        ) : (
          <>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {pendingItems.map((item) => (
                <div
                  key={item.id}
                  style={{
                    padding: '12px 16px',
                    borderRadius: '8px',
                    border: '1px solid var(--border, #E0E0E0)',
                    background: 'var(--bg-secondary, #F5F5F5)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <span
                      style={{
                        fontSize: '14px',
                        fontWeight: 600,
                        color: 'var(--text-primary, #000000)',
                      }}
                    >
                      {item.payload.usuario_nome || 'Transferncia'}
                    </span>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontSize: '12px',
                        color: 'var(--text-secondary, #616161)',
                      }}
                    >
                      <Clock size={12} />
                      {item.tentativas} tentativa{item.tentativas !== 1 ? 's' : ''}
                    </div>
                  </div>
                  <div
                    style={{
                      fontSize: '12px',
                      color: 'var(--text-secondary, #616161)',
                      marginTop: '4px',
                    }}
                  >
                    {item.payload.quantidade_total} animais - {item.payload.tipo === 'total' ? 'Total' : 'Parcial'}
                  </div>
                  {item.proximo_retry_em && (
                    <div
                      style={{
                        fontSize: '11px',
                        color: 'var(--warning, #EF6C00)',
                        marginTop: '4px',
                      }}
                    >
                      Prxima tentativa: {new Date(item.proximo_retry_em).toLocaleString('pt-BR')}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <button
              onClick={forceSync}
              style={{
                width: '100%',
                marginTop: '16px',
                padding: '14px',
                borderRadius: '8px',
                border: 'none',
                background: 'var(--accent, #2E7D32)',
                color: '#FFFFFF',
                fontSize: '14px',
                fontWeight: 700,
                cursor: 'pointer',
                minHeight: '56px',
              }}
            >
              Sincronizar Agora
            </button>
          </>
        )}
      </div>
    </div>
  );
};

export default PendingSyncModal;
