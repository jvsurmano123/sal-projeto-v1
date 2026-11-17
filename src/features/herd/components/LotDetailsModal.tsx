import React, { useMemo } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { CowIcon } from '@/components/icons/CowIcon';
import { Activity, Package, Users, Weight } from 'lucide-react';
import { useLotBirthBreakdown } from '../hooks/useLotBirthBreakdown';
import type { Escopo } from '@/lib/bancoLocal';
import type { DeathRecord } from '@/types';

const CATEGORY_LABELS: Record<string, string> = {
  vaca: 'Vaca',
  novilha: 'Novilha',
  garrote: 'Garrote',
  touro: 'Touro',
  bezerro: 'Bezerro(a)',
  boi_magro: 'Boi Magro',
};

const SEX_LABELS: Record<string, string> = {
  macho: 'Macho',
  femea: 'Fêmea',
};

export interface LotDetails {
  id: string;
  name: string;
  animal_count?: number;
  pasture_id?: string | null;
  animal_category?: string;
  animal_sex?: string;
  average_weight_kg?: number;
  pastures?: { name?: string; retiro_id?: string } | null;
  supplements?: { name?: string; consumption_g_day?: number } | null;
}

interface LotDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  lot: LotDetails | null;
  deaths?: DeathRecord[];
  /** Escopo do banco local (fazenda:usuário) de onde vêm os nascimentos do lote. */
  escopo?: Escopo | null;
}

const InfoCard: React.FC<{
  label: string;
  value: string;
  icon: React.ReactNode;
}> = ({ label, value, icon }) => (
  <div className="p-3 bg-muted/50 rounded-none">
    <p className="text-[0.65rem] font-extrabold uppercase tracking-[0.1em] text-muted-foreground flex items-center gap-1.5">
      {icon} {label}
    </p>
    <p className="text-sm font-bold text-foreground mt-1">{value}</p>
  </div>
);

export const LotDetailsModal: React.FC<LotDetailsModalProps> = ({
  isOpen,
  onClose,
  lot,
  deaths = [],
  escopo = null,
}) => {
  const { breakdown, loading } = useLotBirthBreakdown(escopo, lot?.id ?? null);

  // Mortes do lote com raça/sexo, para descontar do detalhamento de nascimentos
  const netBreakdown = useMemo(() => {
    const deathMap = new Map<string, number>();
    for (const d of deaths) {
      if (!d.breed_id || d.lot_id !== lot?.id) continue;
      const key = `${d.breed_id}:${d.sex ?? ''}`;
      deathMap.set(key, (deathMap.get(key) || 0) + d.quantity);
    }

    return breakdown
      .map((b) => {
        const dead = deathMap.get(`${b.breed_id}:${b.sex}`) || 0;
        return { ...b, quantity: Math.max(0, b.quantity - dead) };
      })
      .filter((b) => b.quantity > 0);
  }, [breakdown, deaths, lot?.id]);

  const totalHead = netBreakdown.reduce((s, b) => s + b.quantity, 0);

  const categoryLabel = lot?.animal_category
    ? CATEGORY_LABELS[lot.animal_category] || lot.animal_category
    : '—';
  const sexLabel = lot?.animal_sex ? SEX_LABELS[lot.animal_sex] || lot.animal_sex : '—';
  const weightLabel = lot?.average_weight_kg ? `${lot.average_weight_kg} kg` : '—';

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-md border-border bg-card">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-none bg-signal/10 flex items-center justify-center">
              <CowIcon size={20} className="text-signal" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold text-foreground">{lot?.name}</DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground">
                {lot?.pastures?.name || 'Pasto não informado'}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Info atual do lote */}
        <div className="grid grid-cols-2 gap-3 mt-2">
          <InfoCard label="Categoria" value={categoryLabel} icon={<Package size={12} className="text-signal" />} />
          <InfoCard label="Sexo" value={sexLabel} icon={<Users size={12} className="text-signal" />} />
          <InfoCard label="Peso médio" value={weightLabel} icon={<Weight size={12} className="text-signal" />} />
          <InfoCard label="Cabeças" value={String(lot?.animal_count ?? 0)} icon={<Activity size={12} className="text-signal" />} />
        </div>

        {/* Composição por raça + sexo (nascimentos - mortes) */}
        <div className="mt-4">
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-xs font-extrabold uppercase tracking-[1.5px] text-card-foreground">
              Composição por Raça e Sexo
            </h4>
            {totalHead > 0 && (
              <Badge variant="secondary" className="font-bold rounded-[3px]">
                {totalHead} {totalHead === 1 ? 'cabeça' : 'cabeças'}
              </Badge>
            )}
          </div>

          {loading ? (
            <div className="space-y-2">
              <Skeleton className="h-9 w-full rounded-none" />
              <Skeleton className="h-9 w-full rounded-none" />
            </div>
          ) : netBreakdown.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">
              Nenhum nascimento registrado neste lote.
            </p>
          ) : (
            <div className="divide-y divide-border border border-border">
              {netBreakdown.map((item) => (
                <div
                  key={`${item.breed_id}-${item.sex}`}
                  className="flex items-center justify-between px-3 py-2"
                >
                  <span className="text-sm text-foreground">
                    <span className="font-semibold">{item.breed_name}</span>
                    <span className="text-muted-foreground"> · {SEX_LABELS[item.sex] || item.sex}</span>
                  </span>
                  <Badge variant="secondary" className="font-bold rounded-[3px]">{item.quantity}</Badge>
                </div>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
