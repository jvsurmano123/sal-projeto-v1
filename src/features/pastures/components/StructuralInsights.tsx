import React, { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';
import type { EnrichedPasture } from '../hooks/usePastureAgronomic';

interface StructuralInsightsProps {
  pastures: EnrichedPasture[];
}

const CHART_COLORS = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)'];

const axisStyle = { fontSize: 11, fill: 'var(--muted-foreground)', fontFamily: 'var(--font-body)' };
const gridStyle = { stroke: 'var(--border)', opacity: 0.3 };

export const StructuralInsights: React.FC<StructuralInsightsProps> = ({ pastures }) => {
  const [waterDrilldown, setWaterDrilldown] = useState<string | null>(null);
  const [fenceDrilldown, setFenceDrilldown] = useState<string | null>(null);

  const waterData = useMemo(() => {
    const map = new Map<string, number>();
    pastures.forEach((p) => {
      const key = p.water_source_type || 'NI';
      map.set(key, (map.get(key) || 0) + 1);
    });
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name, value], i) => ({ name, value, fill: CHART_COLORS[i % CHART_COLORS.length] }));
  }, [pastures]);

  const fenceData = useMemo(() => {
    const map = new Map<string, number>();
    pastures.forEach((p) => {
      const key = p.fence_condition || 'NI';
      map.set(key, (map.get(key) || 0) + 1);
    });
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name, value], i) => ({ name, value, fill: CHART_COLORS[i % CHART_COLORS.length] }));
  }, [pastures]);

  const waterPastures = useMemo(() => {
    if (!waterDrilldown) return [];
    return pastures.filter((p) => (p.water_source_type || 'NI') === waterDrilldown).sort((a, b) => a.name.localeCompare(b.name));
  }, [pastures, waterDrilldown]);

  const fencePastures = useMemo(() => {
    if (!fenceDrilldown) return [];
    return pastures.filter((p) => (p.fence_condition || 'NI') === fenceDrilldown).sort((a, b) => a.name.localeCompare(b.name));
  }, [pastures, fenceDrilldown]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div>
        <Card className="rounded-none">
          <CardHeader className="pb-1">
            <CardTitle className="text-xs font-bold uppercase tracking-[0.08em] text-foreground">Fontes de Água</CardTitle>
            <p className="text-[0.65rem] text-muted-foreground">Clique para ver pastos</p>
          </CardHeader>
          <CardContent className="pt-0">
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie
                  data={waterData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={45}
                  outerRadius={85}
                  paddingAngle={2}
                  onClick={(data: any) => {
                    if (data?.name) setWaterDrilldown(waterDrilldown === data.name ? null : data.name);
                  }}
                  style={{ cursor: 'pointer' }}
                >
                  {waterData.map((d, i) => (
                    <Cell key={i} fill={d.fill} stroke="var(--background)" strokeWidth={2} />
                  ))}
                </Pie>
                <Tooltip content={tooltipContent} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        {waterDrilldown && <DrilldownList title={waterDrilldown} items={waterPastures} onClose={() => setWaterDrilldown(null)} />}
      </div>

      <div>
        <Card className="rounded-none">
          <CardHeader className="pb-1">
            <CardTitle className="text-xs font-bold uppercase tracking-[0.08em] text-foreground">Condição de Cercas</CardTitle>
            <p className="text-[0.65rem] text-muted-foreground">Clique para ver pastos</p>
          </CardHeader>
          <CardContent className="pt-0">
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={fenceData} layout="vertical" margin={{ top: 5, right: 10, left: 0, bottom: 5 }}
                onClick={(data: any) => {
                  if (data?.activePayload?.[0]?.payload?.name) {
                    const name = data.activePayload[0].payload.name;
                    setFenceDrilldown(fenceDrilldown === name ? null : name);
                  }
                }}
              >
                <CartesianGrid strokeDasharray="3 3" {...gridStyle} vertical={false} />
                <XAxis type="number" tick={axisStyle} axisLine={false} tickLine={false} allowDecimals={false} />
                <YAxis type="category" dataKey="name" tick={axisStyle} axisLine={false} tickLine={false} width={140} />
                <Tooltip content={tooltipContent} />
                <Bar dataKey="value" name="Pastos" maxBarSize={28} radius={[0, 4, 4, 0]} style={{ cursor: 'pointer' }}>
                  {fenceData.map((d, i) => (
                    <Cell key={i} fill={d.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        {fenceDrilldown && <DrilldownList title={fenceDrilldown} items={fencePastures} onClose={() => setFenceDrilldown(null)} />}
      </div>
    </div>
  );
};

const tooltipContent = ({ active, payload }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: 'var(--card)', border: '1px solid var(--border)', padding: '8px 12px', fontFamily: 'var(--font-body)' }}>
      <p style={{ fontSize: 12, fontWeight: 700, margin: 0, color: 'var(--foreground)' }}>{payload[0].name}</p>
      <p style={{ fontSize: 11, margin: 0, color: 'var(--muted-foreground)' }}>{payload[0].value} pastos</p>
    </div>
  );
};

const DrilldownList: React.FC<{ title: string; items: EnrichedPasture[]; onClose: () => void }> = ({ title, items, onClose }) => (
  <Card className="rounded-none mt-3">
    <CardHeader className="pb-1 flex flex-row items-center justify-between">
      <CardTitle className="text-xs font-bold uppercase tracking-[0.08em] text-foreground">{title} — {items.length} pastos</CardTitle>
      <button onClick={onClose} className="text-muted-foreground hover:text-foreground text-xs cursor-pointer">&times; Fechar</button>
    </CardHeader>
    <CardContent className="pt-0 max-h-48 overflow-y-auto">
      <div className="space-y-1">
        {items.map((p) => (
          <div key={p.id} className="flex items-center justify-between py-1.5 border-b border-border/50 text-xs">
            <span className="font-medium text-foreground">{p.name}</span>
            <span className="text-muted-foreground">{p.retiro_name} · {p.total_area_ha ? `${p.total_area_ha}ha` : '—'}</span>
          </div>
        ))}
      </div>
    </CardContent>
  </Card>
);
