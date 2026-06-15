import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';

interface AreaEfficiencyDonutProps {
  totalArea: number;
  effectiveArea: number;
}

export const AreaEfficiencyDonut: React.FC<AreaEfficiencyDonutProps> = ({ totalArea, effectiveArea }) => {
  const efficiencyPct = totalArea > 0 ? (effectiveArea / totalArea) * 100 : 0;

  const isGood = efficiencyPct > 80;
  const isMedium = efficiencyPct >= 60 && efficiencyPct <= 80;

  const label = isGood ? 'Boa' : isMedium ? 'Média' : 'Baixa';
  const colorVar = isGood ? 'var(--chart-1)' : isMedium ? 'var(--chart-2)' : 'var(--chart-3)';

  const data = [
    { name: 'Área Efetiva', value: effectiveArea },
    { name: 'Área Restante', value: totalArea - effectiveArea },
  ];

  return (
    <Card className="rounded-none">
      <CardHeader className="pb-1">
        <CardTitle className="text-xs font-bold uppercase tracking-[0.08em] text-foreground">Eficiência de Área</CardTitle>
        <p className="text-[0.65rem] text-muted-foreground">Área total vs. efetiva</p>
      </CardHeader>
      <CardContent className="pt-0">
        <ResponsiveContainer width="100%" height={240}>
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={55}
              outerRadius={90}
              paddingAngle={2}
            >
              <Cell fill="var(--chart-1)" stroke="var(--background)" strokeWidth={2} />
              <Cell fill="var(--chart-5)" stroke="var(--background)" strokeWidth={2} />
            </Pie>
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                return (
                  <div style={{ background: 'var(--card)', border: '1px solid var(--border)', padding: '8px 12px', fontFamily: 'var(--font-body)' }}>
                    <p style={{ fontSize: 12, margin: 0, color: 'var(--foreground)', fontWeight: 700 }}>{payload[0].name}</p>
                    <p style={{ fontSize: 12, margin: 0, color: 'var(--muted-foreground)' }}>{Number(payload[0].value).toFixed(1)} ha</p>
                  </div>
                );
              }}
            />
            <text x="50%" y="45%" textAnchor="middle" dominantBaseline="middle" style={{ fontSize: 24, fontWeight: 800, fill: colorVar, fontFamily: 'var(--font-body)' }}>
              {efficiencyPct.toFixed(0)}%
            </text>
            <text x="50%" y="62%" textAnchor="middle" dominantBaseline="middle" style={{ fontSize: 11, fontWeight: 700, fill: 'var(--muted-foreground)', fontFamily: 'var(--font-body)' }}>
              {label}
            </text>
          </PieChart>
        </ResponsiveContainer>
        <div className="flex justify-center gap-6 mt-2 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full" style={{ background: 'var(--chart-1)' }} />
            <span className="text-muted-foreground">Efetiva: {effectiveArea.toFixed(0)} ha</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full" style={{ background: 'var(--chart-5)' }} />
            <span className="text-muted-foreground">Total: {totalArea.toFixed(0)} ha</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
