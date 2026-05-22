import React from 'react';
import type { PastureDisponivel } from '../../../types';
import PastoSelector from '../PastoSelector';
import ValidationMessage from '../../../components/common/ValidationMessage';

interface OriginStepProps {
  selectedPastoId: string | null;
  onSelect: (pasto: PastureDisponivel) => void;
  isValid: boolean;
  error?: string;
  farmId?: string | null;
}

const OriginStep: React.FC<OriginStepProps> = ({
  selectedPastoId,
  onSelect,
  isValid,
  error,
  farmId,
}) => {
  return (
    <div>
      <h3
        style={{
          margin: '0 0 8px 0',
          fontSize: '22px',
          fontWeight: 700,
          color: 'var(--text-primary, #000000)',
          lineHeight: 1.3,
        }}
      >
        De onde sai o gado?
      </h3>
      <p
        style={{
          margin: '0 0 20px 0',
          fontSize: '15px',
          color: 'var(--text-secondary, #616161)',
          lineHeight: 1.5,
        }}
      >
        Selecione o pasto com os animais que deseja transferir.
      </p>

      {!isValid && (
        <ValidationMessage
          tipo="erro"
          problema="Nenhum pasto de origem selecionado"
          causa="É necessário escolher um pasto de origem para continuar."
          acao="Selecione um dos pastos disponíveis abaixo."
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
        farmId={farmId}
      />
    </div>
  );
};

export default OriginStep;
