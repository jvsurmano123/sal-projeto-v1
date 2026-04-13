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
  retiroDestinoNome?: string;
}

const TransferSummary: React.FC<TransferSummaryProps> = ({
  origemNome,
  tipo,
  quantidadeTotal,
  destinos,
  quantidadeDisponivel,
  retiroDestinoNome,
}) => {
  const { isOnline } = useOfflineSync();

  return (
    <div className="transfer-summary-card">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '16px',
        }}
      >
        <h4
          style={{
            margin: 0,
            fontSize: '17px',
            fontWeight: 700,
            color: 'var(--text-primary, #000000)',
          }}
        >
          Resumo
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

      <div className="transfer-summary-route">
        <span className="transfer-summary-origin">
          {origemNome}
        </span>
        <ArrowRight size={22} className="transfer-summary-arrow" />
        <span className="transfer-summary-dest">
          {retiroDestinoNome || destinos.map((d) => d.pasture_destino_nome).join(', ')}
        </span>
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          paddingTop: '14px',
          borderTop: '2px solid var(--border, #E0E0E0)',
          marginTop: '14px',
        }}
      >
        <span
          style={{
            fontSize: '14px',
            padding: '4px 10px',
            borderRadius: '6px',
            background: tipo === 'total' ? 'rgba(46, 125, 50, 0.1)' : 'rgba(239, 108, 0, 0.1)',
            color: tipo === 'total' ? 'var(--accent, #2E7D32)' : '#EF6C00',
            fontWeight: 600,
          }}
        >
          {retiroDestinoNome ? 'Aguardando Aprovação' : (tipo === 'total' ? 'Lote inteiro' : 'Quantidade')}
        </span>
        <span className="transfer-summary-quantity">
          {quantidadeTotal}
        </span>
      </div>

      {tipo === 'parcial' && quantidadeDisponivel != null && (
        <div
          style={{
            marginTop: '12px',
            padding: '10px 14px',
            borderRadius: '8px',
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
            Fica no pasto:
          </span>
          <span
            style={{
              fontSize: '20px',
              fontWeight: 700,
              color: 'var(--success, #2E7D32)',
            }}
          >
            {quantidadeDisponivel - quantidadeTotal}
          </span>
        </div>
      )}

      {destinos.length > 1 && (
        <div
          style={{
            marginTop: '14px',
            paddingTop: '14px',
            borderTop: '1px solid var(--border, #E0E0E0)',
          }}
        >
          <span
            style={{
              fontSize: '13px',
              fontWeight: 600,
              color: 'var(--text-muted, #9E9E9E)',
              textTransform: 'uppercase',
              letterSpacing: '0.5px',
            }}
          >
            Distribuição:
          </span>
          {destinos.map((d) => (
            <div
              key={d.pasture_destino_id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginTop: '8px',
                padding: '6px 0',
              }}
            >
              <span
                style={{
                  fontSize: '15px',
                  color: 'var(--text-primary, #000000)',
                }}
              >
                {d.pasture_destino_nome}
              </span>
              <span
                style={{
                  fontSize: '16px',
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
