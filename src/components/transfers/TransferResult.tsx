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
              size={80}
              color="var(--warning, #EF6C00)"
              style={{ marginBottom: '24px' }}
            />
          ) : (
            <CheckCircle
              size={80}
              color="var(--success, #2E7D32)"
              style={{ marginBottom: '24px' }}
            />
          )}
          <h2
            style={{
              margin: '0 0 12px 0',
              fontSize: '28px',
              fontWeight: 800,
              color: 'var(--text-primary, #000000)',
            }}
          >
            {offline
              ? 'Transferência Salva!'
              : 'Transferência Concluída!'}
          </h2>
          <p
            style={{
              margin: '0 0 32px 0',
              fontSize: '16px',
              lineHeight: 1.5,
              color: 'var(--text-secondary, #616161)',
              maxWidth: '400px',
            }}
          >
            {offline
              ? 'A transferência foi salva e será sincronizada automaticamente quando você estiver online.'
              : 'Os animais foram transferidos com sucesso para o(s) pasto(s) de destino.'}
          </p>
        </>
      ) : (
        <>
          <XCircle
            size={80}
            color="var(--error, #C62828)"
            style={{ marginBottom: '24px' }}
          />
          <h2
            style={{
              margin: '0 0 12px 0',
              fontSize: '28px',
              fontWeight: 800,
              color: 'var(--text-primary, #000000)',
            }}
          >
            Não foi possível transferir
          </h2>
          <p
            style={{
              margin: '0 0 32px 0',
              fontSize: '16px',
              lineHeight: 1.5,
              color: 'var(--error, #C62828)',
              maxWidth: '400px',
            }}
          >
            {errorMessage || 'Ocorreu um erro ao processar a transferência. Verifique os dados e tente novamente.'}
          </p>
        </>
      )}

      <div className="transfer-result-buttons">
        <button
          onClick={onNewTransfer}
          className="transfer-btn transfer-btn-secondary"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
          }}
        >
          <Plus size={20} />
          Nova Transferência
        </button>
        <button
          onClick={onBackToPastures}
          className="transfer-btn transfer-btn-primary"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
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
