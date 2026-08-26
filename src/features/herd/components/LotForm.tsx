import React, { useState, useEffect } from 'react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Combobox } from '@/components/ui/combobox';
import { Package, Activity, MapPin, Droplet, Check } from 'lucide-react';
import { herdService } from '../services/herdService';
import type { Lot, Pasture, Supplement, Breed } from '@/types';

interface LotFormProps {
  isOpen: boolean;
  onClose: () => void;
  editingLot: Partial<Lot> | null;
  pastures: Pasture[];
  supplements: Supplement[];
  breeds: Breed[];
  farmId: string;
  onSave: () => Promise<void>;
}

export const LotForm: React.FC<LotFormProps> = ({
  isOpen,
  onClose,
  editingLot,
  pastures,
  supplements,
  breeds,
  farmId,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [animalCount, setAnimalCount] = useState<number>(0);
  const [animalCategory, setAnimalCategory] = useState('');
  const [animalSex, setAnimalSex] = useState<'macho' | 'femea' | ''>('');
  const [averageWeight, setAverageWeight] = useState<number>(0);
  const [pastureId, setPastureId] = useState('');
  const [supplementId, setSupplementId] = useState('');
  const [breedIds, setBreedIds] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (editingLot) {
      setName(editingLot.name || '');
      setAnimalCount(editingLot.animal_count || 0);
      setAnimalCategory(editingLot.animal_category || '');
      setAnimalSex(editingLot.animal_sex || '');
      setAverageWeight(editingLot.average_weight_kg || 0);
      setPastureId(editingLot.pasture_id || '');
      setSupplementId(editingLot.supplement_id || '');
      setBreedIds(editingLot.breed_ids || []);
    } else {
      setName('');
      setAnimalCount(0);
      setPastureId('');
      setSupplementId('');
      setBreedIds([]);
    }
  }, [editingLot, isOpen]);

  const pastureOptions = pastures.map((p) => ({
    value: p.id,
    label: p.name,
  }));

  const toggleBreed = (breedId: string) => {
    setBreedIds((prev) =>
      prev.includes(breedId) ? prev.filter((id) => id !== breedId) : [...prev, breedId]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !farmId) return;

    setIsSubmitting(true);
    try {
      if (editingLot?.id) {
        const result = await herdService.update(farmId, editingLot.id, {
          name, animal_count: animalCount, pasture_id: pastureId, supplement_id: supplementId,
          animal_category: animalCategory || undefined, animal_sex: animalSex || undefined, average_weight_kg: averageWeight || undefined,
          breed_ids: breedIds.length > 0 ? breedIds : undefined,
        });
        toast.success(result.offline
          ? 'Lote salvo localmente. Será sincronizado quando houver conexão.'
          : 'Lote atualizado.');
      } else {
        const result = await herdService.create(farmId, {
          name, animal_count: animalCount, pasture_id: pastureId, supplement_id: supplementId,
          animal_category: animalCategory || undefined, animal_sex: animalSex || undefined, average_weight_kg: averageWeight || undefined,
          breed_ids: breedIds.length > 0 ? breedIds : undefined,
        });
        toast.success(result.offline
          ? 'Lote salvo localmente. Será sincronizado quando houver conexão.'
          : 'Lote criado com sucesso!');
      }
      await onSave();
      onClose();
    } catch (error: any) {
      toast.error('Erro ao salvar lote: ' + error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-background border-border text-foreground sm:max-w-lg rounded-none ;">
        <DialogHeader>
          <DialogTitle className="text-foreground text-xl font-extrabold tracking-tight">
            {editingLot?.id ? 'AJUSTAR LOTE' : 'NOVO LOTE'}
          </DialogTitle>
          <DialogDescription className="text-muted-foreground text-sm">
            {editingLot?.id
              ? 'Atualize as métricas do rebanho'
              : 'Cadastre um novo agrupamento de animais'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6 mt-4">
          {/* Nome do Lote */}
          <div className="space-y-2">
            <Label className="text-[0.7rem] font-semibold text-card-foreground uppercase tracking-[0.06em] flex items-center gap-2">
              <Package size={14} className="text-signal" />
              IDENTIFICAÇÃO DO LOTE
            </Label>
            <Input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Lote 01 - Novilhas"
              required
              className="bg-transparent border-input text-foreground rounded-none h-10 text-sm focus-visible:border-ring focus-visible:ring-0 placeholder:text-muted-foreground"
            />
          </div>

          {/* Quantidade + Pasto */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-[0.7rem] font-semibold text-card-foreground uppercase tracking-[0.06em] flex items-center gap-2">
                <Activity size={14} className="text-signal" />
                QUANTIDADE
              </Label>
              <Input
                type="number"
                value={animalCount || ''}
                onChange={(e) => setAnimalCount(parseInt(e.target.value) || 0)}
                required
                min={0}
                className="bg-transparent border-input text-foreground rounded-none h-10 text-sm focus-visible:border-ring focus-visible:ring-0"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-[0.7rem] font-semibold text-card-foreground uppercase tracking-[0.06em] flex items-center gap-2">
                <MapPin size={14} className="text-signal" />
                LOCALIZAÇÃO
              </Label>
              <Combobox
                options={pastureOptions}
                value={pastureId}
                onChange={setPastureId}
                placeholder="Selecionar Pasto..."
                searchPlaceholder="Buscar pasto..."
                emptyText="Nenhum pasto encontrado."
              />
            </div>
          </div>

          {/* Animal Category, Sex, Weight */}
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label className="text-[0.65rem] font-semibold uppercase tracking-wide">Categoria</Label>
              <select value={animalCategory} onChange={(e) => setAnimalCategory(e.target.value)}
                className="w-full h-10 bg-transparent border border-border px-2.5 text-sm text-foreground focus:border-ring outline-none">
                <option value="">—</option>
                <option value="vaca">Vaca</option>
                <option value="novilha">Novilha</option>
                <option value="garrote">Garrote</option>
                <option value="touro">Touro</option>
                <option value="bezerro">Bezerro(a)</option>
                <option value="boi_magro">Boi Magro</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[0.65rem] font-semibold uppercase tracking-wide">Sexo</Label>
              <select value={animalSex} onChange={(e) => setAnimalSex(e.target.value as any)}
                className="w-full h-10 bg-transparent border border-border px-2.5 text-sm text-foreground focus:border-ring outline-none">
                <option value="">—</option>
                <option value="macho">Macho</option>
                <option value="femea">Fêmea</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[0.65rem] font-semibold uppercase tracking-wide">Peso Méd. (kg)</Label>
              <Input type="number" value={averageWeight || ''} onChange={(e) => setAverageWeight(parseInt(e.target.value) || 0)} min={0} className="h-10 text-sm" />
            </div>
          </div>

          {/* Suplemento */}
          <div className="space-y-2">
            <Label className="text-[0.7rem] font-semibold text-card-foreground uppercase tracking-[0.06em] flex items-center gap-2">
              <Droplet size={14} className="text-signal" />
              SUPLEMENTO / NUTRIÇÃO
            </Label>
            <Select value={supplementId} onValueChange={setSupplementId}>
              <SelectTrigger className="bg-transparent border-border text-foreground rounded-none h-10 text-sm">
                <SelectValue placeholder="Selecione o Suplemento..." />
              </SelectTrigger>
              <SelectContent className="bg-popover border-border">
                <SelectItem value="none" className="text-popover-foreground focus:bg-accent focus:text-accent-foreground">
                  Nenhum suplemento
                </SelectItem>
                {supplements.map((s) => (
                  <SelectItem key={s.id} value={s.id} className="text-popover-foreground focus:bg-accent focus:text-accent-foreground">
                    {s.name} ({s.consumption_g_day}g/dia)
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

          {/* Raças */}
          <div className="space-y-2">
            <Label className="text-[0.7rem] font-semibold text-card-foreground uppercase tracking-[0.06em] flex items-center gap-2">
              <Activity size={14} className="text-signal" />
              RAÇAS
            </Label>
            <div className="flex flex-wrap gap-2">
              {breeds.map((breed) => (
                <button
                  key={breed.id}
                  type="button"
                  onClick={() => toggleBreed(breed.id)}
                  className={`px-3 py-1.5 text-sm font-medium rounded-[3px] border transition-colors ${
                    breedIds.includes(breed.id)
                      ? 'bg-signal text-primary-foreground border-signal'
                      : 'bg-transparent text-foreground border-border hover:bg-secondary'
                  }`}
                >
                  {breed.name}
                </button>
              ))}
              {breeds.length === 0 && (
                <p className="text-sm text-muted-foreground">Nenhuma raça cadastrada.</p>
              )}
            </div>
          </div>
          </div>

          {/* Submit */}
          <Button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-primary text-primary-foreground hover:bg-primary/90 rounded-none h-12 text-[0.875rem] font-medium tracking-tight"
          >
            <Check size={20} className="mr-2" />
            {editingLot?.id ? 'ATUALIZAR DADOS' : 'CONFIRMAR E CRIAR LOTE'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
};
