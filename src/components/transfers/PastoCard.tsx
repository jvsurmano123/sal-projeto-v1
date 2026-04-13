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
      className={`pasto-card-modern ${selected ? 'selected' : ''} ${isBloqueado ? 'locked' : ''}`}
    >
      <div className="card-top-modern">
        <span className="pasto-name-modern">{pasto.nome}</span>
        {selected ? (
          <div className="status-indicator-modern selected">
            <CheckCircle size={18} />
          </div>
        ) : isBloqueado ? (
          <div className="status-indicator-modern locked">
            <Lock size={16} />
          </div>
        ) : null}
      </div>

      <div className="card-body-modern">
        {hasLote ? (
          <>
            <div className="qty-group-modern">
              <span className="qty-number-modern">{pasto.lote_quantidade}</span>
              <span className="qty-label-modern">ANIMAIS</span>
            </div>
            <span className="type-badge-modern">{pasto.lote_tipo_animal}</span>
          </>
        ) : (
          <span className="empty-pasto-text">Vazio</span>
        )}
      </div>

      {isBloqueado && (
        <div className="lock-footer-modern">
          Bloqueado até {expiraFormatada}
        </div>
      )}

      <style dangerouslySetInnerHTML={{ __html: `
        .pasto-card-modern {
          background: var(--white);
          border: 1px solid var(--glass-border);
          border-radius: 18px;
          padding: 16px;
          display: flex;
          flex-direction: column;
          gap: 12px;
          text-align: left;
          cursor: pointer;
          transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
          position: relative;
          overflow: hidden;
          box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);
        }

        [data-theme="dark"] .pasto-card-modern {
          background: rgba(255,255,255,0.03);
        }

        .pasto-card-modern:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1);
          border-color: var(--primary-neon);
        }

        .pasto-card-modern.selected {
          border-color: var(--primary-neon);
          background: rgba(118, 171, 61, 0.05);
          box-shadow: 0 0 0 1px var(--primary-neon);
        }

        .pasto-card-modern.locked {
          opacity: 0.6;
          cursor: not-allowed;
          background: var(--main-bg);
        }

        .card-top-modern {
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .pasto-name-modern {
          font-weight: 800;
          font-size: 0.95rem;
          color: var(--text-primary);
        }

        .status-indicator-modern {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 28px;
          height: 28px;
          border-radius: 8px;
        }

        .status-indicator-modern.selected {
          background: var(--primary-neon);
          color: white;
        }

        .status-indicator-modern.locked {
          background: rgba(255, 71, 87, 0.1);
          color: #ff4757;
        }

        .card-body-modern {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .qty-group-modern {
          display: flex;
          align-items: baseline;
          gap: 4px;
        }

        .qty-number-modern {
          font-size: 1.25rem;
          font-weight: 900;
          color: var(--primary-neon);
        }

        .qty-label-modern {
          font-size: 0.6rem;
          font-weight: 700;
          color: var(--text-secondary);
          opacity: 0.8;
        }

        .type-badge-modern {
          font-size: 0.7rem;
          font-weight: 600;
          color: var(--text-secondary);
          background: var(--glass-border);
          padding: 2px 8px;
          border-radius: 6px;
          display: inline-block;
          width: fit-content;
        }

        .empty-pasto-text {
          font-size: 0.8rem;
          color: var(--text-primary);
          font-style: italic;
          font-weight: 600;
        }

        .lock-footer-modern {
          font-size: 0.7rem;
          font-weight: 700;
          color: #ff4757;
          border-top: 1px solid rgba(255, 71, 87, 0.1);
          padding-top: 8px;
          margin-top: 4px;
        }
      `}} />
    </button>
  );
};

export default PastoCard;