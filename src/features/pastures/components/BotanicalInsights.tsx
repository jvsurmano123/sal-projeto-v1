import React, { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import type { EnrichedPasture } from '../hooks/usePastureAgronomic';

interface BotanicalInsightsProps {
  pastures: EnrichedPasture[];
}

const CHART_COLORS = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)'];

export const BotanicalInsights: React.FC<BotanicalInsightsProps> = ({ pastures }) => {
  const [speciesDrilldown, setSpeciesDrilldown] = useState<string | null>(null);
  const [weedDrilldown, setWeedDrilldown] = useState<string | null>(null);

  const speciesData = useMemo(() => {
    const map = new Map<string, number>();
    pastures.forEach((p) => {
      const key = p.grass_species || p.grass_type || 'NI';
      map.set(key, (map.get(key) || 0) + 1);
    });
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name, value], i) => ({ name, value, fill: CHART_COLORS[i % CHART_COLORS.length] }));
  }, [pastures]);

  const weedData = useMemo(() => {
    const map = new Map<string, number>();
    pastures.forEach((p) => {
      const key = p.weed_profile || 'NI';
      map.set(key, (map.get(key) || 0) + 1);
    });
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name, value], i) => ({ name, value, fill: CHART_COLORS[i % CHART_COLORS.length] }));
  }, [pastures]);

  const speciesPastures = useMemo(() => {
    if (!speciesDrilldown) return [];
    return pastures
      .filter((p) => (p.grass_species || p.grass_type || 'NI') === speciesDrilldown)
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [pastures, speciesDrilldown]);

  const weedPastures = useMemo(() => {
    if (!weedDrilldown) return [];
    return pastures
      .filter((p) => (p.weed_profile || 'NI') === weedDrilldown)
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [pastures, weedDrilldown]);

  const handleSpeciesClick = (data: any) => {
    if (data?.name) {
      setSpeciesDrilldown(speciesDrilldown === data.name ? null : data.name);
    }
  };

  const handleWeedClick = (data: any) => {
    if (data?.name) {
      setWeedDrilldown(weedDrilldown === data.name ? null : data.name);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div>
        <Card className="rounded-none">
          <CardHeader className="pb-1">
            <CardTitle className="text-xs font-bold uppercase tracking-[0.08em] text-foreground">Espécies de Gramínea</CardTitle>
            <p className="text-[0.65rem] text-muted-foreground">Clique para ver pastos</p>
          </CardHeader>
          <CardContent className="pt-0">
            <DrilldownPieChart data={speciesData} onSliceClick={handleSpeciesClick} activeSlice={speciesDrilldown} />
          </CardContent>
        </Card>
        {speciesDrilldown && (
          <DrilldownList title={speciesDrilldown} items={speciesPastures} onClose={() => setSpeciesDrilldown(null)} />
        )}
      </div>

      <div>
        <Card className="rounded-none">
          <CardHeader className="pb-1">
            <CardTitle className="text-xs font-bold uppercase tracking-[0.08em] text-foreground">Perfil de Invasoras</CardTitle>
            <p className="text-[0.65rem] text-muted-foreground">Clique para ver pastos</p>
          </CardHeader>
          <CardContent className="pt-0">
            <DrilldownPieChart data={weedData} onSliceClick={handleWeedClick} activeSlice={weedDrilldown} />
          </CardContent>
        </Card>
        {weedDrilldown && (
          <DrilldownList title={weedDrilldown} items={weedPastures} onClose={() => setWeedDrilldown(null)} />
        )}
      </div>
    </div>
  );
};

const DrilldownPieChart: React.FC<{
  data: { name: string; value: number; fill: string }[];
  onSliceClick: (data: any) => void;
  activeSlice: string | null;
}> = ({ data, onSliceClick, activeSlice }) => {
  const total = data.reduce((s, d) => s + d.value, 0);
  return (
    <ResponsiveContainer width="100%" height={240}>
      <PieChart>
        <Pie
          data={data}
          dataKey="value"
          nameKey="name"
          cx="50%"
          cy="50%"
          innerRadius={45}
          outerRadius={85}
          paddingAngle={2}
          onClick={onSliceClick}
          style={{ cursor: 'pointer' }}
        >
          {data.map((d, i) => (
            <Cell
              key={i}
              fill={d.fill}
              stroke="var(--background)"
              strokeWidth={activeSlice === d.name ? 3 : 2}
              opacity={activeSlice && activeSlice !== d.name ? 0.4 : 1}
            />
          ))}
        </Pie>
        <Tooltip
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null;
            return (
              <div style={{ background: 'var(--card)', border: '1px solid var(--border)', padding: '8px 12px', fontFamily: 'var(--font-body)' }}>
                <p style={{ fontSize: 12, margin: 0, color: 'var(--foreground)', fontWeight: 700 }}>{payload[0].name}</p>
                <p style={{ fontSize: 11, margin: 0, color: 'var(--muted-foreground)' }}>{payload[0].value} pastos</p>
              </div>
            );
          }}
        />
        <text x="50%" y="48%" textAnchor="middle" dominantBaseline="middle" style={{ fontSize: 22, fontWeight: 800, fill: 'var(--foreground)', fontFamily: 'var(--font-body)' }}>
          {total}
        </text>
      </PieChart>
    </ResponsiveContainer>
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
