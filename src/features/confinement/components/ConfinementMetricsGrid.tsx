import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { TrendingUp, Weight, DollarSign, UtensilsCrossed, Clock, Beef, Scale, Calculator } from 'lucide-react';

interface ConfinementMetricsGridProps {
  metrics: {
    gmd: number;
    gdc: number;
    carcassYield: number;
    feedConversion: number;
    feedEfficiency: number;
    carcassWeight: number;
    avgDays: number;
    nutritionCost: number;
    operationalCost: number;
    avgPrice: number;
    profit: number;
  } | null;
}

type MetricItem = {
  key: string;
  label: string;
  icon: React.ElementType;
  decimals: number;
  suffix?: string;
  prefix?: string;
};

const METRIC_ITEMS: MetricItem[] = [
  { key: 'gmd', label: 'GMD (kg/dia)', icon: TrendingUp, decimals: 3, suffix: ' kg/d' },
  { key: 'gdc', label: 'GDC (kg/dia)', icon: TrendingUp, decimals: 3, suffix: ' kg/d' },
  { key: 'carcassYield', label: 'Rend. Carcaça', icon: Beef, decimals: 1, suffix: '%' },
  { key: 'feedConversion', label: 'Conversão Alim.', icon: UtensilsCrossed, decimals: 2 },
  { key: 'feedEfficiency', label: 'Eficiência', icon: Calculator, decimals: 1, suffix: '%' },
  { key: 'carcassWeight', label: 'Peso Carcaça', icon: Weight, decimals: 1, suffix: ' kg' },
  { key: 'avgDays', label: 'Dias Conf.', icon: Clock, decimals: 0, suffix: ' dias' },
  { key: 'nutritionCost', label: 'Custo Nutrição', icon: DollarSign, decimals: 2, prefix: 'R$ ' },
  { key: 'operationalCost', label: 'Custo Operac.', icon: DollarSign, decimals: 2, prefix: 'R$ ' },
  { key: 'avgPrice', label: 'Preço @', icon: DollarSign, decimals: 2, prefix: 'R$ ' },
  { key: 'profit', label: 'Lucro/Cabeça', icon: Scale, decimals: 2, prefix: 'R$ ' },
];

export const ConfinementMetricsGrid: React.FC<ConfinementMetricsGridProps> = ({ metrics }) => {
  if (!metrics) {
    return (
      <Card className="rounded-none">
        <CardContent className="py-12 text-center text-muted-foreground">
          <TrendingUp size={36} className="mx-auto mb-3 opacity-20" />
          <p className="text-sm">Nenhum dado de confinamento encontrado</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
      {METRIC_ITEMS.map(({ key, label, icon: Icon, decimals, suffix, prefix }) => (
        <Card key={key} className="rounded-none">
          <CardContent className="p-3">
            <div className="flex items-center gap-2 mb-1">
              <Icon size={16} className="text-signal shrink-0" />
              <p className="text-[0.6rem] font-bold uppercase tracking-wider text-muted-foreground leading-tight">{label}</p>
            </div>
            <p className="text-lg font-black text-foreground">
              {prefix || ''}{(metrics as any)[key]?.toFixed(decimals) ?? '—'}{suffix || ''}
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
};
