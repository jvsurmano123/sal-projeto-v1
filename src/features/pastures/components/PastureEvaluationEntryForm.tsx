import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { EnrichedPasture } from '../hooks/usePastureAgronomic';

const GRASS_SPECIES_OPTIONS = [
  'Brachiaria brizantha', 'Brachiaria decumbens', 'Brachiaria humidicola',
  'Panicum maximum', 'Andropogon gayanus', 'Cynodon spp.', 'Outra',
];

const FENCE_CONDITION_OPTIONS = [
  { value: 'boa', label: 'Boa' },
  { value: 'regular', label: 'Regular' },
  { value: 'ruim', label: 'Ruim' },
];

const TROUGH_QUALITY_OPTIONS = [
  { value: 'good', label: 'Bom' },
  { value: 'regular', label: 'Regular' },
  { value: 'bad', label: 'Ruim' },
];

const WATER_SOURCE_OPTIONS = [
  { value: 'natural', label: 'Natural' },
  { value: 'poco', label: 'Poço' },
  { value: 'bebedouro', label: 'Bebedouro' },
  { value: 'caixa', label: 'Caixa' },
];

const FENCE_TYPE_OPTIONS = [
  { value: 'arame_liso', label: 'Arame Liso' },
  { value: 'arame_farpado', label: 'Arame Farpado' },
  { value: 'eletrica', label: 'Elétrica' },
  { value: 'mista', label: 'Mista' },
  { value: 'sem_cerca', label: 'Sem Cerca' },
];

const CROP_OPTIONS = [
  'Soja', 'Milho', 'Algodão', 'Sorgo', 'Girassol', 'Outra',
];

// Sem eval: o zod testaria `Function('')` para ligar o modo JIT, o que a CSP (script-src sem
// 'unsafe-eval', vercel.json) barra e registra como violação em todo carregamento.
z.config({ jitless: true });

const schema = z.object({
  grass_species: z.string().optional(),
  grass_type: z.string().optional(),
  pasture_height_cm: z.coerce.number().min(0).optional(),
  infestation_level: z.coerce.number().int().min(0).max(5).optional(),
  weed_profile: z.string().optional(),
  trough_quality: z.string().optional(),
  water_source_type: z.string().optional(),
  fence_type: z.string().optional(),
  fence_condition: z.string().optional(),
  is_agriculture: z.boolean().optional(),
  crop_type: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

interface PastureEvaluationEntryFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pasture: EnrichedPasture | null;
  onSave: (id: string, data: FormData) => Promise<void>;
}

export const PastureEvaluationEntryForm: React.FC<PastureEvaluationEntryFormProps> = ({
  open, onOpenChange, pasture, onSave,
}) => {
  const { register, handleSubmit, watch, setValue, reset, formState: { isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
  } as any);

  useEffect(() => {
    if (pasture) {
      reset({
        grass_species: pasture.grass_species || '',
        grass_type: pasture.grass_type || '',
        pasture_height_cm: pasture.pasture_height_cm ?? undefined,
        infestation_level: pasture.infestation_level ?? undefined,
        weed_profile: pasture.weed_profile || '',
        trough_quality: pasture.trough_quality || '',
        water_source_type: pasture.water_source_type || '',
        fence_type: pasture.fence_type || '',
        fence_condition: pasture.fence_condition || '',
        is_agriculture: pasture.is_agriculture || false,
        crop_type: pasture.crop_type || '',
      });
    }
  }, [pasture, reset]);

  const isAgriculture = watch('is_agriculture');

  const doSubmit = async (data: FormData) => {
    if (!pasture) return;
    await onSave(pasture.id, data);
    onOpenChange(false);
  };

  if (!pasture) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto rounded-none">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold">Avaliação: {pasture.name}</DialogTitle>
          <DialogDescription>Edite os dados agronômicos do pasto. Alterações são salvas diretamente no cadastro.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(doSubmit)} className="space-y-5">
          <fieldset>
            <legend className="text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground mb-2">Botânica</legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="pe_grass_species">Espécie de Gramínea</Label>
                <Select onValueChange={(v) => setValue('grass_species', v)} defaultValue={pasture.grass_species || ''}>
                  <SelectTrigger id="pe_grass_species" className="rounded-none h-10"><SelectValue placeholder="Selecionar" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Não informado</SelectItem>
                    {GRASS_SPECIES_OPTIONS.map((g) => <SelectItem key={g} value={g}>{g}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="pe_pasture_height_cm">Altura do Pasto (cm)</Label>
                <Input id="pe_pasture_height_cm" type="number" step="0.1" placeholder="Ex: 35" {...register('pasture_height_cm')} className="rounded-none h-10" />
              </div>
            </div>
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label>Infestação (0-5): {watch('infestation_level') ?? '—'}</Label>
                <div className="flex items-center gap-3 mt-1">
                  <span className="text-[0.6rem] text-muted-foreground">0</span>
                  <input type="range" min={0} max={5} {...register('infestation_level')} className="flex-1" />
                  <span className="text-[0.6rem] text-muted-foreground">5</span>
                </div>
              </div>
              <div>
                <Label htmlFor="pe_weed_profile">Perfil de Invasoras</Label>
                <Input id="pe_weed_profile" placeholder="Ex: Folha Larga, Cipó" {...register('weed_profile')} className="rounded-none h-10" />
              </div>
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground mb-2">Estrutura</legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="pe_trough_quality">Qualidade do Cocho</Label>
                <Select onValueChange={(v) => setValue('trough_quality', v)} defaultValue={pasture.trough_quality || ''}>
                  <SelectTrigger id="pe_trough_quality" className="rounded-none h-10"><SelectValue placeholder="Selecionar" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Não informado</SelectItem>
                    {TROUGH_QUALITY_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="pe_water_source_type">Tipo de Aguada</Label>
                <Select onValueChange={(v) => setValue('water_source_type', v)} defaultValue={pasture.water_source_type || ''}>
                  <SelectTrigger id="pe_water_source_type" className="rounded-none h-10"><SelectValue placeholder="Selecionar" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Não informado</SelectItem>
                    {WATER_SOURCE_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="pe_fence_type">Tipo de Cerca</Label>
                <Select onValueChange={(v) => setValue('fence_type', v)} defaultValue={pasture.fence_type || ''}>
                  <SelectTrigger id="pe_fence_type" className="rounded-none h-10"><SelectValue placeholder="Selecionar" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Não informado</SelectItem>
                    {FENCE_TYPE_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="pe_fence_condition">Condição da Cerca</Label>
                <Select onValueChange={(v) => setValue('fence_condition', v)} defaultValue={pasture.fence_condition || ''}>
                  <SelectTrigger id="pe_fence_condition" className="rounded-none h-10"><SelectValue placeholder="Selecionar" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Não informado</SelectItem>
                    {FENCE_CONDITION_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground mb-2">Agricultura</legend>
            <div className="flex items-center gap-3 mb-3">
              <Switch id="pe_is_agriculture" checked={isAgriculture || false} onCheckedChange={(v) => setValue('is_agriculture', v)} />
              <Label htmlFor="pe_is_agriculture" className="text-sm cursor-pointer">Pasto é área de agricultura</Label>
            </div>
            {isAgriculture && (
              <div>
                <Label htmlFor="pe_crop_type">Cultura</Label>
                <Select onValueChange={(v) => setValue('crop_type', v)} defaultValue={pasture.crop_type || ''}>
                  <SelectTrigger id="pe_crop_type" className="rounded-none h-10"><SelectValue placeholder="Selecionar cultura" /></SelectTrigger>
                  <SelectContent>
                    {CROP_OPTIONS.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
          </fieldset>

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="rounded-none">Cancelar</Button>
            <Button type="submit" disabled={isSubmitting} className="rounded-none bg-signal text-signal-foreground hover:bg-signal/90">
              Salvar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
