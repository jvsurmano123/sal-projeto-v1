import React from 'react';
import { CheckCircle2, BarChart3, Clock, AlertTriangle } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import type { Lot, Pasture } from '@/types';
import type { StatusEntrega } from '../lib/rotaCampo';

interface LotSelectorProps {
  lots: Lot[];
  pastures: Pasture[];
  /** Mantido por compatibilidade: lotes com entrega no dia (sem distinguir envio). */
  completedLotIds: Set<string>;
  /** Situação da entrega por lote. Quando informado, tem prioridade sobre `completedLotIds`. */
  statusEntregas?: Map<string, StatusEntrega>;
  onSelect: (lot: Lot) => void;
  getLotTarget: (lot: Lot) => { bags: number; kg: number };
}

const ESTILO: Record<StatusEntrega, { card: string; icone: string; texto: string; rotulo: string }> = {
  enviado: {
    card: 'border-success/50 bg-success/5 opacity-60',
    icone: 'border-success/30 bg-success/10',
    texto: 'text-success',
    rotulo: 'Enviado',
  },
  pendente: {
    card: 'border-accent/60 bg-accent/5',
    icone: 'border-accent/40 bg-accent/10',
    texto: 'text-accent',
    rotulo: 'Salvo • aguardando envio',
  },
  falhou: {
    card: 'border-destructive/50 bg-destructive/5 hover:border-destructive',
    icone: 'border-destructive/30 bg-destructive/10',
    texto: 'text-destructive',
    rotulo: 'Falha no envio',
  },
};

export const LotSelector: React.FC<LotSelectorProps> = ({
  lots = [],
  pastures = [],
  completedLotIds,
  statusEntregas,
  onSelect,
  getLotTarget,
}) => {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {lots.map((l) => {
        const target = getLotTarget(l);
        const status: StatusEntrega | undefined = statusEntregas
          ? statusEntregas.get(l.id)
          : completedLotIds.has(l.id)
            ? 'enviado'
            : undefined;
        // Pendente e enviado contam como feitos; falha pode ser lançada de novo.
        const isDone = status === 'enviado' || status === 'pendente';
        const estilo = status ? ESTILO[status] : null;
        const pasture = pastures.find((p) => p.id === l.pasture_id);

        return (
          <Card
            key={l.id}
            className={`cursor-pointer border transition-all active:scale-[0.97] ${
              estilo ? estilo.card : 'border-border bg-card hover:border-primary/40'
            }`}
            onClick={() => !isDone && onSelect(l)}
          >
            <CardContent className="flex flex-col items-center gap-2 p-4 text-center">
              <div
                className={`flex h-12 w-12 items-center justify-center rounded-none border ${
                  estilo ? estilo.icone : 'border-border bg-secondary'
                }`}
              >
                {status === 'enviado' ? (
                  <CheckCircle2 size={24} className="text-success" />
                ) : status === 'pendente' ? (
                  <Clock size={24} className="text-accent" />
                ) : status === 'falhou' ? (
                  <AlertTriangle size={24} className="text-destructive" />
                ) : (
                  <BarChart3 size={24} className="text-muted-foreground" />
                )}
              </div>

              <div>
                <p className="text-base font-extrabold">
                  {pasture?.name || 'Pasto'}
                </p>
                <p className="text-[0.65rem] font-bold uppercase text-muted-foreground">
                  {l.name}
                </p>
              </div>

              <p
                className={`text-[0.6rem] font-extrabold uppercase tracking-wider ${
                  estilo ? estilo.texto : 'text-muted-foreground'
                }`}
              >
                {estilo ? estilo.rotulo : target.bags > 0 ? `${target.bags} Sacos` : `${Math.round(target.kg)} kg`}
              </p>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
};
