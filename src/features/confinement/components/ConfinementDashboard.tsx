import React, { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
  ComposedChart, Line, Bar,
} from 'recharts';
import {
  Loader2, TrendingUp, Zap, Target, Scale, Calculator, DollarSign, Beef, History,
  ArrowDownRight, ArrowUpRight, Wallet, BarChart3, Copy, Check, Pencil, Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useConfinement } from '../hooks/useConfinement';
import type { Profile, ConfinementData } from '@/types';

interface Props {
  profile: Profile | null;
  retiros: { id: string; name: string }[];
  retiroId?: string | null;
  onEdit?: (entry: ConfinementData) => void;
}

const axisStyle = { fontSize: 11, fill: 'var(--muted-foreground)', fontFamily: 'var(--font-body)' };

const ChartTooltip = ({ active, payload, label, unit, decimals }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: 'var(--card)', border: '1px solid var(--border)', padding: '10px 14px', fontFamily: 'var(--font-body)' }}>
      <p style={{ fontSize: 12, fontWeight: 700, margin: '0 0 4px', color: 'var(--foreground)' }}>{label}</p>
      {payload.map((p: any, i: number) => (
        <p key={i} style={{ fontSize: 11, margin: 0, color: 'var(--muted-foreground)' }}>
          <span style={{ color: p.color, fontWeight: 700 }}>{p.name}:</span>{' '}
          {typeof p.value === 'number' ? p.value.toFixed(decimals ?? 2) : p.value}{unit ? ` ${unit}` : ''}
        </p>
      ))}
    </div>
  );
};

export const ConfinementDashboard: React.FC<Props> = ({ profile, retiros: _retiros, retiroId, onEdit }) => {
  const { state, actions } = useConfinement({ profile, retiroId });
  const { merged: data, loading } = state;
  const rawData = state.data;
  const [chartType, setChartType] = useState<'bar' | 'line'>('bar');
  const [copied, setCopied] = useState(false);
  const [selectedMonths, setSelectedMonths] = useState<Set<string>>(new Set());

  const monthNames = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

  const availableMonths = useMemo(() => {
    const months = new Set<string>();
    state.merged.forEach((d: any) => months.add(`${d.year}-${d.month}`));
    return Array.from(months).sort();
  }, [state.merged]);

  const filteredData = useMemo(() => {
    if (selectedMonths.size === 0) return state.merged;
    return state.merged.filter((d: any) => selectedMonths.has(`${d.year}-${d.month}`));
  }, [state.merged, selectedMonths]);

  const toggleMonth = (key: string) => {
    setSelectedMonths(prev => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });
  };

  const chartData = useMemo(() => filteredData.map((d: any) => ({
    ...d,
    monthName: monthNames[d.month - 1] + '/' + String(d.year).slice(-2),
  })), [filteredData]);

  const handleCopy = () => {
    if (!chartData.length) return;
    const headers = ['Período', 'Animais', 'GMD', 'GDC', 'Rend. (%)', 'Carc. (@)', 'Preço @', 'Lucro/Cab'];
    const rows = chartData.map((d: any) => [
      d.monthName, d.num_animals, d.gmd, d.gdc,
      d.carcass_yield_percentage, d.carcass_weight, d.avg_sale_price_arroba, d.profit,
    ]);
    navigator.clipboard.writeText([headers.join('\t'), ...rows.map(r => r.join('\t'))].join('\n'));
    setCopied(true);
    toast.success('Dados copiados!');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDelete = async (entryId: string, label: string) => {
    if (!window.confirm(`Excluir lançamento de ${label}? Esta ação não pode ser desfeita.`)) return;
    try {
      await actions.deleteEntry(entryId);
      toast.success('Lançamento excluído');
    } catch (err: any) {
      toast.error(err?.message || 'Erro ao excluir');
    }
  };

  if (loading) return <div className="flex items-center justify-center min-h-[60vh]"><Loader2 size={40} className="animate-spin text-signal" /></div>;
  if (!data.length) return <div className="p-12 text-center text-muted-foreground bg-card rounded-none border border-border">Nenhum dado de confinamento para os filtros selecionados.</div>;
  if (filteredData.length === 0) return <div className="p-12 text-center text-muted-foreground bg-card rounded-none border border-border">Nenhum período selecionado.</div>;

  const num = (v: any) => { const x = parseFloat(String(v ?? '0')); return Number.isFinite(x) ? x : 0; };
  const totalAnimals = filteredData.reduce((s: number, d: any) => s + d.num_animals, 0);
  const wavg = (key: string) => totalAnimals > 0 ? filteredData.reduce((s: number, d: any) => s + num(d[key]) * d.num_animals, 0) / totalAnimals : 0;

  // ── Month filter chips ──
  const monthFilterBar = availableMonths.length > 0 && (
    <div className="flex flex-wrap gap-1.5">
      <button onClick={() => setSelectedMonths(new Set())} className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 border border-border rounded-none cursor-pointer transition-colors ${selectedMonths.size === 0 ? 'bg-signal text-signal-foreground border-signal' : 'text-muted-foreground hover:text-foreground'}`}>
        Todos ({availableMonths.length})
      </button>
      {availableMonths.map(key => {
        const [y, m] = key.split('-');
        const label = monthNames[parseInt(m) - 1] + '/' + y.slice(-2);
        const active = selectedMonths.has(key);
        return (
          <button key={key} onClick={() => toggleMonth(key)} className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 border border-border rounded-none cursor-pointer transition-colors ${active ? 'bg-signal text-signal-foreground border-signal' : 'text-muted-foreground hover:text-foreground'}`}>
            {label}
          </button>
        );
      })}
    </div>
  );

  // Single entry — ficha técnica
  if (filteredData.length === 1) {
    const d = filteredData[0];
    return (
      <div className="reveal space-y-12">
        {monthFilterBar}
        <div className="flex items-center justify-between">
          <div className="flex flex-col gap-1 border-l-2 border-signal pl-4">
            <span className="text-[10px] font-bold text-signal uppercase tracking-widest">Ficha Técnica</span>
            <h2 className="text-2xl font-extrabold text-foreground tracking-tight">{d.period}</h2>
          </div>
          {onEdit && (
            <div className="flex items-center gap-1.5">
              <Button variant="outline" size="sm" onClick={() => { const orig = rawData.find((r: any) => r.year === d.year && r.month === d.month); if (orig) onEdit(orig); }} className="rounded-none h-9 gap-1.5 text-xs">
                <Pencil size={14} /> Editar
              </Button>
              <Button variant="outline" size="sm" onClick={() => { const orig = rawData.find((r: any) => r.year === d.year && r.month === d.month); if (orig) handleDelete(orig.id, d.period); }} className="rounded-none h-9 gap-1.5 text-xs text-destructive hover:text-destructive border-destructive/30 hover:bg-destructive/10">
                <Trash2 size={14} /> Excluir
              </Button>
            </div>
          )}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <MetricCard title="Animais (CAB)" value={d.num_animals} icon={Target} />
          <MetricCard title="GMD (KG/dia)" value={num(d.gmd).toFixed(3)} icon={TrendingUp} />
          <MetricCard title="GDC (KG/dia)" value={num(d.gdc).toFixed(3)} icon={Zap} />
          <MetricCard title="Preço Venda (R$)" value={num(d.avg_sale_price_arroba).toFixed(2)} icon={DollarSign} />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <DetailBlock icon={Scale} title="Pesagens" rows={[
            { label: 'Entrada', value: `${num(d.avg_entry_weight_kg).toFixed(0)} kg` },
            { label: 'Saída', value: `${num(d.exit_weight_kg).toFixed(0)} kg` },
            { label: 'Dias de Cocho', value: `${d.avg_consumption_days} dias` },
            { label: 'Consumo MS', value: `${num(d.ms_consumption_percentage).toFixed(2)}% PV` },
          ]} />
          <DetailBlock icon={Beef} title="Rendimento & Abate" rows={[
            { label: 'Rendimento', value: `${num(d.carcass_yield_percentage).toFixed(2)}%` },
            { label: 'Peso Carcaça', value: `${num(d.carcass_weight).toFixed(2)} @/Cab` },
            { label: 'Conv. Alimentar', value: `${num(d.feed_conversion).toFixed(2)}` },
            { label: 'Eficiência Alim.', value: `${num(d.feed_efficiency).toFixed(2)}` },
            { label: 'Status', value: 'Finalizado', highlight: true },
          ]} />
          <DetailBlock icon={Calculator} title="Custos & Venda" rows={[
            { label: 'Custo @ Prod.', value: `R$ ${num(d.cost_arroba_produced).toFixed(2)}` },
            { label: 'Custo Diário Cab.', value: `R$ ${(num(d.nutrition_cost) + num(d.operational_cost)).toFixed(2)}` },
            { label: 'Preço Venda', value: `R$ ${num(d.avg_sale_price_arroba).toFixed(2)} / @` },
            { label: 'Venda Cabeça', value: `R$ ${num(d.avg_sale_price_head).toFixed(2)}` },
            { label: 'Lucro / Cab.', value: `R$ ${num(d.profit).toFixed(2)}`, highlight: true },
          ]} />
        </div>
      </div>
    );
  }

  // Multi-period comparative view
  return (
    <div className="reveal space-y-16">
      {monthFilterBar}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div className="flex flex-col gap-1">
          <h2 className="text-2xl font-extrabold text-foreground tracking-tight">Comparação Evolutiva ({filteredData.length} Períodos)</h2>
        </div>
        <div className="flex bg-muted p-1 border border-border rounded-none">
          <Button variant="ghost" size="sm" onClick={() => setChartType('bar')} className={`rounded-none px-4 h-8 gap-1.5 text-xs font-bold ${chartType === 'bar' ? 'bg-card text-signal' : 'text-muted-foreground hover:text-foreground'}`}><BarChart3 size={16} /> Barras</Button>
          <Button variant="ghost" size="sm" onClick={() => setChartType('line')} className={`rounded-none px-4 h-8 gap-1.5 text-xs font-bold ${chartType === 'line' ? 'bg-card text-signal' : 'text-muted-foreground hover:text-foreground'}`}><TrendingUp size={16} /> Linhas</Button>
        </div>
      </div>

      {/* Performance */}
      <Section title="Performance" subtitle="Eficiência & Ganho de Peso">
        <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-3">
          <MetricCard title="GMD Média (KG/dia)" value={wavg('gmd').toFixed(3)} icon={TrendingUp} />
          <MetricCard title="GDC Média (KG/dia)" value={wavg('gdc').toFixed(3)} icon={Zap} />
          <MetricCard title="Rendimento Carcaça (%)" value={wavg('carcass_yield_percentage').toFixed(2)} icon={Scale} />
          <MetricCard title="Dias Médios Conf." value={wavg('avg_consumption_days').toFixed(0)} icon={History} />
          <MetricCard title="Conv. Alim (X:1)" value={wavg('feed_conversion').toFixed(2)} icon={Beef} />
          <MetricCard title="Ef. Alim (X:1)" value={wavg('feed_efficiency').toFixed(2)} icon={Zap} />
          <MetricCard title="Peso Carcaça (@)" value={wavg('carcass_weight').toFixed(2)} icon={Beef} />
          <MetricCard title="Carcaça (KG)" value={(wavg('carcass_weight_kg')).toFixed(0)} icon={Scale} />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-4">
          <Chart title="Evolução do GMD" unit="KG/DIA" data={chartData} dataKey="gmd" type={chartType} decimals={3} />
          <Chart title="Evolução do GDC" unit="KG/DIA" data={chartData} dataKey="gdc" type={chartType} decimals={3} />
          <Chart title="Rendimento Carcaça" unit="%" data={chartData} dataKey="carcass_yield_percentage" type={chartType} />
          <Chart title="Conversão Alimentar" unit="X:1" data={chartData} dataKey="feed_conversion" type={chartType} />
          <Chart title="Eficiência Alimentar" unit="X:1" data={chartData} dataKey="feed_efficiency" type={chartType} />
          <Chart title="Peso Carcaça" unit="@/Cab" data={chartData} dataKey="carcass_weight" type={chartType} />
          <Chart title="Dias de Confinamento" unit="Dias" data={chartData} dataKey="avg_consumption_days" type={chartType} decimals={0} />
        </div>
      </Section>

      {/* Rebanho */}
      <Section title="Rebanho" subtitle="Biometria & Gestão de Animais">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <MetricCard title="Total Animais (CAB)" value={totalAnimals.toLocaleString()} icon={Target} />
          <MetricCard title="Peso Entrada Médio (KG)" value={wavg('avg_entry_weight_kg').toFixed(0)} icon={ArrowDownRight} />
          <MetricCard title="Peso Saída Médio (KG)" value={wavg('exit_weight_kg').toFixed(0)} icon={ArrowUpRight} />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Chart title="Animais Totais" unit="CAB" data={chartData} dataKey="num_animals" type={chartType} />
          <Chart title="Peso Entrada Médio" unit="KG" data={chartData} dataKey="avg_entry_weight_kg" type={chartType} />
          <Chart title="Peso Saída Médio" unit="KG" data={chartData} dataKey="exit_weight_kg" type={chartType} />
        </div>
      </Section>

      {/* Financeiro */}
      <Section title="Financeiro" subtitle="Gestão de Custos & Lucratividade">
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
          <MetricCard title="Preço @ Médio (R$)" value={wavg('avg_sale_price_arroba').toFixed(2)} icon={DollarSign} />
          <MetricCard title="Custo @ Prod. (R$)" value={wavg('cost_arroba_produced').toFixed(2)} icon={Calculator} />
          <MetricCard title="Nutrição (R$/cab/dia)" value={wavg('nutrition_cost').toFixed(2)} icon={Wallet} />
          <MetricCard title="Operacional (R$/cab/dia)" value={wavg('operational_cost').toFixed(2)} icon={History} />
          <MetricCard title="Custo Diário Total (R$)" value={(wavg('nutrition_cost') + wavg('operational_cost')).toFixed(2)} icon={Calculator} />
          <MetricCard title="Lucro Médio (R$/Cab)" value={wavg('profit').toFixed(2)} icon={DollarSign} />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-4">
          <ComparisonChart data={chartData} title="Comparativo de Preços (@)" unit="R$" dataKeys={[{ key: 'avg_sale_price_arroba', name: 'Preço Venda', color: 'var(--chart-1)' }, { key: 'cost_arroba_produced', name: 'Custo @ Prod', color: 'var(--chart-2)' }]} />
          <Chart title="Histórico Preço Venda" unit="R$" data={chartData} dataKey="avg_sale_price_arroba" type={chartType} />
          <Chart title="Histórico Custo @ Prod" unit="R$" data={chartData} dataKey="cost_arroba_produced" type={chartType} />
          <Chart title="Custo Nutricional" unit="R$/cab/dia" data={chartData} dataKey="nutrition_cost" type={chartType} />
          <Chart title="Custo Operacional" unit="R$/cab/dia" data={chartData} dataKey="operational_cost" type={chartType} />
          <Chart title="Lucro por Cabeça" unit="R$" data={chartData} dataKey="profit" type={chartType} />
        </div>
      </Section>

      {/* History Table */}
      <Card className="rounded-none border border-border bg-card">
        <CardHeader className="flex flex-row items-center justify-between border-b border-border pb-4 pt-6 px-6">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-1.5 text-signal"><History size={14} /><span className="text-[10px] font-bold uppercase tracking-widest">Registros</span></div>
            <CardTitle className="text-lg font-extrabold text-foreground">Histórico Comparativo</CardTitle>
          </div>
          <Button variant="outline" size="sm" onClick={handleCopy} className="rounded-none flex gap-1.5 text-xs font-bold">
            {copied ? <Check size={14} className="text-signal" /> : <Copy size={14} />} {copied ? 'Copiado' : 'Copiar Dados'}
          </Button>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-[11px] text-left">
            <thead className="bg-muted/50 text-muted-foreground uppercase text-[9px] font-bold tracking-wider">
              <tr>
                <th className="px-4 py-3 whitespace-nowrap">Período</th>
                <th className="px-4 py-3 text-center whitespace-nowrap">Animais</th>
                <th className="px-4 py-3 text-center whitespace-nowrap">Entrada (kg)</th>
                <th className="px-4 py-3 text-center whitespace-nowrap">GMD</th>
                <th className="px-4 py-3 text-center whitespace-nowrap">GDC</th>
                <th className="px-4 py-3 text-center whitespace-nowrap">Rend. (%)</th>
                <th className="px-4 py-3 text-center whitespace-nowrap">Carc. (@)</th>
                <th className="px-4 py-3 text-center whitespace-nowrap">Ef. Alim</th>
                <th className="px-4 py-3 text-center whitespace-nowrap">Custo @ Prod</th>
                <th className="px-4 py-3 text-center whitespace-nowrap">Preço Venda</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">Lucro/Cab</th>
                {onEdit && <th className="px-4 py-3 text-center whitespace-nowrap w-10"></th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {chartData.map((item: any, i: number) => (
                <tr key={i} className="hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-3 font-bold text-foreground whitespace-nowrap">{item.monthName}</td>
                  <td className="px-4 py-3 text-center text-muted-foreground font-medium">{item.num_animals}</td>
                  <td className="px-4 py-3 text-center text-muted-foreground">{num(item.avg_entry_weight_kg).toFixed(0)} kg</td>
                  <td className="px-4 py-3 text-center font-bold text-signal">{num(item.gmd).toFixed(3)}</td>
                  <td className="px-4 py-3 text-center font-bold text-muted-foreground">{num(item.gdc).toFixed(3)}</td>
                  <td className="px-4 py-3 text-center font-medium text-muted-foreground">{num(item.carcass_yield_percentage).toFixed(1)}%</td>
                  <td className="px-4 py-3 text-center text-muted-foreground">{num(item.carcass_weight).toFixed(2)} @</td>
                  <td className="px-4 py-3 text-center text-muted-foreground font-medium">{item.feed_efficiency ? `${num(item.feed_efficiency).toFixed(1)}:1` : '—'}</td>
                  <td className="px-4 py-3 text-center text-destructive font-medium">R$ {num(item.cost_arroba_produced).toFixed(2)}</td>
                  <td className="px-4 py-3 text-center text-signal font-semibold">R$ {num(item.avg_sale_price_arroba).toFixed(2)}</td>
                  <td className="px-4 py-3 text-right"><span className="inline-block px-2.5 py-1 bg-signal/10 text-signal rounded-[3px] font-bold text-[10px]">R$ {num(item.profit).toFixed(2)}</span></td>
                  {onEdit && (
                    <td className="px-2 py-3 text-center">
                      <div className="flex items-center gap-1.5">
                        <button onClick={() => {
                          const orig = rawData.find((r: any) => r.year === item.year && r.month === item.month);
                          if (orig) onEdit(orig);
                        }} className="text-muted-foreground hover:text-signal transition-colors cursor-pointer" title="Editar lançamento">
                          <Pencil size={14} />
                        </button>
                        <button onClick={() => {
                          const orig = rawData.find((r: any) => r.year === item.year && r.month === item.month);
                          if (orig) handleDelete(orig.id, item.monthName);
                        }} className="text-muted-foreground hover:text-destructive transition-colors cursor-pointer" title="Excluir lançamento">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
};

// ─── Sub-components ───

const Section: React.FC<{ title: string; subtitle: string; children: React.ReactNode }> = ({ title, subtitle, children }) => (
  <section className="space-y-8">
    <div className="flex flex-col gap-1 border-l-2 border-signal pl-4">
      <span className="text-[10px] font-bold text-signal uppercase tracking-widest">{title}</span>
      <h3 className="text-xl font-extrabold text-foreground">{subtitle}</h3>
    </div>
    {children}
  </section>
);

const MetricCard: React.FC<{ title: string; value: string | number; icon: React.ElementType }> = ({ title, value, icon: Icon }) => (
  <Card className="rounded-none border border-border bg-card">
    <CardContent className="p-4">
      <div className="flex justify-between items-start gap-2">
        <div className="flex-1 min-w-0">
          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wide leading-tight line-clamp-2">{title}</p>
          <h3 className="text-lg font-extrabold text-foreground">{value}</h3>
        </div>
        <div className="p-2 rounded-none bg-signal/10 text-signal shrink-0"><Icon size={18} strokeWidth={2.5} /></div>
      </div>
    </CardContent>
  </Card>
);

const DetailBlock: React.FC<{ icon: React.ElementType; title: string; rows: { label: string; value: string; highlight?: boolean }[] }> = ({ icon: Icon, title, rows }) => (
  <Card className="rounded-none border border-border bg-card h-full">
    <CardHeader className="flex flex-row items-center gap-3 border-b border-border py-3">
      <div className="p-1.5 rounded-none bg-signal/10 text-signal"><Icon size={16} /></div>
      <CardTitle className="text-sm font-bold text-foreground">{title}</CardTitle>
    </CardHeader>
    <CardContent className="py-3 space-y-3">
      {rows.map((row, i) => (
        <div key={i} className="flex justify-between items-center">
          <span className="text-xs font-medium text-muted-foreground">{row.label}</span>
          <span className={`text-xs font-bold ${row.highlight ? 'text-signal' : 'text-foreground'}`}>{row.value}</span>
        </div>
      ))}
    </CardContent>
  </Card>
);

const Chart: React.FC<{ title: string; unit: string; data: any[]; dataKey: string; type: 'bar' | 'line'; decimals?: number }> = ({ title, unit, data, dataKey, type, decimals }) => (
  <Card className="rounded-none border border-border bg-card h-[360px]">
    <CardHeader><CardTitle className="text-sm font-bold">{title} ({unit})</CardTitle></CardHeader>
    <CardContent className="h-full pb-10">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="monthName" tick={axisStyle} axisLine={false} tickLine={false} />
          <YAxis tick={axisStyle} axisLine={false} tickLine={false} width={45} />
          <Tooltip content={<ChartTooltip unit={unit} decimals={decimals} />} />
          <Legend wrapperStyle={{ fontSize: 11, fontFamily: 'var(--font-body)', color: 'var(--muted-foreground)' }} />
          {type === 'bar'
            ? <Bar dataKey={dataKey} name={unit} fill="var(--chart-1)" radius={[4, 4, 0, 0]} barSize={20} />
            : <Line type="monotone" dataKey={dataKey} name={unit} stroke="var(--chart-1)" strokeWidth={3} dot={{ r: 4, fill: 'var(--chart-1)', stroke: 'var(--background)', strokeWidth: 2 }} />
          }
        </ComposedChart>
      </ResponsiveContainer>
    </CardContent>
  </Card>
);

const ComparisonChart: React.FC<{ title: string; unit: string; data: any[]; dataKeys: { key: string; name: string; color: string }[] }> = ({ title, unit, data, dataKeys }) => (
  <Card className="rounded-none border border-border bg-card h-[360px]">
    <CardHeader><CardTitle className="text-sm font-bold">{title} ({unit})</CardTitle></CardHeader>
    <CardContent className="h-full pb-10">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="monthName" tick={axisStyle} axisLine={false} tickLine={false} />
          <YAxis tick={axisStyle} axisLine={false} tickLine={false} width={50} />
          <Tooltip content={<ChartTooltip />} />
          <Legend wrapperStyle={{ fontSize: 11, fontFamily: 'var(--font-body)' }} />
          {dataKeys.map(dk => (
            <Line key={dk.key} type="monotone" dataKey={dk.key} name={dk.name} stroke={dk.color} strokeWidth={3} dot={{ r: 4, fill: dk.color }} />
          ))}
        </ComposedChart>
      </ResponsiveContainer>
    </CardContent>
  </Card>
);
