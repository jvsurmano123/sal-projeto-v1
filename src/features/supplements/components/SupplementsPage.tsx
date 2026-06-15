import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { SupplementForm } from './SupplementForm';
import { useSupplements } from '../hooks/useSupplements';
import { supplementsService } from '../services/supplementsService';
import { supabase } from '@/lib/supabase';
import { Tag, Trash2, Factory, Warehouse, Beaker, Plus, Minus } from 'lucide-react';
import type { Profile, Supplement } from '@/types';

interface FormulaIngredient {
  ingredient_id: string;
  ingredient_name: string;
  grams: number;
  inclusion_pct: number;
}

interface SupplementsPageProps {
  profile: Profile | null;
}

export const SupplementsPage: React.FC<SupplementsPageProps> = ({ profile }) => {
  const [newName, setNewName] = useState('');
  const [newConsumption, setNewConsumption] = useState('');
  const navigate = useNavigate();
  const { data: supplementsData, loading, refresh } = useSupplements(profile);
  const supplements = supplementsData || [];
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Formula dialog
  const [formulaOpen, setFormulaOpen] = useState(false);
  const [formulaSupplement, setFormulaSupplement] = useState<Supplement | null>(null);
  const [formulaIngredients, setFormulaIngredients] = useState<FormulaIngredient[]>([]);
  const [availableIngredients, setAvailableIngredients] = useState<{ id: string; name: string }[]>([]);
  const [formulaSaving, setFormulaSaving] = useState(false);

  useEffect(() => {
    supabase.from('supplement_ingredients').select('id, name').eq('farm_id', profile?.farm_id)
      .then(({ data }) => setAvailableIngredients(data || []));
  }, [profile?.farm_id]);

  const openFormula = async (s: Supplement) => {
    setFormulaSupplement(s);
    // Fetch existing formula
    const { data } = await supabase
      .from('supplement_formulas')
      .select('*')
      .eq('supplement_id', s.id);
    setFormulaIngredients((data || []).map((f: any) => ({
      ingredient_id: f.ingredient_id,
      ingredient_name: '',
      grams: f.grams_per_head_day,
      inclusion_pct: f.inclusion_pct,
    })));
    // Load ingredient names
    if (data?.length) {
      const ids = data.map((f: any) => f.ingredient_id);
      const { data: names } = await supabase.from('supplement_ingredients').select('id, name').in('id', ids);
      const map = new Map((names || []).map((n: any) => [n.id, n.name]));
      setFormulaIngredients((data || []).map((f: any) => ({
        ingredient_id: f.ingredient_id,
        ingredient_name: map.get(f.ingredient_id) || '—',
        grams: f.grams_per_head_day,
        inclusion_pct: f.inclusion_pct,
      })));
    }
    setFormulaOpen(true);
  };

  const addFormulaIngredient = (id: string, name: string) => {
    if (formulaIngredients.find(f => f.ingredient_id === id)) return;
    setFormulaIngredients([...formulaIngredients, { ingredient_id: id, ingredient_name: name, grams: 0, inclusion_pct: 0 }]);
  };

  const updateFormulaIngredient = (index: number, grams: number) => {
    const updated = [...formulaIngredients];
    updated[index].grams = grams;
    // Recalculate percentages
    const total = updated.reduce((s, f) => s + f.grams, 0);
    updated.forEach(f => { f.inclusion_pct = total > 0 ? Math.round((f.grams / total) * 1000) / 10 : 0; });
    setFormulaIngredients(updated);
  };

  const removeFormulaIngredient = (index: number) => {
    const updated = formulaIngredients.filter((_, i) => i !== index);
    const total = updated.reduce((s, f) => s + f.grams, 0);
    updated.forEach(f => { f.inclusion_pct = total > 0 ? Math.round((f.grams / total) * 1000) / 10 : 0; });
    setFormulaIngredients(updated);
  };

  const saveFormula = async () => {
    if (!formulaSupplement) return;
    setFormulaSaving(true);
    try {
      // Delete existing
      await supabase.from('supplement_formulas').delete().eq('supplement_id', formulaSupplement.id);
      // Insert new
      const insertData = formulaIngredients.filter(f => f.grams > 0).map(f => ({
        supplement_id: formulaSupplement.id,
        ingredient_id: f.ingredient_id,
        grams_per_head_day: f.grams,
        inclusion_pct: f.inclusion_pct,
      }));
      if (insertData.length > 0) {
        const { error } = await supabase.from('supplement_formulas').insert(insertData);
        if (error) throw error;
      }
      toast.success('Fórmula salva!');
      setFormulaOpen(false);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setFormulaSaving(false);
    }
  };

  const handleCreate = async () => {
    if (!newName.trim()) {
      toast.error('Nome do suplemento é obrigatório');
      return;
    }
    setIsSubmitting(true);
    try {
      await supplementsService.create(profile?.farm_id!, newName, parseFloat(newConsumption) || 0);
      toast.success('Suplemento cadastrado com sucesso!');
      setNewName('');
      setNewConsumption('');
      refresh();
    } catch (error: any) {
      toast.error(error.message || 'Erro ao cadastrar suplemento');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      setIsSubmitting(true);
      await supplementsService.delete(id);
      toast.success('Suplemento removido');
      refresh();
    } catch (error: any) {
      toast.error(error.message || 'Erro ao remover');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading && supplements.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-4">
          <Skeleton className="w-8 h-8 rounded-none" />
          <span className="text-foreground font-bold">Catalogando nutrição...</span>
        </div>
      </div>
    );
  }

  const totalGrams = formulaIngredients.reduce((s, f) => s + f.grams, 0);

  return (
    <div className="reveal">
      <header className="page-header">
        <div className="header-main">
          <h1 className="page-title">Nutrição</h1>
          <p className="page-subtitle">Ecossistema de produtos e metas estratégicas para alta produtividade.</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button variant="outline" size="sm" onClick={() => navigate('/suplementos/fabricacao')} className="gap-1.5">
            <Factory size={14} /> Fabricação
          </Button>
          <Button variant="outline" size="sm" onClick={() => navigate('/suplementos/estoque')} className="gap-1.5">
            <Warehouse size={14} /> Estoque
          </Button>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SupplementForm
          newName={newName}
          setNewName={setNewName}
          newConsumption={newConsumption}
          setNewConsumption={setNewConsumption}
          onCreate={handleCreate}
          isSubmitting={isSubmitting}
        />

        <div className="border bg-card text-card-foreground p-6">
          <div className="flex items-center gap-2 mb-6 pb-6 border-b">
            <h3 className="text-[0.75rem] font-extrabold uppercase tracking-[1.5px] text-muted-foreground flex items-center gap-2">
              <span className="inline-block">Portfólio Nutricional Ativo</span>
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
            {supplements.map((s) => (
              <Card key={s.id} className="border p-5 transition-all hover:-translate-y-0.5 hover:border-signal/50 group cursor-pointer" onClick={() => openFormula(s)}>
                <CardContent className="p-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <div className="w-9 h-9 shrink-0 bg-muted/50 flex items-center justify-center">
                        <Tag size={16} className="text-signal" />
                      </div>
                      <h4 className="text-sm font-extrabold leading-tight truncate">{s.name}</h4>
                    </div>
                    <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0 text-destructive hover:bg-destructive/10"
                      onClick={(e) => { e.stopPropagation(); handleDelete(s.id); }}>
                      <Trash2 size={14} />
                    </Button>
                  </div>
                  <div className="mt-3 flex items-baseline gap-1">
                    <span className="text-2xl font-black">{s.consumption_g_day}</span>
                    <span className="text-[0.7rem] text-muted-foreground font-medium">g/cab/dia</span>
                  </div>
                  <Button variant="ghost" size="sm" className="mt-2 w-full text-xs gap-1 text-muted-foreground hover:text-signal group-hover:border-signal/30 border border-transparent"
                    onClick={(e) => { e.stopPropagation(); openFormula(s); }}>
                    <Beaker size={12} /> Fórmula
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>

      {/* Formula Dialog */}
      <Dialog open={formulaOpen} onOpenChange={setFormulaOpen}>
        <DialogContent className="max-w-lg z-[1100]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Beaker size={18} className="text-signal" />
              Fórmula — {formulaSupplement?.name}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {/* Existing consumption */}
            <div className="text-sm text-muted-foreground bg-secondary px-3 py-2 border border-border">
              Meta: <strong className="text-foreground">{formulaSupplement?.consumption_g_day}g/cab/dia</strong>
              {totalGrams > 0 && totalGrams !== formulaSupplement?.consumption_g_day && (
                <span className="text-destructive ml-2">(fórmula atual: {totalGrams}g)</span>
              )}
              {totalGrams > 0 && totalGrams === formulaSupplement?.consumption_g_day && (
                <span className="text-signal ml-2">✓ bate com a meta</span>
              )}
            </div>

            {/* Add ingredient */}
            <div className="flex flex-wrap gap-1.5">
              {availableIngredients.filter(i => !formulaIngredients.find(f => f.ingredient_id === i.id)).map(ing => (
                <Badge key={ing.id} variant="secondary" className="cursor-pointer hover:bg-signal/10 hover:text-signal gap-1 text-xs"
                  onClick={() => addFormulaIngredient(ing.id, ing.name)}>
                  <Plus size={12} /> {ing.name}
                </Badge>
              ))}
            </div>

            {/* Ingredient lines */}
            {formulaIngredients.length > 0 && (
              <div className="space-y-2 max-h-[280px] overflow-y-auto">
                {formulaIngredients.map((f, i) => (
                  <div key={i} className="flex items-center gap-2 p-2.5 bg-muted/30 border border-border">
                    <span className="text-sm font-bold flex-1 truncate">{f.ingredient_name || '—'}</span>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button variant="outline" size="icon" className="h-7 w-7"
                        onClick={() => updateFormulaIngredient(i, Math.max(0, f.grams - 1))}><Minus size={12} /></Button>
                      <Input type="number" value={f.grams || ''} onChange={(e) => updateFormulaIngredient(i, parseFloat(e.target.value) || 0)}
                        className="w-16 h-8 text-center text-xs" min="0" />g
                      <Button variant="outline" size="icon" className="h-7 w-7"
                        onClick={() => updateFormulaIngredient(i, f.grams + 1)}><Plus size={12} /></Button>
                    </div>
                    <span className="text-xs font-bold text-signal w-12 text-right">{f.inclusion_pct}%</span>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive"
                      onClick={() => removeFormulaIngredient(i)}><Trash2 size={12} /></Button>
                  </div>
                ))}
                <div className="text-xs text-right text-muted-foreground pt-1">
                  Total: <span className="font-bold text-foreground">{totalGrams}g/cab/dia</span>
                  {formulaSupplement && totalGrams > 0 && (
                    <> · Meta: {formulaSupplement.consumption_g_day}g</>
                  )}
                </div>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setFormulaOpen(false)}>Cancelar</Button>
            <Button onClick={saveFormula} disabled={formulaSaving}>
              {formulaSaving ? 'Salvando...' : 'Salvar Fórmula'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
