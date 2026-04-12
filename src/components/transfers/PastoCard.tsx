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
      className={`pasto-card ${selected ? 'pasto-card-selected' : isBloqueado ? 'pasto-card-disabled' : 'pasto-card-normal'}`}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        padding: '20px',
        borderRadius: '14px',
        cursor: disabled || isBloqueado ? 'not-allowed' : 'pointer',
        opacity: isBloqueado ? 0.6 : 1,
        minHeight: '120px',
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
        <span className="pasto-card-label">
          {pasto.nome}
        </span>
        {selected && <CheckCircle size={24} color="var(--accent, #2E7D32)" />}
        {isBloqueado && <Lock size={22} color="var(--error, #C62828)" />}
      </div>

      {hasLote && pasto.lote_quantidade != null && (
        <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
          <span className="pasto-card-quantity">
            {pasto.lote_quantidade}
          </span>
          <span
            style={{
              fontSize: '15px',
              color: 'var(--text-secondary, #616161)',
              fontWeight: 500,
            }}
          >
            animais
          </span>
        </div>
      )}

      {pasto.lote_tipo_animal && (
        <span
          style={{
            fontSize: '13px',
            color: 'var(--text-muted, #9E9E9E)',
            fontWeight: 500,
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
          Bloqueado at{expiraFormatada}
        </span>
      )}
    </button>
  );
};

export default PastoCard;
