import React, { useState, useEffect } from 'react';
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
import { Textarea } from '@/components/ui/textarea';
import { CalfIcon } from '@/components/icons/CalfIcon';
import type { BirthInput } from '@/types';

interface BirthFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (input: BirthInput) => Promise<void>;
  pastures: { id: string; name: string }[];
  isSubmitting: boolean;
}

export const BirthFormModal: React.FC<BirthFormModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  pastures,
  isSubmitting,
}) => {
  const [birthDate, setBirthDate] = useState('');
  const [quantity, setQuantity] = useState<number>(0);
  const [pastureId, setPastureId] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (isOpen) {
      setBirthDate(new Date().toISOString().split('T')[0]);
      setQuantity(0);
      setPastureId('');
      setNotes('');
    }
  }, [isOpen]);

  const handleSubmit = async () => {
    if (quantity <= 0 || !birthDate || !pastureId) return;

    const input: BirthInput = {
      birth_date: birthDate,
      quantity,
      pasture_id: pastureId,
      notes: notes || undefined,
    };

    await onSubmit(input);
    onClose();
  };

  const isDateInvalid = birthDate ? new Date(birthDate) > new Date() : false;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-md border-border bg-card">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-none bg-signal/10 flex items-center justify-center">
              <CalfIcon size={20} className="text-signal" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold text-foreground">
                Registrar Nascimento
              </DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground">
                Registre um nascimento de bezerros na fazenda.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 mt-2">
          {/* Data do nascimento */}
          <div>
            <Label className="text-[0.7rem] font-extrabold uppercase tracking-[0.1em] text-foreground mb-2 block">
              DATA DO NASCIMENTO
            </Label>
            <Input
              type="date"
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              className="rounded-none"
            />
            {isDateInvalid && (
              <p className="text-xs text-destructive mt-1 font-semibold">
                A data não pode ser futura.
              </p>
            )}
          </div>

          {/* Quantidade de bezerros */}
          <div>
            <Label className="text-[0.7rem] font-extrabold uppercase tracking-[0.1em] text-foreground mb-2 block">
              QUANTIDADE DE BEZERROS
            </Label>
            <Input
              type="number"
              min={1}
              value={quantity || ''}
              onChange={(e) => setQuantity(Number(e.target.value))}
              placeholder="Número de bezerros nascidos"
              className="rounded-none"
            />
          </div>

          {/* Pasto (obrigatório) */}
          <div>
            <Label className="text-[0.7rem] font-extrabold uppercase tracking-[0.1em] text-foreground mb-2 block">
              PASTO
            </Label>
            <Select value={pastureId} onValueChange={setPastureId}>
              <SelectTrigger className="w-full rounded-none">
                <SelectValue placeholder="Selecione o pasto do nascimento" />
              </SelectTrigger>
              <SelectContent>
                {pastures.map(pasture => (
                  <SelectItem key={pasture.id} value={pasture.id}>
                    {pasture.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Observações */}
          <div>
            <Label className="text-[0.7rem] font-extrabold uppercase tracking-[0.1em] text-foreground mb-2 block">
              OBSERVAÇÕES (OPCIONAL)
            </Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Observações adicionais"
              className="rounded-none min-h-[80px]"
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 mt-4 pt-4 border-t border-border">
          <Button
            variant="outline"
            onClick={onClose}
            disabled={isSubmitting}
            className="font-bold text-xs rounded-none"
          >
            CANCELAR
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={
              isSubmitting ||
              quantity <= 0 ||
              !birthDate ||
              isDateInvalid
            }
            className="font-bold text-xs rounded-none"
          >
            {isSubmitting ? 'REGISTRANDO...' : 'REGISTRAR NASCIMENTO'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
