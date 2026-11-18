import React from 'react';
import { Play } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import type { Retiro, Pasture, Lot } from '@/types';
import { MENSAGEM_CAPATAZ_SEM_RETIROS } from '@/lib/gestaoLocal';

interface RetiroSelectorProps {
  retiros: Retiro[];
  lots: Lot[];
  pastures: Pasture[];
  onSelect: (retiro: Retiro) => void;
  /** Capataz sem retiros vinculados: mostra o aviso explícito em vez da lista. */
  semVinculo?: boolean;
}

export const RetiroSelector: React.FC<RetiroSelectorProps> = ({
  retiros = [],
  lots = [],
  pastures = [],
  onSelect,
  semVinculo = false,
}) => {
  const getTargetCount = (retiroId: string): number => {
    return lots.filter((l) => {
      const p = pastures.find((p) => p.id === l.pasture_id);
      return p?.retiro_id === retiroId;
    }).length;
  };

  if (semVinculo) {
    return (
      <p role="status" className="py-8 text-center text-sm text-muted-foreground">
        {MENSAGEM_CAPATAZ_SEM_RETIROS}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-sm font-bold uppercase tracking-widest text-signal">
        Selecione o Setor de Operação
      </h3>

      {retiros.map((r) => (
        <Card
          key={r.id}
          className="cursor-pointer border-border bg-card transition-all hover:border-primary/40 hover:shadow-md active:scale-[0.99]"
          onClick={() => onSelect(r)}
        >
            <CardContent className="flex items-center justify-between p-5 gap-3">
            <div className="min-w-0">
              <h2 className="text-lg font-extrabold truncate">{r.name}</h2>
              <span className="text-[0.7rem] font-extrabold text-muted-foreground">
                {getTargetCount(r.id)} ALVOS DISPONÍVEIS
              </span>
            </div>
            <Play size={24} className="text-signal shrink-0" />
          </CardContent>
        </Card>
      ))}

      {retiros.length === 0 && (
        <p className="py-8 text-center text-sm text-muted-foreground">
          Nenhum retiro disponível para sua operação.
        </p>
      )}
    </div>
  );
};
