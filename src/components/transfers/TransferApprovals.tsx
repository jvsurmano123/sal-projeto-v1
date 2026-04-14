import React, { useState, useEffect } from 'react';
import { TransferService } from '../../services/transferService';
import type { TransferenciaAprovacao, Profile } from '../../types';
import { Check, X, Clock, ChevronRight } from 'lucide-react';
import { useToast } from '../../hooks/useToast';
import AllocationModal from './AllocationModal';
import type { TransferenciaDestino } from '../../types';

interface TransferApprovalsProps {
  profile: Profile;
}

const TransferApprovals: React.FC<TransferApprovalsProps> = ({ profile }) => {
  const [aprovacoes, setAprovacoes] = useState<TransferenciaAprovacao[]>([]);
  const [loading, setLoading] = useState(true);
  const [respondingId, setRespondingId] = useState<string | null>(null);
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [allocationApproval, setAllocationApproval] = useState<TransferenciaAprovacao | null>(null);
  const [motivo, setMotivo] = useState('');
  const { showToast } = useToast();

  const carregarAprovacoes = async () => {
    try {
      setLoading(true);
      const data = await TransferService.listarAprovacoesPendentes(
        profile.id,
        profile.retiro_ids
      );
      setAprovacoes(data);
    } catch (err) {
      console.error('Erro ao carregar aprovações:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    carregarAprovacoes();
    
    if (profile?.id) {
      const subscription = TransferService.subscribeApprovals(
        profile.id,
        profile.retiro_ids,
        () => {
          carregarAprovacoes();
          window.dispatchEvent(new CustomEvent('update-approvals-count'));
        }
      );
      
      return () => {
        subscription.unsubscribe();
      };
    }
  }, [profile?.id, profile?.retiro_ids?.join(',')]);

  const handleResponder = async (id: string, status: 'aprovada' | 'rejeitada') => {
    if (status === 'rejeitada' && !motivo) {
      setRejectId(id);
      return;
    }

    if (status === 'aprovada') {
        const aprov = aprovacoes.find(a => a.id === id);
        if (aprov) {
            setAllocationApproval(aprov);
            return;
        }
    }

    try {
      setRespondingId(id);
      const result = await TransferService.responderAprovacao(id, status, motivo, profile.id);
      if (result.success) {
        showToast(
          status === 'aprovada' ? 'Transferência aprovada com sucesso!' : 'Transferência rejeitada.',
          'success'
        );
        setRejectId(null);
        setMotivo('');
        window.dispatchEvent(new CustomEvent('update-approvals-count'));
        carregarAprovacoes();
      } else {
        showToast(result.message || 'Erro ao processar resposta', 'error');
      }
    } catch (err: any) {
      showToast(err.message || 'Erro inesperado', 'error');
    } finally {
      setRespondingId(null);
    }
  };

  const handleConfirmAllocation = async (destinos: TransferenciaDestino[]) => {
    if (!allocationApproval) return;
    
    try {
      setRespondingId(allocationApproval.id);
      const result = await TransferService.responderAprovacao(
          allocationApproval.id, 
          'aprovada', 
          '', 
          profile.id,
          destinos
      );
      
      if (result.success) {
        showToast('Transferência aprovada e alocada com sucesso!', 'success');
        window.dispatchEvent(new CustomEvent('update-approvals-count'));
        setAllocationApproval(null);
        carregarAprovacoes();
      } else {
        showToast(result.message || 'Erro ao processar alocação', 'error');
      }
    } catch (err: any) {
      showToast(err.message || 'Erro inesperado', 'error');
    } finally {
      setRespondingId(null);
    }
  };

  if (loading) return null;
  if (aprovacoes.length === 0) return null;

  return (
    <div className="approvals-container">
      <div className="approvals-list">
        {aprovacoes.map((aprovacao, index) => (
          <div
            key={aprovacao.id}
            className="approval-card-modern"
            style={{ 
              animationDelay: `${index * 0.1}s`
            }}
          >
            {/* Glossy Overlay effect */}
            <div className="card-gloss" />
            
            <div className="card-header-modern">
               <div className="requester-info">
                  <div className="requester-avatar">
                    {aprovacao.transferencia?.usuario_nome?.charAt(0) || 'U'}
                  </div>
                  <div>
                    <span className="requester-label">SOLICITADO POR</span>
                    <p className="requester-name">{aprovacao.transferencia?.usuario_nome}</p>
                  </div>
               </div>
               <div className="time-badge">
                  <Clock size={12} />
                  {new Date(aprovacao.created_at).toLocaleDateString('pt-BR')}
               </div>
            </div>

            <div className="transfer-flow">
              <div className="flow-node origin">
                <span className="node-label">ORIGEM</span>
                <p className="node-name">{aprovacao.transferencia?.retiro_origem_nome}</p>
                <p className="node-sub">{aprovacao.transferencia?.pasture_origem_nome}</p>
              </div>

              <div className="flow-path">
                <div className="path-line">
                  <ChevronRight className="path-arrow" />
                </div>
                <div className="qty-badge-modern">
                  <span className="qty-value">{aprovacao.transferencia?.quantidade_total}</span>
                  <span className="qty-unit">CABEÇAS</span>
                </div>
              </div>

              <div className="flow-node destination">
                <span className="node-label">DESTINO</span>
                <p className="node-name">{aprovacao.transferencia?.retiro_destino_nome}</p>
                <p className="node-sub">Seu Retiro</p>
              </div>
            </div>

            <div className="card-actions-modern">
              <button
                onClick={() => setRejectId(aprovacao.id)}
                disabled={respondingId !== null}
                className="action-btn-modern reject"
              >
                <X size={20} />
                <span>Rejeitar</span>
              </button>

              <button
                onClick={() => handleResponder(aprovacao.id, 'aprovada')}
                disabled={respondingId !== null}
                className="action-btn-modern approve"
              >
                {respondingId === aprovacao.id ? (
                  <div className="spinner-mini" />
                ) : (
                  <>
                    <Check size={20} />
                    <span>Aprovar</span>
                  </>
                )}
              </button>
            </div>

            {/* Rejection Form Expansion */}
            {rejectId === aprovacao.id && (
              <div className="rejection-form-modern">
                <textarea
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                  placeholder="Descreva o motivo da rejeição..."
                  className="rejection-input"
                  autoFocus
                />
                <div className="rejection-actions">
                  <button 
                    onClick={() => { setRejectId(null); setMotivo(''); }}
                    className="cancel-btn"
                  >
                    Voltar
                  </button>
                  <button
                    onClick={() => handleResponder(aprovacao.id, 'rejeitada')}
                    disabled={!motivo || respondingId !== null}
                    className="confirm-reject-btn"
                  >
                    Confirmar Rejeição
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      <style dangerouslySetInnerHTML={{ __html: `
        .approvals-container {
          padding-bottom: 40px;
        }

        .approvals-list {
          display: flex;
          flex-direction: column;
          gap: 24px;
        }

        .approval-card-modern {
          background: rgba(255, 255, 255, 0.7);
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
          border: 1px solid rgba(255, 255, 255, 0.3);
          border-radius: 24px;
          padding: 24px;
          box-shadow: 0 10px 30px rgba(0,0,0,0.06);
          position: relative;
          overflow: hidden;
          animation: slideUpFade 0.7s cubic-bezier(0.16, 1, 0.3, 1) both;
        }

        [data-theme="dark"] .approval-card-modern {
          background: rgba(36, 48, 40, 0.7);
          border: 1px solid rgba(118, 171, 61, 0.15);
        }

        .card-gloss {
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: 100px;
          background: linear-gradient(180deg, rgba(255,255,255,0.1) 0%, transparent 100%);
          pointer-events: none;
        }

        .card-header-modern {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 24px;
        }

        .requester-info {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .requester-avatar {
          width: 40px;
          height: 40px;
          background: var(--accent-brown);
          color: white;
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 800;
          font-size: 1.1rem;
        }

        .requester-label {
          font-size: 0.65rem;
          font-weight: 800;
          color: var(--text-secondary);
          letter-spacing: 0.05em;
        }

        .requester-name {
          font-size: 1rem;
          font-weight: 700;
          color: var(--text-primary);
          margin: 0;
        }

        .time-badge {
          background: var(--glass-border);
          padding: 6px 12px;
          border-radius: 10px;
          font-size: 0.75rem;
          font-weight: 600;
          color: var(--text-secondary);
          display: flex;
          align-items: center;
          gap: 6px;
        }

        /* Transfer Flow Visualization */
        .transfer-flow {
          display: flex;
          align-items: center;
          gap: 20px;
          background: rgba(0,0,0,0.02);
          padding: 20px;
          border-radius: 20px;
          margin-bottom: 24px;
        }

        [data-theme="dark"] .transfer-flow {
          background: rgba(255,255,255,0.03);
        }

        .flow-node {
          flex: 1;
        }

        .node-label {
          font-size: 0.65rem;
          font-weight: 800;
          color: var(--support-green-light);
          display: block;
          margin-bottom: 4px;
        }

        .node-name {
          font-size: 1.15rem;
          font-weight: 800;
          color: var(--text-primary);
          margin: 0;
          line-height: 1.2;
        }

        .node-sub {
          font-size: 0.85rem;
          color: var(--text-secondary);
          margin: 2px 0 0 0;
        }

        .flow-path {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 10px;
          min-width: 100px;
        }

        .path-line {
          width: 100%;
          height: 2px;
          background: linear-gradient(90deg, var(--support-green-light) 0%, var(--primary-neon) 100%);
          position: relative;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .path-arrow {
          position: absolute;
          right: -8px;
          color: var(--primary-neon);
          filter: drop-shadow(0 0 8px var(--primary-neon));
        }

        .qty-badge-modern {
          background: var(--primary-neon);
          color: white;
          padding: 6px 14px;
          border-radius: 100px;
          display: flex;
          flex-direction: column;
          align-items: center;
          box-shadow: 0 4px 15px rgba(118, 171, 61, 0.3);
        }

        .qty-value {
          font-size: 1.25rem;
          font-weight: 900;
          line-height: 1;
        }

        .qty-unit {
          font-size: 0.55rem;
          font-weight: 800;
          letter-spacing: 0.05em;
        }

        /* Actions */
        .card-actions-modern {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 16px;
        }

        .action-btn-modern {
          height: 56px;
          border: none;
          border-radius: 18px;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          font-weight: 800;
          font-size: 1rem;
          cursor: pointer;
          transition: all 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);
        }

        .action-btn-modern.approve {
          background: var(--primary-neon);
          color: white;
          box-shadow: 0 6px 20px rgba(118, 171, 61, 0.25);
        }

        .action-btn-modern.approve:hover {
          transform: translateY(-4px);
          box-shadow: 0 10px 25px rgba(118, 171, 61, 0.35);
        }

        .action-btn-modern.reject {
          background: var(--glass-border);
          color: var(--text-primary);
        }

        .action-btn-modern.reject:hover {
          background: #ff4757;
          color: white;
          transform: translateY(-4px);
          box-shadow: 0 6px 20px rgba(255, 71, 87, 0.25);
        }

        .action-btn-modern:active {
          transform: scale(0.95);
        }

        /* Rejection Form */
        .rejection-form-modern {
          margin-top: 24px;
          border-top: 1px dashed var(--glass-border);
          padding-top: 24px;
          animation: expandForm 0.4s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .rejection-input {
          width: 100%;
          min-height: 100px;
          background: var(--main-bg);
          border: 1px solid var(--glass-border);
          border-radius: 16px;
          padding: 16px;
          color: var(--text-primary);
          font-family: inherit;
          font-size: 1rem;
          resize: none;
          margin-bottom: 16px;
          transition: border-color 0.2s ease;
        }

        .rejection-input:focus {
          outline: none;
          border-color: #ff4757;
        }

        .rejection-actions {
          display: flex;
          justify-content: flex-end;
          gap: 12px;
        }

        .cancel-btn {
          background: none;
          border: none;
          color: var(--text-secondary);
          font-weight: 700;
          padding: 12px 20px;
          cursor: pointer;
        }

        .confirm-reject-btn {
          background: #ff4757;
          color: white;
          border: none;
          padding: 12px 24px;
          border-radius: 12px;
          font-weight: 800;
          cursor: pointer;
          transition: all 0.2s ease;
        }

        .confirm-reject-btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .spinner-mini {
          width: 24px;
          height: 24px;
          border: 3px solid rgba(255,255,255,0.3);
          border-top-color: white;
          border-radius: 50%;
          animation: spin 0.8s linear infinite;
        }

        @keyframes expandForm {
          from { opacity: 0; min-height: 0; transform: translateY(-10px); }
          to { opacity: 1; min-height: 100px; transform: translateY(0); }
        }

        @keyframes slideUpFade {
          from { opacity: 0; transform: translateY(30px); }
          to { opacity: 1; transform: translateY(0); }
        }

        /* Mobile Adjustments */
        @media (max-width: 640px) {
          .transfer-flow {
            flex-direction: column;
            gap: 16px;
            align-items: flex-start;
          }

          .flow-path {
            width: 100%;
            min-width: 0;
            flex-direction: row;
            justify-content: center;
          }

          .path-line {
            display: none;
          }

          .qty-badge-modern {
            padding: 4px 12px;
          }

          .qty-value { font-size: 1rem; }

          .flow-node { text-align: center; width: 100%; }

          .card-actions-modern {
            grid-template-columns: 1fr;
          }
          
          .action-btn-modern {
            height: 52px;
          }
        }

        @media (min-width: 641px) and (max-width: 1024px) {
           .approval-card-modern {
             padding: 32px;
           }
        }
      `}} />

      
      {allocationApproval && (
          <AllocationModal 
            aprovacao={allocationApproval}
            onCancel={() => setAllocationApproval(null)}
            onConfirm={handleConfirmAllocation}
            isSubmitting={respondingId === allocationApproval.id}
          />
      )}
    </div>
  );
};

export default TransferApprovals;
