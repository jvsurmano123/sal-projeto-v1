import React, { useState, useEffect } from 'react';
import { TransferService } from '@/services/transferService';
import type { TransferenciaAprovacao, Profile, TransferenciaDestino } from '@/types';
import { Check, X, Clock, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import AllocationModal from './modals/AllocationModal';
import type { RespostaAprovacao } from '@/services/transferService';
import { useConectado } from '@/features/field/hooks/useDadosDoAparelho';

/** As aprovações não ficam no aparelho: responder exige o servidor. */
export const AVISO_APROVACOES_OFFLINE = 'As aprovações precisam de internet. Conecte-se para ver e responder.';

/**
 * Resposta sem sucesso que encerra o pedido: o servidor marcou a transferência como `falha`
 * (ex.: QUANTIDADE_INSUFICIENTE, LOTE_ORIGEM_INVALIDO), ou o pedido já foi respondido/não existe mais.
 * Nesses casos a lista é recarregada e o modal fecha; tentar de novo só daria APROVACAO_JA_RESPONDIDA.
 */
function aprovacaoEncerrada(result: RespostaAprovacao): boolean {
  return (
    result.status === 'falha' ||
    result.code === 'QUANTIDADE_INSUFICIENTE' ||
    result.code === 'APROVACAO_JA_RESPONDIDA' ||
    result.code === 'APROVACAO_NAO_ENCONTRADA'
  );
}

/**
 * Resposta de `responder_aprovacao_transferencia` sem sucesso.
 * QUANTIDADE_INSUFICIENTE: o servidor já marcou a transferência como `falha` e avisou o solicitante,
 * então a aprovação some da lista.
 */
function mensagemFalhaAprovacao(result: RespostaAprovacao, padrao: string): string {
  if (result.code === 'QUANTIDADE_INSUFICIENTE') {
    return 'Não foi possível aprovar: o pasto de origem não tem mais animais suficientes. A transferência foi cancelada e o solicitante foi avisado.';
  }
  return result.message || padrao;
}

interface TransferApprovalsProps {
  profile: Profile;
  /** Mostra um aviso quando não há pendências (na página de Aprovações; no painel fica oculto). */
  mostrarVazio?: boolean;
}

export const TransferApprovals: React.FC<TransferApprovalsProps> = ({
  profile,
  mostrarVazio = false,
}) => {
  const [aprovacoes, setAprovacoes] = useState<TransferenciaAprovacao[]>([]);
  const [loading, setLoading] = useState(true);
  const [respondingId, setRespondingId] = useState<string | null>(null);
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [allocationApproval, setAllocationApproval] = useState<TransferenciaAprovacao | null>(null);
  const [motivo, setMotivo] = useState('');
  const online = useConectado();

  const carregarAprovacoes = async () => {
    try {
      setLoading(true);
      const data = await TransferService.listarAprovacoesPendentes(
        profile.id,
        profile.retiro_ids,
        profile.farm_id
      );
      setAprovacoes(data);
    } catch (err) {
      console.error('Erro ao carregar aprovações:', err);
      toast.error('Não foi possível carregar as aprovações pendentes.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Offline não há o que buscar (nem assinar): a tela mostra o aviso.
    if (!online) return;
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
  }, [profile?.id, profile?.retiro_ids?.join(','), online]);

  const handleResponder = async (id: string, status: 'aprovada' | 'rejeitada') => {
    if (status === 'rejeitada' && !motivo) {
      setRejectId(id);
      return;
    }

    if (status === 'aprovada') {
      const aprov = aprovacoes.find((a) => a.id === id);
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
        toast.error(mensagemFalhaAprovacao(result, 'Erro ao processar resposta'));
        if (aprovacaoEncerrada(result)) {
          setRejectId(null);
          setMotivo('');
          window.dispatchEvent(new CustomEvent('update-approvals-count'));
          carregarAprovacoes();
        }
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error && err.message ? err.message : 'Erro inesperado');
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
        toast.error(mensagemFalhaAprovacao(result, 'Erro ao processar alocação'));
        if (aprovacaoEncerrada(result)) {
          window.dispatchEvent(new CustomEvent('update-approvals-count'));
          setAllocationApproval(null);
          carregarAprovacoes();
        }
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error && err.message ? err.message : 'Erro inesperado');
    } finally {
      setRespondingId(null);
    }
  };

  if (!online) {
    // No painel (sem `mostrarVazio`) fica oculto; na página, explica o motivo.
    if (!mostrarVazio) return null;
    return (
      <div
        role="status"
        className="bg-card border border-border rounded-none py-12 px-6 text-center"
      >
        <p className="font-body text-muted-foreground m-0">{AVISO_APROVACOES_OFFLINE}</p>
      </div>
    );
  }
  if (loading) return null;
  if (aprovacoes.length === 0) {
    if (!mostrarVazio) return null;
    return (
      <div className="bg-card border border-border rounded-none py-12 px-6 text-center">
        <p className="text-muted-foreground m-0">Nenhuma transferência aguardando sua aprovação.</p>
      </div>
    );
  }

  return (
    <div className="pb-10">
      <div className="flex flex-col gap-6">
        {aprovacoes.map((aprovacao) => (
          <Card
            key={aprovacao.id}
            className="p-6 border-border bg-card relative overflow-hidden"
          >
            {/* Header */}
            <div className="flex justify-between items-start mb-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-warning text-primary-foreground rounded-xl flex items-center justify-center font-extrabold text-lg">
                  {aprovacao.transferencia?.usuario_nome?.charAt(0) || 'U'}
                </div>
                <div>
                  <span className="text-[0.65rem] font-extrabold text-muted-foreground tracking-widest block">
                    SOLICITADO POR
                  </span>
                  <p className="text-base font-bold text-foreground m-0">
                    {aprovacao.transferencia?.usuario_nome}
                  </p>
                </div>
              </div>
              <Badge variant="secondary" className="flex items-center gap-1.5 text-[0.75rem] font-semibold">
                <Clock size={12} />
                {new Date(aprovacao.created_at).toLocaleDateString('pt-BR')}
              </Badge>
            </div>

            {/* Route info */}
            <div className="flex items-center gap-5 bg-secondary p-5 rounded-none mb-6 max-sm:flex-col max-sm:gap-4 max-sm:items-start">
              <div className="flex-1">
                <span className="text-[0.65rem] font-extrabold text-signal block mb-1">
                  ORIGEM
                </span>
                <p className="text-lg font-extrabold text-foreground m-0 leading-tight">
                  {aprovacao.transferencia?.retiro_origem_nome}
                </p>
                <p className="text-[0.85rem] text-muted-foreground mt-0.5 m-0">
                  {aprovacao.transferencia?.pasture_origem_nome}
                </p>
                {aprovacao.transferencia?.lote_origem_nome && (
                  <p className="text-[0.85rem] text-foreground font-semibold mt-0.5 m-0">
                    Lote {aprovacao.transferencia.lote_origem_nome}
                  </p>
                )}
              </div>

              <div className="flex flex-col items-center gap-2.5 min-w-[100px] max-sm:w-full max-sm:min-w-0 max-sm:flex-row max-sm:justify-center">
                <div className="w-full h-0.5 bg-gradient-to-r from-signal to-signal relative flex items-center justify-center max-sm:hidden">
                  <ChevronRight className="absolute -right-2 text-signal" />
                </div>
                <div className="bg-signal text-primary-foreground px-3.5 py-1.5 rounded-full flex flex-col items-center shadow-lg shadow-signal/30 max-sm:px-3 max-sm:py-1">
                  <span className="text-xl font-black leading-none">
                    {aprovacao.transferencia?.quantidade_total}
                  </span>
                  <span className="text-[0.55rem] font-extrabold tracking-widest">CABEÇAS</span>
                </div>
              </div>

              <div className="flex-1 max-sm:text-center">
                <span className="text-[0.65rem] font-extrabold text-signal block mb-1">
                  DESTINO
                </span>
                <p className="text-lg font-extrabold text-foreground m-0 leading-tight">
                  {aprovacao.transferencia?.retiro_destino_nome}
                </p>
                <p className="text-[0.85rem] text-muted-foreground mt-0.5 m-0">Seu Retiro</p>
              </div>
            </div>

            {/* Action buttons */}
            <div className="grid grid-cols-2 gap-4 max-sm:grid-cols-1">
              <Button
                variant="outline"
                className="h-14 rounded-none font-extrabold text-base gap-2.5 hover:bg-destructive hover:text-primary-foreground hover:border-destructive"
                onClick={() => setRejectId(aprovacao.id)}
                disabled={respondingId !== null}
              >
                <X size={20} />
                <span>Rejeitar</span>
              </Button>

              <Button
                className="h-14 rounded-none bg-signal text-primary-foreground font-extrabold text-base gap-2.5 shadow-lg shadow-signal/25 hover:bg-signal/90"
                onClick={() => handleResponder(aprovacao.id, 'aprovada')}
                disabled={respondingId !== null}
              >
                {respondingId === aprovacao.id ? (
                  <div className="w-6 h-6 border-[3px] border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
                ) : (
                  <>
                    <Check size={20} />
                    <span>Aprovar</span>
                  </>
                )}
              </Button>
            </div>

            {/* Reject form */}
            {rejectId === aprovacao.id && (
              <div className="mt-6 border-t border-dashed border-border pt-6">
                <textarea
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                  placeholder="Descreva o motivo da rejeição..."
                  className="w-full min-h-[100px] bg-secondary border border-border rounded-2xl p-4 text-foreground text-base resize-none mb-4 focus:outline-none focus:border-destructive"
                  autoFocus
                />
                <div className="flex justify-end gap-3">
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setRejectId(null);
                      setMotivo('');
                    }}
                    className="text-muted-foreground font-bold"
                  >
                    Voltar
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={() => handleResponder(aprovacao.id, 'rejeitada')}
                    disabled={!motivo || respondingId !== null}
                    className="rounded-xl font-extrabold"
                  >
                    Confirmar Rejeição
                  </Button>
                </div>
              </div>
            )}
          </Card>
        ))}
      </div>

      {allocationApproval && (
        <AllocationModal
          aprovacao={allocationApproval}
          onCancel={() => setAllocationApproval(null)}
          onConfirm={handleConfirmAllocation}
          isSubmitting={respondingId === allocationApproval.id}
          userId={profile.id}
        />
      )}
    </div>
  );
};

export default TransferApprovals;
