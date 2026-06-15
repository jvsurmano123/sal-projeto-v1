import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { ArrowLeft, Map as MapIcon, Sprout, Bug, Droplets, Ruler, Loader2 } from 'lucide-react';
import { usePastureAgronomic } from '@/features/pastures/hooks/usePastureAgronomic';
import { AreaEfficiencyDonut } from '@/features/pastures/components/AreaEfficiencyDonut';
import { BotanicalInsights } from '@/features/pastures/components/BotanicalInsights';
import { WeedInfestationCrossChart } from '@/features/pastures/components/WeedInfestationCrossChart';
import { StructuralInsights } from '@/features/pastures/components/StructuralInsights';
import { PastureEvaluationEntryForm } from '@/features/pastures/components/PastureEvaluationEntryForm';
import type { Profile } from '@/types';

const WATER_LABELS: Record<string, string> = { natural: 'Natural', poco: 'Poço', bebedouro: 'Bebedouro', caixa: 'Caixa' };
const FENCE_LABELS: Record<string, string> = { arame_liso: 'Arame Liso', arame_farpado: 'Arame Farpado', eletrica: 'Elétrica', mista: 'Mista', sem_cerca: 'Sem Cerca' };

function countByToken<T>(items: T[], key: (item: T) => string) {
  const m = new Map<string, number>();
  items.forEach(i => m.set(key(i), (m.get(key(i)) || 0) + 1));
  return Array.from(m.entries()).map(([name, value], idx) => ({
    name,
    value,
    fill: `var(--chart-${(idx % 5) + 1})`,
  }));
}

const axisStyle = { fontSize: 11, fill: 'var(--muted-foreground)', fontFamily: 'var(--font-body)' };
const gridStyle = { stroke: 'var(--border)', opacity: 0.3 };

const CustomTooltip = ({ active, payload }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: 'var(--card)', border: '1px solid var(--border)', padding: '10px 14px', fontFamily: 'var(--font-body)' }}>
      {payload.map((p: any, i: number) => (
        <p key={i} style={{ fontSize: 12, margin: 0, color: 'var(--muted-foreground)' }}>
          <span style={{ color: 'var(--foreground)', fontWeight: 700 }}>{p.name}</span>
          {p.value != null && <span style={{ marginLeft: 8, color: 'var(--foreground)' }}>{Number(p.value).toLocaleString()}</span>}
        </p>
      ))}
    </div>
  );
};

export const PastureAnalyticsPage: React.FC<{ profile: Profile | null }> = ({ profile }) => {
  const navigate = useNavigate();
  const { state, actions } = usePastureAgronomic({ profile });
  const { pastures, loading } = state;
  const [evalOpen, setEvalOpen] = useState(false);

  const stats = useMemo(() => {
    const aeeVals = pastures.filter(p => p.effective_area_pct != null).map(p => p.effective_area_pct!);
    const totalAnimals = pastures.reduce((s, p) => s + p.active_animals, 0);
    return [
      { label: 'Pastos', value: pastures.length, Icon: MapIcon },
      { label: 'Área Total (ha)', value: pastures.reduce((s, p) => s + (p.total_area_ha || 0), 0).toFixed(0), Icon: Ruler },
      { label: 'AEE Média', value: aeeVals.length ? `${(aeeVals.reduce((a, b) => a + b, 0) / aeeVals.length).toFixed(0)}%` : '—', Icon: Sprout },
      { label: 'Cabeças', value: totalAnimals, Icon: Droplets },
    ];
  }, [pastures]);

  const charts = useMemo(() => {
    const infestation: { nivel: string; pastos: number }[] = [];
    for (let n = 0; n <= 5; n++) {
      infestation.push({
        nivel: `N${n}`,
        pastos: pastures.filter(p => p.infestation_level === n).length,
      });
    }

    const aeeBuckets = [{ l: '0–25%', min: 0, max: 25 }, { l: '25–50%', min: 25, max: 50 }, { l: '50–75%', min: 50, max: 75 }, { l: '75–100%', min: 75, max: 100 }];

    const area = new Map<string, number>();
    pastures.forEach(p => {
      const nm = p.retiro_name || 'NI';
      area.set(nm, (area.get(nm) || 0) + (p.total_area_ha || 0));
    });

    return {
      grass: countByToken(pastures, p => p.grass_type || 'NI'),
      water: countByToken(pastures, p => WATER_LABELS[p.water_source_type || ''] || p.water_source_type || 'NI'),
      fence: countByToken(pastures, p => FENCE_LABELS[p.fence_type || ''] || p.fence_type || 'NI'),
      weed: countByToken(pastures, p => p.weed_profile || 'NI'),
      growth: countByToken(pastures, p => p.grass_growth_profile || 'NI'),
      infestation,
      aee: aeeBuckets.map(b => ({
        name: b.l,
        value: pastures.filter(p => (p.effective_area_pct || 0) >= b.min && (p.effective_area_pct || 0) <= b.max).length,
      })),
      area: Array.from(area.entries()).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ name: k, value: v })),
    };
  }, [pastures]);

  const areaEff = useMemo(() => {
    const total = pastures.reduce((s, p) => s + (p.total_area_ha || 0), 0);
    const eff = pastures.reduce((s, p) => s + (p.total_area_ha || 0) * (p.effective_area_pct || 0) / 100, 0);
    return { totalArea: total, effectiveArea: eff };
  }, [pastures]);

  const handleEvalSave = async (id: string, data: any) => {
    await actions.updatePasture(id, data);
  };

  if (loading) return <div className="flex items-center justify-center min-h-[60vh]"><Loader2 size={32} className="animate-spin text-signal" /></div>;

  const hasData = pastures.length > 0;

  return (
    <div className="reveal space-y-6 pb-8">
      <div className="flex items-center gap-4 mb-2">
        <Button variant="outline" size="icon" onClick={() => navigate('/')} className="min-h-11 min-w-11 shrink-0"><ArrowLeft size={20} /></Button>
        <div>
          <h1 className="text-xl font-black uppercase tracking-wider text-foreground">Pastagens</h1>
          <p className="text-sm text-muted-foreground">Agronomia · Ocupação · Infraestrutura</p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {stats.map(s => (
          <Card key={s.label} className="rounded-none"><CardContent className="p-4 flex items-center gap-3">
            <s.Icon size={22} className="text-signal shrink-0" />
            <div><p className="text-lg font-black">{s.value}</p><p className="text-[0.6rem] font-bold uppercase tracking-wider text-muted-foreground">{s.label}</p></div>
          </CardContent></Card>
        ))}
      </div>

      {!hasData && (
        <Card className="rounded-none"><CardContent className="py-16 text-center text-muted-foreground">
          <MapIcon size={40} className="mx-auto mb-3 opacity-20" />
          <p>Nenhum dado de pastagem encontrado. Cadastre pastos e preencha os campos agronômicos.</p>
        </CardContent></Card>
      )}

      <AreaEfficiencyDonut totalArea={areaEff.totalArea} effectiveArea={areaEff.effectiveArea} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard title="Espécies de Capim" subtitle="Distribuição por tipo">
          <PieChart_ data={charts.grass} />
        </ChartCard>

        <ChartCard title="Área por Retiro" subtitle="Hectares totais">
          <Bar_ data={charts.area} dataKey="value" fill="var(--chart-1)" />
        </ChartCard>

        <ChartCard title="Perfil de Crescimento" subtitle="Hábito vegetativo">
          <PieChart_ data={charts.growth} />
        </ChartCard>

        <ChartCard title="Distribuição de AEE" subtitle="Área efetivamente empastada">
          <Bar_ data={charts.aee} dataKey="value" fill="var(--chart-2)" />
        </ChartCard>

        <ChartCard title={<><Bug size={14} className="inline mr-1.5 text-signal" />Nível de Infestação</>} subtitle="Escala 0–5">
          <Bar_ data={charts.infestation} dataKey="pastos" fill="var(--chart-3)" xKey="nivel" />
        </ChartCard>

        <ChartCard title="Perfil de Invasoras" subtitle="Tipo predominante">
          <PieChart_ data={charts.weed} />
        </ChartCard>

        <ChartCard title="Tipo de Aguada" subtitle="Fonte hídrica">
          <PieChart_ data={charts.water} />
        </ChartCard>

        <ChartCard title="Tipo de Cerca" subtitle="Estrutura de divisão">
          <Bar_ data={charts.fence} dataKey="value" fill="var(--chart-4)" layout="vertical" />
        </ChartCard>
      </div>

      <BotanicalInsights pastures={pastures} />
      <WeedInfestationCrossChart pastures={pastures} />
      <StructuralInsights pastures={pastures} />

      <PastureEvaluationEntryForm
        open={evalOpen}
        onOpenChange={setEvalOpen}
        pasture={pastures.length > 0 ? pastures[0] : null}
        onSave={handleEvalSave}
      />
    </div>
  );
};

const ChartCard: React.FC<{ title: React.ReactNode; subtitle?: string; children: React.ReactNode }> = ({ title, subtitle, children }) => (
  <Card className="rounded-none">
    <CardHeader className="pb-1">
      <CardTitle className="text-xs font-bold uppercase tracking-[0.08em] text-foreground flex items-center">{title}</CardTitle>
      {subtitle && <p className="text-[0.65rem] text-muted-foreground">{subtitle}</p>}
    </CardHeader>
    <CardContent className="pt-0">{children}</CardContent>
  </Card>
);

const PieChart_: React.FC<{ data: { name: string; value: number; fill: string }[] }> = ({ data }) => {
  const total = data.reduce((s, d) => s + d.value, 0);
  return (
    <ResponsiveContainer width="100%" height={280}>
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={55} outerRadius={100} paddingAngle={1}>
          {data.map((d, i) => <Cell key={i} fill={d.fill} stroke="var(--background)" strokeWidth={2} />)}
        </Pie>
        <Tooltip content={<CustomTooltip />} />
        {total > 0 && (
          <text x="50%" y="50%" textAnchor="middle" dominantBaseline="middle" style={{ fontSize: 22, fontWeight: 800, fill: 'var(--foreground)', fontFamily: 'var(--font-body)' }}>
            {total}
          </text>
        )}
      </PieChart>
    </ResponsiveContainer>
  );
};

const Bar_: React.FC<{
  data: any[]; dataKey: string; fill: string; xKey?: string; layout?: 'horizontal' | 'vertical';
}> = ({ data, dataKey, fill, xKey = 'name', layout = 'horizontal' }) => {
  const isV = layout === 'vertical';
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} layout={layout} margin={{ top: 5, right: 10, left: isV ? 0 : -5, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" {...gridStyle} vertical={false} />
        {isV ? (
          <>
            <XAxis type="number" tick={axisStyle} axisLine={false} tickLine={false} />
            <YAxis type="category" dataKey={xKey} tick={axisStyle} axisLine={false} tickLine={false} width={100} />
            <Bar dataKey={dataKey} fill={fill} radius={[0, 4, 4, 0]} maxBarSize={28}>
              {data.map((d, i) => <Cell key={i} fill={d.fill || fill} />)}
            </Bar>
          </>
        ) : (
          <>
            <XAxis dataKey={xKey} tick={axisStyle} axisLine={false} tickLine={false} angle={data.length > 6 ? -30 : 0} textAnchor={data.length > 6 ? 'end' : 'middle'} height={data.length > 6 ? 50 : 30} />
            <YAxis tick={axisStyle} axisLine={false} tickLine={false} width={40} />
            <Bar dataKey={dataKey} fill={fill} radius={[4, 4, 0, 0]} maxBarSize={40}>
              {data.map((d, i) => <Cell key={i} fill={d.fill || fill} />)}
            </Bar>
          </>
        )}
        <Tooltip content={<CustomTooltip />} />
      </BarChart>
    </ResponsiveContainer>
  );
};
