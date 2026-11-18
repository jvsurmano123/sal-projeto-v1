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
import { Skull } from 'lucide-react';
import type { Lot, DeathCause, DeathInput, Breed } from '@/types';
import { DEATH_CAUSE_LABELS } from '@/types';
import { hojeLocal, ehDiaFuturo } from '@/features/herd/utils/dataLocal';
import { lotesParaEscrita } from '@/entities/lots/provisorio';
import { useVisaoOtimistaLotes } from '@/features/herd/hooks/useVisaoOtimistaLotes';

interface DeathFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  lots: Lot[];
  breeds?: Breed[];
  preselectedLotId?: string;
  onRegister: (input: DeathInput) => Promise<boolean>;
  isSubmitting: boolean;
}

const DEATH_CAUSES: DeathCause[] = ['doenca', 'acidente', 'predador', 'desnutricao', 'velhice', 'outros'];

export const DeathFormModal: React.FC<DeathFormModalProps> = ({
  isOpen,
  onClose,
  lots,
  breeds,
  preselectedLotId,
  onRegister,
  isSubmitting,
}) => {
  const [lotId, setLotId] = useState('');
  const [quantity, setQuantity] = useState<number>(0);
  const [deathDate, setDeathDate] = useState('');
  const [cause, setCause] = useState<DeathCause>('doenca');
  const [causeDetails, setCauseDetails] = useState('');
  const [notes, setNotes] = useState('');
  const [breedId, setBreedId] = useState('');
  const [sex, setSex] = useState('');
  // Uma chave por registro: reaproveitada se o usuário tentar de novo, para a
  // RPC não debitar os animais duas vezes.
  const [idempotencyKey, setIdempotencyKey] = useState('');

  useEffect(() => {
    if (isOpen) {
      setIdempotencyKey(crypto.randomUUID());
      setLotId(preselectedLotId || '');
      setQuantity(0);
      setDeathDate(hojeLocal());
      setCause('doenca');
      setCauseDetails('');
      setNotes('');
      setBreedId('');
      setSex('');
    }
  }, [isOpen, preselectedLotId]);

  // Visão otimista: mortes, nascimentos e transferências ainda na outbox já
  // contam no "disponível" (senão daria para lançar offline a morte de um
  // animal que já morreu ou foi transferido offline).
  // Lote provisório (id local) não pode receber morte: fora do seletor.
  const lotesOtimistas = useVisaoOtimistaLotes(lots);
  const lotesVisiveis = lotesParaEscrita(lotesOtimistas);
  const selectedLot = lotesVisiveis.find(l => l.id === lotId);
  const disponivel = Math.max(0, selectedLot?.animal_count ?? 0);

  const lotBreeds = (selectedLot?.breed_ids || [])
    .map(id => breeds?.find(b => b.id === id))
    .filter((b): b is Breed => !!b);

  const handleSubmit = async () => {
    if (!lotId || quantity <= 0 || !deathDate) return;

    const input: DeathInput = {
      lot_id: lotId,
      quantity,
      death_date: deathDate,
      cause,
      cause_details: cause === 'outros' ? causeDetails : undefined,
      notes: notes || undefined,
      breed_id: breedId && breedId !== 'none' ? breedId : undefined,
      sex: sex && sex !== 'none' ? (sex as 'macho' | 'femea') : undefined,
      idempotency_key: idempotencyKey || undefined,
    };

    const success = await onRegister(input);
    if (success) {
      onClose();
    }
  };

  const isDateInvalid = ehDiaFuturo(deathDate);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-md border-border bg-card">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-none bg-destructive/10 flex items-center justify-center">
              <Skull size={20} className="text-destructive" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold text-foreground">
                Registrar Morte
              </DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground">
                Registre uma baixa de animais no lote.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 mt-2">
          {/* Lote */}
          <div>
            <Label className="text-[0.7rem] font-extrabold uppercase tracking-[0.1em] text-foreground mb-2 block">
              LOTE
            </Label>
            <Select value={lotId} onValueChange={setLotId} disabled={!!preselectedLotId}>
              <SelectTrigger className="w-full rounded-none">
                <SelectValue placeholder="Selecione o lote" />
              </SelectTrigger>
              <SelectContent>
                {lotesVisiveis.map(lot => (
                  <SelectItem key={lot.id} value={lot.id}>
                    {lot.name} ({Math.max(0, lot.animal_count ?? 0)} cab.)
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Raça + Sexo (quando o lote tem raças) */}
          {lotBreeds.length > 0 && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-[0.7rem] font-extrabold uppercase tracking-[0.1em] text-foreground mb-2 block">
                  RAÇA
                </Label>
                <Select value={breedId} onValueChange={setBreedId}>
                  <SelectTrigger className="w-full rounded-none">
                    <SelectValue placeholder="Não informar" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Não informar</SelectItem>
                    {lotBreeds.map(b => (
                      <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-[0.7rem] font-extrabold uppercase tracking-[0.1em] text-foreground mb-2 block">
                  SEXO
                </Label>
                <Select value={sex} onValueChange={setSex}>
                  <SelectTrigger className="w-full rounded-none">
                    <SelectValue placeholder="Não informar" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Não informar</SelectItem>
                    <SelectItem value="macho">Macho</SelectItem>
                    <SelectItem value="femea">Fêmea</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {/* Quantidade */}
          <div>
            <Label className="text-[0.7rem] font-extrabold uppercase tracking-[0.1em] text-foreground mb-2 block">
              QUANTIDADE
            </Label>
            <Input
              type="number"
              min={1}
              max={selectedLot ? disponivel : 9999}
              value={quantity || ''}
              onChange={(e) => setQuantity(Number(e.target.value))}
              placeholder="Número de animais"
              className="rounded-none"
            />
            {selectedLot && quantity > 0 && quantity > disponivel && (
              <p className="text-xs text-destructive mt-1 font-semibold">
                Quantidade excede os {disponivel} animais disponíveis no lote.
              </p>
            )}
          </div>

          {/* Data */}
          <div>
            <Label className="text-[0.7rem] font-extrabold uppercase tracking-[0.1em] text-foreground mb-2 block">
              DATA DA MORTE
            </Label>
            <Input
              type="date"
              value={deathDate}
              onChange={(e) => setDeathDate(e.target.value)}
              className="rounded-none"
            />
            {isDateInvalid && (
              <p className="text-xs text-destructive mt-1 font-semibold">
                A data não pode ser futura.
              </p>
            )}
          </div>

          {/* Causa */}
          <div>
            <Label className="text-[0.7rem] font-extrabold uppercase tracking-[0.1em] text-foreground mb-2 block">
              CAUSA
            </Label>
            <Select value={cause} onValueChange={(v) => setCause(v as DeathCause)}>
              <SelectTrigger className="w-full rounded-none">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DEATH_CAUSES.map(c => (
                  <SelectItem key={c} value={c}>
                    {DEATH_CAUSE_LABELS[c]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Detalhes da causa (se Outros) */}
          {cause === 'outros' && (
            <div>
              <Label className="text-[0.7rem] font-extrabold uppercase tracking-[0.1em] text-foreground mb-2 block">
                DESCREVA A CAUSA
              </Label>
              <Input
                value={causeDetails}
                onChange={(e) => setCauseDetails(e.target.value)}
                placeholder="Descreva a causa da morte"
                className="rounded-none"
              />
            </div>
          )}

          {/* Observações */}
          <div>
            <Label className="text-[0.7rem] font-extrabold uppercase tracking-[0.1em] text-foreground mb-2 block">
              OBSERVAÇÕES
            </Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Observações adicionais (opcional)"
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
              !lotId ||
              quantity <= 0 ||
              !deathDate ||
              isDateInvalid ||
              (selectedLot ? quantity > disponivel : false) ||
              (cause === 'outros' && !causeDetails.trim())
            }
            className="font-bold text-xs rounded-none"
          >
            {isSubmitting ? 'REGISTRANDO...' : 'REGISTRAR MORTE'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
