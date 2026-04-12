import React from 'react';
import type { PastureDisponivel } from '../../types';
import { Lock, CheckCircle } from 'lucide-react';

interface PastoCardProps {
  pasto: PastureDisponivel;
  onSelect: (pasto: PastureDisponivel) => void;
  selected?: boolean;
  disabled?: boolean;
}

const PastoCard: React.FC<PastoCardProps> = ({
  pasto,
  onSelect,
  selected = false,
  disabled = false,
}) => {
  const isBloqueado = !!pasto.bloqueado_por;
  const hasLote = !!pasto.lote_id;

  const expiraFormatada = pasto.bloqueio_expira
    ? new Date(pasto.bloqueio_expira).toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <button
      onClick={() => !disabled && !isBloqueado && onSelect(pasto)}
      disabled={disabled || isBloqueado}
      aria-label={`Selecionar ${pasto.nome}${isBloqueado ? ` - Bloqueado por ${pasto.bloqueado_nome}` : ''}`}
      aria-pressed={selected}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        padding: '16px',
        border: selected
          ? '2px solid var(--accent, #2E7D32)'
          : '2px solid var(--border, #E0E0E0)',
        borderRadius: '12px',
        background: selected
          ? 'var(--bg-secondary, #F5F5F5)'
          : isBloqueado
            ? 'var(--bg-muted, #F0F0F0)'
            : 'var(--bg-primary, #FFFFFF)',
        cursor: disabled || isBloqueado ? 'not-allowed' : 'pointer',
        opacity: isBloqueado ? 0.7 : 1,
        minHeight: '100px',
        minWidth: '140px',
        transition: 'all 0.2s ease',
        textAlign: 'left',
        width: '100%',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
        }}
      >
        <span
          style={{
            fontSize: '18px',
            fontWeight: 700,
            color: 'var(--text-primary, #000000)',
            flex: 1,
          }}
        >
          {pasto.nome}
        </span>
        {selected && <CheckCircle size={20} color="var(--accent, #2E7D32)" />}
        {isBloqueado && <Lock size={18} color="var(--error, #C62828)" />}
      </div>

      {hasLote && pasto.lote_quantidade != null && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <span
            style={{
              fontSize: '24px',
              fontWeight: 700,
              color: 'var(--text-primary, #000000)',
            }}
          >
            {pasto.lote_quantidade}
          </span>
          <span
            style={{
              fontSize: '14px',
              color: 'var(--text-secondary, #616161)',
            }}
          >
            animais
          </span>
        </div>
      )}

      {pasto.lote_tipo_animal && (
        <span
          style={{
            fontSize: '12px',
            color: 'var(--text-muted, #9E9E9E)',
          }}
        >
          {pasto.lote_tipo_animal}
        </span>
      )}

      {isBloqueado && (
        <span
          style={{
            fontSize: '12px',
            color: 'var(--error, #C62828)',
            fontWeight: 600,
          }}
        >
          Bloqueado por {pasto.bloqueado_nome} at{expiraFormatada}
        </span>
      )}
    </button>
  );
};

export default PastoCard;
