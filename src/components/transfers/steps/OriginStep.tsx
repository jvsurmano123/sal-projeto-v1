import React from 'react';
import type { PastureDisponivel } from '../../../types';
import PastoSelector from '../PastoSelector';
import ValidationMessage from '../../../components/common/ValidationMessage';

interface OriginStepProps {
  selectedPastoId: string | null;
  onSelect: (pasto: PastureDisponivel) => void;
  isValid: boolean;
  error?: string;
}

const OriginStep: React.FC<OriginStepProps> = ({
  selectedPastoId,
  onSelect,
  isValid,
  error,
}) => {
  return (
    <div>
      <h3
        style={{
          margin: '0 0 8px 0',
          fontSize: '20px',
          fontWeight: 700,
          color: 'var(--text-primary, #000000)',
        }}
      >
        Passo 1: Selecione o Pasto de Origem
      </h3>
      <p
        style={{
          margin: '0 0 24px 0',
          fontSize: '14px',
          color: 'var(--text-secondary, #616161)',
        }}
      >
        Escolha o pasto de onde os animais sero removidos. Apenas pastos com
        lotes disponveis so exibidos.
      </p>

      {!isValid && (
        <ValidationMessage
          tipo="erro"
          problema="Selecione um pasto de origem"
          causa=" necessrio escolher um pasto para continuar."
          acao="Clique em um dos pastos disponveis acima."
        />
      )}

      {error && (
        <ValidationMessage
          tipo="erro"
          problema={error}
          causa="Ocorreu um erro ao carregar os pastos."
          acao="Tente novamente em instantes."
        />
      )}

      <PastoSelector
        selectedPastoId={selectedPastoId}
        onSelect={onSelect}
        onlyWithLote
      />
    </div>
  );
};

export default OriginStep;
