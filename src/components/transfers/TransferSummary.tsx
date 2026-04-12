import React from 'react';
import type { TransferenciaDestino } from '../../types';
import { useOfflineSync } from '../../hooks/useOfflineSync';
import { ArrowRight, Wifi, WifiOff } from 'lucide-react';

interface TransferSummaryProps {
  origemNome: string;
  tipo: 'total' | 'parcial';
  quantidadeTotal: number;
  destinos: TransferenciaDestino[];
  quantidadeDisponivel?: number;
}

const TransferSummary: React.FC<TransferSummaryProps> = ({
  origemNome,
  tipo,
  quantidadeTotal,
  destinos,
  quantidadeDisponivel,
}) => {
  const { isOnline } = useOfflineSync();

  return (
    <div
      style={{
        padding: '16px',
        borderRadius: '12px',
        border: '1px solid var(--border, #E0E0E0)',
        background: 'var(--bg-secondary, #F5F5F5)',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '12px',
        }}
      >
        <h4
          style={{
            margin: 0,
            fontSize: '16px',
            fontWeight: 700,
            color: 'var(--text-primary, #000000)',
          }}
        >
          Resumo da Transferncia
        </h4>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            fontSize: '12px',
            color: isOnline
              ? 'var(--success, #2E7D32)'
              : 'var(--error, #C62828)',
            fontWeight: 600,
          }}
        >
          {isOnline ? <Wifi size={14} /> : <WifiOff size={14} />}
          {isOnline ? 'Online' : 'Offline'}
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          marginBottom: '12px',
          flexWrap: 'wrap',
        }}
      >
        <span
          style={{
            fontSize: '16px',
            fontWeight: 700,
            color: 'var(--text-primary, #000000)',
          }}
        >
          {origemNome}
        </span>
        <ArrowRight size={18} color="var(--accent, #2E7D32)" />
        <span
          style={{
            fontSize: '16px',
            fontWeight: 700,
            color: 'var(--accent, #2E7D32)',
          }}
        >
          {destinos.map((d) => d.pasture_destino_nome).join(', ')}
        </span>
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          paddingTop: '12px',
          borderTop: '1px solid var(--border, #E0E0E0)',
        }}
      >
        <span
          style={{
            fontSize: '14px',
            color: 'var(--text-secondary, #616161)',
          }}
        >
          Tipo:{' '}
          {tipo === 'total' ? 'Transferncia Total' : 'Transferncia Parcial'}
        </span>
        <span
          style={{
            fontSize: '24px',
            fontWeight: 700,
            color: 'var(--text-primary, #000000)',
          }}
        >
          {quantidadeTotal} animais
        </span>
      </div>

      {tipo === 'parcial' && quantidadeDisponivel != null && (
        <div
          style={{
            marginTop: '8px',
            padding: '8px 12px',
            borderRadius: '6px',
            background: 'var(--bg-primary, #FFFFFF)',
            border: '1px solid var(--border, #E0E0E0)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span
            style={{
              fontSize: '14px',
              color: 'var(--text-secondary, #616161)',
            }}
          >
            Permanece em {origemNome}:
          </span>
          <span
            style={{
              fontSize: '18px',
              fontWeight: 700,
              color: 'var(--success, #2E7D32)',
            }}
          >
            {quantidadeDisponivel - quantidadeTotal} animais
          </span>
        </div>
      )}

      {destinos.length > 1 && (
        <div
          style={{
            marginTop: '12px',
            paddingTop: '12px',
            borderTop: '1px solid var(--border, #E0E0E0)',
          }}
        >
          <span
            style={{
              fontSize: '14px',
              fontWeight: 600,
              color: 'var(--text-secondary, #616161)',
            }}
          >
            Distribuio:
          </span>
          {destinos.map((d) => (
            <div
              key={d.pasture_destino_id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginTop: '4px',
              }}
            >
              <span
                style={{
                  fontSize: '14px',
                  color: 'var(--text-primary, #000000)',
                }}
              >
                {d.pasture_destino_nome}
              </span>
              <span
                style={{
                  fontSize: '14px',
                  fontWeight: 700,
                  color: 'var(--text-primary, #000000)',
                }}
              >
                {d.quantidade}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default TransferSummary;
