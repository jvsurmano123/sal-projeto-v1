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
import type { Lot, Pasture, Supplement } from '@/types';

interface LotFormProps {
  isOpen: boolean;
  onClose: () => void;
  editingLot: Partial<Lot> | null;
  pastures: Pasture[];
  supplements: Supplement[];
  farmId: string;
  onSave: () => Promise<void>;
}

export const LotForm: React.FC<LotFormProps> = ({
  isOpen,
  onClose,
  editingLot,
  pastures,
  supplements,
  farmId,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [animalCount, setAnimalCount] = useState<number>(0);
  const [pastureId, setPastureId] = useState('');
  const [supplementId, setSupplementId] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (editingLot) {
      setName(editingLot.name || '');
      setAnimalCount(editingLot.animal_count || 0);
      setPastureId(editingLot.pasture_id || '');
      setSupplementId(editingLot.supplement_id || '');
    } else {
      setName('');
      setAnimalCount(0);
      setPastureId('');
      setSupplementId('');
    }
  }, [editingLot, isOpen]);

  const pastureOptions = pastures.map((p) => ({
    value: p.id,
    label: p.name,
  }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !farmId) return;

    setIsSubmitting(true);
    try {
      if (editingLot?.id) {
        await herdService.update(editingLot.id, {
          name,
          animal_count: animalCount,
          pasture_id: pastureId,
          supplement_id: supplementId,
        });
        toast.success('Lote atualizado.');
      } else {
        await herdService.create(farmId, {
          name,
          animal_count: animalCount,
          pasture_id: pastureId,
          supplement_id: supplementId,
        });
        toast.success('Lote criado com sucesso!');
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
      <DialogContent className="bg-[#13110e] border-[#ffffff29] text-[#fafafa] sm:max-w-lg rounded-[24px] shadow-[inset_0_1px_#ffffff0f,0_40px_80px_-24px_#000000b3]">
        <DialogHeader>
          <DialogTitle className="text-[#fafafa] text-xl font-extrabold tracking-tight">
            {editingLot?.id ? 'AJUSTAR LOTE' : 'NOVO LOTE'}
          </DialogTitle>
          <DialogDescription className="text-[#9a9994] text-sm">
            {editingLot?.id
              ? 'Atualize as métricas do rebanho'
              : 'Cadastre um novo agrupamento de animais'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6 mt-4">
          {/* Nome do Lote */}
          <div className="space-y-2">
            <Label className="text-[0.7rem] font-semibold text-[#c8c7c2] uppercase tracking-[0.06em] flex items-center gap-2">
              <Package size={14} className="text-[#c9e265]" />
              IDENTIFICAÇÃO DO LOTE
            </Label>
            <Input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Lote 01 - Novilhas"
              required
              className="bg-transparent border-[#ffffff14] text-[#fafafa] rounded-none h-10 text-sm focus-visible:border-[#c1e64d] focus-visible:ring-0 placeholder:text-[#9a9994]"
            />
          </div>

          {/* Quantidade + Pasto */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-[0.7rem] font-semibold text-[#c8c7c2] uppercase tracking-[0.06em] flex items-center gap-2">
                <Activity size={14} className="text-[#c9e265]" />
                QUANTIDADE
              </Label>
              <Input
                type="number"
                value={animalCount || ''}
                onChange={(e) => setAnimalCount(parseInt(e.target.value) || 0)}
                required
                min={0}
                className="bg-transparent border-[#ffffff14] text-[#fafafa] rounded-none h-10 text-sm focus-visible:border-[#c1e64d] focus-visible:ring-0"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-[0.7rem] font-semibold text-[#c8c7c2] uppercase tracking-[0.06em] flex items-center gap-2">
                <MapPin size={14} className="text-[#c9e265]" />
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

          {/* Suplemento */}
          <div className="space-y-2">
            <Label className="text-[0.7rem] font-semibold text-[#c8c7c2] uppercase tracking-[0.06em] flex items-center gap-2">
              <Droplet size={14} className="text-[#c9e265]" />
              SUPLEMENTO / NUTRIÇÃO
            </Label>
            <Select value={supplementId} onValueChange={setSupplementId}>
              <SelectTrigger className="bg-transparent border-[#ffffff29] text-[#fafafa] rounded-none h-10 text-sm">
                <SelectValue placeholder="Selecione o Suplemento..." />
              </SelectTrigger>
              <SelectContent className="bg-[#13110e] border-[#ffffff29]">
                <SelectItem value="none" className="text-[#fafafa] focus:bg-[#1c1a16] focus:text-[#c9e265]">
                  Nenhum suplemento
                </SelectItem>
                {supplements.map((s) => (
                  <SelectItem key={s.id} value={s.id} className="text-[#fafafa] focus:bg-[#1c1a16] focus:text-[#c9e265]">
                    {s.name} ({s.consumption_g_day}g/dia)
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Submit */}
          <Button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-[#18181a] text-[#fafafa] hover:bg-[#18181a]/80 rounded-full h-12 text-[0.875rem] font-medium tracking-tight"
          >
            <Check size={20} className="mr-2" />
            {editingLot?.id ? 'ATUALIZAR DADOS' : 'CONFIRMAR E CRIAR LOTE'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
};
