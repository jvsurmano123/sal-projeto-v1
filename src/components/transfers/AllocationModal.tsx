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
      <div className="bg-white dark:bg-[#243028] dark:border dark:border-green-500/20 w-full max-w-[min(540px,calc(100vw-40px))] rounded-[32px] relative overflow-hidden shadow-2xl flex flex-col max-h-[min(90vh,900px)] min-h-0 animate-[modalSpring_0.5s_cubic-bezier(0.175,0.885,0.32,1.275)] max-sm:rounded-t-[24px] max-sm:fixed max-sm:bottom-0 max-sm:mb-0">
        {/* Glossy overlay */}
        <div className="absolute top-0 left-0 right-0 h-[120px] bg-gradient-to-b from-white/[0.08] to-transparent pointer-events-none" />

        <div className="p-8 pb-6 flex justify-between items-start max-sm:px-5 max-sm:pr-5">
          <div>
            <h3 className="text-1.5rem font-black text-white m-0 tracking-tight">Alocar Animais</h3>
            <p className="text-[0.9rem] text-[#c8c7c2] mt-1 font-medium m-0">Selecione os pastos de destino</p>
          </div>
          <button onClick={onCancel} className="bg-[var(--glass-border)] border-none text-[#c8c7c2] w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer transition-all hover:bg-[var(--primary-dark)] hover:text-white">
            <X size={20} />
          </button>
        </div>

        <div className="mx-8 mb-6 bg-[var(--primary-dark)] rounded-[20px] p-5 flex items-center text-white shadow-lg max-sm:mx-5 max-sm:mr-5">
          <div className="flex-1 flex flex-col gap-1">
            <span className="text-[0.65rem] font-extrabold tracking-widest opacity-70">TOTAL A RECEBER</span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-1.75rem font-black leading-none">{totalReceber}</span>
              <span className="text-[0.7rem] font-bold opacity-80">ANIMAIS</span>
            </div>
          </div>
          <div className="w-px h-10 bg-white/10 mx-5" />
          <div className="flex-1 flex flex-col gap-1">
            <span className="text-[0.65rem] font-extrabold tracking-widest opacity-70">RESTANTE</span>
            <div className={`flex items-baseline gap-1.5 ${restaAlocar === 0 ? 'text-[#c9e265]' : restaAlocar < 0 ? 'text-[#ff4757]' : ''}`}>
              <span className="text-1.75rem font-black leading-none">{restaAlocar}</span>
              <span className="text-[0.7rem] font-bold opacity-80">PENDENTE</span>
            </div>
          </div>
        </div>

        <div className="px-8 pb-8 overflow-y-auto flex-1 max-sm:px-5">
          <p className="text-[0.95rem] text-[#c8c7c2] mb-5 leading-relaxed">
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
              className="w-full p-4 rounded-2xl border-2 border-dashed border-[var(--glass-border)] bg-transparent text-[#c9e265] font-bold text-[0.95rem] flex items-center justify-center gap-3 cursor-pointer transition-all hover:bg-green-500/5 hover:border-[#c9e265]"
            >
              <div className="text-xl font-bold">+</div>
              <span>Adicionar Pasto de Destino</span>
            </button>
          )}

          {showAddPasto && (
            <div className="bg-[var(--main-bg)] border border-[var(--glass-border)] rounded-[20px] p-5 max-h-[min(50vh,360px)] min-h-0 overflow-auto animate-[slideUpFade_0.3s_ease-out]">
              <div className="flex justify-between mb-3">
                <span className="text-[0.7rem] font-extrabold text-[#c8c7c2]">SELECIONE O PASTO</span>
                <button onClick={() => setShowAddPasto(false)} className="bg-transparent border-none text-[#c9e265] font-bold text-[0.85rem] cursor-pointer">Cancelar</button>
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
          <div className="mx-8 mb-6 py-3.5 px-5 bg-red-500/8 rounded-[14px] text-[#ff4757] flex items-center gap-3 text-[0.85rem] font-semibold max-sm:mx-5 max-sm:mr-5">
            <AlertTriangle size={18} />
            <span>A soma deve ser igual a {totalReceber} ({somaAlocada} alocados)</span>
          </div>
        )}

        <div className="p-6 px-8 pb-8 bg-[var(--main-bg)] flex gap-3 border-t border-[var(--glass-border)] max-sm:px-5">
          <button onClick={onCancel} className="flex-1 h-14 bg-white dark:bg-white/5 border border-[var(--glass-border)] rounded-2xl text-[#c8c7c2] font-bold cursor-pointer transition-all hover:bg-gray-100 dark:hover:bg-white/10">
            Voltar
          </button>
          <button
            onClick={() => onConfirm(destinos)}
            disabled={!canConfirm || isSubmitting}
            className="flex-[2] h-14 bg-[#c9e265] text-white border-none rounded-2xl font-extrabold text-base flex items-center justify-center gap-2.5 cursor-pointer shadow-lg shadow-green-500/25 transition-all hover:-translate-y-0.5 hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none"
          >
            {isSubmitting ? (
              <div className="w-6 h-6 border-[3px] border-white/30 border-t-white rounded-full animate-spin" />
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
