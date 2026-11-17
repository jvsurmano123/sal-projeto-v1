import React from 'react';
import type { PastureDisponivel } from '@/types';
import { Lock, CheckCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { nomeDoLoteDoPasto } from '../lib/executarTransferenciaRpc';

interface PastoCardProps {
  pasto: PastureDisponivel;
  onSelect: (pasto: PastureDisponivel) => void;
  selected?: boolean;
  disabled?: boolean;
}

const PastoCard: React.FC<PastoCardProps> = ({
  pasto,
  onSelect,
  selected = false,
  disabled = false,
}) => {
  const isBloqueado = !!pasto.bloqueado_por;
  const hasLote = !!pasto.lote_id;
  const nomeLote = nomeDoLoteDoPasto(pasto);
  const categoria =
    pasto.lote_tipo_animal && pasto.lote_tipo_animal !== nomeLote ? pasto.lote_tipo_animal : null;

  const expiraFormatada = pasto.bloqueio_expira
    ? new Date(pasto.bloqueio_expira).toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <button
      type="button"
      onClick={() => !disabled && !isBloqueado && onSelect(pasto)}
      disabled={disabled || isBloqueado}
      className={[
        'flex flex-col gap-3 p-4 text-left cursor-pointer transition-all duration-200 relative rounded-none border',
        selected
          ? 'border-signal bg-signal/5 ring-1 ring-signal'
          : isBloqueado
          ? 'opacity-60 cursor-not-allowed bg-secondary border-border'
          : 'bg-card border-border hover:-translate-y-0.5 hover:shadow-lg hover:border-signal',
      ].join(' ')}
    >
      <div className="flex justify-between items-center">
        <span className="font-extrabold text-[0.95rem] text-foreground">{pasto.nome}</span>
        {selected ? (
          <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-signal text-primary-foreground">
            <CheckCircle size={18} />
          </div>
        ) : isBloqueado ? (
          <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-destructive/10 text-destructive">
            <Lock size={16} />
          </div>
        ) : null}
      </div>

      <div className="flex flex-col gap-1">
        {hasLote ? (
          <>
            <div className="flex items-baseline gap-1">
              <span className="text-xl font-black text-signal">{pasto.lote_quantidade}</span>
              <span className="text-[0.6rem] font-bold text-muted-foreground opacity-80">ANIMAIS</span>
            </div>
            {nomeLote && (
              <span className="text-[0.8rem] font-bold text-foreground leading-tight break-words">
                {nomeLote}
              </span>
            )}
            {categoria && (
              <Badge variant="secondary" className="w-fit text-[0.7rem] font-semibold">
                {categoria}
              </Badge>
            )}
          </>
        ) : (
          <span className="text-[0.8rem] text-foreground italic font-semibold">Vazio</span>
        )}
      </div>

      {isBloqueado && (
        <div className="text-[0.7rem] font-bold text-destructive border-t border-destructive/10 pt-2 mt-1">
          Bloqueado até {expiraFormatada}
        </div>
      )}
    </button>
  );
};

export default PastoCard;
