import React from 'react';
import type { TransferenciaDestino } from '@/types';
import { X } from 'lucide-react';
import QuantityInput from './QuantityInput';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface DestinationRowProps {
  destino: TransferenciaDestino;
  onRemove: (pastureDestinoId: string) => void;
  onQuantityChange: (pastureDestinoId: string, quantidade: number) => void;
  maxAvailable: number;
  canRemove: boolean;
  /** Quando informado e o destino está vazio, mostra o campo "Nome do lote no destino". */
  onNomeLoteChange?: (pastureDestinoId: string, nomeLote: string) => void;
  /** Nome do lote de origem (padrão e placeholder do campo). */
  loteOrigemNome?: string;
  /** Transferência total para um único pasto vazio: o próprio lote muda de pasto. */
  loteSeraMovido?: boolean;
  /** Esconde o campo de quantidade (ex.: transferência total). */
  hideQuantity?: boolean;
}

const DestinationRow: React.FC<DestinationRowProps> = ({
  destino,
  onRemove,
  onQuantityChange,
  maxAvailable,
  canRemove,
  onNomeLoteChange,
  loteOrigemNome,
  loteSeraMovido = false,
  hideQuantity = false,
}) => {
  const inputId = `nome-lote-${destino.pasture_destino_id}`;
  const ajudaId = `${inputId}-ajuda`;
  const mostrarNomeLote = !!onNomeLoteChange && destino.pasto_vazio === true;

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

      {!hideQuantity && (
        <QuantityInput
          value={destino.quantidade}
          onChange={(qtd) => onQuantityChange(destino.pasture_destino_id, qtd)}
          maxAvailable={maxAvailable}
          label=""
        />
      )}

      {mostrarNomeLote && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={inputId} className="text-sm font-semibold text-foreground">
            Nome do lote no destino
          </Label>
          <Input
            id={inputId}
            type="text"
            value={destino.nome_lote ?? ''}
            onChange={(e) => onNomeLoteChange!(destino.pasture_destino_id, e.target.value)}
            placeholder={loteOrigemNome || 'Nome do lote'}
            maxLength={120}
            aria-describedby={ajudaId}
            className="h-11 rounded-none bg-secondary border-border text-foreground"
          />
          <p id={ajudaId} className="text-xs text-muted-foreground m-0">
            {loteSeraMovido
              ? 'Pasto vazio: o lote inteiro vai para cá, com o mesmo nome. Mude só se quiser renomear.'
              : 'Pasto vazio: será criado um lote com este nome. Se deixar em branco, vale o nome do lote de origem.'}
          </p>
        </div>
      )}

      {!destino.pasto_vazio && destino.lote_atual_nome && (
        <p className="text-xs text-muted-foreground m-0">
          Os animais serão somados ao lote{' '}
          <strong className="text-foreground">{destino.lote_atual_nome}</strong>, que já está
          neste pasto.
        </p>
      )}
    </div>
  );
};

export default DestinationRow;
