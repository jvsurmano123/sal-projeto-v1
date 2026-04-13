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
  retiroDestinoNome?: string;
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
  retiroDestinoNome,
}) => {
  return (
    <div>
      <h3
        style={{
          margin: '0 0 6px 0',
          fontSize: '22px',
          fontWeight: 700,
          color: 'var(--text-primary, #000000)',
        }}
      >
        Confere a transferência
      </h3>
      <p
        style={{
          margin: '0 0 24px 0',
          fontSize: '14px',
          color: 'var(--text-secondary, #616161)',
        }}
      >
        Verifique se está tudo certo antes de confirmar.
      </p>

      <div style={{ marginBottom: '24px' }}>
        <TransferSummary
          origemNome={origemNome}
          tipo={tipo}
          quantidadeTotal={quantidadeTotal}
          destinos={destinos}
          quantidadeDisponivel={quantidadeDisponivel}
          retiroDestinoNome={retiroDestinoNome}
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
          flexDirection: 'column',
          gap: '12px',
        }}
      >
        <button
          onClick={onConfirm}
          disabled={isSubmitting}
          style={{
            width: '100%',
            padding: '18px 28px',
            borderRadius: '12px',
            border: 'none',
            background: 'var(--accent, #2E7D32)',
            color: '#FFFFFF',
            fontSize: '18px',
            fontWeight: 700,
            cursor: isSubmitting ? 'not-allowed' : 'pointer',
            minHeight: '60px',
            opacity: isSubmitting ? 0.7 : 1,
          }}
        >
          {isSubmitting ? 'Transferindo Gado...' : 'Confirmar e Transferir'}
        </button>
        <button
          onClick={onBack}
          disabled={isSubmitting}
          style={{
            width: '100%',
            padding: '14px 28px',
            borderRadius: '8px',
            border: 'none',
            background: 'transparent',
            color: 'var(--text-muted, #9E9E9E)',
            fontSize: '14px',
            fontWeight: 500,
            cursor: isSubmitting ? 'not-allowed' : 'pointer',
            minHeight: '48px',
            opacity: isSubmitting ? 0.6 : 1,
          }}
        >
          Voltar
        </button>
      </div>
    </div>
  );
};

export default ReviewStep;
