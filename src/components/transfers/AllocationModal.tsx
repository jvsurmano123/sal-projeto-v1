import React, { useState } from 'react';
import type { TransferenciaAprovacao, PastureDisponivel, TransferenciaDestino } from '../../types';
import PastoSelector from './PastoSelector';
import DestinationRow from './DestinationRow';
import { Check, X, AlertTriangle } from 'lucide-react';

interface AllocationModalProps {
  aprovacao: TransferenciaAprovacao;
  onConfirm: (destinos: TransferenciaDestino[]) => void;
  onCancel: () => void;
  isSubmitting: boolean;
}

const AllocationModal: React.FC<AllocationModalProps> = ({
  aprovacao,
  onConfirm,
  onCancel,
  isSubmitting
}) => {
  const [destinos, setDestinos] = useState<TransferenciaDestino[]>([]);
  const [showAddPasto, setShowAddPasto] = useState(false);
  const totalReceber = aprovacao.transferencia?.quantidade_total || 0;
  const somaAlocada = destinos.reduce((sum, d) => sum + d.quantidade, 0);
  const restaAlocar = totalReceber - somaAlocada;

  const handleAddPasto = (pasto: PastureDisponivel) => {
    if (destinos.some(d => d.pasture_destino_id === pasto.id)) return;
    
    const novoDestino: TransferenciaDestino = {
      pasture_destino_id: pasto.id,
      pasture_destino_nome: pasto.nome,
      quantidade: destinos.length === 0 ? totalReceber : 0
    };
    
    setDestinos([...destinos, novoDestino]);
    setShowAddPasto(false);
  };

  const handleRemoveDestino = (id: string) => {
    setDestinos(destinos.filter(d => d.pasture_destino_id !== id));
  };

  const handleQuantityChange = (id: string, qtd: number) => {
    setDestinos(destinos.map(d => 
      d.pasture_destino_id === id ? { ...d, quantidade: qtd } : d
    ));
  };

  const canConfirm = somaAlocada === totalReceber && destinos.length > 0;

  return (
    <div className="modal-overlay-modern">
      <div className="modal-box-modern">
        <div className="modal-gloss" />
        
        <div className="modal-header-modern">
          <div className="title-group">
            <h3 className="modal-title-modern">Alocar Animais</h3>
            <p className="modal-subtitle-modern">Selecione os pastos de destino</p>
          </div>
          <button onClick={onCancel} className="close-btn-modern"><X size={20} /></button>
        </div>

        <div className="allocation-summary-card">
          <div className="summary-item">
            <span className="summary-label">TOTAL A RECEBER</span>
            <div className="summary-value-group">
               <span className="summary-number">{totalReceber}</span>
               <span className="summary-unit">ANIMAIS</span>
            </div>
          </div>
          <div className="summary-divider" />
          <div className="summary-item">
            <span className="summary-label">RESTANTE</span>
            <div className={`summary-value-group ${restaAlocar === 0 ? 'complete' : (restaAlocar < 0 ? 'over' : '')}`}>
               <span className="summary-number">{restaAlocar}</span>
               <span className="summary-unit">PENDENTE</span>
            </div>
          </div>
        </div>

        <div className="modal-body-modern">
          <p className="selection-tip">
            Escolha os pastos do retiro <strong>{aprovacao.transferencia?.retiro_destino_nome}</strong>:
          </p>

          <div className="destinos-list-modern">
            {destinos.map((d) => (
              <DestinationRow
                key={d.pasture_destino_id}
                destino={d}
                onRemove={handleRemoveDestino}
                onQuantityChange={handleQuantityChange}
                maxAvailable={totalReceber}
                canRemove={true}
              />
            ))}
          </div>

          {!showAddPasto && (
            <button
              onClick={() => setShowAddPasto(true)}
              className="add-pasto-btn-modern"
            >
              <div className="plus-icon">+</div>
              <span>Adicionar Pasto de Destino</span>
            </button>
          )}

          {showAddPasto && (
            <div className="pasto-selector-wrapper">
              <div className="selector-header">
                <span>SELECIONE O PASTO</span>
                <button onClick={() => setShowAddPasto(false)}>Cancelar</button>
              </div>
              <PastoSelector
                selectedPastoId={null}
                onSelect={handleAddPasto}
                excludedPastoIds={destinos.map(d => d.pasture_destino_id)}
                retiroId={aprovacao.retiro_destino_id}
              />
            </div>
          )}
        </div>

        {somaAlocada !== totalReceber && destinos.length > 0 && (
          <div className="validation-alert-modern">
            <AlertTriangle size={18} />
            <span>A soma deve ser igual a {totalReceber} ({somaAlocada} alocados)</span>
          </div>
        )}

        <div className="modal-footer-modern">
          <button onClick={onCancel} className="modal-btn-secondary">Voltar</button>
          <button
            onClick={() => onConfirm(destinos)}
            disabled={!canConfirm || isSubmitting}
            className="modal-btn-primary"
          >
            {isSubmitting ? (
              <div className="spinner-mini" />
            ) : (
              <>
                <Check size={20} />
                <span>Confirmar Alocação</span>
              </>
            )}
          </button>
        </div>
      </div>

      <style dangerouslySetInnerHTML={{ __html: `
        .modal-overlay-modern {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: rgba(0, 0, 0, 0.4);
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 2000;
          padding: 20px;
          animation: fadeIn 0.3s ease-out;
        }

        .modal-box-modern {
          background: rgba(255, 255, 255, 0.95);
          width: 100%;
          max-width: min(540px, calc(100vw - 40px));
          border-radius: 32px;
          position: relative;
          overflow: hidden;
          box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
          display: flex;
          flex-direction: column;
          max-height: min(90vh, 900px);
          min-height: 0;
          animation: modalSpring 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275);
        }

        [data-theme="dark"] .modal-box-modern {
          background: #243028;
          border: 1px solid rgba(118, 171, 61, 0.2);
        }

        .modal-gloss {
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: 120px;
          background: linear-gradient(180deg, rgba(255,255,255,0.08) 0%, transparent 100%);
          pointer-events: none;
        }

        .modal-header-modern {
          padding: 32px 32px 24px;
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
        }

        .modal-title-modern {
          font-size: 1.5rem;
          font-weight: 900;
          color: var(--text-primary);
          margin: 0;
          letter-spacing: -0.02em;
        }

        .modal-subtitle-modern {
          font-size: 0.9rem;
          color: var(--text-secondary);
          margin: 4px 0 0 0;
          font-weight: 500;
        }

        .close-btn-modern {
          background: var(--glass-border);
          border: none;
          color: var(--text-secondary);
          width: 40px;
          height: 40px;
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: all 0.2s ease;
        }

        .close-btn-modern:hover {
          background: var(--primary-dark);
          color: white;
        }

        .allocation-summary-card {
          margin: 0 32px 24px;
          background: var(--primary-dark);
          border-radius: 20px;
          padding: 20px;
          display: flex;
          align-items: center;
          color: white;
          box-shadow: 0 10px 25px rgba(40, 59, 47, 0.2);
        }

        .summary-item {
          flex: 1;
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .summary-label {
          font-size: 0.65rem;
          font-weight: 800;
          letter-spacing: 0.05em;
          opacity: 0.7;
        }

        .summary-value-group {
          display: flex;
          align-items: baseline;
          gap: 6px;
        }

        .summary-number {
          font-size: 1.75rem;
          font-weight: 900;
          line-height: 1;
        }

        .summary-unit {
          font-size: 0.7rem;
          font-weight: 700;
          opacity: 0.8;
        }

        .summary-value-group.complete {
          color: var(--primary-neon);
        }

        .summary-value-group.over {
          color: #ff4757;
        }

        .summary-divider {
          width: 1px;
          height: 40px;
          background: rgba(255,255,255,0.1);
          margin: 0 20px;
        }

        .modal-body-modern {
          padding: 0 32px 32px;
          overflow-y: auto;
          flex: 1;
        }

        .selection-tip {
          font-size: 0.95rem;
          color: var(--text-secondary);
          margin-bottom: 20px;
          line-height: 1.5;
        }

        .destinos-list-modern {
          display: flex;
          flex-direction: column;
          gap: 16px;
          margin-bottom: 24px;
        }

        .add-pasto-btn-modern {
          width: 100%;
          padding: 16px;
          border-radius: 16px;
          border: 2px dashed var(--glass-border);
          background: transparent;
          color: var(--primary-neon);
          font-weight: 700;
          font-size: 0.95rem;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 12px;
          cursor: pointer;
          transition: all 0.2s ease;
        }

        .add-pasto-btn-modern:hover {
          background: rgba(118, 171, 61, 0.05);
          border-color: var(--primary-neon);
        }

        .pasto-selector-wrapper {
          background: var(--main-bg);
          border: 1px solid var(--glass-border);
          border-radius: 20px;
          padding: 20px;
          max-height: min(50vh, 360px);
          min-height: 0;
          overflow: auto;
          animation: slideUpFade 0.3s ease-out;
        }

        .selector-header {
           display: flex;
           justify-content: space-between;
           margin-bottom: 12px;
        }
        
        .selector-header span {
          font-size: 0.7rem;
          font-weight: 800;
          color: var(--text-secondary);
        }

        .selector-header button {
          background: none;
          border: none;
          color: var(--primary-neon);
          font-weight: 700;
          font-size: 0.85rem;
          cursor: pointer;
        }

        .validation-alert-modern {
          margin: 0 32px 24px;
          padding: 14px 20px;
          background: rgba(255, 71, 87, 0.08);
          border-radius: 14px;
          color: #ff4757;
          display: flex;
          align-items: center;
          gap: 12px;
          font-size: 0.85rem;
          font-weight: 600;
        }

        .modal-footer-modern {
          padding: 24px 32px 32px;
          background: var(--main-bg);
          display: flex;
          gap: 12px;
          border-top: 1px solid var(--glass-border);
        }

        .modal-btn-primary {
          flex: 2;
          height: 56px;
          background: var(--primary-neon);
          color: white;
          border: none;
          border-radius: 16px;
          font-weight: 800;
          font-size: 1rem;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          cursor: pointer;
          box-shadow: 0 8px 20px rgba(118, 171, 61, 0.25);
          transition: all 0.2s ease;
        }

        .modal-btn-primary:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 12px 25px rgba(118, 171, 61, 0.3);
        }

        .modal-btn-primary:disabled {
          opacity: 0.5;
          cursor: not-allowed;
          box-shadow: none;
        }

        .modal-btn-secondary {
          flex: 1;
          height: 56px;
          background: var(--white);
          border: 1px solid var(--glass-border);
          border-radius: 16px;
          color: var(--text-secondary);
          font-weight: 700;
          cursor: pointer;
          transition: all 0.2s ease;
        }

        [data-theme="dark"] .modal-btn-secondary {
          background: rgba(255,255,255,0.05);
        }

        @keyframes modalSpring {
          from { opacity: 0; transform: scale(0.9) translateY(40px); }
          to { opacity: 1; transform: scale(1) translateY(0); }
        }

        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        @media (max-width: 480px) {
          .modal-box-modern {
            border-radius: 24px 24px 0 0;
            margin-bottom: 0;
            position: fixed;
            bottom: 0;
          }
          
          .modal-header-modern, .modal-body-modern, .modal-footer-modern, .allocation-summary-card, .validation-alert-modern {
            padding-left: 20px;
            padding-right: 20px;
          }

          .allocation-summary-card {
             margin-left: 20px;
             margin-right: 20px;
          }

          .summary-number { font-size: 1.5rem; }
        }
      `}} />
    </div>
  );
};

export default AllocationModal;
