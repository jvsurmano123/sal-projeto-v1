import React from 'react';

interface ValidationMessageProps {
  type?: 'erro' | 'aviso' | 'sucesso';
  tipo?: 'erro' | 'aviso' | 'sucesso';
  title?: string;
  problema?: string;
  description?: string;
  causa?: string;
  action?: string;
  acao?: string;
  onDismiss?: () => void;
}

const ValidationMessage: React.FC<ValidationMessageProps> = ({
  type,
  tipo,
  title,
  problema,
  description,
  causa,
  action,
  acao,
  onDismiss,
}) => {
  const resolvedType = type || tipo || 'aviso';
  const resolvedTitle = title || problema || '';
  const resolvedDescription = description || causa || '';
  const resolvedAction = action || acao || '';
  const colors = {
    erro: {
      bg: 'rgba(183, 28, 28, 0.08)',
      border: '#B71C1C',
      icon: '⚠',
      text: '#B71C1C',
    },
    aviso: {
      bg: 'rgba(239, 108, 0, 0.08)',
      border: '#EF6C00',
      icon: 'ℹ',
      text: '#EF6C00',
    },
    sucesso: {
      bg: 'rgba(46, 125, 50, 0.08)',
      border: '#2E7D32',
      icon: '✓',
      text: '#2E7D32',
    },
  };

  const color = colors[resolvedType];

  return (
    <div
      role="alert"
      aria-live={resolvedType === 'erro' ? 'assertive' : 'polite'}
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: '12px',
        padding: '14px 18px',
        background: color.bg,
        border: `1px solid ${color.border}`,
        borderLeft: `4px solid ${color.border}`,
        borderRadius: 'var(--radius-md)',
        marginBottom: '12px',
      }}
    >
      <span
        style={{
          fontSize: '1.1rem',
          fontWeight: 700,
          color: color.text,
          flexShrink: 0,
          lineHeight: 1,
        }}
        aria-hidden="true"
      >
        {color.icon}
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <strong
          style={{
            display: 'block',
            fontSize: '0.9rem',
            fontWeight: 700,
            color: color.text,
            marginBottom: '4px',
          }}
        >
          {resolvedTitle}
        </strong>
        {resolvedDescription && (
          <p
            style={{
              fontSize: '0.8rem',
              color: 'var(--muted-foreground)',
              margin: '0 0 4px 0',
              lineHeight: 1.4,
            }}
          >
            {resolvedDescription}
          </p>
        )}
        {resolvedAction && (
          <p
            style={{
              fontSize: '0.8rem',
              color: color.text,
              margin: 0,
              fontWeight: 600,
            }}
          >
            {resolvedAction}
          </p>
        )}
      </div>
      {onDismiss && (
        <button
          onClick={onDismiss}
          aria-label="Fechar mensagem"
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            color: color.text,
            fontSize: '1.2rem',
            padding: '0 4px',
            opacity: 0.6,
            flexShrink: 0,
            lineHeight: 1,
          }}
        >
          ×
        </button>
      )}
    </div>
  );
};

export default ValidationMessage;
