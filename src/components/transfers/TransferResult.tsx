import React from 'react';
import { CheckCircle, XCircle, RefreshCw, ArrowLeft, Plus } from 'lucide-react';

interface TransferResultProps {
  success: boolean;
  offline?: boolean;
  errorMessage?: string;
  onNewTransfer: () => void;
  onBackToPastures: () => void;
}

const TransferResult: React.FC<TransferResultProps> = ({
  success,
  offline = false,
  errorMessage,
  onNewTransfer,
  onBackToPastures,
}) => {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '48px 24px',
        textAlign: 'center',
      }}
    >
      {success ? (
        <>
          {offline ? (
            <RefreshCw
              size={64}
              color="var(--warning, #EF6C00)"
              style={{ marginBottom: '24px' }}
            />
          ) : (
            <CheckCircle
              size={64}
              color="var(--success, #2E7D32)"
              style={{ marginBottom: '24px' }}
            />
          )}
          <h2
            style={{
              margin: '0 0 8px 0',
              fontSize: '24px',
              fontWeight: 700,
              color: 'var(--text-primary, #000000)',
            }}
          >
            {offline
              ? 'Transferncia Salva Offline'
              : 'Transferncia Concluda!'}
          </h2>
          <p
            style={{
              margin: '0 0 32px 0',
              fontSize: '16px',
              color: 'var(--text-secondary, #616161)',
              maxWidth: '400px',
            }}
          >
            {offline
              ? 'A transferncia foi salva localmente e ser sincronizada automaticamente quando a conexo for restabelecida.'
              : 'A transferncia foi realizada com sucesso. Os animais foram movidos para o pasto de destino.'}
          </p>
        </>
      ) : (
        <>
          <XCircle
            size={64}
            color="var(--error, #C62828)"
            style={{ marginBottom: '24px' }}
          />
          <h2
            style={{
              margin: '0 0 8px 0',
              fontSize: '24px',
              fontWeight: 700,
              color: 'var(--text-primary, #000000)',
            }}
          >
            Erro na Transferncia
          </h2>
          <p
            style={{
              margin: '0 0 32px 0',
              fontSize: '16px',
              color: 'var(--error, #C62828)',
              maxWidth: '400px',
            }}
          >
            {errorMessage || 'Ocorreu um erro inesperado. Tente novamente.'}
          </p>
        </>
      )}

      <div
        style={{
          display: 'flex',
          gap: '12px',
          flexWrap: 'wrap',
          justifyContent: 'center',
        }}
      >
        <button
          onClick={onNewTransfer}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '14px 28px',
            borderRadius: '8px',
            border: '2px solid var(--border, #E0E0E0)',
            background: 'var(--bg-primary, #FFFFFF)',
            color: 'var(--text-primary, #000000)',
            fontSize: '16px',
            fontWeight: 600,
            cursor: 'pointer',
            minHeight: '56px',
          }}
        >
          <Plus size={20} />
          Nova Transferncia
        </button>
        <button
          onClick={onBackToPastures}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '14px 28px',
            borderRadius: '8px',
            border: 'none',
            background: 'var(--accent, #2E7D32)',
            color: '#FFFFFF',
            fontSize: '16px',
            fontWeight: 700,
            cursor: 'pointer',
            minHeight: '56px',
          }}
        >
          <ArrowLeft size={20} />
          Voltar para Pastos
        </button>
      </div>
    </div>
  );
};

export default TransferResult;
