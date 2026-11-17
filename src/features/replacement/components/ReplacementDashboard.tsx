import React, { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, LineChart, Line, AreaChart, Area,
} from 'recharts';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useReplacement } from '../hooks/useReplacement';
import { mediaPonderadaIgnorandoVazios, numeroOuNulo, precoMedioPorAnimal } from '@/lib/aggregation';
import { AcoesDoPeriodo } from '@/features/confinement/components/AcoesDoPeriodo';
import { AvisoDadosLocais } from '@/components/AvisoDadosLocais';
import type { Profile, ReplacementData } from '@/types';

interface Props {
  profile: Profile | null;
  retiros: { id: string; name: string }[];
  retiroId?: string | null;
  onEdit?: (entry: ReplacementData) => void;
}

const axisStyle = { fontSize: 11, fill: 'var(--muted-foreground)', fontFamily: 'var(--font-body)' };

const TooltipFix = ({ active, payload, label }: any) => {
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

/** Valor formatado, ou "—" quando o campo não foi preenchido (nunca 0 falso). */
const fx = (v: unknown, casas: number) => {
  const x = numeroOuNulo(v);
  return x == null ? '—' : x.toFixed(casas);
};

export const ReplacementDashboard: React.FC<Props> = ({ profile, retiros, retiroId, onEdit }) => {
  const { state, actions } = useReplacement({ profile, retiroId });
  const rawData = state.data;
  const [selectedMonths, setSelectedMonths] = useState<Set<string>>(new Set());

  const monthNames = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

  const availableMonths = useMemo(() => {
    const m = new Set<string>();
    state.merged.forEach((d: any) => m.add(`${d.year}-${d.month}`));
    return Array.from(m).sort();
  }, [state.merged]);

  const filteredData = useMemo(() => {
    if (selectedMonths.size === 0) return state.merged;
    return state.merged.filter((d: any) => selectedMonths.has(`${d.year}-${d.month}`));
  }, [state.merged, selectedMonths]);

  const toggleMonth = (key: string) => {
    setSelectedMonths(prev => { const n = new Set(prev); n.has(key) ? n.delete(key) : n.add(key); return n; });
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

  // pricePerHead/totalPrice já vêm ponderados de mergeReplacementRowsByPeriod
  const chartData = useMemo(() => filteredData.map((d: any) => ({
    ...d,
    name: monthNames[d.month - 1] + '/' + String(d.year).slice(-2),
  })), [filteredData]);

  // Lançamentos (linhas do banco) dos meses selecionados
  const rawFiltrado = useMemo(() => (
    selectedMonths.size === 0 ? rawData : rawData.filter((r: any) => selectedMonths.has(`${r.year}-${r.month}`))
  ), [rawData, selectedMonths]);

  // Aviso no topo quando os dados vêm do banco do aparelho (offline ou servidor fora do ar)
  const aviso = <AvisoDadosLocais escopo={state.escopo} visivel={state.dadosDoAparelho} />;

  if (state.loading && !state.data.length) {
    return <div className="flex items-center justify-center min-h-[60vh]"><Loader2 size={32} className="animate-spin text-signal" /></div>;
  }
  if (!state.data.length) {
    return <div className="space-y-6">{aviso}<div className="p-12 text-center text-muted-foreground bg-card rounded-none border border-border">Nenhum dado de reposição.</div></div>;
  }

  const totalAnimals = chartData.reduce((s: number, d: any) => s + d.num_animals, 0);
  // Média ponderada por animais só entre os períodos com o campo preenchido
  const wavg = (k: string) => mediaPonderadaIgnorandoVazios(chartData, (d: any) => numeroOuNulo(d[k]), (d: any) => d.num_animals);
  // Σ(animais × peso × R$/kg) ÷ Σ animais — não "peso médio × preço médio"
  const precoMedioAnimal = precoMedioPorAnimal(rawFiltrado);
  const lancamentosDo = (year: number, month: number) => rawData.filter((r: any) => r.year === year && r.month === month);

  const monthFilterBar = availableMonths.length > 0 && (
    <div className="flex flex-wrap gap-1.5">
      <button onClick={() => setSelectedMonths(new Set())} className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 border border-border rounded-none cursor-pointer transition-colors ${selectedMonths.size === 0 ? 'bg-signal text-signal-foreground border-signal' : 'text-muted-foreground hover:text-foreground'}`}>
        Todos ({availableMonths.length})
      </button>
      {availableMonths.map(key => {
        const [y, m] = key.split('-');
        const label = monthNames[parseInt(m) - 1] + '/' + y.slice(-2);
        return (
          <button key={key} onClick={() => toggleMonth(key)} className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 border border-border rounded-none cursor-pointer transition-colors ${selectedMonths.has(key) ? 'bg-signal text-signal-foreground border-signal' : 'text-muted-foreground hover:text-foreground'}`}>
            {label}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-8">
      {aviso}
      {monthFilterBar}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3">
        <MC title="Total Animais (CAB)" value={totalAnimals.toLocaleString()} />
        <MC title="Peso Médio (KG)" value={`${fx(wavg('avg_weight_kg'), 1)} kg`} />
        <MC title="Preço Médio/Animal" value={`R$ ${fx(precoMedioAnimal, 2)}`} />
        <MC title="Preço Médio @" value={`R$ ${fx(wavg('avg_price_arroba'), 2)}`} />
        <MC title="Períodos" value={String(chartData.length)} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard title="Volume de Compra (CAB)">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={chartData}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} /><XAxis dataKey="name" tick={axisStyle} axisLine={false} tickLine={false} /><YAxis tick={axisStyle} axisLine={false} tickLine={false} /><Tooltip content={<TooltipFix />} /><Bar dataKey="num_animals" name="Animais" fill="var(--chart-1)" radius={[4,4,0,0]} barSize={35} /></BarChart>
          </ResponsiveContainer>
        </ChartCard>
        <ChartCard title="Preço Médio por Cabeça (R$)">
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={chartData}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} /><XAxis dataKey="name" tick={axisStyle} axisLine={false} tickLine={false} /><YAxis tick={axisStyle} axisLine={false} tickLine={false} /><Tooltip content={<TooltipFix />} /><Line type="monotone" dataKey="pricePerHead" name="Preço/Cab" stroke="var(--chart-1)" strokeWidth={4} dot={{ r: 6, fill: 'var(--chart-1)', stroke: 'var(--background)', strokeWidth: 2 }} /></LineChart>
          </ResponsiveContainer>
        </ChartCard>
        <ChartCard title="Evolução Preço @ (R$)">
          <ResponsiveContainer width="100%" height={280}>
            <AreaChart data={chartData}><defs><linearGradient id="colorPriceRep" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="var(--chart-2)" stopOpacity={0.15} /><stop offset="95%" stopColor="var(--chart-2)" stopOpacity={0} /></linearGradient></defs><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} /><XAxis dataKey="name" tick={axisStyle} axisLine={false} tickLine={false} /><YAxis tick={axisStyle} axisLine={false} tickLine={false} /><Tooltip content={<TooltipFix />} /><Area type="monotone" dataKey="avg_price_arroba" name="Preço @" stroke="var(--chart-2)" strokeWidth={4} fillOpacity={1} fill="url(#colorPriceRep)" /></AreaChart>
          </ResponsiveContainer>
        </ChartCard>
        <ChartCard title="Peso Médio (kg)">
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={chartData}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} /><XAxis dataKey="name" tick={axisStyle} axisLine={false} tickLine={false} /><YAxis tick={axisStyle} axisLine={false} tickLine={false} /><Tooltip content={<TooltipFix />} /><Line type="monotone" dataKey="avg_weight_kg" name="Peso Médio" stroke="var(--chart-3)" strokeWidth={4} dot={{ r: 6, fill: 'var(--chart-3)', stroke: 'var(--background)', strokeWidth: 2 }} /></LineChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {chartData.length > 0 && (
        <Card className="rounded-none border border-border bg-card">
          <CardHeader className="border-b border-border pb-3 pt-5 px-6">
            <CardTitle className="text-sm font-bold text-foreground">Histórico de Reposição</CardTitle>
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-[11px] text-left">
              <thead className="bg-muted/50 text-muted-foreground uppercase text-[9px] font-bold tracking-wider">
                <tr>
                  <th className="px-4 py-3 whitespace-nowrap">Período</th>
                  <th className="px-4 py-3 text-center whitespace-nowrap">Animais</th>
                  <th className="px-4 py-3 text-center whitespace-nowrap">Peso (kg)</th>
                  <th className="px-4 py-3 text-center whitespace-nowrap">Preço @</th>
                  <th className="px-4 py-3 text-center whitespace-nowrap">Preço/kg</th>
                  <th className="px-4 py-3 text-center whitespace-nowrap">Frete</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">Comissão</th>
                  {onEdit && <th className="px-2 py-3 w-10"></th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {chartData.map((item: any, i: number) => (
                  <tr key={i} className="hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3 font-bold text-foreground">{item.name}</td>
                    <td className="px-4 py-3 text-center text-muted-foreground">{item.num_animals}</td>
                    <td className="px-4 py-3 text-center text-muted-foreground">{fx(item.avg_weight_kg, 1)}</td>
                    <td className="px-4 py-3 text-center text-muted-foreground">R$ {fx(item.avg_price_arroba, 2)}</td>
                    <td className="px-4 py-3 text-center text-muted-foreground">R$ {fx(item.price_per_kg, 2)}</td>
                    <td className="px-4 py-3 text-center text-muted-foreground">R$ {fx(item.freight_cost, 2)}</td>
                    <td className="px-4 py-3 text-right text-muted-foreground">R$ {fx(item.commission_cost, 2)}</td>
                    {onEdit && (
                      <td className="px-2 py-3 text-center">
                        <AcoesDoPeriodo
                          lancamentos={lancamentosDo(item.year, item.month)}
                          retiros={retiros}
                          rotuloPeriodo={item.name}
                          onEdit={onEdit}
                          onDelete={(l, rotulo) => handleDelete(l.id, rotulo)}
                        />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

const MC: React.FC<{ title: string; value: string }> = ({ title, value }) => (
  <Card className="rounded-none border border-border bg-card">
    <CardContent className="p-3">
      <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wide leading-tight">{title}</p>
      <h3 className="text-base font-extrabold text-foreground">{value}</h3>
    </CardContent>
  </Card>
);

const ChartCard: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <Card className="rounded-none border border-border bg-card">
    <CardHeader className="pb-1">
      <CardTitle className="text-xs font-bold uppercase tracking-[0.08em] text-foreground">{title}</CardTitle>
    </CardHeader>
    <CardContent className="pt-0">{children}</CardContent>
  </Card>
);
