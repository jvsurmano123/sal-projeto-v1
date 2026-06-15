import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer,
} from 'recharts';

interface ConfinementChartProps {
  title: string;
  subtitle?: string;
  data: any[];
  barKey: string;
  barName: string;
  barColor: string;
  lineKey?: string;
  lineName?: string;
  lineColor?: string;
  barFormatter?: (v: number) => string;
  lineFormatter?: (v: number) => string;
  isPercentage?: boolean;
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

export const ConfinementChart: React.FC<ConfinementChartProps> = ({
  title, subtitle, data, barKey, barName, barColor,
  lineKey, lineName, lineColor, isPercentage,
}) => {
  if (data.length === 0) {
    return (
      <Card className="rounded-none">
        <CardHeader className="pb-1">
          <CardTitle className="text-xs font-bold uppercase tracking-[0.08em] text-foreground">{title}</CardTitle>
          {subtitle && <p className="text-[0.65rem] text-muted-foreground">{subtitle}</p>}
        </CardHeader>
        <CardContent className="pt-0 pb-8 flex items-center justify-center min-h-[200px] text-muted-foreground text-sm">
          Sem dados no período
        </CardContent>
      </Card>
    );
  }

  const yTickFormatter = (v: number) => {
    if (isPercentage) return `${v.toFixed(0)}%`;
    if (Math.abs(v) >= 1000) return `${(v / 1000).toFixed(0)}k`;
    return v.toFixed(0);
  };

  return (
    <Card className="rounded-none">
      <CardHeader className="pb-1">
        <CardTitle className="text-xs font-bold uppercase tracking-[0.08em] text-foreground">{title}</CardTitle>
        {subtitle && <p className="text-[0.65rem] text-muted-foreground">{subtitle}</p>}
      </CardHeader>
      <CardContent className="pt-0">
        <ResponsiveContainer width="100%" height={280}>
          <ComposedChart data={data} margin={{ top: 5, right: 10, left: -5, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" {...gridStyle} vertical={false} />
            <XAxis dataKey="period" tick={axisStyle} axisLine={false} tickLine={false} />
            <YAxis tick={axisStyle} axisLine={false} tickLine={false} tickFormatter={yTickFormatter} width={45} />
            <Tooltip content={<CustomTooltip />} />
            <Bar dataKey={barKey} name={barName} fill={barColor} radius={[4, 4, 0, 0]} maxBarSize={32} />
            {lineKey && lineName && lineColor && (
              <Line type="monotone" dataKey={lineKey} name={lineName} stroke={lineColor} strokeWidth={2} dot={{ r: 3, fill: lineColor }} />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
};
