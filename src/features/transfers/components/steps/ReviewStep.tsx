import React from 'react';
import type { TransferenciaDestino } from '@/types';
import TransferSummary from '../TransferSummary';
import { Button } from '@/components/ui/button';

interface ReviewStepProps {
  origemNome: string;
  loteOrigemNome?: string;
  tipo: 'total' | 'parcial';
  quantidadeTotal: number;
  destinos: TransferenciaDestino[];
  quantidadeDisponivel?: number;
  onConfirm: () => void;
  onBack: () => void;
  isSubmitting: boolean;
  error?: string;
  retiroDestinoNome?: string;
}

const ReviewStep: React.FC<ReviewStepProps> = ({
  origemNome,
  loteOrigemNome,
  tipo,
  quantidadeTotal,
  destinos,
  quantidadeDisponivel,
  onConfirm,
  onBack,
  isSubmitting,
  error,
  retiroDestinoNome,
}) => {
  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-[22px] font-bold text-foreground m-0">
          Confere a transferência
        </h3>
        <p className="text-sm text-muted-foreground mt-1 mb-6">
          Verifique se está tudo certo antes de confirmar.
        </p>
      </div>

      <div className="mb-6">
        <TransferSummary
          origemNome={origemNome}
          loteOrigemNome={loteOrigemNome}
          tipo={tipo}
          quantidadeTotal={quantidadeTotal}
          destinos={destinos}
          quantidadeDisponivel={quantidadeDisponivel}
          retiroDestinoNome={retiroDestinoNome}
        />
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 p-3.5 bg-destructive/8 border border-destructive border-l-4 border-l-destructive rounded-lg mb-4"
        >
          <span className="text-lg font-bold text-destructive flex-shrink-0 leading-none" aria-hidden="true">⚠</span>
          <div>
            <strong className="block text-sm font-bold text-destructive mb-1">{error}</strong>
            <p className="text-xs text-muted-foreground m-0">
              Verifique os dados e tente novamente.
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-3">
        <Button
          onClick={onConfirm}
          disabled={isSubmitting}
          className="w-full py-4.5 rounded-none bg-signal text-primary-foreground text-lg font-bold min-h-[60px] hover:bg-signal/90 disabled:opacity-70 disabled:cursor-not-allowed"
        >
          {isSubmitting ? 'Transferindo Gado...' : 'Confirmar e Transferir'}
        </Button>
        <Button
          variant="ghost"
          onClick={onBack}
          disabled={isSubmitting}
          className="w-full py-3.5 text-muted-foreground font-medium min-h-[48px] hover:text-foreground disabled:opacity-60 disabled:cursor-not-allowed"
        >
          Voltar
        </Button>
      </div>
    </div>
  );
};

export default ReviewStep;
