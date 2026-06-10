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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Plus, Trash2, Check } from 'lucide-react';
import { herdService } from '../services/herdService';
import type { Pasture, Supplement } from '@/types';

interface BulkLotRow {
  name: string;
  animal_count: number;
  pasture_id: string;
  supplement_id: string;
}

interface BulkLotFormProps {
  isOpen: boolean;
  onClose: () => void;
  pastures: Pasture[];
  supplements: Supplement[];
  farmId: string;
  onSave: () => Promise<void>;
}

const emptyRow = (): BulkLotRow => ({
  name: '',
  animal_count: 0,
  pasture_id: '',
  supplement_id: '',
});

export const BulkLotForm: React.FC<BulkLotFormProps> = ({
  isOpen,
  onClose,
  pastures,
  supplements,
  farmId,
  onSave,
}) => {
  const [rows, setRows] = useState<BulkLotRow[]>([emptyRow()]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setRows([emptyRow()]);
    }
  }, [isOpen]);

  const updateRow = (index: number, field: keyof BulkLotRow, value: string | number) => {
    setRows((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const removeRow = (index: number) => {
    if (rows.length === 1) return;
    setRows((prev) => prev.filter((_, i) => i !== index));
  };

  const addRow = () => {
    setRows((prev) => [...prev, emptyRow()]);
  };

  const handleSubmit = async () => {
    const validRows = rows.filter(
      (r) => r.name && r.pasture_id && r.animal_count > 0
    );

    if (validRows.length === 0) {
      toast.info('Preencha os dados básicos (Nome, Pasto e Qtd) de pelo menos um lote.');
      return;
    }

    setIsSubmitting(true);
    try {
      await herdService.createBulk(farmId, validRows);
      toast.success('Lotes criados em massa!');
      await onSave();
      onClose();
    } catch (error: any) {
      toast.error('Erro ao salvar lotes: ' + error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const validCount = rows.filter((r) => r.name && r.pasture_id && r.animal_count > 0).length;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-[#13110e] border-[#ffffff29] text-[#fafafa] sm:max-w-4xl rounded-[24px] shadow-[inset_0_1px_#ffffff0f,0_40px_80px_-24px_#000000b3]">
        <DialogHeader>
          <DialogTitle className="text-[#fafafa] text-xl font-extrabold tracking-tight">
            REGISTRO EM MASSA
          </DialogTitle>
          <DialogDescription className="text-[#9a9994] text-sm">
            Cadastre múltiplos lotes simultaneamente
          </DialogDescription>
        </DialogHeader>

        <div className="overflow-x-auto rounded-[16px] border border-[#ffffff29] my-6">
          <Table>
            <TableHeader>
              <TableRow className="bg-[#080706] border-[#ffffff29] hover:bg-[#080706]">
                <TableHead className="text-[0.7rem] font-semibold text-[#9a9994] uppercase tracking-[0.06em]">
                  Nome do Lote
                </TableHead>
                <TableHead className="text-[0.7rem] font-semibold text-[#9a9994] uppercase tracking-[0.06em] w-[120px]">
                  Qtd Animais
                </TableHead>
                <TableHead className="text-[0.7rem] font-semibold text-[#9a9994] uppercase tracking-[0.06em] min-w-[200px]">
                  Pasto
                </TableHead>
                <TableHead className="text-[0.7rem] font-semibold text-[#9a9994] uppercase tracking-[0.06em] min-w-[200px]">
                  Suplemento
                </TableHead>
                <TableHead className="w-[50px]" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row, index) => (
                <TableRow key={index} className="border-[#ffffff29] hover:bg-[#1c1a16]/50">
                  <TableCell className="p-3">
                    <Input
                      type="text"
                      value={row.name}
                      onChange={(e) => updateRow(index, 'name', e.target.value)}
                      placeholder="Ex: Lote A"
                      className="bg-transparent border-[#ffffff14] text-[#fafafa] rounded-none h-9 text-sm placeholder:text-[#9a9994] focus-visible:border-[#c1e64d] focus-visible:ring-0"
                    />
                  </TableCell>
                  <TableCell className="p-3">
                    <Input
                      type="number"
                      value={row.animal_count || ''}
                      onChange={(e) => updateRow(index, 'animal_count', parseInt(e.target.value) || 0)}
                      min={0}
                      className="bg-transparent border-[#ffffff14] text-[#fafafa] rounded-none h-9 text-sm focus-visible:border-[#c1e64d] focus-visible:ring-0"
                    />
                  </TableCell>
                  <TableCell className="p-3">
                    <Select
                      value={row.pasture_id}
                      onValueChange={(val) => updateRow(index, 'pasture_id', val)}
                    >
                      <SelectTrigger className="bg-transparent border-[#ffffff14] text-[#fafafa] rounded-none h-9 text-sm">
                        <SelectValue placeholder="Pasto..." />
                      </SelectTrigger>
                      <SelectContent className="bg-[#13110e] border-[#ffffff29]">
                        {pastures.map((p) => (
                          <SelectItem key={p.id} value={p.id} className="text-[#fafafa] focus:bg-[#1c1a16] focus:text-[#c9e265]">
                            {p.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell className="p-3">
                    <Select
                      value={row.supplement_id}
                      onValueChange={(val) => updateRow(index, 'supplement_id', val)}
                    >
                      <SelectTrigger className="bg-transparent border-[#ffffff14] text-[#fafafa] rounded-none h-9 text-sm">
                        <SelectValue placeholder="Suplemento..." />
                      </SelectTrigger>
                      <SelectContent className="bg-[#13110e] border-[#ffffff29]">
                        <SelectItem value="none" className="text-[#fafafa] focus:bg-[#1c1a16] focus:text-[#c9e265]">
                          Nenhum
                        </SelectItem>
                        {supplements.map((s) => (
                          <SelectItem key={s.id} value={s.id} className="text-[#fafafa] focus:bg-[#1c1a16] focus:text-[#c9e265]">
                            {s.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell className="p-3 text-center">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => removeRow(index)}
                      disabled={rows.length === 1}
                      className="h-8 w-8 text-[#f9423d] hover:text-[#f9423d] hover:bg-[#f9423d]/10"
                    >
                      <Trash2 size={16} />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <div className="p-4 bg-[#080706] flex justify-center border-t border-[#ffffff29]">
            <Button
              variant="outline"
              onClick={addRow}
              className="w-full border-dashed border-[#ffffff29] text-[#fafafa] bg-transparent hover:bg-[#1c1a16] hover:text-[#fafafa] rounded-full"
            >
              <Plus size={16} className="mr-2" />
              ADICIONAR MAIS UMA LINHA
            </Button>
          </div>
        </div>

        <div className="flex gap-4">
          <Button
            variant="outline"
            onClick={onClose}
            className="flex-1 border-[#ffffff29] text-[#fafafa] bg-transparent hover:bg-[#1c1a16] hover:text-[#fafafa] rounded-full"
          >
            CANCELAR
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="flex-[2] bg-[#18181a] text-[#fafafa] hover:bg-[#18181a]/80 rounded-full"
          >
            <Check size={20} className="mr-2" />
            SALVAR TODOS OS LOTES ({validCount})
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
