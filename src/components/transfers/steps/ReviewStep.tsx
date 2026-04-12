import React from 'react';
import type { TransferenciaDestino } from '../../../types';
import TransferSummary from '../TransferSummary';
import ValidationMessage from '../../../components/common/ValidationMessage';

interface ReviewStepProps {
  origemNome: string;
  tipo: 'total' | 'parcial';
  quantidadeTotal: number;
  destinos: TransferenciaDestino[];
  quantidadeDisponivel?: number;
  onConfirm: () => void;
  onBack: () => void;
  isSubmitting: boolean;
  error?: string;
}

const ReviewStep: React.FC<ReviewStepProps> = ({
  origemNome,
  tipo,
  quantidadeTotal,
  destinos,
  quantidadeDisponivel,
  onConfirm,
  onBack,
  isSubmitting,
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
        Passo 3: Revise e Confirme
      </h3>
      <p
        style={{
          margin: '0 0 24px 0',
          fontSize: '14px',
          color: 'var(--text-secondary, #616161)',
        }}
      >
        Verifique os dados abaixo antes de confirmar a transferncia.
      </p>

      <div style={{ marginBottom: '24px' }}>
        <TransferSummary
          origemNome={origemNome}
          tipo={tipo}
          quantidadeTotal={quantidadeTotal}
          destinos={destinos}
          quantidadeDisponivel={quantidadeDisponivel}
        />
      </div>

      {error && (
        <div style={{ marginBottom: '16px' }}>
          <ValidationMessage
            tipo="erro"
            problema={error}
            causa="A transferncia no pde ser concluda."
            acao="Verifique os dados e tente novamente."
          />
        </div>
      )}

      <div
        style={{
          display: 'flex',
          gap: '12px',
          justifyContent: 'flex-end',
        }}
      >
        <button
          onClick={onBack}
          disabled={isSubmitting}
          style={{
            padding: '14px 28px',
            borderRadius: '8px',
            border: '2px solid var(--border, #E0E0E0)',
            background: 'var(--bg-primary, #FFFFFF)',
            color: 'var(--text-primary, #000000)',
            fontSize: '16px',
            fontWeight: 600,
            cursor: isSubmitting ? 'not-allowed' : 'pointer',
            minHeight: '56px',
            opacity: isSubmitting ? 0.6 : 1,
          }}
        >
          Voltar
        </button>
        <button
          onClick={onConfirm}
          disabled={isSubmitting}
          style={{
            padding: '14px 28px',
            borderRadius: '8px',
            border: 'none',
            background: 'var(--accent, #2E7D32)',
            color: '#FFFFFF',
            fontSize: '16px',
            fontWeight: 700,
            cursor: isSubmitting ? 'not-allowed' : 'pointer',
            minHeight: '56px',
            opacity: isSubmitting ? 0.7 : 1,
          }}
        >
          {isSubmitting ? 'Processando...' : 'Confirmar Transferncia'}
        </button>
      </div>
    </div>
  );
};

export default ReviewStep;
