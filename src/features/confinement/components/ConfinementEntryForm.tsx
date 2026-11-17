import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { Loader2, Wallet, Beef, TrendingUp, DollarSign } from 'lucide-react';
import type { ConfinementData } from '@/types';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: Partial<ConfinementData>) => Promise<void>;
  retiros: { id: string; name: string }[];
  initialData?: ConfinementData | null;
}

const MONTHS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const currentYear = new Date().getFullYear();

export const ConfinementEntryForm: React.FC<Props> = ({ open, onOpenChange, onSubmit, retiros, initialData }) => {
  const isEdit = !!initialData;
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    retiro_id: initialData?.retiro_id || (retiros[0]?.id || ''),
    month: initialData?.month || new Date().getMonth() + 1,
    year: initialData?.year || currentYear,
    num_animals: initialData?.num_animals || 0,
    avg_entry_weight_kg: initialData?.avg_entry_weight_kg || '',
    avg_entry_weight_arroba: initialData?.avg_entry_weight_arroba || '',
    entry_price_arroba: initialData?.entry_price_arroba || '',
    acquisition_cost: initialData?.acquisition_cost || '',
    avg_consumption_days: initialData?.avg_consumption_days || '',
    exit_weight_kg: initialData?.exit_weight_kg || '',
    exit_weight_arroba: initialData?.exit_weight_arroba || '',
    carcass_weight_kg: initialData?.carcass_weight_kg || '',
    carcass_weight: initialData?.carcass_weight || '',
    carcass_yield_percentage: initialData?.carcass_yield_percentage || '',
    gmd: initialData?.gmd || '',
    gdc: initialData?.gdc || '',
    ms_consumption_percentage: initialData?.ms_consumption_percentage || '',
    feed_conversion: initialData?.feed_conversion || '',
    feed_efficiency: initialData?.feed_efficiency || '',
    nutrition_cost: initialData?.nutrition_cost || '',
    operational_cost: initialData?.operational_cost || '',
    daily_cost: initialData?.daily_cost || '',
    total_avg_cost: initialData?.total_avg_cost || '',
    avg_sale_price_arroba: initialData?.avg_sale_price_arroba || '',
    avg_sale_price_head: initialData?.avg_sale_price_head || '',
    cost_arroba_produced: initialData?.cost_arroba_produced || '',
    profit: initialData?.profit || '',
  });

  useEffect(() => {
    if (open) {
      setForm({
        retiro_id: initialData?.retiro_id || (retiros[0]?.id || ''),
        month: initialData?.month || new Date().getMonth() + 1,
        year: initialData?.year || currentYear,
        num_animals: initialData?.num_animals || 0,
        avg_entry_weight_kg: initialData?.avg_entry_weight_kg || '',
        avg_entry_weight_arroba: initialData?.avg_entry_weight_arroba || '',
        entry_price_arroba: initialData?.entry_price_arroba || '',
        acquisition_cost: initialData?.acquisition_cost || '',
        avg_consumption_days: initialData?.avg_consumption_days || '',
        exit_weight_kg: initialData?.exit_weight_kg || '',
        exit_weight_arroba: initialData?.exit_weight_arroba || '',
        carcass_weight_kg: initialData?.carcass_weight_kg || '',
        carcass_weight: initialData?.carcass_weight || '',
        carcass_yield_percentage: initialData?.carcass_yield_percentage || '',
        gmd: initialData?.gmd || '',
        gdc: initialData?.gdc || '',
        ms_consumption_percentage: initialData?.ms_consumption_percentage || '',
        feed_conversion: initialData?.feed_conversion || '',
        feed_efficiency: initialData?.feed_efficiency || '',
        nutrition_cost: initialData?.nutrition_cost || '',
        operational_cost: initialData?.operational_cost || '',
        daily_cost: initialData?.daily_cost || '',
        total_avg_cost: initialData?.total_avg_cost || '',
        avg_sale_price_arroba: initialData?.avg_sale_price_arroba || '',
        avg_sale_price_head: initialData?.avg_sale_price_head || '',
        cost_arroba_produced: initialData?.cost_arroba_produced || '',
        profit: initialData?.profit || '',
      });
    }
  }, [open, initialData]);

  useEffect(() => {
    const n = (v: any) => { const x = parseFloat(String(v || '0')); return Number.isFinite(x) ? x : 0; };
    const kgEntry = n(form.avg_entry_weight_kg);
    const kgExit = n(form.exit_weight_kg);
    const kgCarcass = n(form.carcass_weight_kg);
    const days = n(form.avg_consumption_days);
    const priceArrobaSale = n(form.avg_sale_price_arroba);
    const priceArrobaEntry = n(form.entry_price_arroba);
    const nutCostHead = n(form.nutrition_cost);
    const opCostHead = n(form.operational_cost);

    const updates: Record<string, string> = {};

    if (nutCostHead >= 0 || opCostHead >= 0) {
      updates.daily_cost = (nutCostHead + opCostHead).toFixed(2);
    }
    const dCost = parseFloat(updates.daily_cost || String(form.daily_cost)) || 0;

    if (kgEntry > 0) updates.avg_entry_weight_arroba = (kgEntry / 30).toFixed(2);
    const entryAt = parseFloat(updates.avg_entry_weight_arroba || String(form.avg_entry_weight_arroba)) || 0;
    if (entryAt > 0 && priceArrobaEntry > 0) {
      updates.acquisition_cost = (entryAt * priceArrobaEntry).toFixed(2);
    }

    if (kgExit > 0) updates.exit_weight_arroba = (kgExit / 30).toFixed(2);

    if (kgExit > 0 && kgEntry > 0 && days > 0) {
      updates.gmd = ((kgExit - kgEntry) / days).toFixed(3);
    }

    if (kgCarcass > 0 && kgExit > 0) {
      updates.carcass_yield_percentage = ((kgCarcass / kgExit) * 100).toFixed(2);
      updates.carcass_weight = (kgCarcass / 15).toFixed(2);
    }

    if (kgCarcass > 0 && kgEntry > 0 && days > 0) {
      const initialCarcassKg = kgEntry * 0.5;
      updates.gdc = ((kgCarcass - initialCarcassKg) / days).toFixed(3);
    }

    if (dCost > 0 && days > 0) {
      updates.total_avg_cost = (dCost * days).toFixed(2);
    }

    const carcassAt = parseFloat(updates.carcass_weight || String(form.carcass_weight)) || 0;
    if (carcassAt > 0 && priceArrobaSale > 0) {
      updates.avg_sale_price_head = (carcassAt * priceArrobaSale).toFixed(2);
    }

    const saleHead = parseFloat(updates.avg_sale_price_head || String(form.avg_sale_price_head)) || 0;
    const acqCost = parseFloat(updates.acquisition_cost || String(form.acquisition_cost)) || 0;
    const prodCost = parseFloat(updates.total_avg_cost || String(form.total_avg_cost)) || 0;
    if (saleHead > 0 && (acqCost > 0 || prodCost > 0)) {
      updates.profit = (saleHead - (acqCost + prodCost)).toFixed(2);
    }

    const prodTotal = parseFloat(updates.total_avg_cost || String(form.total_avg_cost)) || 0;
    const initialCarcassArroba = (kgEntry * 0.5) / 15;
    const finalCarcassArroba = parseFloat(updates.carcass_weight || String(form.carcass_weight)) || 0;
    const arrobasProduced = finalCarcassArroba - initialCarcassArroba;
    if (prodTotal > 0 && arrobasProduced > 0) {
      updates.cost_arroba_produced = (prodTotal / arrobasProduced).toFixed(2);
    }

    if (Object.keys(updates).length > 0) {
      let hasChanged = false;
      for (const key in updates) {
        if (updates[key] !== String(form[key as keyof typeof form])) {
          hasChanged = true;
          break;
        }
      }
      if (hasChanged) setForm(prev => ({ ...prev, ...updates } as any));
    }
  }, [
    form.avg_entry_weight_kg, form.entry_price_arroba, form.exit_weight_kg,
    form.carcass_weight_kg, form.avg_consumption_days, form.avg_sale_price_arroba,
    form.nutrition_cost, form.operational_cost, form.num_animals, form.daily_cost,
  ]);

  const set = (field: string) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm(prev => ({ ...prev, [field]: e.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!retiros.length || !form.retiro_id) {
      toast.error('Nenhum retiro disponível. Cadastre um retiro (ou reconecte para carregá-los) antes de lançar.');
      return;
    }
    setLoading(true);
    try {
      const int = (v: any) => parseInt(String(v || '0')) || 0;
      const intKeys = ['month', 'year', 'num_animals', 'avg_consumption_days'];

      const keysToExclude = ['id', 'created_at', 'updated_at'];
      const payload: any = {};
      for (const [k, v] of Object.entries(form)) {
        if (keysToExclude.includes(k)) continue;
        if (v === '' || v === null || v === undefined) { payload[k] = null; continue; }
        if (k === 'retiro_id') { payload[k] = v; continue; }
        if (intKeys.includes(k)) { payload[k] = int(v); continue; }
        payload[k] = Number(v);
      }

      await onSubmit(payload);
      onOpenChange(false);
    } catch (err: any) {
      toast.error(err?.message || 'Erro ao salvar');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto rounded-none p-8">
        <DialogHeader>
          <DialogTitle className="text-lg font-black text-foreground uppercase tracking-tight">{isEdit ? 'Editar Confinamento' : 'Novo Confinamento'}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-8 py-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <F label="Retiro">
              <Select value={form.retiro_id} onValueChange={(v) => setForm(prev => ({ ...prev, retiro_id: v }))}>
                <SelectTrigger className="rounded-none"><SelectValue /></SelectTrigger>
                <SelectContent>{retiros.map(r => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}</SelectContent>
              </Select>
            </F>
            <F label="Mês">
              <Select value={String(form.month)} onValueChange={(v) => setForm(prev => ({ ...prev, month: parseInt(v) }))}>
                <SelectTrigger className="rounded-none"><SelectValue /></SelectTrigger>
                <SelectContent>{MONTHS.map((m, i) => <SelectItem key={i+1} value={String(i+1)}>{m}</SelectItem>)}</SelectContent>
              </Select>
            </F>
            <F label="Ano">
              <Input type="number" value={form.year} onChange={e => setForm(prev => ({ ...prev, year: parseInt(e.target.value) || currentYear }))} className="rounded-none" />
            </F>
            <F label="Nº Animais">
              <Input type="number" value={form.num_animals || ''} onChange={set('num_animals')} className="rounded-none" />
            </F>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <F label="Dias Médios Consumo">
              <Input type="number" value={form.avg_consumption_days || ''} onChange={set('avg_consumption_days')} className="rounded-none" />
            </F>
          </div>

          <S title="Aquisição do Bezerro" Icon={Wallet}>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <F label="Peso Entrada (kg)"><Input type="number" step="0.1" value={form.avg_entry_weight_kg || ''} onChange={set('avg_entry_weight_kg')} className="rounded-none" /></F>
              <R label="Peso Entrada (@)" value={form.avg_entry_weight_arroba} />
              <F label="Preço @ Entrada (R$)"><Input type="number" step="0.01" value={form.entry_price_arroba || ''} onChange={set('entry_price_arroba')} className="rounded-none" placeholder="0.00" /></F>
              <R label="Custo Aquisição (R$)" value={form.acquisition_cost} bold />
            </div>
          </S>

          <S title="Fechamento de Carcaça" Icon={Beef}>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <F label="Peso Saída (kg)"><Input type="number" step="0.1" value={form.exit_weight_kg || ''} onChange={set('exit_weight_kg')} className="rounded-none" /></F>
              <F label="Peso Carcaça (kg)"><Input type="number" step="0.1" value={form.carcass_weight_kg || ''} onChange={set('carcass_weight_kg')} className="rounded-none border-signal/40 focus:border-signal" /></F>
              <R label="Rendimento (%)" value={form.carcass_yield_percentage} />
              <R label="Peso Carcaça (@)" value={form.carcass_weight} />
            </div>
          </S>

          <S title="Performance" Icon={TrendingUp}>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              <R label="GMD (kg/dia)" value={form.gmd} />
              <R label="GDC (kg/dia)" value={form.gdc} />
              <F label="Conv. Alimentar">
                <div className="relative flex items-center">
                  <Input type="number" step="0.1" placeholder="Ex: 8.5" value={form.feed_conversion || ''} onChange={set('feed_conversion')} className="rounded-none pr-12" />
                  <span className="absolute right-3 text-sm font-bold text-muted-foreground">: 1</span>
                </div>
              </F>
              <F label="Eficiência Alim.">
                <div className="relative flex items-center">
                  <Input type="number" step="0.1" placeholder="Ex: 10.2" value={form.feed_efficiency || ''} onChange={set('feed_efficiency')} className="rounded-none pr-12" />
                  <span className="absolute right-3 text-sm font-bold text-muted-foreground">: 1</span>
                </div>
              </F>
              <F label="Consumo MS (% PV)"><Input type="number" step="0.01" value={form.ms_consumption_percentage || ''} onChange={set('ms_consumption_percentage')} className="rounded-none" placeholder="0.00" /></F>
            </div>
          </S>

          <S title="Custos e Financeiro" Icon={DollarSign}>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <F label="Custo Nutrição (R$/cab/dia)"><Input type="number" step="0.01" value={form.nutrition_cost || ''} onChange={set('nutrition_cost')} className="rounded-none" /></F>
              <F label="Custo Operacional (R$/cab/dia)"><Input type="number" step="0.01" value={form.operational_cost || ''} onChange={set('operational_cost')} className="rounded-none" /></F>
              <R label="Custo Diário/Cabeça (R$)" value={form.daily_cost} bold />
              <R label="Custo Engorda (R$/cab)" value={form.total_avg_cost} />
              <F label="Preço Venda / @ (R$)"><Input type="number" step="0.01" value={form.avg_sale_price_arroba || ''} onChange={set('avg_sale_price_arroba')} className="rounded-none" /></F>
              <R label="Lucro / Cab (R$)" value={form.profit} bold />
            </div>
          </S>

          <DialogFooter>
            <Button type="submit" disabled={loading} className="w-full h-14 rounded-none text-primary-foreground font-black text-lg bg-signal hover:bg-signal/90">
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isEdit ? 'Atualizar Dados' : 'Salvar Confinamento'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

const S: React.FC<{ title: string; Icon: React.ElementType; children: React.ReactNode }> = ({ title, Icon, children }) => (
  <div className="px-8 py-6 rounded-none space-y-5 border border-border bg-muted/10">
    <h4 className="text-sm font-bold text-foreground flex items-center gap-2 uppercase tracking-wider"><Icon size={16} className="text-signal" /> {title}</h4>
    {children}
  </div>
);

const F: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="space-y-1.5"><Label className="text-xs font-bold uppercase text-muted-foreground">{label}</Label>{children}</div>
);

const R: React.FC<{ label: string; value: string | number; bold?: boolean }> = ({ label, value, bold }) => (
  <div className="space-y-1.5">
    <Label className="text-xs font-bold uppercase text-muted-foreground">{label}</Label>
    <Input readOnly value={value || ''} className={`rounded-none bg-muted/30 text-foreground ${bold ? 'font-bold' : ''}`} />
  </div>
);
