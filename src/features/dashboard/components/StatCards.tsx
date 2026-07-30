import React from 'react';
import { Users, Package, Truck, Scale } from 'lucide-react';
import { Card } from '@/components/ui/card';

interface StatCardsProps {
  totalAnimals: number;
  totalWeeklyKg: number;
  totalBags: number;
  totalTrips: number;
  bagWeightKg: number;
  /** Consumo real médio (g/cab/dia) do mês atual */
  monthlyActualGrams?: number;
  /** Consumo esperado médio (g/cab/dia) conforme suplementos */
  monthlyExpectedGrams?: number;
  /** Loading do consumo mensal */
  monthlyLoading?: boolean;
}

/**
 * StatCards — 3 cards de métricas do Dashboard:
 * Rebanho Total, Demanda Semanal, Logística.
 *
 * Cores da marca: bg-primary-foreground para icon-box, text-signal para ícones.
 * Zero inline styles — tudo Tailwind.
 */
export const StatCards: React.FC<StatCardsProps> = ({
  totalAnimals,
  totalWeeklyKg,
  totalBags,
  totalTrips,
  monthlyActualGrams,
  monthlyExpectedGrams,
  monthlyLoading,
}) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
      {/* Card 1: Rebanho Total */}
      <Card className="relative overflow-hidden rounded-none border border-border bg-card p-6">
        {/* Ícone decorativo de fundo */}
        <Users
          size={140}
          className="absolute -right-4 -bottom-4 opacity-5 text-foreground pointer-events-none"
        />

        <div className="flex items-center gap-3 mb-4">
          <div className="flex items-center justify-center w-10 h-10 rounded-none bg-primary-foreground">
            <Users size={24} className="text-signal" />
          </div>
          <span className="text-[0.65rem] font-extrabold uppercase tracking-widest text-muted-foreground">
            REBANHO TOTAL
          </span>
        </div>

        <div className="text-3xl font-black text-foreground mb-2">
          {totalAnimals.toLocaleString('pt-BR')}
        </div>
        <p className="text-sm text-muted-foreground flex items-center gap-1.5">
          <span className="text-signal text-xs">●</span> Cabeças sob gestão direta
        </p>
      </Card>

      {/* Card 2: Demanda Semanal */}
      <Card className="rounded-none border border-border bg-card p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="flex items-center justify-center w-10 h-10 rounded-none bg-primary-foreground">
            <Package size={24} className="text-signal" />
          </div>
          <span className="text-[0.65rem] font-extrabold uppercase tracking-widest text-muted-foreground">
            DEMANDA SEMANAL
          </span>
        </div>

        <div className="text-3xl font-black text-foreground mb-2">
          {totalWeeklyKg.toFixed(0)}
        </div>
        <p className="text-sm text-signal font-medium">
          kg de suplemento necessário
        </p>
      </Card>

      {/* Card 3: Logística */}
      <Card className="rounded-none border border-border bg-card p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="flex items-center justify-center w-10 h-10 rounded-none bg-primary-foreground">
            <Truck size={24} className="text-signal" />
          </div>
          <span className="text-[0.65rem] font-extrabold uppercase tracking-widest text-muted-foreground">
            LOGÍSTICA
          </span>
        </div>

        <div className="flex items-baseline gap-2 mb-2">
          <span className="text-3xl font-black text-foreground">{totalBags}</span>
          <span className="text-sm font-medium text-muted-foreground">sacos</span>
        </div>
        <p className="text-sm text-muted-foreground">
          ~{totalTrips} {totalTrips === 1 ? 'viagem' : 'viagens'} previstas
        </p>
      </Card>
      {/* Card 4: Média de Consumo Mensal */}
      <Card className="rounded-none border border-border bg-card p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="flex items-center justify-center w-10 h-10 rounded-none bg-primary-foreground">
            <Scale size={24} className="text-signal" />
          </div>
          <span className="text-[0.65rem] font-extrabold uppercase tracking-widest text-muted-foreground">
            MÉDIA DE CONSUMO
          </span>
        </div>

        {monthlyLoading ? (
          <div className="text-3xl font-black text-foreground mb-2">—</div>
        ) : (
          <>
            <div className="flex items-baseline gap-1 mb-2">
              <span className="text-3xl font-black text-foreground">
                {monthlyActualGrams != null ? monthlyActualGrams.toLocaleString('pt-BR') : '—'}
              </span>
              <span className="text-sm font-medium text-muted-foreground">g/cab/dia</span>
            </div>
            <p className="text-sm text-muted-foreground">
              Meta: {monthlyExpectedGrams != null ? monthlyExpectedGrams.toLocaleString('pt-BR') : '—'} g/cab/dia
            </p>
          </>
        )}
      </Card>
    </div>
  );
};
