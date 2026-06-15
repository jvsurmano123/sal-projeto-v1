import React, { useState, useEffect } from 'react';
import { RefreshCw, X } from 'lucide-react';

interface PWAUpdateToastProps {
  onRefresh: () => void;
}

const PWAUpdateToast: React.FC<PWAUpdateToastProps> = ({ onRefresh }) => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const handleUpdateAvailable = () => setVisible(true);
    window.addEventListener('pwa-update-available', handleUpdateAvailable);
    return () => window.removeEventListener('pwa-update-available', handleUpdateAvailable);
  }, []);

  if (!visible) return null;

  return (
    <div style={{
      position: 'fixed',
      bottom: '80px',
      left: '50%',
      transform: 'translateX(-50%)',
      background: 'var(--primary-dark)',
      color: 'var(--primary-foreground)',
      padding: '12px 20px',
      borderRadius: '12px',
      boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
      zIndex: 10000,
      display: 'flex',
      alignItems: 'center',
      gap: '12px',
      border: '1px solid var(--signal)',
      maxWidth: '90vw',
      animation: 'slideUp 0.3s ease-out'
    }}>
      <RefreshCw size={16} className="spin" style={{ color: 'var(--signal)' }} />
      <span style={{ fontSize: '0.85rem', fontWeight: 600, whiteSpace: 'nowrap' }}>
        Nova versão disponível
      </span>
      <button
        onClick={() => { onRefresh(); setVisible(false); }}
        style={{
          background: 'var(--signal)',
          color: 'var(--foreground)',
          border: 'none',
          padding: '6px 16px',
          borderRadius: '6px',
          fontWeight: 700,
          fontSize: '0.8rem',
          cursor: 'pointer',
          whiteSpace: 'nowrap'
        }}
      >
        Atualizar
      </button>
      <button
        onClick={() => setVisible(false)}
        style={{
          background: 'none',
          border: 'none',
          color: 'var(--text-secondary, #888)',
          cursor: 'pointer',
          padding: '4px'
        }}
      >
        <X size={16} />
      </button>
    </div>
  );
};

export default PWAUpdateToast;
