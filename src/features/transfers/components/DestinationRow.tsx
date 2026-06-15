import React from 'react';
import type { TransferenciaDestino } from '@/types';
import { X } from 'lucide-react';
import QuantityInput from './QuantityInput';
import { Button } from '@/components/ui/button';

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
    <div className="bg-card border border-border rounded-none p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="font-bold text-[15px] text-foreground">
          {destino.pasture_destino_nome}
        </span>
        {canRemove && (
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onRemove(destino.pasture_destino_id)}
            aria-label={`Remover destino ${destino.pasture_destino_nome}`}
            className="h-8 w-8 text-muted-foreground hover:text-destructive"
          >
            <X size={22} />
          </Button>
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
