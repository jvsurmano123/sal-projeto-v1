import React, { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import type { EnrichedPasture } from '../hooks/usePastureAgronomic';

interface WeedInfestationCrossChartProps {
  pastures: EnrichedPasture[];
}

const axisStyle = { fontSize: 11, fill: 'var(--muted-foreground)', fontFamily: 'var(--font-body)' };
const gridStyle = { stroke: 'var(--border)', opacity: 0.3 };

export const WeedInfestationCrossChart: React.FC<WeedInfestationCrossChartProps> = ({ pastures }) => {
  const [drilldownProfile, setDrilldownProfile] = useState<string | null>(null);

  const chartData = useMemo(() => {
    const groups = new Map<string, { count: number; totalInfestation: number; pastures: EnrichedPasture[] }>();
    pastures.forEach((p) => {
      const key = p.weed_profile || 'NI';
      if (!groups.has(key)) groups.set(key, { count: 0, totalInfestation: 0, pastures: [] });
      const g = groups.get(key)!;
      g.count++;
      g.totalInfestation += p.infestation_level || 0;
      g.pastures.push(p);
    });
    return Array.from(groups.entries())
      .map(([name, g]) => ({
        name,
        avgInfestation: g.count > 0 ? g.totalInfestation / g.count : 0,
        count: g.count,
        pastures: g.pastures,
      }))
      .sort((a, b) => b.avgInfestation - a.avgInfestation);
  }, [pastures]);

  const drilldownPastures = useMemo(() => {
    if (!drilldownProfile) return [];
    const entry = chartData.find((d) => d.name === drilldownProfile);
    return entry ? entry.pastures.sort((a, b) => (b.infestation_level || 0) - (a.infestation_level || 0)) : [];
  }, [chartData, drilldownProfile]);

  return (
    <div>
      <Card className="rounded-none">
        <CardHeader className="pb-1">
          <CardTitle className="text-xs font-bold uppercase tracking-[0.08em] text-foreground">Daninhas × Infestação</CardTitle>
          <p className="text-[0.65rem] text-muted-foreground">Nível médio por perfil — clique para detalhar</p>
        </CardHeader>
        <CardContent className="pt-0">
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={chartData} layout="vertical" margin={{ top: 5, right: 10, left: 0, bottom: 5 }}
              onClick={(data: any) => {
                if (data?.activePayload?.[0]?.payload?.name) {
                  const name = data.activePayload[0].payload.name;
                  setDrilldownProfile(drilldownProfile === name ? null : name);
                }
              }}
            >
              <CartesianGrid strokeDasharray="3 3" {...gridStyle} vertical={false} />
              <XAxis type="number" tick={axisStyle} axisLine={false} tickLine={false} domain={[0, 5]} />
              <YAxis type="category" dataKey="name" tick={axisStyle} axisLine={false} tickLine={false} width={110} />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  return (
                    <div style={{ background: 'var(--card)', border: '1px solid var(--border)', padding: '8px 12px', fontFamily: 'var(--font-body)' }}>
                      <p style={{ fontSize: 12, fontWeight: 700, margin: '0 0 2px', color: 'var(--foreground)' }}>{payload[0].payload.name}</p>
                      <p style={{ fontSize: 11, margin: 0, color: 'var(--muted-foreground)' }}>Infestação: {Number(payload[0].value).toFixed(1)}/5</p>
                      <p style={{ fontSize: 11, margin: 0, color: 'var(--muted-foreground)' }}>{payload[0].payload.count} pastos</p>
                    </div>
                  );
                }}
              />
              <Bar dataKey="avgInfestation" name="Infestação Média" maxBarSize={28} radius={[0, 4, 4, 0]} style={{ cursor: 'pointer' }}>
                {chartData.map((d, i) => {
                  const opacity = Math.max(0.3, d.avgInfestation / 5);
                  return <Cell key={i} fill={`color-mix(in srgb, var(--chart-3) ${opacity * 100}%, transparent)`} stroke="var(--chart-3)" strokeWidth={drilldownProfile === d.name ? 2 : 0} />;
                })}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
      {drilldownProfile && (
        <Card className="rounded-none mt-3">
          <CardHeader className="pb-1 flex flex-row items-center justify-between">
            <CardTitle className="text-xs font-bold uppercase tracking-[0.08em] text-foreground">{drilldownProfile} — {drilldownPastures.length} pastos</CardTitle>
            <button onClick={() => setDrilldownProfile(null)} className="text-muted-foreground hover:text-foreground text-xs cursor-pointer">&times; Fechar</button>
          </CardHeader>
          <CardContent className="pt-0 max-h-48 overflow-y-auto">
            <div className="space-y-1">
              {drilldownPastures.map((p) => (
                <div key={p.id} className="flex items-center justify-between py-1.5 border-b border-border/50 text-xs">
                  <span className="font-medium text-foreground">{p.name}</span>
                  <span className="flex items-center gap-2 text-muted-foreground">
                    Nível {p.infestation_level || '—'}/5
                    <span className="text-xs px-1.5 py-0.5 rounded-[3px]" style={{
                      background: (p.infestation_level || 0) >= 4 ? 'var(--chart-3)' : (p.infestation_level || 0) >= 2 ? 'var(--chart-2)' : 'var(--chart-1)',
                      color: 'var(--background)',
                      fontSize: '0.6rem',
                      fontWeight: 700,
                    }}>
                      {(p.infestation_level || 0) >= 4 ? 'Alta' : (p.infestation_level || 0) >= 2 ? 'Média' : 'Baixa'}
                    </span>
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
