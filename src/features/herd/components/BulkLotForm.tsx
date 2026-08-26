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
      const result = await herdService.createBulk(farmId, validRows);
      toast.success(result.offline
        ? 'Lotes salvos localmente. Serão sincronizados quando houver conexão.'
        : 'Lotes criados em massa!');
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
      <DialogContent className="bg-background border-border text-foreground sm:max-w-4xl rounded-none ;">
        <DialogHeader>
          <DialogTitle className="text-foreground text-xl font-extrabold tracking-tight">
            REGISTRO EM MASSA
          </DialogTitle>
          <DialogDescription className="text-muted-foreground text-sm">
            Cadastre múltiplos lotes simultaneamente
          </DialogDescription>
        </DialogHeader>

        <div className="overflow-x-auto rounded-none border border-border my-6">
          <Table>
            <TableHeader>
              <TableRow className="bg-secondary border-border hover:bg-secondary">
                <TableHead className="text-[0.7rem] font-semibold text-muted-foreground uppercase tracking-[0.06em]">
                  Nome do Lote
                </TableHead>
                <TableHead className="text-[0.7rem] font-semibold text-muted-foreground uppercase tracking-[0.06em] w-[120px]">
                  Qtd Animais
                </TableHead>
                <TableHead className="text-[0.7rem] font-semibold text-muted-foreground uppercase tracking-[0.06em] min-w-[200px]">
                  Pasto
                </TableHead>
                <TableHead className="text-[0.7rem] font-semibold text-muted-foreground uppercase tracking-[0.06em] min-w-[200px]">
                  Suplemento
                </TableHead>
                <TableHead className="w-[50px]" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row, index) => (
                <TableRow key={index} className="border-border hover:bg-accent/50">
                  <TableCell className="p-3">
                    <Input
                      type="text"
                      value={row.name}
                      onChange={(e) => updateRow(index, 'name', e.target.value)}
                      placeholder="Ex: Lote A"
                      className="bg-transparent border-input text-foreground rounded-none h-9 text-sm placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-0"
                    />
                  </TableCell>
                  <TableCell className="p-3">
                    <Input
                      type="number"
                      value={row.animal_count || ''}
                      onChange={(e) => updateRow(index, 'animal_count', parseInt(e.target.value) || 0)}
                      min={0}
                      className="bg-transparent border-input text-foreground rounded-none h-9 text-sm focus-visible:border-ring focus-visible:ring-0"
                    />
                  </TableCell>
                  <TableCell className="p-3">
                    <Select
                      value={row.pasture_id}
                      onValueChange={(val) => updateRow(index, 'pasture_id', val)}
                    >
                      <SelectTrigger className="bg-transparent border-input text-foreground rounded-none h-9 text-sm">
                        <SelectValue placeholder="Pasto..." />
                      </SelectTrigger>
                      <SelectContent className="bg-popover border-border">
                        {pastures.map((p) => (
                          <SelectItem key={p.id} value={p.id} className="text-popover-foreground focus:bg-accent focus:text-accent-foreground">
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
                      <SelectTrigger className="bg-transparent border-input text-foreground rounded-none h-9 text-sm">
                        <SelectValue placeholder="Suplemento..." />
                      </SelectTrigger>
                      <SelectContent className="bg-popover border-border">
                        <SelectItem value="none" className="text-popover-foreground focus:bg-accent focus:text-accent-foreground">
                          Nenhum
                        </SelectItem>
                        {supplements.map((s) => (
                          <SelectItem key={s.id} value={s.id} className="text-popover-foreground focus:bg-accent focus:text-accent-foreground">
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
                      className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                    >
                      <Trash2 size={16} />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <div className="p-4 bg-secondary flex justify-center border-t border-border">
            <Button
              variant="outline"
              onClick={addRow}
              className="w-full border-dashed border-border text-foreground bg-transparent hover:bg-accent hover:text-accent-foreground rounded-none"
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
            className="flex-1 border-border text-foreground bg-transparent hover:bg-accent hover:text-accent-foreground rounded-none"
          >
            CANCELAR
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="flex-[2] bg-primary text-primary-foreground hover:bg-primary/90 rounded-none"
          >
            <Check size={20} className="mr-2" />
            SALVAR TODOS OS LOTES ({validCount})
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
