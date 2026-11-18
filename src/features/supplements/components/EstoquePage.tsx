import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, Legend,
} from 'recharts';
import { supabase } from '@/lib/supabase';
import { getCachedData, cacheOfflineData, removeCacheEntry } from '@/lib/CacheEngine';
import { useOfflineData } from '@/hooks/useOfflineData';
import { AvisoDadosLocais } from '@/components/AvisoDadosLocais';
import { useEscopo } from '@/hooks/useBancoLocal';
import { pacoteTemConjunto } from '@/lib/bancoLocal';
import {
  lerBatidasLocais,
  lerInsumosDaBatidaLocal,
  lerInsumosLocais,
  lerLocalOuCacheAntigo,
} from '../lib/estoqueLocal';
import { toast } from 'sonner';
import {
  ArrowLeft, Plus, Package, DollarSign, Warehouse, Factory, Loader2, TrendingDown, Trash2, PackagePlus, Scale
} from 'lucide-react';
import type { Profile } from '@/types';
import { supplementsService, UNIDADE_ESTOQUE, podeGerirEstoque, lerQuantidadeKg } from '../services/supplementsService';
import { BatidasEmConflito } from './BatidasEmConflito';
import { estaOnline, mensagemDeErro } from '@/lib/acoesOnline';
import { lerDiaLocal } from '@/features/herd/utils/dataLocal';

interface Ingredient {
  id: string; name: string; unit: string; unit_cost: number; current_stock: number; min_stock: number;
}
interface Batch {
  id: string; batch_name: string; batch_date: string; total_cost: number; bags_produced: number;
  bag_weight_kg: number; supplement_name: string;
  batch_ingredients: { ingredient_name: string; quantity_used: number; unit_cost_at_time: number }[];
}

const COLORS = ['#4a7c3f','#c4943a','#a83a2a','#6b5e4f','#d4a84b','#5c9a4a','#d4cec2','#3d6b35','#8b6914','#2a4a22'];

export const EstoquePage: React.FC<{ profile: Profile | null }> = ({ profile }) => {
  const navigate = useNavigate();
  const isAdmin = profile?.role === 'admin';
  const [searchParams] = useSearchParams();
  const [excluindoBatidaId, setExcluindoBatidaId] = useState<string | null>(null);
  // `?aba=insumos` abre direto na aba de insumos (link das batidas recusadas por estoque).
  const [activeTab, setActiveTab] = useState<'batches' | 'ingredients'>(
    searchParams.get('aba') === 'insumos' ? 'ingredients' : 'batches',
  );
  const [batches, setBatches] = useState<Batch[]>([]);
  const [chartMonth, setChartMonth] = useState(new Date().getMonth() + 1);
  const [chartYear, setChartYear] = useState(new Date().getFullYear());

  const escopo = useEscopo(profile);

  // ── Insumos: servidor online; offline ou erro → banco do aparelho (pacote, 0041) ──
  const {
    data: ingredients,
    loading: ingredientsLoading,
    refresh: refreshIngredients,
    origem: origemInsumos,
  } = useOfflineData<Ingredient>({
    key: `estoque_ingredients_${profile?.farm_id}`,
    tableName: 'supplement_ingredients',
    filter: (q) => q.eq('farm_id', profile?.farm_id).order('name'),
    dependencies: [profile?.farm_id, escopo],
    enabled: !!profile?.farm_id,
    local: {
      escopo,
      ler: (e) =>
        lerLocalOuCacheAntigo(e, 'supplement_ingredients', `estoque_ingredients_${profile?.farm_id}`, () =>
          lerInsumosLocais(e, profile?.farm_id),
        ),
    },
  });

  // ── Batidas (com suplemento): servidor online; offline → aparelho (últimos 365 dias) ──
  const {
    data: baseBatches,
    loading: batchesLoading,
    refresh: refreshBaseBatches,
    origem: origemBatidas,
  } = useOfflineData<any>({
    key: `estoque_batches_${profile?.farm_id}`,
    tableName: 'supplement_batches',
    select: '*, supplement:supplement_id(name)',
    filter: (q) => q.eq('farm_id', profile?.farm_id).order('batch_date', { ascending: false }).limit(100),
    dependencies: [profile?.farm_id, escopo],
    enabled: !!profile?.farm_id,
    local: {
      escopo,
      ler: (e) =>
        lerLocalOuCacheAntigo(e, 'supplement_batches', `estoque_batches_${profile?.farm_id}`, () =>
          lerBatidasLocais(e, profile?.farm_id, 100),
        ),
    },
  });

  const loading = ingredientsLoading || batchesLoading;
  const dadosDoAparelho = origemInsumos === 'local' || origemBatidas === 'local';

  // ── Enriquecimento dos lotes com batch_ingredients (cache + fallback Supabase) ──
  useEffect(() => {
    if (!baseBatches?.length) {
      setBatches([]);
      return;
    }
    let cancelado = false;
    const enrichBatches = async () => {
      // Offline (ou batidas vindas do aparelho): insumos das batidas do banco
      // local, se o pacote já os trouxe (0041). Senão, cache antigo + servidor.
      const doAparelho =
        !!escopo &&
        (!navigator.onLine || origemBatidas === 'local') &&
        (await pacoteTemConjunto(escopo, 'supplement_batch_ingredients'));
      const enriched = await Promise.all((baseBatches || []).map(async (b: any) => {
        const bisCacheKey = `estoque_batch_ingredients_${b.id}`;
        let bis: any[] = [];
        const bisCached = doAparelho ? null : await getCachedData<any[]>(bisCacheKey);
        if (doAparelho && escopo) {
          bis = await lerInsumosDaBatidaLocal(escopo, b.id);
        } else if (bisCached) {
          bis = bisCached;
        } else if (navigator.onLine) {
          // Online sem cache: busca no servidor e guarda no cache.
          // Offline sem pacote nem cache, a batida aparece sem o detalhe (sem quebrar a tela).
          try {
            const { data: fresh } = await supabase
              .from('supplement_batch_ingredients')
              .select('quantity_used, unit_cost_at_time, ingredient:ingredient_id(name)')
              .eq('batch_id', b.id);
            bis = fresh || [];
            if (bis.length > 0) {
              await cacheOfflineData(bisCacheKey, bis);
            }
          } catch {
            bis = [];
          }
        }
        return {
          ...b,
          supplement_name: b.supplement?.name || '—',
          batch_ingredients: bis.map((bi: any) => ({
            ingredient_name: bi.ingredient?.name || '—',
            quantity_used: bi.quantity_used,
            unit_cost_at_time: bi.unit_cost_at_time,
          })),
        };
      }));
      if (!cancelado) setBatches(enriched);
    };
    enrichBatches();
    return () => { cancelado = true; };
  }, [baseBatches, escopo, origemBatidas]);

  const fetchData = async () => {
    // Invalida cache e força refresh de ingredientes e batidas
    await removeCacheEntry(`estoque_ingredients_${profile?.farm_id}`, undefined);
    await removeCacheEntry(`estoque_batches_${profile?.farm_id}`, undefined);
    await Promise.all([refreshIngredients(), refreshBaseBatches()]);
  };

  /* ── Charts Data ── */
  const chartData = useMemo(() => {
    // Monthly consumption by ingredient
    // batch_date é AAAA-MM-DD: lido como dia local (new Date('AAAA-MM-DD') seria UTC e cairia no dia anterior).
    const filteredBatches = batches.filter(b => {
      const d = lerDiaLocal(b.batch_date);
      return !!d && d.getMonth() + 1 === chartMonth && d.getFullYear() === chartYear;
    });

    // Ingredient consumption
    const ingMap = new Map<string, number>();
    filteredBatches.forEach(b => {
      b.batch_ingredients?.forEach(bi => {
        ingMap.set(bi.ingredient_name, (ingMap.get(bi.ingredient_name) || 0) + bi.quantity_used);
      });
    });
    const consumptionData = Array.from(ingMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([name, kg], i) => ({ name, kg, fill: COLORS[i % COLORS.length] }));

    // Batches per month (last 6 months)
    const now = new Date();
    const last6: { month: string; batidas: number; sacos: number; custo: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const label = d.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' });
      const monthBatches = batches.filter(b => {
        const bd = lerDiaLocal(b.batch_date);
        return !!bd && bd.getMonth() === d.getMonth() && bd.getFullYear() === d.getFullYear();
      });
      last6.push({
        month: label,
        batidas: monthBatches.length,
        sacos: monthBatches.reduce((s, b) => s + (b.bags_produced || 0), 0),
        custo: monthBatches.reduce((s, b) => s + (b.total_cost || 0), 0),
      });
    }
    return { consumptionData, last6Batches: last6 };
  }, [batches, chartMonth, chartYear]);

  const totalProduced = batches.reduce((s, b) => s + (b.bags_produced || 0), 0);
  const totalSpent = batches.reduce((s, b) => s + (b.total_cost || 0), 0);
  const totalStock = ingredients.reduce((s, i) => s + Number(i.current_stock || 0), 0);

  /** Exclui a batida pelo servidor (RPC `excluir_batida`), que devolve o consumo ao estoque. */
  const handleExcluirBatida = async (batida: Batch) => {
    if (!window.confirm(`Excluir a batida "${batida.batch_name || 'sem nome'}"? Os insumos consumidos voltam para o estoque.`)) return;
    setExcluindoBatidaId(batida.id);
    try {
      await supplementsService.excluirBatida(batida.id);
      await removeCacheEntry(`estoque_batch_ingredients_${batida.id}`, undefined);
      toast.success('Batida excluída e estoque devolvido.');
      await fetchData();
    } catch (err) {
      toast.error(mensagemDeErro(err, 'Não foi possível excluir a batida.'));
    } finally {
      setExcluindoBatidaId(null);
    }
  };

  const months = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];

  if (loading) {
    return <div className="flex items-center justify-center min-h-[60vh]"><Loader2 size={32} className="animate-spin text-signal" /></div>;
  }

  return (
    <div className="reveal space-y-6 pb-8">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-4">
          <Button variant="outline" size="icon" onClick={() => navigate('/suplementos')} className="min-h-11 min-w-11 shrink-0"><ArrowLeft size={20} /></Button>
          <div><h1 className="text-xl font-black uppercase tracking-wider text-foreground">Estoque & Fabricação</h1><p className="text-sm text-muted-foreground">Dashboard, batidas e controle de produção.</p></div>
        </div>
        <Button onClick={() => navigate('/suplementos/fabricacao')} className="gap-2"><Factory size={16} /> Nova Batida</Button>
      </div>

      <AvisoDadosLocais
        escopo={escopo}
        visivel={dadosDoAparelho}
        mensagem="Offline: saldo de estoque e batidas do pacote salvo no aparelho. Confira a idade antes de decidir."
      />

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[{ icon: Package, v: totalProduced, l: 'Sacos' },{ icon: DollarSign, v: `R$ ${totalSpent.toFixed(0)}`, l: 'Custo total' },{ icon: Warehouse, v: totalStock.toLocaleString('pt-BR'), l: 'kg em estoque' },{ icon: Factory, v: batches.length, l: 'Batidas' }].map(s => (
          <Card key={s.l}><CardContent className="p-4 flex items-center gap-3"><s.icon size={22} className="text-signal shrink-0" /><div><p className="text-lg font-black">{s.v}</p><p className="text-[0.6rem] font-bold uppercase text-muted-foreground">{s.l}</p></div></CardContent></Card>
        ))}
      </div>

      <BatidasEmConflito onReporEstoque={() => setActiveTab('ingredients')} />

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Monthly consumption */}
        <Card className="lg:col-span-2">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold uppercase tracking-wide">Consumo de Insumos (kg)</h3>
              <div className="flex gap-2">
                <select value={chartMonth} onChange={(e) => setChartMonth(parseInt(e.target.value))} className="text-xs bg-transparent border border-border px-2 py-1">
                  {months.map((m, i) => <option key={m} value={i+1}>{m}</option>)}
                </select>
                <select value={chartYear} onChange={(e) => setChartYear(parseInt(e.target.value))} className="text-xs bg-transparent border border-border px-2 py-1">
                  {[2025,2026,2027].map(y => <option key={y} value={y}>{y}</option>)}
                </select>
              </div>
            </div>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={chartData.consumptionData} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.4} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={{ stroke: 'var(--border)' }} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 0, fontSize: 12 }} />
                <Bar dataKey="kg" name="kg consumidos" radius={[4,4,0,0]} maxBarSize={40}>
                  {chartData.consumptionData.map((entry, idx) => <rect key={idx} fill={entry.fill} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Monthly trend */}
        <Card>
          <CardContent className="p-4">
            <h3 className="text-sm font-bold uppercase tracking-wide mb-3">Tendência (6 meses)</h3>
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={chartData.last6Batches} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.4} />
                <XAxis dataKey="month" tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
                <YAxis yAxisId="left" tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 0, fontSize: 11 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line yAxisId="left" type="monotone" dataKey="sacos" name="Sacos" stroke="var(--primary)" strokeWidth={2} dot />
                <Line yAxisId="right" type="monotone" dataKey="batidas" name="Batidas" stroke="var(--chart-2)" strokeWidth={2} dot />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-muted p-1 w-fit">
        {['batches','ingredients'].map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab as any)}
            className={`px-4 py-2 text-sm font-semibold transition-colors ${activeTab === tab ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}>
            {tab === 'batches' ? 'Histórico de Batidas' : 'Insumos'}
          </button>
        ))}
      </div>

      {/* Batches Table */}
      {activeTab === 'batches' && (
        <Card>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="font-bold">Data</TableHead><TableHead className="font-bold">Batida</TableHead><TableHead className="font-bold">Suplemento</TableHead>
                  <TableHead className="font-bold text-right">Sacos</TableHead><TableHead className="font-bold text-right">Peso/saco</TableHead>
                  <TableHead className="font-bold text-right">Custo</TableHead><TableHead className="font-bold">Ingredientes</TableHead><TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {batches.map(b => (
                  <TableRow key={b.id}>
                    <TableCell className="text-xs font-medium">{lerDiaLocal(b.batch_date)?.toLocaleDateString('pt-BR') ?? '—'}</TableCell>
                    <TableCell className="font-bold text-sm">{b.batch_name || '—'}</TableCell>
                    <TableCell className="text-sm">{b.supplement_name}</TableCell>
                    <TableCell className="text-right font-bold text-sm">{b.bags_produced}</TableCell>
                    <TableCell className="text-right text-sm text-muted-foreground">{b.bag_weight_kg} kg</TableCell>
                    <TableCell className="text-right text-sm">R$ {b.total_cost?.toFixed(2)}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{b.batch_ingredients?.map((bi, i) => <span key={i} className="block">{bi.ingredient_name}: {Number(bi.quantity_used).toLocaleString('pt-BR')} kg</span>)}</TableCell>
                    <TableCell>
                      {isAdmin && (
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" aria-label="Excluir batida"
                          disabled={excluindoBatidaId === b.id} onClick={() => handleExcluirBatida(b)}>
                          {excluindoBatidaId === b.id ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}

      {/* Ingredients Table */}
      {activeTab === 'ingredients' && <IngredientsTab ingredients={ingredients} profile={profile} fetchData={fetchData} />}
    </div>
  );
};

/** Ação de estoque aberta no diálogo de movimentação. */
type AcaoEstoque = { tipo: 'entrada' | 'ajuste'; insumo: Ingredient };

/* ── Ingredients Tab (separate component for clarity) ── */
const IngredientsTab: React.FC<{ ingredients: Ingredient[]; profile: Profile | null; fetchData: () => void }> = ({ ingredients, profile, fetchData }) => {
  const [show, setShow] = useState(false);
  const [edit, setEdit] = useState<any>({});
  const [saving, setSaving] = useState(false);
  const gereEstoque = podeGerirEstoque(profile?.role);

  // Entrada de estoque / ajuste de saldo (só admin/controller, exige internet)
  const [acao, setAcao] = useState<AcaoEstoque | null>(null);
  const [quantidade, setQuantidade] = useState('');
  const [texto, setTexto] = useState('');
  const [movendo, setMovendo] = useState(false);

  const abrirAcao = (tipo: AcaoEstoque['tipo'], insumo: Ingredient) => {
    setAcao({ tipo, insumo });
    setQuantidade(tipo === 'ajuste' ? String(Number(insumo.current_stock || 0)) : '');
    setTexto('');
  };

  const confirmarAcao = async () => {
    if (!acao) return;
    if (!estaOnline()) { toast.error('Precisa de internet para movimentar o estoque.'); return; }
    const valor = lerQuantidadeKg(quantidade);
    if (acao.tipo === 'entrada' && !(Number.isFinite(valor) && valor > 0)) {
      toast.error('Informe a quantidade da entrada, em kg, maior que zero.');
      return;
    }
    if (acao.tipo === 'ajuste') {
      if (!(Number.isFinite(valor) && valor >= 0)) { toast.error('Informe o novo saldo, em kg (zero ou mais).'); return; }
      if (!texto.trim()) { toast.error('Informe o motivo do ajuste.'); return; }
    }
    setMovendo(true);
    try {
      const resposta = acao.tipo === 'entrada'
        ? await supplementsService.registrarEntrada(acao.insumo.id, valor, texto)
        : await supplementsService.ajustarSaldo(acao.insumo.id, valor, texto);
      const saldo = typeof resposta.current_stock === 'number'
        ? ` Saldo: ${resposta.current_stock.toLocaleString('pt-BR')} kg.`
        : '';
      toast.success(`${resposta.message || (acao.tipo === 'entrada' ? 'Entrada lançada.' : 'Saldo ajustado.')}${saldo}`);
      setAcao(null);
      fetchData();
    } catch (err) {
      toast.error(mensagemDeErro(err, 'Não foi possível atualizar o estoque.'));
    } finally {
      setMovendo(false);
    }
  };

  const handleSave = async () => {
    if (!edit.name?.trim()) { toast.error('Nome é obrigatório'); return; }
    if (!profile?.farm_id) { toast.error('Fazenda não identificada.'); return; }
    const dados = {
      name: edit.name,
      unit_cost: Number(edit.unit_cost) || 0,
      min_stock: Number(edit.min_stock) || 0,
      // Estoque inicial é de admin/controller (o banco recusa de outros cargos)
      current_stock: gereEstoque ? Number(edit.current_stock) || 0 : 0,
    };
    if (dados.unit_cost < 0 || dados.min_stock < 0 || dados.current_stock < 0) {
      toast.error('Valores não podem ser negativos.');
      return;
    }
    setSaving(true);
    try {
      if (edit.id) {
        await supplementsService.atualizarInsumo(edit.id, dados);
        toast.success('Insumo atualizado');
      } else {
        await supplementsService.criarInsumo(profile.farm_id, dados);
        toast.success('Insumo cadastrado');
      }
      setShow(false); setEdit({}); fetchData();
    } catch (err) { toast.error(mensagemDeErro(err, 'Não foi possível salvar o insumo.')); }
    finally { setSaving(false); }
  };

  const handleDelete = async (ing: Ingredient) => {
    if (!window.confirm(`Excluir o insumo "${ing.name}"?`)) return;
    try {
      await supplementsService.excluirInsumo(ing.id);
      toast.success('Insumo excluído');
      fetchData();
    } catch (err) {
      toast.error(mensagemDeErro(err, 'Não foi possível excluir o insumo.'));
    }
  };

  return (
    <Card>
      <div className="flex items-center justify-between p-4 border-b border-border">
        <div>
          <p className="text-sm font-bold">Insumos</p>
          {gereEstoque && <p className="text-xs text-muted-foreground">Use "Entrada de estoque" ao receber insumo e "Ajustar saldo" depois de um inventário.</p>}
        </div>
        <Button size="sm" onClick={() => { setEdit({}); setShow(true); }} className="gap-1.5"><Plus size={14} /> Novo</Button>
      </div>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow><TableHead className="font-bold">Insumo</TableHead><TableHead className="font-bold">Unidade</TableHead><TableHead className="font-bold text-right">Custo (R$/ton)</TableHead><TableHead className="font-bold text-right">Estoque (kg)</TableHead><TableHead className="font-bold text-right">Mínimo (kg)</TableHead><TableHead className="font-bold">Status</TableHead><TableHead className="text-right font-bold">Ações</TableHead></TableRow>
          </TableHeader>
          <TableBody>
            {ingredients.map(ing => (
              <TableRow key={ing.id} className="cursor-pointer hover:bg-muted/50" onClick={() => { setEdit(ing); setShow(true); }}>
                <TableCell className="font-bold text-sm">{ing.name}</TableCell>
                <TableCell className="text-sm">{UNIDADE_ESTOQUE}</TableCell>
                <TableCell className="text-right text-sm">R$ {ing.unit_cost?.toFixed(2)}/ton</TableCell>
                <TableCell className="text-right font-bold text-sm">{Number(ing.current_stock || 0).toLocaleString('pt-BR')} kg</TableCell>
                <TableCell className="text-right text-sm text-muted-foreground">{Number(ing.min_stock || 0).toLocaleString('pt-BR')} kg</TableCell>
                <TableCell>{ing.current_stock <= ing.min_stock && ing.current_stock > 0 ? <Badge variant="secondary" className="gap-1 bg-chart-2/10 text-chart-2 border-chart-2/20">Baixo</Badge> : ing.current_stock <= 0 ? <Badge variant="destructive" className="gap-1"><TrendingDown size={12} /> Esgotado</Badge> : <Badge variant="secondary" className="gap-1 bg-signal/10 text-signal border-signal/20">OK</Badge>}</TableCell>
                <TableCell>
                  <div className="flex justify-end gap-1">
                    {gereEstoque && (
                      <>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-signal" aria-label={`Entrada de estoque: ${ing.name}`} title="Entrada de estoque"
                          onClick={(e) => { e.stopPropagation(); abrirAcao('entrada', ing); }}><PackagePlus size={14} /></Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" aria-label={`Ajustar saldo: ${ing.name}`} title="Ajustar saldo"
                          onClick={(e) => { e.stopPropagation(); abrirAcao('ajuste', ing); }}><Scale size={14} /></Button>
                      </>
                    )}
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" aria-label="Excluir insumo" onClick={(e) => { e.stopPropagation(); void handleDelete(ing); }}><Trash2 size={14} /></Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={show} onOpenChange={setShow}>
        <DialogContent className="z-[1100]">
          <DialogHeader><DialogTitle>{edit.id ? 'Editar Insumo' : 'Novo Insumo'}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2"><Label>Nome</Label><Input value={edit.name || ''} onChange={e => setEdit({ ...edit, name: e.target.value })} placeholder="Ex: Farelo de Soja" className="h-11" /></div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-2"><Label>Unidade</Label><Input value={UNIDADE_ESTOQUE} readOnly aria-readonly className="h-11 bg-muted" /></div>
              <div className="space-y-2"><Label>Custo/ton (R$)</Label><Input type="number" value={edit.unit_cost || ''} onChange={e => setEdit({ ...edit, unit_cost: parseFloat(e.target.value) || 0 })} className="h-11" min="0" step="0.01" /></div>
              <div className="space-y-2"><Label>Est. mínimo (kg)</Label><Input type="number" value={edit.min_stock || ''} onChange={e => setEdit({ ...edit, min_stock: parseFloat(e.target.value) || 0 })} className="h-11" min="0" step="0.01" /></div>
            </div>
            {!edit.id && gereEstoque && (<div className="space-y-2"><Label>Estoque inicial (kg)</Label><Input type="number" value={edit.current_stock || ''} onChange={e => setEdit({ ...edit, current_stock: parseFloat(e.target.value) || 0 })} className="h-11" min="0" step="0.01" /></div>)}
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setShow(false)}>Cancelar</Button><Button onClick={handleSave} disabled={saving}>{saving ? <Loader2 size={14} className="animate-spin" /> : 'Salvar'}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={acao !== null} onOpenChange={(aberto) => { if (!aberto && !movendo) setAcao(null); }}>
        <DialogContent className="z-[1100]">
          <DialogHeader>
            <DialogTitle>{acao?.tipo === 'entrada' ? 'Entrada de estoque' : 'Ajustar saldo'} — {acao?.insumo.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Saldo atual: <strong className="text-foreground">{Number(acao?.insumo.current_stock || 0).toLocaleString('pt-BR')} kg</strong>.
              {' '}{acao?.tipo === 'entrada'
                ? 'A quantidade informada é somada ao saldo.'
                : 'O saldo passa a ser o valor contado no inventário.'}
              {' '}Precisa de internet.
            </p>
            <div className="space-y-2">
              <Label htmlFor="estoque-quantidade">{acao?.tipo === 'entrada' ? 'Quantidade recebida (kg)' : 'Novo saldo (kg)'}</Label>
              <Input id="estoque-quantidade" type="text" inputMode="decimal" value={quantidade} onChange={e => setQuantidade(e.target.value)} className="h-11" placeholder="Ex: 1.250" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="estoque-texto">{acao?.tipo === 'entrada' ? 'Observação (opcional)' : 'Motivo do ajuste'}</Label>
              <Input id="estoque-texto" value={texto} onChange={e => setTexto(e.target.value)} className="h-11"
                placeholder={acao?.tipo === 'entrada' ? 'Ex: NF 1234, fornecedor' : 'Ex: inventário de 17/11'} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAcao(null)} disabled={movendo}>Cancelar</Button>
            <Button onClick={confirmarAcao} disabled={movendo}>
              {movendo ? <Loader2 size={14} className="animate-spin" /> : acao?.tipo === 'entrada' ? 'Lançar entrada' : 'Ajustar saldo'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
};
