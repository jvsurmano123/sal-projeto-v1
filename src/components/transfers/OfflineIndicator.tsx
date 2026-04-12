import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { checkConnectivity, onConnectivityChanged } from '../../utils/offline';

const OfflineIndicator: React.FC = () => {
  const [isOnline, setIsOnline] = useState(true);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    // Verificação inicial
    checkConnectivity().then((online) => {
      setIsOnline(online);
      setChecking(false);
    });

    // Listener para mudanças de conectividade
    const cleanup = onConnectivityChanged((online) => {
      setIsOnline(online);
    });

    return cleanup;
  }, []);

  if (checking) {
    return null;
  }

  if (isOnline) {
    return null; // Não mostrar nada quando online
  }

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        padding: '12px 16px',
        borderRadius: '8px',
        background: 'var(--warning, #F57C00)',
        color: '#FFFFFF',
        fontSize: '14px',
        fontWeight: 600,
        marginBottom: '16px',
      }}
      role="alert"
      aria-live="polite"
    >
      <WifiOff size={20} />
      <div>
        <div style={{ fontWeight: 700 }}>Modo Offline</div>
        <div style={{ fontSize: '13px', fontWeight: 400, marginTop: '2px' }}>
          As transferências serão sincronizadas quando voltar a conexão
        </div>
      </div>
    </div>
  );
};

export default OfflineIndicator;
