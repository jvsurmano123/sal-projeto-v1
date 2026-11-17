import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  BarChart, Bar, LineChart, Line, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer,
} from 'recharts';
import type { MergedReplacementRow } from '@/lib/aggregation';

interface ReplacementChartsProps {
  data: MergedReplacementRow[];
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: 'var(--card)', border: '1px solid var(--border)', padding: '10px 14px', fontFamily: 'var(--font-body)' }}>
      <p style={{ fontSize: 12, fontWeight: 700, margin: '0 0 4px', color: 'var(--foreground)' }}>{label}</p>
      {payload.map((p: any, i: number) => (
        <p key={i} style={{ fontSize: 12, margin: 0, color: 'var(--muted-foreground)' }}>
          <span style={{ color: p.color, fontWeight: 700 }}>{p.name}:</span>{' '}
          {p.value != null ? (typeof p.value === 'number' ? p.value.toFixed(2) : p.value) : '—'}
        </p>
      ))}
    </div>
  );
};

const axisStyle = { fontSize: 11, fill: 'var(--muted-foreground)', fontFamily: 'var(--font-body)' };
const gridStyle = { stroke: 'var(--border)', opacity: 0.3 };

const CHART_COLORS = {
  volume: 'var(--chart-1)',
  priceHead: 'var(--chart-2)',
  priceAt: 'var(--chart-3)',
  weight: 'var(--chart-4)',
};

export const ReplacementCharts: React.FC<ReplacementChartsProps> = ({ data }) => {
  if (data.length === 0) return null;

  const chartData = data.map((r) => ({
    period: r.period,
    num_animals: r.num_animals,
    avg_price_arroba: r.avg_price_arroba,
    avg_weight_kg: r.avg_weight_kg,
    // Ponderado por lançamento (não peso médio × preço médio)
    price_per_head: r.pricePerHead,
  }));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <ChartCard title="Volume de Compra" subtitle="Animais por período">
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={chartData} margin={{ top: 5, right: 10, left: -5, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" {...gridStyle} vertical={false} />
            <XAxis dataKey="period" tick={axisStyle} axisLine={false} tickLine={false} />
            <YAxis tick={axisStyle} axisLine={false} tickLine={false} width={45} />
            <Tooltip content={<CustomTooltip />} />
            <Bar dataKey="num_animals" name="Animais" fill={CHART_COLORS.volume} radius={[4, 4, 0, 0]} maxBarSize={32} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title="Preço por Cabeça" subtitle="R$ por período">
        <ResponsiveContainer width="100%" height={280}>
          <LineChart data={chartData} margin={{ top: 5, right: 10, left: -5, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" {...gridStyle} vertical={false} />
            <XAxis dataKey="period" tick={axisStyle} axisLine={false} tickLine={false} />
            <YAxis tick={axisStyle} axisLine={false} tickLine={false} width={45} tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`} />
            <Tooltip content={<CustomTooltip />} />
            <Line type="monotone" dataKey="price_per_head" name="Preço/Cabeça" stroke={CHART_COLORS.priceHead} strokeWidth={2} dot={{ r: 3, fill: CHART_COLORS.priceHead }} />
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title="Preço da @" subtitle="R$ por período">
        <ResponsiveContainer width="100%" height={280}>
          <AreaChart data={chartData} margin={{ top: 5, right: 10, left: -5, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" {...gridStyle} vertical={false} />
            <XAxis dataKey="period" tick={axisStyle} axisLine={false} tickLine={false} />
            <YAxis tick={axisStyle} axisLine={false} tickLine={false} width={45} />
            <Tooltip content={<CustomTooltip />} />
            <Area type="monotone" dataKey="avg_price_arroba" name="@ Preço" stroke={CHART_COLORS.priceAt} fill={CHART_COLORS.priceAt} fillOpacity={0.15} strokeWidth={2} dot={{ r: 3, fill: CHART_COLORS.priceAt }} />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title="Peso Médio" subtitle="kg por período">
        <ResponsiveContainer width="100%" height={280}>
          <LineChart data={chartData} margin={{ top: 5, right: 10, left: -5, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" {...gridStyle} vertical={false} />
            <XAxis dataKey="period" tick={axisStyle} axisLine={false} tickLine={false} />
            <YAxis tick={axisStyle} axisLine={false} tickLine={false} width={45} />
            <Tooltip content={<CustomTooltip />} />
            <Line type="monotone" dataKey="avg_weight_kg" name="Peso Médio" stroke={CHART_COLORS.weight} strokeWidth={2} dot={{ r: 3, fill: CHART_COLORS.weight }} />
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>
    </div>
  );
};

const ChartCard: React.FC<{ title: string; subtitle?: string; children: React.ReactNode }> = ({ title, subtitle, children }) => (
  <Card className="rounded-none">
    <CardHeader className="pb-1">
      <CardTitle className="text-xs font-bold uppercase tracking-[0.08em] text-foreground">{title}</CardTitle>
      {subtitle && <p className="text-[0.65rem] text-muted-foreground">{subtitle}</p>}
    </CardHeader>
    <CardContent className="pt-0">{children}</CardContent>
  </Card>
);
