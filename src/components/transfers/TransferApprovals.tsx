import React, { useState, useEffect } from 'react';
import { TransferService } from '../../services/transferService';
import type { TransferenciaAprovacao, Profile } from '../../types';
import { Check, X, Clock, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';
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
        toast.success(
          status === 'aprovada' ? 'Transferência aprovada com sucesso!' : 'Transferência rejeitada.'
        );
        setRejectId(null);
        setMotivo('');
        window.dispatchEvent(new CustomEvent('update-approvals-count'));
        carregarAprovacoes();
      } else {
        toast.error(result.message || 'Erro ao processar resposta');
      }
    } catch (err: any) {
      toast.error(err.message || 'Erro inesperado');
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
        toast.success('Transferência aprovada e alocada com sucesso!');
        window.dispatchEvent(new CustomEvent('update-approvals-count'));
        setAllocationApproval(null);
        carregarAprovacoes();
      } else {
        toast.error(result.message || 'Erro ao processar alocação');
      }
    } catch (err: any) {
      toast.error(err.message || 'Erro inesperado');
    } finally {
      setRespondingId(null);
    }
  };

  if (loading) return null;
  if (aprovacoes.length === 0) return null;

  return (
    <div className="pb-10">
      <div className="flex flex-col gap-6">
        {aprovacoes.map((aprovacao, index) => (
          <div
            key={aprovacao.id}
            className="bg-background/70 dark:bg-card/70 backdrop-blur-xl border border dark:border-signal/15 rounded-3xl p-6 shadow-[0_10px_30px_rgba(0,0,0,0.06)] relative overflow-hidden animate-[slideUpFade_0.7s_cubic-bezier(0.16,1,0.3,1)_both]"
            style={{ animationDelay: `${index * 0.1}s` }}
          >
            {/* Glossy overlay */}
            <div className="absolute top-0 left-0 right-0 h-[100px] bg-gradient-to-b from-white/[0.1] to-transparent pointer-events-none" />

            <div className="flex justify-between items-start mb-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-signal text-primary-foreground rounded-xl flex items-center justify-center font-extrabold text-1.1rem">
                  {aprovacao.transferencia?.usuario_nome?.charAt(0) || 'U'}
                </div>
                <div>
                  <span className="text-[0.65rem] font-extrabold text-muted-foreground tracking-widest block">SOLICITADO POR</span>
                  <p className="text-base font-bold text-primary-foreground m-0">{aprovacao.transferencia?.usuario_nome}</p>
                </div>
              </div>
              <div className="bg-border/20 px-3 py-1.5 rounded-[10px] text-[0.75rem] font-semibold text-muted-foreground flex items-center gap-1.5">
                <Clock size={12} />
                {new Date(aprovacao.created_at).toLocaleDateString('pt-BR')}
              </div>
            </div>

            <div className="flex items-center gap-5 bg-black/[0.02] dark:bg-white/[0.03] p-5 rounded-[20px] mb-6 max-sm:flex-col max-sm:gap-4 max-sm:items-start">
              <div className="flex-1">
                <span className="text-[0.65rem] font-extrabold text-signal block mb-1">ORIGEM</span>
                <p className="text-1.15rem font-extrabold text-primary-foreground m-0 leading-tight">{aprovacao.transferencia?.retiro_origem_nome}</p>
                <p className="text-[0.85rem] text-muted-foreground mt-0.5 m-0">{aprovacao.transferencia?.pasture_origem_nome}</p>
              </div>

              <div className="flex flex-col items-center gap-2.5 min-w-[100px] max-sm:w-full max-sm:min-w-0 max-sm:flex-row max-sm:justify-center">
                <div className="w-full h-0.5 bg-gradient-to-r from-green-400 to-[#c9e265] relative flex items-center justify-center max-sm:hidden">
                  <ChevronRight className="absolute -right-2 text-signal drop-shadow-[0_0_8px_var(--primary-neon)]" />
                </div>
                <div className="bg-signal text-primary-foreground px-3.5 py-1.5 rounded-full flex flex-col items-center shadow-lg shadow-green-500/30 max-sm:px-3 max-sm:py-1">
                  <span className="text-1.25rem font-black leading-none">{aprovacao.transferencia?.quantidade_total}</span>
                  <span className="text-[0.55rem] font-extrabold tracking-widest">CABEÇAS</span>
                </div>
              </div>

              <div className="flex-1 max-sm:text-center">
                <span className="text-[0.65rem] font-extrabold text-signal block mb-1">DESTINO</span>
                <p className="text-1.15rem font-extrabold text-primary-foreground m-0 leading-tight">{aprovacao.transferencia?.retiro_destino_nome}</p>
                <p className="text-[0.85rem] text-muted-foreground mt-0.5 m-0">Seu Retiro</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 max-sm:grid-cols-1">
              <button
                onClick={() => setRejectId(aprovacao.id)}
                disabled={respondingId !== null}
                className="h-14 border-none rounded-[18px] bg-border/20 text-primary-foreground font-extrabold text-base flex items-center justify-center gap-2.5 cursor-pointer transition-all duration-300 hover:bg-destructive hover:-translate-y-1 hover:shadow-lg hover:shadow-destructive/25 active:scale-95 max-sm:h-[52px]"
              >
                <X size={20} />
                <span>Rejeitar</span>
              </button>

              <button
                onClick={() => handleResponder(aprovacao.id, 'aprovada')}
                disabled={respondingId !== null}
                className="h-14 border-none rounded-[18px] bg-signal text-primary-foreground font-extrabold text-base flex items-center justify-center gap-2.5 cursor-pointer transition-all duration-300 shadow-lg shadow-green-500/25 hover:-translate-y-1 hover:shadow-xl active:scale-95 max-sm:h-[52px]"
              >
                {respondingId === aprovacao.id ? (
                  <div className="w-6 h-6 border-[3px] border border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    <Check size={20} />
                    <span>Aprovar</span>
                  </>
                )}
              </button>
            </div>

            {rejectId === aprovacao.id && (
              <div className="mt-6 border-t border-dashed border pt-6 animate-[expandForm_0.4s_cubic-bezier(0.16,1,0.3,1)]">
                <textarea
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                  placeholder="Descreva o motivo da rejeição..."
                  className="w-full min-h-[100px] bg-background border border rounded-2xl p-4 text-primary-foreground font-[inherit] text-base resize-none mb-4 transition-colors focus:outline-none focus:border-destructive"
                  autoFocus
                />
                <div className="flex justify-end gap-3">
                  <button
                    onClick={() => { setRejectId(null); setMotivo(''); }}
                    className="bg-transparent border-none text-muted-foreground font-bold py-3 px-5 cursor-pointer"
                  >
                    Voltar
                  </button>
                  <button
                    onClick={() => handleResponder(aprovacao.id, 'rejeitada')}
                    disabled={!motivo || respondingId !== null}
                    className="bg-destructive text-primary-foreground border-none py-3 px-6 rounded-xl font-extrabold cursor-pointer transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Confirmar Rejeição
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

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
