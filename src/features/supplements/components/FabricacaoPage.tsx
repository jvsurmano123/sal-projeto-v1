import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { jsPDF } from 'jspdf';
import logoMPng from '@/assets/logo-m.png';
import { useOfflineData } from '@/hooks/useOfflineData';
import { AvisoDadosLocais } from '@/components/AvisoDadosLocais';
import { useEscopo } from '@/hooks/useBancoLocal';
import { lerTabela, ordenarPorNome } from '@/lib/bancoLocal';
import { toast } from 'sonner';
import {
  ArrowLeft, Beaker, Plus, Minus, Trash2, Loader2,
  Package, Calculator, Clock, Factory, FileDown
} from 'lucide-react';
import { arredondar, supplementsService } from '../services/supplementsService';
import { processarAgora } from '@/lib/outbox';
import { lerInsumosLocais, lerLocalOuCacheAntigo } from '../lib/estoqueLocal';
import { hojeLocal } from '@/features/herd/utils/dataLocal';
import { BatidasEmConflito } from './BatidasEmConflito';
import {
  validarEstoqueBatida, decidirEstoqueBatida, mensagemSacosZero, formatarKg,
} from '../lib/validarEstoqueBatida';
import { ROTA_ENTRADA_ESTOQUE } from './BatidasEmConflito';
import { podeGerirEstoque } from '../services/supplementsService';
import type { Profile } from '@/types';

interface IngredientLine {
  ingredient_id: string;
  name: string;
  quantity: number;
  unit: string;
  unit_cost: number;
}

interface Ingredient {
  id: string;
  name: string;
  unit: string;
  unit_cost: number;
  current_stock: number;
  min_stock: number;
}

interface Supplement {
  id: string;
  name: string;
}

export const FabricacaoPage: React.FC<{ profile: Profile | null }> = ({ profile }) => {
  const navigate = useNavigate();
  const [selectedSupplement, setSelectedSupplement] = useState('');
  const [batchName, setBatchName] = useState('');
  const [bagWeight, setBagWeight] = useState('30');
  const [targetKg, setTargetKg] = useState('');
  const [formulaPcts, setFormulaPcts] = useState<Map<string, number>>(new Map());
  const [lines, setLines] = useState<IngredientLine[]>([]);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  /** 'enfileirada' = guardada no aparelho (a outbox envia); 'falhou' = nem foi guardada. */
  const [syncStatus, setSyncStatus] = useState<'enfileirada' | 'falhou' | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);

  const escopo = useEscopo(profile);

  // Suplementos: servidor online; servidor fora do ar ou offline → banco do aparelho.
  const { data: supplements, origem: origemSuplementos } = useOfflineData<Supplement>({
    key: `fab_supplements_${profile?.farm_id}`,
    tableName: 'supplements',
    select: 'id, name',
    filter: (q) => q.eq('farm_id', profile?.farm_id).select('id, name').order('name'),
    dependencies: [profile?.farm_id, escopo],
    enabled: !!profile?.farm_id,
    local: {
      escopo,
      ler: async (e) =>
        ordenarPorNome(
          (await lerTabela('supplements', e))
            .filter((s) => s.farm_id === profile?.farm_id)
            .map((s) => ({ id: s.id, name: s.name })),
        ),
    },
  });

  // Insumos: servidor online; offline ou erro → banco do aparelho (pacote, 0041).
  const {
    data: ingredients,
    loading: ingredientsLoading,
    refresh: recarregarInsumos,
    origem: origemInsumos,
  } = useOfflineData<Ingredient>({
    key: `fab_ingredients_${profile?.farm_id}`,
    tableName: 'supplement_ingredients',
    filter: (q) => q.eq('farm_id', profile?.farm_id).order('name'),
    dependencies: [profile?.farm_id, escopo],
    enabled: !!profile?.farm_id,
    local: {
      escopo,
      ler: (e) =>
        lerLocalOuCacheAntigo(e, 'supplement_ingredients', `fab_ingredients_${profile?.farm_id}`, () =>
          lerInsumosLocais(e, profile?.farm_id),
        ),
    },
  });

  const loading = ingredientsLoading;
  const dadosDoAparelho = origemSuplementos === 'local' || origemInsumos === 'local';

  // Auto-fill formula when supplement changes (servidor primeiro; offline,
  // banco do aparelho). A fórmula do suplemento anterior nunca fica na tela:
  // troca de suplemento sempre limpa as linhas (com ou sem fórmula nova).
  useEffect(() => {
    if (!selectedSupplement) return;
    let cancelado = false;
    setLines([]);
    setFormulaPcts(new Map());
    const loadFormula = async () => {
      const resultado = await supplementsService.lerFormula(selectedSupplement, {
        escopo,
        chaveCacheAntigo: `fab_formula_${selectedSupplement}`,
      });
      if (cancelado) return;
      if (!resultado) {
        toast.error('Não foi possível carregar a fórmula deste suplemento. Adicione os ingredientes à mão ou tente de novo.');
        return;
      }
      const data: any[] = resultado.linhas;

      if (cancelado || !data?.length) return;
      const formulaLines = data.map((f: any) => ({
        ingredient_id: f.ingredient_id,
        name: f.ingredient?.name || '',
        quantity: 0,
        unit: 'kg',
        unit_cost: f.ingredient?.unit_cost || 0,
      }));
      setLines(formulaLines);
      // % exata a partir das gramas da fórmula (a inclusion_pct gravada é arredondada).
      const linhas = data as { ingredient_id: string; grams_per_head_day?: number; inclusion_pct?: number }[];
      const totalGramas = linhas.reduce((t, f) => t + (Number(f.grams_per_head_day) || 0), 0);
      const pctMap = new Map<string, number>();
      linhas.forEach((f) => pctMap.set(
        f.ingredient_id,
        totalGramas > 0 ? ((Number(f.grams_per_head_day) || 0) / totalGramas) * 100 : Number(f.inclusion_pct) || 0,
      ));
      setFormulaPcts(pctMap);
      toast.success('Fórmula carregada — ajuste os kgs desejados');
    };
    loadFormula();
    return () => { cancelado = true; };
  }, [selectedSupplement, escopo]);

  // Auto-calculate ingredients from target kg using formula percentages
  const calculateFromKg = (kg: number) => {
    if (!kg || formulaPcts.size === 0) return;
    const updated = lines.map(l => {
      const pct = formulaPcts.get(l.ingredient_id) || 0;
      // 2 casas (10 g): arredondar para kg inteiro zerava premix pequeno.
      return { ...l, quantity: arredondar((pct / 100) * kg, 2) };
    });
    setLines(updated);
  };

  const addLine = (ing: Ingredient) => {
    if (lines.find(l => l.ingredient_id === ing.id)) {
      toast.error('Ingrediente já adicionado');
      return;
    }
    setLines([...lines, {
      ingredient_id: ing.id,
      name: ing.name,
      quantity: 0,
      unit: 'kg',
      unit_cost: ing.unit_cost,
    }]);
  };

  const removeLine = (index: number) => {
    setLines(lines.filter((_, i) => i !== index));
  };

  const updateLine = (index: number, field: keyof IngredientLine, value: string) => {
    const updated = [...lines];
    (updated[index] as any)[field] = field === 'quantity' ? parseFloat(value) || 0 : value;
    setLines(updated);
  };

  // Quantidades em kg; custo do insumo cadastrado em R$/ton (por isso o / 1000).
  const totalCost = lines.reduce((sum, l) => sum + ((l.quantity / 1000) * l.unit_cost), 0);
  const totalKg = lines.reduce((sum, l) => sum + l.quantity, 0);
  const bagsEstimate = Math.floor(totalKg / (parseFloat(bagWeight) || 30));

  const generatePDF = async () => {
    const doc = new jsPDF();
    const supl = supplements.find(s => s.id === selectedSupplement);
    const M = 20;
    let y = 20;

    const GREEN = '#4a7c3f';
    const DARK = '#2b1f14';
    const MUTED = '#6b5e4f';
    const LIGHT = '#fafaf5';

    // Logo
    doc.addImage(logoMPng, 'PNG', M, 12, 16, 16);

    // Title
    doc.setFontSize(22);
    doc.setTextColor(DARK);
    doc.text('Receita de Batida', M, 42);

    // Divider
    doc.setDrawColor(GREEN);
    doc.setLineWidth(0.8);
    doc.line(M, 47, 190, 47);

    y = 56;

    // Info line
    doc.setFontSize(11);
    doc.setTextColor(MUTED);
    const info = [
      supl?.name || '—',
      batchName || '—',
      new Date().toLocaleDateString('pt-BR'),
    ].filter(Boolean).join('  •  ');
    doc.text(info, M, y);
    y += 14;

    // Recipe table
    const colName = M;
    const colKg = 100;
    const colPct = 140;

    // Header bg
    doc.setFillColor(LIGHT);
    doc.rect(M - 2, y - 5, 172, 8, 'F');
    doc.setFontSize(9);
    doc.setTextColor(GREEN);
    doc.text('INGREDIENTE', colName, y);
    doc.text('KG', colKg, y);
    doc.text('%', colPct, y);
    y += 3;
    doc.setDrawColor(LIGHT);
    doc.line(M - 2, y, 188, y);
    y += 8;

    lines.forEach((l, i) => {
      if (l.quantity <= 0) return;
      const pct = totalKg > 0 ? ((l.quantity / totalKg) * 100).toFixed(1) : '0.0';
      doc.setFontSize(12);
      doc.setTextColor(DARK);
      doc.text(l.name, colName, y, { maxWidth: 75 });
      doc.text(`${l.quantity.toLocaleString()}`, colKg, y);
      doc.text(`${pct}%`, colPct, y);
      // Stripe
      if (i > 0) {
        doc.setDrawColor(LIGHT);
        doc.line(M - 2, y + 2, 188, y + 2);
      }
      y += 10;
    });

    // Total
    y += 6;
    doc.setDrawColor(GREEN);
    doc.setLineWidth(0.8);
    doc.line(M, y, 188, y);
    y += 10;
    doc.setFontSize(14);
    doc.setTextColor(DARK);
    doc.text(`Total: ${totalKg.toLocaleString()} kg  •  ${bagsEstimate} sacos (${bagWeight}kg)`, M, y);

    // Footer
    doc.setFontSize(7);
    doc.setTextColor(MUTED);
    doc.text(`Máxima Agronegócios  •  ${new Date().toLocaleDateString('pt-BR')}`, M, 285);

    doc.save(`receita-batida-${batchName || 'batida'}.pdf`);
  };

  const validacaoEstoque = validarEstoqueBatida(lines, ingredients);
  const insumoExcede = new Set(validacaoEstoque.faltas.map(f => f.ingredientId));

  const handleSubmit = async () => {
    if (!selectedSupplement) { toast.error('Selecione o suplemento'); return; }
    if (lines.length === 0) { toast.error('Adicione pelo menos 1 ingrediente'); return; }
    if (lines.some(l => !(l.quantity > 0))) { toast.error('Todos os ingredientes precisam de quantidade maior que 0 kg'); return; }
    if (!profile?.farm_id || !profile.id) { toast.error('Usuário ou fazenda não identificados. Entre novamente.'); return; }
    if (bagsEstimate === 0) { toast.error(mensagemSacosZero(parseFloat(bagWeight) || 30)); return; }
    const decisao = decidirEstoqueBatida(validacaoEstoque, podeGerirEstoque(profile.role));
    if (decisao.mensagem) {
      if (decisao.nivel === 'erro') {
        toast.error(decisao.mensagem, decisao.oferecerEntrada
          ? { action: { label: 'Lançar entrada de estoque', onClick: () => navigate(ROTA_ENTRADA_ESTOQUE) } }
          : undefined);
      } else {
        toast.warning(decisao.mensagem);
      }
    }
    if (decisao.bloquear) return;

    setSubmitting(true);
    setSyncStatus(null);

    try {
      await supplementsService.registrarBatida({
        farm_id: profile.farm_id,
        supplement_id: selectedSupplement,
        batch_name: batchName || `Batida ${new Date().toLocaleDateString()}`,
        batch_date: hojeLocal(),
        total_cost: totalCost,
        bags_produced: bagsEstimate,
        bag_weight_kg: parseInt(bagWeight) || 30,
        notes: notes || null,
        created_by: profile.id,
        ingredients: lines.map(l => ({
          ingredient_id: l.ingredient_id,
          quantity_used: l.quantity,
          unit_cost_at_time: l.unit_cost,
        })),
      });

      // Guardada no aparelho: a outbox envia; recusa do servidor aparece em Pendências.
      // Offline, o estoque do aparelho já foi baixado (efeito otimista): relê.
      void recarregarInsumos();
      setSyncStatus('enfileirada');
      setLastError(null);
      setLines([]);
      setBatchName('');
      setNotes('');
      setTargetKg('');
      if (navigator.onLine) toast.success(`Batida de ${bagsEstimate} sacos registrada! Enviando ao servidor.`);
      else toast.warning('Sem internet: a batida será enviada quando a conexão voltar.');
    } catch (err: unknown) {
      // Validação, outbox cheia ou aparelho sem espaço: NADA foi guardado.
      const msg = err instanceof Error ? err.message : String(err);
      setSyncStatus('falhou');
      setLastError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  /** Pede à outbox para enviar agora o que estiver pendente (precisa de internet). */
  const enviarPendentes = async () => {
    if (!navigator.onLine) { toast.info('Sem internet. O envio é automático quando a conexão voltar.'); return; }
    try {
      await processarAgora();
      toast.success('Envio solicitado. Veja o andamento em Pendências.');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Não foi possível enviar agora.');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 size={32} className="animate-spin text-signal" />
      </div>
    );
  }

  return (
    <div className="reveal space-y-6 pb-8">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="outline" size="icon" onClick={() => navigate('/suplementos')} className="min-h-11 min-w-11 shrink-0">
          <ArrowLeft size={20} />
        </Button>
        <div className="min-w-0">
          <h1 className="text-xl font-black uppercase tracking-wider text-foreground">Controle de Fabricação</h1>
          <p className="text-sm text-muted-foreground">Registre a batida de suplemento com consumo de insumos.</p>
        </div>
      </div>

      <AvisoDadosLocais
        escopo={escopo}
        visivel={dadosDoAparelho}
        mensagem="Offline: insumos, saldos e fórmulas do pacote salvo no aparelho. Confira a idade antes de fabricar."
      />

      <BatidasEmConflito />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Form */}
        <div className="lg:col-span-2 space-y-6">
          {/* Batch Info */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold uppercase tracking-wider flex items-center gap-2">
                <Factory size={16} className="text-signal" /> Dados da Batida
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-xs font-bold uppercase tracking-wide">Suplemento*</Label>
                  <select
                    value={selectedSupplement}
                    onChange={(e) => setSelectedSupplement(e.target.value)}
                    className="w-full h-11 bg-transparent border border-border rounded-none px-3 text-sm text-foreground focus:border-ring focus:ring-1 focus:ring-ring outline-none"
                  >
                    <option value="">Selecionar...</option>
                    {supplements.map(s => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-bold uppercase tracking-wide">Nome da Batida</Label>
                  <Input value={batchName} onChange={(e) => setBatchName(e.target.value)} placeholder="Batida #1" className="h-11" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-xs font-bold uppercase tracking-wide">Peso por Saco (kg)</Label>
                  <Input type="number" value={bagWeight} onChange={(e) => setBagWeight(e.target.value)} className="h-11" />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-bold uppercase tracking-wide">Data</Label>
                  <Input type="date" defaultValue={hojeLocal()} className="h-11" readOnly />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-xs font-bold uppercase tracking-wide">Kgs Desejados</Label>
                  <Input
                    type="number"
                    value={targetKg}
                    onChange={(e) => { setTargetKg(e.target.value); calculateFromKg(parseInt(e.target.value) || 0); }}
                    placeholder="Auto-calcular pela fórmula"
                    className="h-11"
                    min="0"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Ingredients */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold uppercase tracking-wider flex items-center gap-2">
                <Beaker size={16} className="text-signal" /> Ingredientes da Batida
              </CardTitle>
            </CardHeader>
            <CardContent>
              {/* Add ingredient selector */}
              <div className="flex flex-wrap gap-2 mb-4">
                {ingredients.filter(i => !lines.find(l => l.ingredient_id === i.id)).map(ing => (
                  <Badge
                    key={ing.id}
                    variant="secondary"
                    className="cursor-pointer hover:bg-signal/10 hover:text-signal transition-colors gap-1.5 px-3 py-2 text-xs"
                    onClick={() => addLine(ing)}
                  >
                    <Plus size={14} />
                    {ing.name} (R${ing.unit_cost}/ton)
                  </Badge>
                ))}
                {ingredients.length === 0 && (
                  <p className="text-sm text-muted-foreground">Nenhum insumo cadastrado. Vá em Estoque para cadastrar.</p>
                )}
              </div>

              {/* Ingredient lines */}
              {lines.length > 0 && (
                <div className="space-y-3">
                  {lines.map((line, i) => {
                    const excede = insumoExcede.has(line.ingredient_id);
                    const saldo = Number(ingredients.find(x => x.id === line.ingredient_id)?.current_stock) || 0;
                    return (
                    <div key={i} className="flex items-center gap-3 p-3 bg-muted/50 rounded-none">
                      <div className="flex-1 min-w-0">
                        <span className="text-sm font-bold block truncate">{line.name}</span>
                        <span className={`text-xs block ${excede ? 'text-destructive font-bold' : 'text-muted-foreground'}`}>
                          disponível: {formatarKg(saldo)} kg{excede ? ' — insuficiente' : ''}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button variant="outline" size="icon" className="h-8 w-8 rounded-none"
                          onClick={() => updateLine(i, 'quantity', String(Math.max(0, line.quantity - 1)))}>
                          <Minus size={14} />
                        </Button>
                        <Input
                          type="number"
                          value={line.quantity || ''}
                          onChange={(e) => updateLine(i, 'quantity', e.target.value)}
                          className="w-20 h-8 text-center text-sm"
                          min="0"
                        />
                        <Button variant="outline" size="icon" className="h-8 w-8 rounded-none"
                          onClick={() => updateLine(i, 'quantity', String(line.quantity + 1))}>
                          <Plus size={14} />
                        </Button>
                        <span className="text-xs text-muted-foreground w-12 text-right">kg</span>
                        <span className="text-xs text-muted-foreground w-20 text-right">
                          R$ {((line.quantity / 1000) * line.unit_cost).toFixed(2)}
                        </span>
                      </div>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive"
                        onClick={() => removeLine(i)}>
                        <Trash2 size={14} />
                      </Button>
                    </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Notes */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold uppercase tracking-wider flex items-center gap-2">
                <Clock size={16} className="text-signal" /> Observações
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Detalhes sobre a batida, ajustes, etc."
                className="min-h-[80px]"
              />
            </CardContent>
          </Card>
        </div>

        {/* Right: Summary */}
        <div className="space-y-4">
          <Card className="bg-signal/5 border-signal/20">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold uppercase tracking-wider flex items-center gap-2 text-signal">
                <Calculator size={16} /> Resumo da Batida
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Total Kg</span>
                <span className="font-bold text-foreground">{totalKg.toLocaleString()} kg</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Peso por saco</span>
                <span className="font-bold">{bagWeight} kg</span>
              </div>
              <Separator />
              <div className="flex justify-between text-lg">
                <span className="text-muted-foreground">Sacos Estimados</span>
                <span className="font-black text-signal text-2xl">{bagsEstimate}</span>
              </div>
              <Separator />
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Custo Total</span>
                <span className="font-bold">R$ {totalCost.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Custo/saco</span>
                <span className="font-bold">R$ {bagsEstimate > 0 ? (totalCost / bagsEstimate).toFixed(2) : '0.00'}</span>
              </div>
            </CardContent>
          </Card>

          <Button
            onClick={handleSubmit}
            disabled={submitting || lines.length === 0}
            className="w-full h-12 font-bold text-base"
          >
            {submitting ? (
              <><Loader2 size={16} className="animate-spin" /> Registrando batida...</>
            ) : (
              <><Package size={16} /> Registrar {bagsEstimate} Sacos</>
            )}
          </Button>

          <Button
            variant="outline"
            onClick={generatePDF}
            disabled={lines.length === 0}
            className="w-full min-h-11 font-bold text-sm gap-2"
          >
            <FileDown size={16} /> Exportar Ficha PDF
          </Button>

          {/* Sync status badge */}
          {syncStatus && (
            <div className={`flex items-center gap-2 px-3 py-2 text-xs font-semibold uppercase tracking-wider ${
              syncStatus === 'enfileirada' ? 'text-signal' : 'text-destructive'
            }`} role="status" aria-live="polite">
              {syncStatus === 'enfileirada' && <><Package size={14} /> Batida registrada · envio automático</>}
              {syncStatus === 'falhou' && <><Package size={14} /> Não foi registrada{lastError ? `: ${lastError}` : ''}</>}
            </div>
          )}

          {/* Sync pending button */}
          <Button
            variant="outline"
            onClick={enviarPendentes}
            className="w-full min-h-11 font-bold text-xs gap-2 text-muted-foreground"
          >
            <Package size={14} /> Enviar pendentes agora
          </Button>

          {/* Stock status */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Estoque Atual</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {ingredients.map(ing => (
                <div key={ing.id} className="flex justify-between text-xs">
                  <span className="text-muted-foreground truncate max-w-[60%]">{ing.name}</span>
                  <span className={`font-bold ${ing.current_stock <= ing.min_stock ? 'text-destructive' : 'text-foreground'}`}>
                    {Number(ing.current_stock || 0).toLocaleString('pt-BR')} kg
                  </span>
                </div>
              ))}
              {ingredients.length === 0 && (
                <p className="text-xs text-muted-foreground">Nenhum insumo cadastrado.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};
