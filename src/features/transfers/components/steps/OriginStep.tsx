import React from 'react';
import type { PastureDisponivel } from '@/types';
import PastoSelector from '../PastoSelector';

interface OriginStepProps {
  selectedPastoId: string | null;
  /** Nome do lote que está no pasto escolhido (o lote que será transferido). */
  loteOrigemNome?: string;
  quantidadeOrigem?: number;
  onSelect: (pasto: PastureDisponivel) => void;
  isValid: boolean;
  error?: string;
  farmId?: string | null;
  /** Usuário logado (escopo do banco local). */
  userId?: string | null;
}

const OriginStep: React.FC<OriginStepProps> = ({
  selectedPastoId,
  loteOrigemNome,
  quantidadeOrigem,
  onSelect,
  isValid,
  error,
  farmId,
  userId,
}) => {
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-[22px] font-bold text-foreground leading-tight m-0">
          De onde sai o gado?
        </h3>
        <p className="text-[15px] text-muted-foreground leading-relaxed mt-1 mb-5">
          Selecione o pasto com os animais que deseja transferir.
        </p>
      </div>

      {!isValid && (
        <div
          role="alert"
          className="flex items-start gap-3 p-3.5 bg-destructive/8 border border-destructive border-l-4 border-l-destructive rounded-lg mb-3"
        >
          <span className="text-lg font-bold text-destructive flex-shrink-0 leading-none" aria-hidden="true">⚠</span>
          <div>
            <strong className="block text-sm font-bold text-destructive mb-1">
              Nenhum pasto de origem selecionado
            </strong>
            <p className="text-xs text-muted-foreground m-0">
              É necessário escolher um pasto de origem para continuar.
            </p>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 p-3.5 bg-destructive/8 border border-destructive border-l-4 border-l-destructive rounded-lg mb-3"
        >
          <span className="text-lg font-bold text-destructive flex-shrink-0 leading-none" aria-hidden="true">⚠</span>
          <div>
            <strong className="block text-sm font-bold text-destructive mb-1">{error}</strong>
            <p className="text-xs text-muted-foreground m-0">
              Tente novamente em instantes.
            </p>
          </div>
        </div>
      )}

      {selectedPastoId && (
        <div className="p-3.5 bg-card border border-signal rounded-none" aria-live="polite">
          <span className="block text-[0.65rem] font-extrabold tracking-widest text-muted-foreground uppercase">
            Lote que será transferido
          </span>
          <span className="block text-base font-bold text-foreground mt-0.5">
            {loteOrigemNome || 'Lote sem nome'}
            {quantidadeOrigem != null && (
              <span className="text-muted-foreground font-semibold">
                {' '}
                · {quantidadeOrigem} {quantidadeOrigem === 1 ? 'animal' : 'animais'}
              </span>
            )}
          </span>
        </div>
      )}

      <PastoSelector
        selectedPastoId={selectedPastoId}
        onSelect={onSelect}
        onlyWithLote
        farmId={farmId}
        userId={userId}
      />
    </div>
  );
};

export default OriginStep;
