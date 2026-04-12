import React from 'react';
import { WifiOff, Home, RefreshCcw, ShieldAlert } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface OfflineFallbackProps {
  moduleName?: string;
  error?: any;
}

const OfflineFallback: React.FC<OfflineFallbackProps> = ({ 
  moduleName = 'este módulo',
  error
}) => {
  const navigate = useNavigate();

  return (
    <div style={{
      minHeight: '100vh',
      width: '100%',
      background: 'radial-gradient(circle at top right, #1a1c1e, #0a0b0c)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '24px',
      color: '#fff',
      fontFamily: 'var(--font-display, "Inter", sans-serif)'
    }}>
      <div style={{
        maxWidth: '480px',
        width: '100%',
        background: 'rgba(255, 255, 255, 0.03)',
        backdropFilter: 'blur(20px)',
        borderRadius: '32px',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        padding: '48px 32px',
        textAlign: 'center',
        boxShadow: '0 40px 100px rgba(0,0,0,0.5)',
        position: 'relative',
        overflow: 'hidden'
      }}>
        {/* Glow effect */}
        <div style={{
          position: 'absolute',
          top: '-50px',
          right: '-50px',
          width: '150px',
          height: '150px',
          background: 'var(--primary-neon, #00ff88)',
          filter: 'blur(100px)',
          opacity: 0.1,
          pointerEvents: 'none'
        }} />

        <div style={{
          width: '80px',
          height: '80px',
          background: 'rgba(255, 59, 48, 0.1)',
          borderRadius: '24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          margin: '0 auto 24px',
          border: '1px solid rgba(255, 59, 48, 0.2)'
        }}>
          <WifiOff size={40} color="#ff3b30" />
        </div>

        <h1 style={{
          fontSize: '32px',
          fontWeight: 800,
          marginBottom: '16px',
          letterSpacing: '-1px',
          color: '#fff'
        }}>
          Modulo Offline
        </h1>

        <p style={{
          fontSize: '17px',
          color: 'rgba(255, 255, 255, 0.6)',
          lineHeight: '1.6',
          marginBottom: '32px'
        }}>
          O acesso a <span style={{ color: '#fff', fontWeight: 600 }}>{moduleName}</span> requer uma conexão ativa no momento para carregar novos dados.
        </p>

        {error && (
          <div style={{
            background: 'rgba(255, 59, 48, 0.05)',
            borderRadius: '16px',
            padding: '16px',
            marginBottom: '32px',
            border: '1px solid rgba(255, 59, 48, 0.1)',
            display: 'flex',
            alignItems: 'start',
            gap: '12px',
            textAlign: 'left'
          }}>
            <ShieldAlert size={18} color="#ff3b30" style={{ marginTop: '2px', flexShrink: 0 }} />
            <p style={{ fontSize: '14px', color: 'rgba(255, 59, 48, 0.8)', fontFamily: 'monospace', wordBreak: 'break-all' }}>
              {error.message || String(error)}
            </p>
          </div>
        )}

        <div style={{ display: 'grid', gap: '12px' }}>
          <button
            onClick={() => window.location.reload()}
            style={{
              padding: '18px',
              borderRadius: '16px',
              background: 'var(--card-bg)',
              color: 'var(--text-primary, var(--primary-dark))',
              border: 'none',
              fontWeight: 700,
              fontSize: '16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '10px',
              cursor: 'pointer',
              transition: 'transform 0.2s cubic-bezier(0.2, 0, 0, 1)'
            }}
            onMouseOver={(e) => e.currentTarget.style.transform = 'scale(1.02)'}
            onMouseOut={(e) => e.currentTarget.style.transform = 'scale(1)'}
          >
            <RefreshCcw size={20} />
            Tentar Reconectar
          </button>

          <button
            onClick={() => navigate('/')}
            style={{
              padding: '16px',
              borderRadius: '16px',
              background: 'rgba(255, 255, 255, 0.05)',
              color: '#fff',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              fontWeight: 600,
              fontSize: '15px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '10px',
              cursor: 'pointer'
            }}
          >
            <Home size={18} />
            Ir para Dashboard
          </button>
        </div>

        <p style={{
          marginTop: '32px',
          fontSize: '13px',
          color: 'rgba(255, 255, 255, 0.3)',
          fontWeight: 500
        }}>
          Máxima Agronegócios • Plataforma de Inteligência
        </p>
      </div>
    </div>
  );
};

export default OfflineFallback;
