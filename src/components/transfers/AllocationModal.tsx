import React, { useState } from 'react';
import type { TransferenciaAprovacao, PastureDisponivel, TransferenciaDestino } from '../../types';
import PastoSelector from './PastoSelector';
import DestinationRow from './DestinationRow';
import { Check, X, AlertTriangle } from 'lucide-react';

interface AllocationModalProps {
  aprovacao: TransferenciaAprovacao;
  onConfirm: (destinos: TransferenciaDestino[]) => void;
  onCancel: () => void;
  isSubmitting: boolean;
}

const AllocationModal: React.FC<AllocationModalProps> = ({
  aprovacao,
  onConfirm,
  onCancel,
  isSubmitting
}) => {
  const [destinos, setDestinos] = useState<TransferenciaDestino[]>([]);
  const [showAddPasto, setShowAddPasto] = useState(false);
  const totalReceber = aprovacao.transferencia?.quantidade_total || 0;
  const somaAlocada = destinos.reduce((sum, d) => sum + d.quantidade, 0);
  const restaAlocar = totalReceber - somaAlocada;

  const handleAddPasto = (pasto: PastureDisponivel) => {
    if (destinos.some(d => d.pasture_destino_id === pasto.id)) return;
    const novoDestino: TransferenciaDestino = {
      pasture_destino_id: pasto.id,
      pasture_destino_nome: pasto.nome,
      quantidade: destinos.length === 0 ? totalReceber : 0
    };
    setDestinos([...destinos, novoDestino]);
    setShowAddPasto(false);
  };

  const handleRemoveDestino = (id: string) => {
    setDestinos(destinos.filter(d => d.pasture_destino_id !== id));
  };

  const handleQuantityChange = (id: string, qtd: number) => {
    setDestinos(destinos.map(d =>
      d.pasture_destino_id === id ? { ...d, quantidade: qtd } : d
    ));
  };

  const canConfirm = somaAlocada === totalReceber && destinos.length > 0;

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[2000] p-5 flex items-center justify-center animate-[fadeIn_0.3s_ease-out]">
      <div className="bg-background dark:bg-card dark:border dark:border-signal/20 w-full max-w-[min(540px,calc(100vw-40px))] rounded-none relative overflow-hidden shadow-2xl flex flex-col max-h-[min(90vh,900px)] min-h-0 animate-[modalSpring_0.5s_cubic-bezier(0.175,0.885,0.32,1.275)] max-sm:rounded-t-[24px] max-sm:fixed max-sm:bottom-0 max-sm:mb-0">
        {/* Glossy overlay */}
        <div className="absolute top-0 left-0 right-0 h-[120px] bg-gradient-to-b from-white/[0.08] to-transparent pointer-events-none" />

        <div className="p-8 pb-6 flex justify-between items-start max-sm:px-5 max-sm:pr-5">
          <div>
            <h3 className="text-1.5rem font-black text-primary-foreground m-0 tracking-tight">Alocar Animais</h3>
            <p className="text-[0.9rem] text-muted-foreground mt-1 font-medium m-0">Selecione os pastos de destino</p>
          </div>
          <button onClick={onCancel} className="bg-border/20 border-none text-muted-foreground w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer transition-all hover:bg-[var(--primary-dark)] hover:text-primary-foreground">
            <X size={20} />
          </button>
        </div>

        <div className="mx-8 mb-6 bg-[var(--primary-dark)] rounded-none p-5 flex items-center text-primary-foreground shadow-lg max-sm:mx-5 max-sm:mr-5">
          <div className="flex-1 flex flex-col gap-1">
            <span className="text-[0.65rem] font-extrabold tracking-widest opacity-70">TOTAL A RECEBER</span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-1.75rem font-black leading-none">{totalReceber}</span>
              <span className="text-[0.7rem] font-bold opacity-80">ANIMAIS</span>
            </div>
          </div>
          <div className="w-px h-10 bg-background/10 mx-5" />
          <div className="flex-1 flex flex-col gap-1">
            <span className="text-[0.65rem] font-extrabold tracking-widest opacity-70">RESTANTE</span>
            <div className={`flex items-baseline gap-1.5 ${restaAlocar === 0 ? 'text-signal' : restaAlocar < 0 ? 'text-destructive' : ''}`}>
              <span className="text-1.75rem font-black leading-none">{restaAlocar}</span>
              <span className="text-[0.7rem] font-bold opacity-80">PENDENTE</span>
            </div>
          </div>
        </div>

        <div className="px-8 pb-8 overflow-y-auto flex-1 max-sm:px-5">
          <p className="text-[0.95rem] text-muted-foreground mb-5 leading-relaxed">
            Escolha os pastos do retiro <strong>{aprovacao.transferencia?.retiro_destino_nome}</strong>:
          </p>

          <div className="flex flex-col gap-4 mb-6">
            {destinos.map((d) => (
              <DestinationRow
                key={d.pasture_destino_id}
                destino={d}
                onRemove={handleRemoveDestino}
                onQuantityChange={handleQuantityChange}
                maxAvailable={totalReceber}
                canRemove={true}
              />
            ))}
          </div>

          {!showAddPasto && (
            <button
              onClick={() => setShowAddPasto(true)}
              className="w-full p-4 rounded-2xl border-2 border-dashed border bg-transparent text-signal font-bold text-[0.95rem] flex items-center justify-center gap-3 cursor-pointer transition-all hover:bg-signal/5 hover:border-signal"
            >
              <div className="text-xl font-bold">+</div>
              <span>Adicionar Pasto de Destino</span>
            </button>
          )}

          {showAddPasto && (
            <div className="bg-background border border rounded-none p-5 max-h-[min(50vh,360px)] min-h-0 overflow-auto animate-[slideUpFade_0.3s_ease-out]">
              <div className="flex justify-between mb-3">
                <span className="text-[0.7rem] font-extrabold text-muted-foreground">SELECIONE O PASTO</span>
                <button onClick={() => setShowAddPasto(false)} className="bg-transparent border-none text-signal font-bold text-[0.85rem] cursor-pointer">Cancelar</button>
              </div>
              <PastoSelector
                selectedPastoId={null}
                onSelect={handleAddPasto}
                excludedPastoIds={destinos.map(d => d.pasture_destino_id)}
                retiroId={aprovacao.retiro_destino_id}
              />
            </div>
          )}
        </div>

        {somaAlocada !== totalReceber && destinos.length > 0 && (
          <div className="mx-8 mb-6 py-3.5 px-5 bg-destructive/8 rounded-none text-destructive flex items-center gap-3 text-[0.85rem] font-semibold max-sm:mx-5 max-sm:mr-5">
            <AlertTriangle size={18} />
            <span>A soma deve ser igual a {totalReceber} ({somaAlocada} alocados)</span>
          </div>
        )}

        <div className="p-6 px-8 pb-8 bg-background flex gap-3 border-t border max-sm:px-5">
          <button onClick={onCancel} className="flex-1 h-14 bg-background dark:bg-muted border border rounded-2xl text-muted-foreground font-bold cursor-pointer transition-all hover:bg-muted dark:hover:bg-muted">
            Voltar
          </button>
          <button
            onClick={() => onConfirm(destinos)}
            disabled={!canConfirm || isSubmitting}
            className="flex-[2] h-14 bg-signal text-primary-foreground border-none rounded-2xl font-extrabold text-base flex items-center justify-center gap-2.5 cursor-pointer shadow-lg shadow-green-500/25 transition-all hover:-translate-y-0.5 hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none"
          >
            {isSubmitting ? (
              <div className="w-6 h-6 border-[3px] border border-t-primary-foreground rounded-full animate-spin" />
            ) : (
              <>
                <Check size={20} />
                <span>Confirmar Alocação</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default AllocationModal;
