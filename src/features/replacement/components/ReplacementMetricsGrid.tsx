import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { TrendingUp, Weight, DollarSign, Calendar, Package } from 'lucide-react';

interface ReplacementMetricsGridProps {
  metrics: {
    totalAnimals: number;
    avgWeight: number;
    avgPricePerKg: number;
    avgPriceArroba: number;
    totalFreight: number;
    totalCommission: number;
    periodsCount: number;
  } | null;
}

export const ReplacementMetricsGrid: React.FC<ReplacementMetricsGridProps> = ({ metrics }) => {
  if (!metrics) {
    return (
      <Card className="rounded-none">
        <CardContent className="py-12 text-center text-muted-foreground">
          <TrendingUp size={36} className="mx-auto mb-3 opacity-20" />
          <p className="text-sm">Nenhum dado de reposição encontrado</p>
        </CardContent>
      </Card>
    );
  }

  const avgPricePerHead = metrics.avgWeight * metrics.avgPricePerKg;

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
      <MetricItem icon={Package} label="Total Animais" value={metrics.totalAnimals.toLocaleString()} />
      <MetricItem icon={Weight} label="Peso Médio" value={`${metrics.avgWeight.toFixed(1)} kg`} />
      <MetricItem icon={DollarSign} label="Preço Médio/Animal" value={`R$ ${avgPricePerHead.toFixed(2)}`} />
      <MetricItem icon={DollarSign} label="Preço @" value={`R$ ${metrics.avgPriceArroba.toFixed(2)}`} />
      <MetricItem icon={Calendar} label="Períodos Registrados" value={String(metrics.periodsCount)} />
    </div>
  );
};

const MetricItem: React.FC<{ icon: React.ElementType; label: string; value: string }> = ({ icon: Icon, label, value }) => (
  <Card className="rounded-none">
    <CardContent className="p-3">
      <div className="flex items-center gap-2 mb-1">
        <Icon size={16} className="text-signal shrink-0" />
        <p className="text-[0.6rem] font-bold uppercase tracking-wider text-muted-foreground leading-tight">{label}</p>
      </div>
      <p className="text-lg font-black text-foreground">{value}</p>
    </CardContent>
  </Card>
);
