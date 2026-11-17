import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { Loader2, ShoppingCart, Scale, DollarSign, Truck } from 'lucide-react';
import type { ReplacementData } from '@/types';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: Partial<ReplacementData>) => Promise<any>;
  retiros: { id: string; name: string }[];
  initialData?: ReplacementData | null;
}

const MONTHS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const currentYear = new Date().getFullYear();

export const ReplacementEntryForm: React.FC<Props> = ({ open, onOpenChange, onSubmit, retiros, initialData }) => {
  const isEdit = !!initialData;
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    retiro_id: initialData?.retiro_id || (retiros[0]?.id || ''),
    month: initialData?.month || new Date().getMonth() + 1,
    year: initialData?.year || currentYear,
    num_animals: initialData?.num_animals || 0,
    avg_price_arroba: initialData?.avg_price_arroba || 0,
    avg_weight_kg: initialData?.avg_weight_kg || 0,
    price_per_kg: initialData?.price_per_kg || 0,
    freight_cost: initialData?.freight_cost || 0,
    commission_cost: initialData?.commission_cost || 0,
  });

  useEffect(() => {
    if (open) {
      setForm({
        retiro_id: initialData?.retiro_id || (retiros[0]?.id || ''),
        month: initialData?.month || new Date().getMonth() + 1,
        year: initialData?.year || currentYear,
        num_animals: initialData?.num_animals || 0,
        avg_price_arroba: initialData?.avg_price_arroba || 0,
        avg_weight_kg: initialData?.avg_weight_kg || 0,
        price_per_kg: initialData?.price_per_kg || 0,
        freight_cost: initialData?.freight_cost || 0,
        commission_cost: initialData?.commission_cost || 0,
      });
    }
  }, [open, initialData]);

  const set = (field: string) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm(prev => ({ ...prev, [field]: e.target.value === '' ? 0 : parseFloat(e.target.value) }));
  };

  const fmt = (val: number) => val === 0 ? '' : val;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!retiros.length || !form.retiro_id) {
      toast.error('Nenhum retiro disponível. Cadastre um retiro (ou reconecte para carregá-los) antes de lançar.');
      return;
    }
    setLoading(true);
    try {
      // Campo em branco vai como null (não 0): assim não entra nas médias
      const ouNulo = (v: number) => (v > 0 ? v : null);
      await onSubmit({
        retiro_id: form.retiro_id,
        month: form.month,
        year: form.year,
        num_animals: form.num_animals,
        avg_price_arroba: ouNulo(form.avg_price_arroba) as number | undefined,
        avg_weight_kg: ouNulo(form.avg_weight_kg) as number | undefined,
        price_per_kg: ouNulo(form.price_per_kg) as number | undefined,
        freight_cost: form.freight_cost,
        commission_cost: form.commission_cost,
      });
      onOpenChange(false);
    } catch (err: any) {
      toast.error(err?.message || 'Erro ao salvar');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl overflow-y-auto max-h-[90vh] rounded-none p-8">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-muted rounded-none flex items-center justify-center text-foreground">
              <ShoppingCart size={24} />
            </div>
            <DialogTitle className="text-xl font-black text-foreground uppercase tracking-tight">{isEdit ? 'Editar Reposição' : 'Nova Reposição (Compra)'}</DialogTitle>
          </div>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-8 py-6">
          <div className="grid grid-cols-2 gap-4">
            <F label="Retiro">
              <Select value={form.retiro_id} onValueChange={(v) => setForm(prev => ({ ...prev, retiro_id: v }))}>
                <SelectTrigger className="rounded-none"><SelectValue /></SelectTrigger>
                <SelectContent>{retiros.map(r => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}</SelectContent>
              </Select>
            </F>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <F label="Mês">
              <Select value={String(form.month)} onValueChange={(v) => setForm(prev => ({ ...prev, month: parseInt(v) }))}>
                <SelectTrigger className="rounded-none"><SelectValue /></SelectTrigger>
                <SelectContent>{MONTHS.map((m, i) => <SelectItem key={i+1} value={String(i+1)}>{m}</SelectItem>)}</SelectContent>
              </Select>
            </F>
            <F label="Ano">
              <Input type="number" value={form.year} onChange={e => setForm(prev => ({ ...prev, year: parseInt(e.target.value) || currentYear }))} className="rounded-none" />
            </F>
          </div>

          <S>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <F label={<span className="flex items-center gap-2"><ShoppingCart size={14} className="text-signal" />Quantidade (CAB)</span>}>
                <Input type="number" placeholder="0" value={fmt(form.num_animals)} onChange={set('num_animals')} className="rounded-none h-12" />
              </F>
              <F label={<span className="flex items-center gap-2"><Scale size={14} className="text-signal" />Peso Médio (KG)</span>}>
                <Input type="number" step="0.1" placeholder="0.0" value={fmt(form.avg_weight_kg)} onChange={set('avg_weight_kg')} className="rounded-none h-12" />
              </F>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <F label={<span className="flex items-center gap-2"><DollarSign size={14} className="text-signal" />Preço Médio da @ (R$)</span>}>
                <Input type="number" step="0.01" placeholder="0.00" value={fmt(form.avg_price_arroba)} onChange={set('avg_price_arroba')} className="rounded-none h-12" />
              </F>
              <F label={<span className="flex items-center gap-2"><DollarSign size={14} className="text-signal" />Preço por KG (R$)</span>}>
                <Input type="number" step="0.01" placeholder="0.00" value={fmt(form.price_per_kg)} onChange={set('price_per_kg')} className="rounded-none h-12" />
              </F>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-border">
              <F label={<span className="flex items-center gap-2"><Truck size={14} className="text-signal" />Valor do Frete (Total R$)</span>}>
                <Input type="number" step="0.01" placeholder="0.00" value={fmt(form.freight_cost)} onChange={set('freight_cost')} className="rounded-none h-12" />
              </F>
              <F label={<span className="flex items-center gap-2"><Truck size={14} className="text-signal" />Comissão (R$)</span>}>
                <Input type="number" step="0.01" placeholder="0.00" value={fmt(form.commission_cost)} onChange={set('commission_cost')} className="rounded-none h-12" />
              </F>
            </div>
          </S>

          <DialogFooter>
            <Button type="submit" disabled={loading} className="w-full h-14 rounded-none text-primary-foreground font-black text-lg bg-signal hover:bg-signal/90">
              {loading && <Loader2 className="mr-2 h-5 w-5 animate-spin" />}
              {isEdit ? 'Salvar Alterações' : 'Confirmar Lançamento'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

const S: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="px-8 py-6 rounded-none border border-border bg-muted/10 space-y-6">{children}</div>
);

const F: React.FC<{ label: React.ReactNode; children: React.ReactNode }> = ({ label, children }) => (
  <div className="space-y-1.5">
    <Label className="text-xs font-bold uppercase text-muted-foreground">{label}</Label>
    {children}
  </div>
);
