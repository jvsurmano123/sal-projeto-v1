import React, { useState } from 'react';
import type { TransferenciaAprovacao, PastureDisponivel, TransferenciaDestino } from '@/types';
import PastoSelector from '../PastoSelector';
import DestinationRow from '../DestinationRow';
import { Check, AlertTriangle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { isPastoVazio, nomeDoLoteDoPasto } from '../../lib/executarTransferenciaRpc';

interface AllocationModalProps {
  aprovacao: TransferenciaAprovacao;
  onConfirm: (destinos: TransferenciaDestino[]) => void;
  onCancel: () => void;
  isSubmitting: boolean;
  /** Usuário logado (escopo do banco local de onde vêm os pastos). */
  userId?: string | null;
}

const AllocationModal: React.FC<AllocationModalProps> = ({
  aprovacao,
  onConfirm,
  onCancel,
  isSubmitting,
  userId = null,
}) => {
  const [destinos, setDestinos] = useState<TransferenciaDestino[]>([]);
  const [showAddPasto, setShowAddPasto] = useState(false);
  const totalReceber = aprovacao.transferencia?.quantidade_total || 0;
  const tipoTransferencia = aprovacao.transferencia?.tipo;
  // Padrão do nome em destino vazio: o nome do lote de origem (coluna nova; registros antigos não têm).
  const loteOrigemNome = aprovacao.transferencia?.lote_origem_nome?.trim() || '';
  const somaAlocada = destinos.reduce((sum, d) => sum + d.quantidade, 0);
  const restaAlocar = totalReceber - somaAlocada;

  const handleAddPasto = (pasto: PastureDisponivel) => {
    if (destinos.some((d) => d.pasture_destino_id === pasto.id)) return;
    const vazio = isPastoVazio(pasto);
    const novoDestino: TransferenciaDestino = {
      pasture_destino_id: pasto.id,
      pasture_destino_nome: pasto.nome,
      quantidade: destinos.length === 0 ? totalReceber : 0,
      pasto_vazio: vazio,
      nome_lote: vazio ? loteOrigemNome : undefined,
      lote_atual_nome: vazio ? null : nomeDoLoteDoPasto(pasto) || null,
    };
    setDestinos([...destinos, novoDestino]);
    setShowAddPasto(false);
  };

  const handleRemoveDestino = (id: string) => {
    setDestinos(destinos.filter((d) => d.pasture_destino_id !== id));
  };

  const handleQuantityChange = (id: string, qtd: number) => {
    setDestinos(
      destinos.map((d) =>
        d.pasture_destino_id === id ? { ...d, quantidade: qtd } : d
      )
    );
  };

  const handleNomeLoteChange = (id: string, nomeLote: string) => {
    setDestinos(
      destinos.map((d) =>
        d.pasture_destino_id === id ? { ...d, nome_lote: nomeLote } : d
      )
    );
  };

  const canConfirm =
    somaAlocada === totalReceber &&
    destinos.length > 0 &&
    destinos.every((d) => d.quantidade > 0);

  return (
    <Dialog open onOpenChange={() => onCancel()}>
      <DialogContent className="max-w-[min(540px,calc(100vw-40px))] max-h-[min(90vh,900px)] overflow-hidden flex flex-col p-0 gap-0">
        <DialogHeader className="p-8 pb-6 max-sm:px-5">
          <DialogTitle className="text-2xl font-black text-foreground tracking-tight">
            Alocar Animais
          </DialogTitle>
          <p className="text-[0.9rem] text-muted-foreground mt-1 font-medium">
            Selecione os pastos de destino
          </p>
        </DialogHeader>

        {/* Totals bar */}
        <div className="mx-8 mb-6 bg-card rounded-none p-5 flex items-center text-foreground shadow-lg max-sm:mx-5 max-sm:mr-5">
          <div className="flex-1 flex flex-col gap-1">
            <span className="text-[0.65rem] font-extrabold tracking-widest opacity-70">
              TOTAL A RECEBER
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-[1.75rem] font-black leading-none">{totalReceber}</span>
              <span className="text-[0.7rem] font-bold opacity-80">ANIMAIS</span>
            </div>
          </div>
          <div className="w-px h-10 bg-background/10 mx-5" />
          <div className="flex-1 flex flex-col gap-1">
            <span className="text-[0.65rem] font-extrabold tracking-widest opacity-70">
              RESTANTE
            </span>
            <div className="flex items-baseline gap-1.5">
              <span
                className={`text-[1.75rem] font-black leading-none ${
                  restaAlocar === 0
                    ? 'text-signal'
                    : restaAlocar < 0
                    ? 'text-destructive'
                    : ''
                }`}
              >
                {restaAlocar}
              </span>
              <span className="text-[0.7rem] font-bold opacity-80">PENDENTE</span>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="px-8 pb-8 overflow-y-auto flex-1 max-sm:px-5">
          {loteOrigemNome && (
            <p className="text-[0.9rem] text-muted-foreground mb-2 leading-relaxed">
              Lote vindo da origem:{' '}
              <strong className="text-foreground">{loteOrigemNome}</strong>
            </p>
          )}
          <p className="text-[0.95rem] text-muted-foreground mb-5 leading-relaxed">
            Escolha os pastos do retiro{' '}
            <strong className="text-foreground">
              {aprovacao.transferencia?.retiro_destino_nome}
            </strong>
            :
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
                onNomeLoteChange={handleNomeLoteChange}
                loteOrigemNome={loteOrigemNome}
                loteSeraMovido={
                  tipoTransferencia === 'total' && destinos.length === 1 && d.pasto_vazio === true
                }
              />
            ))}
          </div>

          {!showAddPasto && (
            <Button
              variant="outline"
              className="w-full p-4 rounded-none border-2 border-dashed border-border text-signal font-bold text-[0.95rem] gap-3 hover:bg-signal/5 hover:border-signal"
              onClick={() => setShowAddPasto(true)}
            >
              <span className="text-xl font-bold">+</span>
              <span>Adicionar Pasto de Destino</span>
            </Button>
          )}

          {showAddPasto && (
            <div className="bg-secondary border border-border rounded-none p-5 max-h-[min(50vh,360px)] overflow-auto">
              <div className="flex justify-between mb-3">
                <span className="text-[0.7rem] font-extrabold text-muted-foreground">
                  SELECIONE O PASTO
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowAddPasto(false)}
                  className="text-signal font-bold text-[0.85rem]"
                >
                  Cancelar
                </Button>
              </div>
              <PastoSelector
                selectedPastoId={null}
                onSelect={handleAddPasto}
                excludedPastoIds={destinos.map((d) => d.pasture_destino_id)}
                retiroId={aprovacao.retiro_destino_id}
                farmId={aprovacao.transferencia?.farm_id ?? null}
                userId={userId}
              />
            </div>
          )}
        </div>

        {/* Warning */}
        {somaAlocada !== totalReceber && destinos.length > 0 && (
          <div className="mx-8 mb-6 py-3.5 px-5 bg-destructive/8 rounded-none text-destructive flex items-center gap-3 text-[0.85rem] font-semibold max-sm:mx-5 max-sm:mr-5">
            <AlertTriangle size={18} />
            <span>A soma deve ser igual a {totalReceber} ({somaAlocada} alocados)</span>
          </div>
        )}

        {/* Footer */}
        <div className="p-6 px-8 pb-8 bg-secondary flex gap-3 border-t border-border max-sm:px-5">
          <Button
            variant="outline"
            className="flex-1 h-14 rounded-none text-muted-foreground font-bold"
            onClick={onCancel}
          >
            Voltar
          </Button>
          <Button
            className="flex-[2] h-14 bg-signal text-primary-foreground rounded-none font-extrabold text-base gap-2.5 shadow-lg shadow-signal/25 hover:bg-signal/90 disabled:opacity-50 disabled:cursor-not-allowed"
            disabled={!canConfirm || isSubmitting}
            onClick={() => onConfirm(destinos)}
          >
            {isSubmitting ? (
              <div className="w-6 h-6 border-[3px] border-primary-foreground/30 border-t-primary-foreground rounded-none animate-spin" />
            ) : (
              <>
                <Check size={20} />
                <span>Confirmar Alocação</span>
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default AllocationModal;
