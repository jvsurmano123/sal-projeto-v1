import React from 'react';
import type { PastureDisponivel } from '../../types';
import { Lock, CheckCircle } from 'lucide-react';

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

  const expiraFormatada = pasto.bloqueio_expira
    ? new Date(pasto.bloqueio_expira).toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <button
      onClick={() => !disabled && !isBloqueado && onSelect(pasto)}
      disabled={disabled || isBloqueado}
      className={`flex flex-col gap-3 p-4 text-left cursor-pointer transition-all duration-200 relative overflow-hidden rounded-[18px] border ${
        selected
          ? 'border-[#c9e265] bg-green-500/5 shadow-[0_0_0_1px_var(--primary-neon)]'
          : isBloqueado
          ? 'opacity-60 cursor-not-allowed bg-[var(--main-bg)] border-white/[0.16]'
          : 'bg-white dark:bg-white/[0.03] border-[var(--glass-border)] hover:-translate-y-0.5 hover:shadow-lg hover:border-[#c9e265]'
      }`}
    >
      <div className="flex justify-between items-center">
        <span className="font-extrabold text-[0.95rem] text-white">{pasto.nome}</span>
        {selected ? (
          <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-[#c9e265] text-white">
            <CheckCircle size={18} />
          </div>
        ) : isBloqueado ? (
          <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-red-500/10 text-[#ff4757]">
            <Lock size={16} />
          </div>
        ) : null}
      </div>

      <div className="flex flex-col gap-1">
        {hasLote ? (
          <>
            <div className="flex items-baseline gap-1">
              <span className="text-xl font-black text-[#c9e265]">{pasto.lote_quantidade}</span>
              <span className="text-[0.6rem] font-bold text-[#c8c7c2] opacity-80">ANIMAIS</span>
            </div>
            <span className="text-[0.7rem] font-semibold text-[#c8c7c2] bg-[var(--glass-border)] px-2 py-0.5 rounded-md inline-block w-fit">
              {pasto.lote_tipo_animal}
            </span>
          </>
        ) : (
          <span className="text-[0.8rem] text-white italic font-semibold">Vazio</span>
        )}
      </div>

      {isBloqueado && (
        <div className="text-[0.7rem] font-bold text-[#ff4757] border-t border-red-500/10 pt-2 mt-1">
          Bloqueado até {expiraFormatada}
        </div>
      )}
    </button>
  );
};

export default PastoCard;
