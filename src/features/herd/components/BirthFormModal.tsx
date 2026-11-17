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
import { CowIcon } from '@/components/icons/CowIcon';
import { Plus, Trash2 } from 'lucide-react';
import { hojeLocal, ehDiaFuturo } from '../utils/dataLocal';
import type { BirthInput, BirthDetailInput, Breed } from '@/types';

interface BirthFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (input: BirthInput) => Promise<void>;
  pastures: { id: string; name: string }[];
  breeds: Breed[];
  isSubmitting: boolean;
}

interface DetailRow {
  key: string;
  breed_id: string;
  sex: 'macho' | 'femea';
  quantity: number;
}

let rowCounter = 0;
const newRow = (): DetailRow => ({
  key: String(++rowCounter),
  breed_id: '',
  sex: 'macho',
  quantity: 0,
});

export const BirthFormModal: React.FC<BirthFormModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  pastures,
  breeds,
  isSubmitting,
}) => {
  const [birthDate, setBirthDate] = useState('');
  const [pastureId, setPastureId] = useState('');
  const [notes, setNotes] = useState('');
  const [details, setDetails] = useState<DetailRow[]>([newRow()]);
  // Uma chave por registro: se o envio falhar e o usuário tentar de novo, a
  // RPC reconhece a mesma chave e não soma os bezerros duas vezes.
  const [idempotencyKey, setIdempotencyKey] = useState('');

  useEffect(() => {
    if (isOpen) {
      setIdempotencyKey(crypto.randomUUID());
      setBirthDate(hojeLocal());
      setPastureId('');
      setNotes('');
      setDetails([newRow()]);
    }
  }, [isOpen]);

  const updateDetail = (index: number, field: keyof DetailRow, value: string | number) => {
    setDetails((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const removeDetail = (index: number) => {
    if (details.length === 1) return;
    setDetails((prev) => prev.filter((_, i) => i !== index));
  };

  const addDetail = () => {
    setDetails((prev) => [...prev, newRow()]);
  };

  const totalQuantity = details.reduce((sum, d) => sum + (d.quantity || 0), 0);
  const isValid = birthDate && pastureId && details.length > 0 &&
    details.every(d => d.breed_id && d.quantity > 0) &&
    !ehDiaFuturo(birthDate);

  const handleSubmit = async () => {
    if (!isValid) return;

    const detailInputs: BirthDetailInput[] = details.map(d => ({
      breed_id: d.breed_id,
      sex: d.sex,
      quantity: d.quantity,
    }));

    const input: BirthInput = {
      birth_date: birthDate,
      pasture_id: pastureId,
      details: detailInputs,
      notes: notes || undefined,
      idempotency_key: idempotencyKey || undefined,
    };

    try {
      await onSubmit(input);
      onClose();
    } catch {
      // erro já exibido via toast no hook (mantém o modal aberto)
    }
  };

  const isDateInvalid = ehDiaFuturo(birthDate);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-lg border-border bg-card">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-none bg-signal/10 flex items-center justify-center">
              <CowIcon size={20} className="text-signal" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold text-foreground">
                Registrar Nascimento
              </DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground">
                Registre nascimentos com detalhamento por raça e sexo.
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

          {/* Pasto */}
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

          {/* Detalhes: Raça + Sexo + Quantidade */}
          <div>
            <Label className="text-[0.7rem] font-extrabold uppercase tracking-[0.1em] text-foreground mb-2 block">
              DETALHAMENTO RAÇA + SEXO
            </Label>

            <div className="space-y-2">
              {details.map((row, index) => (
                <div key={row.key} className="flex items-center gap-2">
                  <Select
                    value={row.breed_id}
                    onValueChange={(v) => updateDetail(index, 'breed_id', v)}
                  >
                    <SelectTrigger className="flex-1 rounded-none h-9 text-sm">
                      <SelectValue placeholder="Raça" />
                    </SelectTrigger>
                    <SelectContent>
                      {breeds.map(b => (
                        <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Select
                    value={row.sex}
                    onValueChange={(v) => updateDetail(index, 'sex', v as 'macho' | 'femea')}
                  >
                    <SelectTrigger className="w-[110px] rounded-none h-9 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="macho">Macho</SelectItem>
                      <SelectItem value="femea">Fêmea</SelectItem>
                    </SelectContent>
                  </Select>

                  <Input
                    type="number"
                    min={1}
                    value={row.quantity || ''}
                    onChange={(e) => updateDetail(index, 'quantity', Number(e.target.value))}
                    placeholder="Qtd"
                    className="w-[70px] rounded-none h-9 text-sm text-center"
                  />

                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => removeDetail(index)}
                    disabled={details.length === 1}
                    className="h-9 w-9 text-destructive shrink-0"
                  >
                    <Trash2 size={14} />
                  </Button>
                </div>
              ))}
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={addDetail}
              className="mt-2 w-full border-dashed border-border text-foreground rounded-none font-bold text-xs"
            >
              <Plus size={14} className="mr-1" />
              ADICIONAR RAÇA
            </Button>

            {totalQuantity > 0 && (
              <p className="text-sm font-bold text-signal mt-2">
                Total: {totalQuantity} {totalQuantity === 1 ? 'bezerro' : 'bezerros'}
              </p>
            )}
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
            disabled={isSubmitting || !isValid}
            className="font-bold text-xs rounded-none"
          >
            {isSubmitting ? 'REGISTRANDO...' : 'REGISTRAR NASCIMENTO'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
