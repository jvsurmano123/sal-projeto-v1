import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { exigirInternet, mensagemDeErro } from '@/lib/acoesOnline';
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { SupplementForm } from './SupplementForm';
import { useSupplements } from '../hooks/useSupplements';
import { supplementsService, percentuaisDeInclusao } from '../services/supplementsService';
import { useOfflineData } from '@/hooks/useOfflineData';
import { supabase } from '@/lib/supabase';
import { Tag, Trash2, Factory, Warehouse, Beaker, Plus, Minus, Pencil } from 'lucide-react';
import { getCachedData, cacheOfflineData, removeCacheEntry } from '@/lib/CacheEngine';
import { lotesAtivos } from '@/entities/lots/arquivamento';
import { lotesParaEscrita } from '@/entities/lots/provisorio';
import { AvisoDadosLocais } from '@/components/AvisoDadosLocais';
import { lerLotesLocais } from '@/lib/gestaoLocal';
import { lerInsumosLocais, lerLocalOuCacheAntigo, lerNomesDosInsumosLocais } from '../lib/estoqueLocal';
import type { Lot, Profile } from '@/types';

interface FormulaIngredient {
  ingredient_id: string; ingredient_name: string; grams: number; inclusion_pct: number;
}

export const SupplementsPage: React.FC<{ profile: Profile | null }> = ({ profile }) => {
  const [newName, setNewName] = useState('');
  const [newConsumption, setNewConsumption] = useState('');
  const navigate = useNavigate();
  const { data: supplementsData, loading, refresh, dadosDoAparelho, escopo } = useSupplements(profile);
  const supplements = supplementsData || [];
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Formula dialog
  const [formulaOpen, setFormulaOpen] = useState(false);
  const [formulaSupplement, setFormulaSupplement] = useState<any>(null);
  const [formulaIngredients, setFormulaIngredients] = useState<FormulaIngredient[]>([]);
  const [formulaSaving, setFormulaSaving] = useState(false);
  /** A fórmula atual não pôde ser lida: salvar apagaria a fórmula gravada, então fica bloqueado. */
  const [formulaFalhou, setFormulaFalhou] = useState(false);

  // Edit dialog
  const [editOpen, setEditOpen] = useState(false);
  const [editSupplement, setEditSupplement] = useState<any>(null);
  const [editName, setEditName] = useState('');
  const [editConsumption, setEditConsumption] = useState('');
  const [allLots, setAllLots] = useState<any[]>([]);
  const [selectedLotIds, setSelectedLotIds] = useState<Set<string>>(new Set());

  // Insumos: servidor online; offline ou erro → banco do aparelho (pacote, 0041)
  const { data: availableIngredients } = useOfflineData<any>({
    key: `ingredients_list_${profile?.farm_id}`,
    tableName: 'supplement_ingredients',
    select: 'id, name',
    filter: (q) => q.eq('farm_id', profile?.farm_id).select('id, name'),
    dependencies: [profile?.farm_id, escopo],
    enabled: !!profile?.farm_id,
    local: {
      escopo,
      ler: (e) =>
        lerLocalOuCacheAntigo(e, 'supplement_ingredients', `ingredients_list_${profile?.farm_id}`, async () =>
          (await lerInsumosLocais(e, profile?.farm_id)).map((i) => ({ id: i.id, name: i.name })),
        ),
    },
  });

  const openFormula = async (s: any) => {
    setFormulaSupplement(s);
    setFormulaFalhou(false);
    setFormulaIngredients([]);

    // Online: servidor. Offline ou erro: banco do aparelho (pacote, 0041) ou,
    // sem ele, o cache antigo. Ver supplementsService.lerFormula.
    const resultado = await supplementsService.lerFormula(s.id, { escopo, chaveCacheAntigo: `formula_${s.id}` });
    if (!resultado) {
      // Sem a fórmula atual, "Salvar" apagaria o que está gravado no servidor.
      setFormulaFalhou(true);
      toast.error('Não foi possível carregar a fórmula. Verifique a internet e abra de novo.');
      setFormulaOpen(true);
      return;
    }
    const formulaData: any[] = resultado.linhas;

    if (formulaData?.length) {
      const ids: string[] = formulaData.map((f: any) => f.ingredient_id);
      const nameMap = await nomesDosIngredientes(ids);
      setFormulaIngredients(formulaData.map((f: any) => ({ ingredient_id: f.ingredient_id, ingredient_name: f.ingredient?.name || nameMap.get(f.ingredient_id) || '—', grams: f.grams_per_head_day, inclusion_pct: f.inclusion_pct })));
    }
    setFormulaOpen(true);
  };

  /**
   * Nomes dos ingredientes: lista de insumos da tela + cache `ingredient_names_<fazenda>`.
   * Se faltar algum id (cache parcial ou antigo), busca os que faltam e atualiza o cache.
   */
  const nomesDosIngredientes = async (ids: string[]): Promise<Map<string, string>> => {
    type NomeIngrediente = { id: string; name: string };
    const namesCacheKey = `ingredient_names_${profile?.farm_id}`;
    const nameMap = new Map<string, string>();
    ((availableIngredients || []) as NomeIngrediente[]).forEach((i) => nameMap.set(i.id, i.name));
    const namesCached = (await getCachedData<NomeIngrediente[]>(namesCacheKey)) || [];
    namesCached.forEach((n) => { if (!nameMap.has(n.id)) nameMap.set(n.id, n.name); });

    // Offline: completa com os insumos do aparelho (pacote, 0041).
    if (escopo && ids.some((id) => !nameMap.has(id))) {
      (await lerNomesDosInsumosLocais(escopo, ids)).forEach((nome, id) => { if (!nameMap.has(id)) nameMap.set(id, nome); });
    }

    const faltando = ids.filter((id) => !nameMap.has(id));
    if (faltando.length > 0 && navigator.onLine) {
      const { data } = await supabase.from('supplement_ingredients').select('id, name').in('id', faltando);
      const names = (data || []) as NomeIngrediente[];
      if (names.length) {
        const porId = new Map<string, NomeIngrediente>(namesCached.map((n) => [n.id, n]));
        names.forEach((n) => { nameMap.set(n.id, n.name); porId.set(n.id, n); });
        await cacheOfflineData(namesCacheKey, Array.from(porId.values()));
      }
    }
    return nameMap;
  };

  const addFormulaIngredient = (id: string, name: string) => {
    if (formulaIngredients.find(f => f.ingredient_id === id)) return;
    setFormulaIngredients([...formulaIngredients, { ingredient_id: id, ingredient_name: name, grams: 0, inclusion_pct: 0 }]);
  };
  /** Recalcula a % de inclusão (2 casas) a partir das gramas. */
  const comPercentuais = (lista: FormulaIngredient[]): FormulaIngredient[] => {
    const pcts = percentuaisDeInclusao(lista.map((f) => f.grams));
    return lista.map((f, i) => ({ ...f, inclusion_pct: pcts[i] }));
  };
  const updateFormulaIngredient = (index: number, grams: number) => {
    setFormulaIngredients(comPercentuais(formulaIngredients.map((f, i) => (i === index ? { ...f, grams } : f))));
  };
  const removeFormulaIngredient = (index: number) => {
    setFormulaIngredients(comPercentuais(formulaIngredients.filter((_, i) => i !== index)));
  };
  const saveFormula = async () => {
    if (!formulaSupplement) return;
    if (formulaFalhou) {
      toast.error('A fórmula atual não foi carregada. Abra de novo com internet antes de salvar.');
      return;
    }
    setFormulaSaving(true);
    try {
      exigirInternet('salvar a fórmula');
      const { error: deleteError } = await supabase.from('supplement_formulas').delete().eq('supplement_id', formulaSupplement.id);
      if (deleteError) throw deleteError;
      const insertData = formulaIngredients.filter(f => f.grams > 0).map(f => ({
        supplement_id: formulaSupplement.id, ingredient_id: f.ingredient_id, grams_per_head_day: f.grams, inclusion_pct: f.inclusion_pct,
      }));
      if (insertData.length > 0) { const { error } = await supabase.from('supplement_formulas').insert(insertData); if (error) throw error; }
      // Atualiza o cache da fórmula (esta tela) e invalida o da Fabricação (que traz o join do ingrediente).
      await cacheOfflineData(`formula_${formulaSupplement.id}`, insertData);
      await removeCacheEntry(`fab_formula_${formulaSupplement.id}`);
      toast.success('Fórmula salva!'); setFormulaOpen(false);
    } catch (err) { toast.error(mensagemDeErro(err, 'Não foi possível salvar a fórmula.')); } finally { setFormulaSaving(false); }
  };

  const openEdit = async (s: any) => {
    setEditSupplement(s);
    setEditName(s.name);
    setEditConsumption(String(s.consumption_g_day || ''));

    // Lotes: servidor online; servidor fora do ar ou offline → banco do aparelho
    // (pacote de campo). O cache antigo `edit_lots_` não é mais lido.
    let lots: Pick<Lot, 'id' | 'name' | 'supplement_id' | 'arquivado_em'>[] | null = null;
    if (navigator.onLine) {
      try {
        const { data, error } = await supabase.from('lots').select('id, name, supplement_id, arquivado_em').eq('farm_id', profile?.farm_id);
        if (!error) lots = data || [];
      } catch {
        // Rede caiu no meio: segue para o banco do aparelho.
      }
    }
    if (lots === null) {
      lots = escopo ? await lerLotesLocais(escopo, profile?.farm_id) : [];
    }
    // Só lotes ativos recebem suplemento (arquivado fica fora da lista)
    lots = lotesParaEscrita(lotesAtivos(lots));
    setAllLots(lots);
    setSelectedLotIds(new Set(lots.filter((l: any) => l.supplement_id === s.id).map((l: any) => l.id)));
    setEditOpen(true);
  };
  const toggleLot = (id: string) => {
    const next = new Set(selectedLotIds);
    if (next.has(id)) next.delete(id); else next.add(id);
    setSelectedLotIds(next);
  };
  const saveEdit = async () => {
    if (!editSupplement) return;
    try {
      exigirInternet('editar o suplemento');
      const { error: supError } = await supabase.from('supplements').update({ name: editName, consumption_g_day: parseInt(editConsumption) || 0 }).eq('id', editSupplement.id);
      if (supError) throw supError;
      const currentIds = new Set(allLots.filter((l: any) => l.supplement_id === editSupplement.id).map((l: any) => l.id));
      for (const id of selectedLotIds) {
        if (!currentIds.has(id)) {
          const { error } = await supabase.from('lots').update({ supplement_id: editSupplement.id }).eq('id', id);
          if (error) throw error;
        }
      }
      for (const id of currentIds) {
        if (!selectedLotIds.has(id)) {
          const { error } = await supabase.from('lots').update({ supplement_id: null }).eq('id', id);
          if (error) throw error;
        }
      }
      // O vínculo lote ↔ suplemento mudou: o cache da lista de lotes desta tela fica velho.
      await removeCacheEntry(`edit_lots_${profile?.farm_id}`);
      toast.success('Atualizado'); setEditOpen(false); refresh();
    } catch (err) { toast.error(mensagemDeErro(err, 'Não foi possível salvar o suplemento.')); }
  };

  const handleCreate = async () => {
    if (!newName.trim()) { toast.error('Nome obrigatório'); return; }
    setIsSubmitting(true);
    try {
      const result = await supplementsService.create(profile?.farm_id!, newName, parseFloat(newConsumption) || 0);
      toast.success((result as any).offline ? 'Cadastrado localmente. Será sincronizado quando houver conexão.' : 'Cadastrado!');
      setNewName(''); setNewConsumption(''); refresh();
    }
    catch (error: any) { toast.error(error.message); } finally { setIsSubmitting(false); }
  };
  const handleDelete = async (s: { id: string; name?: string }) => {
    if (!window.confirm(`Excluir o suplemento "${s.name || 'sem nome'}"? Esta ação não pode ser desfeita.`)) return;
    const id = s.id;
    try { setIsSubmitting(true); await supplementsService.delete(id); toast.success('Removido'); refresh(); }
    catch (error: any) { toast.error(error.message); } finally { setIsSubmitting(false); }
  };

  if (loading && supplements.length === 0) {
    return <div className="flex items-center justify-center min-h-[60vh]"><Skeleton className="w-8 h-8 rounded-none" /><span className="text-foreground font-bold ml-3">Catalogando...</span></div>;
  }

  const totalGrams = formulaIngredients.reduce((s, f) => s + f.grams, 0);

  return (
    <div className="reveal">
      <header className="page-header">
        <div className="header-main"><h1 className="page-title">Nutrição</h1><p className="page-subtitle">Produtos, fórmulas e metas para alta produtividade.</p></div>
        <div className="flex gap-2 flex-wrap">
          <Button variant="outline" size="sm" onClick={() => navigate('/suplementos/fabricacao')} className="gap-1.5"><Factory size={14} /> Fabricação</Button>
          <Button variant="outline" size="sm" onClick={() => navigate('/suplementos/estoque')} className="gap-1.5"><Warehouse size={14} /> Estoque</Button>
        </div>
      </header>

      <AvisoDadosLocais escopo={escopo} visivel={dadosDoAparelho} className="mb-6" />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SupplementForm newName={newName} setNewName={setNewName} newConsumption={newConsumption} setNewConsumption={setNewConsumption} onCreate={handleCreate} isSubmitting={isSubmitting} />
        <div className="border bg-card text-card-foreground p-6">
          <div className="flex items-center gap-2 mb-6 pb-6 border-b"><h3 className="text-[0.75rem] font-extrabold uppercase tracking-[1.5px] text-muted-foreground">Portfólio Nutricional Ativo</h3></div>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
            {supplements.map((s: any) => (
              <Card key={s.id} className="border p-5 hover:-translate-y-0.5 hover:border-signal/50 transition-all cursor-pointer">
                <CardContent className="p-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <div className="w-9 h-9 shrink-0 bg-muted/50 flex items-center justify-center"><Tag size={16} className="text-signal" /></div>
                      <h4 className="text-sm font-extrabold leading-tight truncate">{s.name}</h4>
                    </div>
                    <div className="flex gap-0.5 shrink-0">
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-signal" onClick={(e) => { e.stopPropagation(); openEdit(s); }}><Pencil size={13} /></Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" aria-label={`Excluir suplemento ${s.name}`} onClick={(e) => { e.stopPropagation(); void handleDelete(s); }}><Trash2 size={13} /></Button>
                    </div>
                  </div>
                  <div className="mt-3 flex items-baseline gap-1"><span className="text-2xl font-black">{s.consumption_g_day}</span><span className="text-[0.7rem] text-muted-foreground font-medium">g/cab/dia</span></div>
                  <Button variant="ghost" size="sm" className="mt-2 w-full text-xs gap-1 text-muted-foreground hover:text-signal" onClick={(e) => { e.stopPropagation(); openFormula(s); }}><Beaker size={12} /> Fórmula</Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>

      {/* Formula Dialog */}
      <Dialog open={formulaOpen} onOpenChange={setFormulaOpen}>
        <DialogContent className="max-w-lg z-[1100]">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Beaker size={18} className="text-signal" />Fórmula — {formulaSupplement?.name}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            {formulaFalhou && (
              <p role="alert" className="text-sm text-destructive border-l-2 border-destructive bg-destructive/5 px-3 py-2">
                Não foi possível carregar a fórmula atual. Para não apagá-la, salvar fica bloqueado até abrir de novo com internet.
              </p>
            )}
            <div className="text-sm text-muted-foreground bg-secondary px-3 py-2 border">Meta: <strong className="text-foreground">{formulaSupplement?.consumption_g_day}g/cab/dia</strong>{totalGrams > 0 && totalGrams !== formulaSupplement?.consumption_g_day && <span className="text-destructive ml-2">(fórmula: {totalGrams}g)</span>}{totalGrams > 0 && totalGrams === formulaSupplement?.consumption_g_day && <span className="text-signal ml-2">✓</span>}</div>
            <div className="flex flex-wrap gap-1.5">{availableIngredients.filter(i => !formulaIngredients.find(f => f.ingredient_id === i.id)).map(ing => <Badge key={ing.id} variant="secondary" className="cursor-pointer hover:bg-signal/10 hover:text-signal gap-1 text-xs" onClick={() => addFormulaIngredient(ing.id, ing.name)}><Plus size={12} />{ing.name}</Badge>)}</div>
            {formulaIngredients.length > 0 && (
              <div className="space-y-2 max-h-[280px] overflow-y-auto">
                {formulaIngredients.map((f, i) => (
                  <div key={i} className="flex items-center gap-2 p-2.5 bg-muted/30 border">
                    <span className="text-sm font-bold flex-1 truncate">{f.ingredient_name}</span>
                    <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => updateFormulaIngredient(i, Math.max(0, f.grams - 1))}><Minus size={12} /></Button>
                    <Input type="number" value={f.grams || ''} onChange={(e) => updateFormulaIngredient(i, parseFloat(e.target.value) || 0)} className="w-16 h-8 text-center text-xs" min="0" />g
                    <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => updateFormulaIngredient(i, f.grams + 1)}><Plus size={12} /></Button>
                    <span className="text-xs font-bold text-signal w-12 text-right">{f.inclusion_pct}%</span>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => removeFormulaIngredient(i)}><Trash2 size={12} /></Button>
                  </div>
                ))}
                <div className="text-xs text-right text-muted-foreground pt-1">Total: <span className="font-bold text-foreground">{totalGrams}g</span></div>
              </div>
            )}
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setFormulaOpen(false)}>Cancelar</Button><Button onClick={saveFormula} disabled={formulaSaving || formulaFalhou}>Salvar Fórmula</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-lg z-[1100]">
          <DialogHeader><DialogTitle>Editar Suplemento</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2"><Label>Nome</Label><Input value={editName} onChange={(e) => setEditName(e.target.value)} className="h-11" /></div>
            <div className="space-y-2"><Label>Meta (g/cab/dia)</Label><Input type="number" value={editConsumption} onChange={(e) => setEditConsumption(e.target.value)} className="h-11" min="0" /></div>
            <div className="space-y-2">
              <div className="flex items-center justify-between mb-1">
                <Label>Lotes usando este suplemento</Label>
                <Button variant="ghost" size="sm" className="text-xs text-signal h-7"
                  onClick={() => setSelectedLotIds(new Set(allLots.map(l => l.id)))}>
                  Selecionar todos
                </Button>
              </div>
              <div className="max-h-[200px] overflow-y-auto border border-border p-2 space-y-1">
                {allLots.map((lot: any) => (
                  <label key={lot.id} className="flex items-center gap-2 py-1 cursor-pointer hover:bg-muted/50 px-1">
                    <Checkbox checked={selectedLotIds.has(lot.id)} onCheckedChange={() => toggleLot(lot.id)} />
                    <span className="text-sm">{lot.name || `Lote ${lot.id.slice(0,6)}`}</span>
                    {lot.supplement_id && lot.supplement_id !== editSupplement?.id && (
                      <Badge variant="secondary" className="text-[10px]">outro suplemento</Badge>
                    )}
                  </label>
                ))}
                {allLots.length === 0 && <p className="text-xs text-muted-foreground p-2">Nenhum lote cadastrado.</p>}
              </div>
              <p className="text-[0.65rem] text-muted-foreground">{selectedLotIds.size} lote(s) selecionado(s)</p>
            </div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setEditOpen(false)}>Cancelar</Button><Button onClick={saveEdit}>Salvar</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
