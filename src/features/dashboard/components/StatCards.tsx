import React, { useState } from 'react';
import { Users, Package, Truck, Scale } from 'lucide-react';
import { Card } from '@/components/ui/card';

interface StatCardsProps {
  totalAnimals: number;
  totalWeeklyKg: number;
  totalBags: number;
  totalTrips: number;
  bagWeightKg: number;
  /** Consumo real médio (g/cab/dia) do período */
  monthlyActualGrams?: number;
  /** Consumo esperado médio (g/cab/dia) conforme suplementos */
  monthlyExpectedGrams?: number;
  /** Loading do consumo mensal */
  monthlyLoading?: boolean;
  /** Callback quando o intervalo de dias muda */
  onRangeChange?: (startDay: number, endDay: number) => void;
}

/**
 * StatCards — 4 cards de métricas do Dashboard:
 * Rebanho Total, Demanda Semanal, Logística, Média de Consumo.
 *
 * O card de Média de Consumo tem filtro de data:
 * dois inputs numéricos para dia inicial e final do mês.
 */
export const StatCards: React.FC<StatCardsProps> = ({
  totalAnimals,
  totalWeeklyKg,
  totalBags,
  totalTrips,
  monthlyActualGrams,
  monthlyExpectedGrams,
  monthlyLoading,
  onRangeChange,
}) => {
  const now = new Date();
  const todayDate = now.getDate();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();

  const [startDay, setStartDay] = useState(1);
  const [endDay, setEndDay] = useState(todayDate);

  const handleStartChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = Math.max(1, Math.min(daysInMonth, parseInt(e.target.value) || 1));
    setStartDay(v);
    const newEnd = Math.max(v, endDay);
    setEndDay(newEnd);
    onRangeChange?.(v, newEnd);
  };

  const handleEndChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = Math.max(startDay, Math.min(daysInMonth, parseInt(e.target.value) || todayDate));
    setEndDay(v);
    onRangeChange?.(startDay, v);
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
      {/* Card 1: Rebanho Total */}
      <Card className="relative overflow-hidden rounded-none border border-border bg-card p-6">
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
            <p className="text-sm text-muted-foreground mb-3">
              Meta: {monthlyExpectedGrams != null ? monthlyExpectedGrams.toLocaleString('pt-BR') : '—'} g/cab/dia
            </p>
          </>
        )}

        {/* Filtro de intervalo de dias */}
        <div className="flex items-center gap-1.5 pt-2 border-t border-border">
          <label className="text-[0.6rem] font-bold uppercase tracking-wider text-muted-foreground shrink-0">
            Dias
          </label>
          <input
            type="number"
            min={1}
            max={daysInMonth}
            value={startDay}
            onChange={handleStartChange}
            className="w-11 h-7 text-xs text-center rounded-none border border-border bg-background text-foreground font-medium focus:outline-none focus:border-signal [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
          />
          <span className="text-xs text-muted-foreground">a</span>
          <input
            type="number"
            min={startDay}
            max={daysInMonth}
            value={endDay}
            onChange={handleEndChange}
            className="w-11 h-7 text-xs text-center rounded-none border border-border bg-background text-foreground font-medium focus:outline-none focus:border-signal [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
          />
        </div>
      </Card>
    </div>
  );
};
