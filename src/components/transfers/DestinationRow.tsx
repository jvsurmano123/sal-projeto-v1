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
    <div className="destination-row-card">
      <div className="destination-row-header">
        <span className="destination-row-name">
          {destino.pasture_destino_nome}
        </span>
        {canRemove && (
          <button
            onClick={() => onRemove(destino.pasture_destino_id)}
            aria-label={`Remover destino ${destino.pasture_destino_nome}`}
            className="destination-row-remove"
          >
            <X size={22} />
          </button>
        )}
      </div>
      <QuantityInput
        value={destino.quantidade}
        onChange={(qtd) => onQuantityChange(destino.pasture_destino_id, qtd)}
        maxAvailable={maxAvailable}
        label=""
      />
    </div>
  );
};

export default DestinationRow;
