import React, { useState, useMemo } from 'react';
import { Users, Package, Truck, Scale, CalendarIcon } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { DateRange } from 'react-day-picker';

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

const MONTHS = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];

/**
 * StatCards — 4 cards de métricas do Dashboard.
 * O card 4 (Média de Consumo) tem um date range picker via shadcn Calendar + Popover.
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
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth(); // 0-11
  const todayDate = now.getDate();
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();

  const [startDay, setStartDay] = useState(1);
  const [endDay, setEndDay] = useState(todayDate);

  // Converte dias para DateRange do react-day-picker
  const selectedRange: DateRange = useMemo(() => ({
    from: new Date(currentYear, currentMonth, startDay),
    to: new Date(currentYear, currentMonth, endDay),
  }), [currentYear, currentMonth, startDay, endDay]);

  const handleRangeSelect = (range: DateRange | undefined) => {
    if (!range?.from) return;

    const fromDay = range.from.getDate();
    const toDay = range.to ? range.to.getDate() : fromDay;

    const s = Math.min(fromDay, toDay);
    const e = Math.max(fromDay, toDay);

    // Clamp ao mês atual
    const clampedStart = Math.max(1, Math.min(daysInMonth, s));
    const clampedEnd = Math.max(clampedStart, Math.min(daysInMonth, e));

    setStartDay(clampedStart);
    setEndDay(clampedEnd);
    onRangeChange?.(clampedStart, clampedEnd);
  };

  const monthLabel = `${MONTHS[currentMonth]} ${currentYear}`;

  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
      {/* Card 1: Rebanho Total */}
      <Card className="relative overflow-hidden rounded-none border border-border bg-card p-6">
        <Users size={140} className="absolute -right-4 -bottom-4 opacity-5 text-foreground pointer-events-none" />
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
        {/* Header: ícone + título + date picker */}
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex items-center justify-center w-10 h-10 rounded-none bg-primary-foreground shrink-0">
              <Scale size={24} className="text-signal" />
            </div>
            <span className="text-[0.65rem] font-extrabold uppercase tracking-widest text-muted-foreground truncate">
              CONSUMO
            </span>
          </div>

          {/* Date range picker */}
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className={cn(
                  'h-7 justify-start gap-1.5 rounded-none border-border px-2 text-xs font-medium shrink-0',
                  'hover:bg-secondary hover:text-foreground',
                )}
              >
                <CalendarIcon size={12} className="text-muted-foreground shrink-0" />
                <span className="text-foreground">
                  {startDay}–{endDay}
                </span>
                <span className="text-muted-foreground font-normal">
                  {monthLabel}
                </span>
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0 rounded-none" align="end">
              <Calendar
                mode="range"
                selected={selectedRange}
                onSelect={handleRangeSelect}
                defaultMonth={new Date(currentYear, currentMonth)}
                disabled={{
                  before: new Date(currentYear, currentMonth, 1),
                  after: new Date(currentYear, currentMonth, daysInMonth),
                }}
                numberOfMonths={1}
                showOutsideDays={false}
                className="rounded-none"
              />
            </PopoverContent>
          </Popover>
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
