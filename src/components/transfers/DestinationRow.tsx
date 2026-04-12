import React from 'react';
import type { TransferenciaDestino } from '../../types';
import { X } from 'lucide-react';
import QuantityInput from './QuantityInput';

interface DestinationRowProps {
  destino: TransferenciaDestino;
  onRemove: (pastureDestinoId: string) => void;
  onQuantityChange: (pastureDestinoId: string, quantidade: number) => void;
  maxAvailable: number;
  canRemove: boolean;
}

const DestinationRow: React.FC<DestinationRowProps> = ({
  destino,
  onRemove,
  onQuantityChange,
  maxAvailable,
  canRemove,
}) => {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        padding: '12px',
        borderRadius: '8px',
        border: '1px solid var(--border, #E0E0E0)',
        background: 'var(--bg-primary, #FFFFFF)',
      }}
    >
      <div style={{ flex: 1 }}>
        <span
          style={{
            fontSize: '16px',
            fontWeight: 600,
            color: 'var(--text-primary, #000000)',
          }}
        >
          {destino.pasture_destino_nome}
        </span>
      </div>
      <QuantityInput
        value={destino.quantidade}
        onChange={(qtd) => onQuantityChange(destino.pasture_destino_id, qtd)}
        maxAvailable={maxAvailable}
        label=""
      />
      {canRemove && (
        <button
          onClick={() => onRemove(destino.pasture_destino_id)}
          aria-label={`Remover destino ${destino.pasture_destino_nome}`}
          style={{
            width: '44px',
            height: '44px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: 'none',
            borderRadius: '8px',
            background: 'transparent',
            color: 'var(--error, #C62828)',
            cursor: 'pointer',
            flexShrink: 0,
          }}
        >
          <X size={20} />
        </button>
      )}
    </div>
  );
};

export default DestinationRow;
