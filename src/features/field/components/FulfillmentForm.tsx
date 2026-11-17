import React from 'react';
import { Minus, Plus, CheckCircle2, RefreshCw, Info, ChevronLeft } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import type { Lot, Pasture, Supplement } from '@/types';

interface FulfillmentFormProps {
  lot: Lot;
  pasture: Pasture | undefined;
  supplement: Supplement | undefined;
  lotTarget: { bags: number; kg: number };
  isSaving: boolean;
  /** Aviso que bloqueia o salvamento (ex.: peso do saco da fazenda não carregou). */
  avisoBloqueio?: string | null;
  // Form state
  cochoQuality: 'good' | 'bad' | null;
  hasReservoir: boolean;
  reservoirBagsBefore: number;
  reservoirBagsAdded: number;
  cochoBagsAdded: number;
  notes: string;
  // Actions
  onCochoQualityChange: (value: 'good' | 'bad' | null) => void;
  onHasReservoirChange: (value: boolean) => void;
  onReservoirBagsBeforeChange: (value: number) => void;
  onReservoirBagsAddedChange: (value: number) => void;
  onCochoBagsAddedChange: (value: number) => void;
  onNotesChange: (value: string) => void;
  onSave: () => void;
  onBack: () => void;
}

const NumberStepper: React.FC<{
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
}> = ({ label, value, onChange, min = 0 }) => (
  <div className="mb-4">
    <Label className="mb-2 block text-[0.7rem] font-bold text-muted-foreground">
      {label}
    </Label>
    <div className="flex items-center gap-3">
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="h-14 w-14 shrink-0 border-border bg-secondary text-xl font-black"
        onClick={() => onChange(Math.max(min, value - 1))}
      >
        <Minus size={20} />
      </Button>
      <input
        type="number"
        value={value}
        onChange={(e) => onChange(parseInt(e.target.value) || 0)}
        min={min}
        className="h-14 flex-1 min-w-0 border border-border bg-secondary text-center text-xl sm:text-2xl font-black text-foreground outline-none focus:border-primary"
      />
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="h-14 w-14 shrink-0 border-border bg-secondary text-xl font-black"
        onClick={() => onChange(value + 1)}
      >
        <Plus size={20} />
      </Button>
    </div>
  </div>
);

export const FulfillmentForm: React.FC<FulfillmentFormProps> = ({
  lot,
  pasture,
  supplement,
  lotTarget,
  isSaving,
  avisoBloqueio,
  cochoQuality,
  hasReservoir,
  reservoirBagsBefore,
  reservoirBagsAdded,
  cochoBagsAdded,
  notes,
  onCochoQualityChange,
  onHasReservoirChange,
  onReservoirBagsBeforeChange,
  onReservoirBagsAddedChange,
  onCochoBagsAddedChange,
  onNotesChange,
  onSave,
  onBack,
}) => {
  const pastureName = pasture?.name || 'Pasto';
  const bagsMatch = cochoBagsAdded === lotTarget.bags;

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <Button
          variant="outline"
          size="icon"
          onClick={onBack}
          className="min-h-11 min-w-11 border-border shrink-0"
        >
          <ChevronLeft size={20} />
        </Button>
        <div className="text-right min-w-0">
          <h1 className="text-xl font-black uppercase tracking-wider truncate">
            {pastureName}
          </h1>
          <p className="text-[0.7rem] font-bold text-muted-foreground truncate">
            {lot.name}
          </p>
          <span className="text-[0.7rem] font-black uppercase tracking-widest text-signal">
            Abastecimento
          </span>
        </div>
      </div>

      {avisoBloqueio && (
        <div
          role="alert"
          className="flex items-start gap-2 border border-destructive/40 bg-destructive/10 p-3 text-xs font-bold text-destructive"
        >
          <Info size={16} className="mt-0.5 shrink-0" />
          <span>{avisoBloqueio}</span>
        </div>
      )}

      {/* Target vs Current */}
      <div className="grid grid-cols-2 gap-3">
        <Card className="border-border bg-card text-center">
          <CardContent className="p-4">
            <span className="text-[0.6rem] font-black uppercase text-muted-foreground">
              Meta Calculada
            </span>
            <p className="text-3xl font-black text-signal">
              {lotTarget.bags}{' '}
              <small className="text-sm font-bold">SC</small>
            </p>
          </CardContent>
        </Card>
        <Card className="border-border bg-card text-center">
          <CardContent className="p-4">
            <span className="text-[0.6rem] font-black uppercase text-muted-foreground">
              No Cocho
            </span>
            <p
              className={`text-3xl font-black ${
                bagsMatch ? 'text-signal' : 'text-destructive'
              }`}
            >
              {cochoBagsAdded}{' '}
              <small className="text-sm font-bold">SC</small>
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Lot Info */}
      <Card className="border-border bg-card">
        <CardContent className="space-y-2 p-4">
          <div className="flex items-center justify-between">
            <span className="text-[0.65rem] font-bold text-muted-foreground">
              SUPLEMENTO
            </span>
            <span className="text-[0.65rem] font-bold">
              {supplement?.name || '---'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[0.65rem] font-bold text-muted-foreground">
              REBANHO
            </span>
            <span className="text-[0.65rem] font-bold">
              {lot.animal_count} CABEÇAS
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Main Form */}
      <Card className="border-border bg-card">
        <CardContent className="space-y-6 p-6">
          {/* Cocho Quality */}
          <div>
            <Label className="mb-3 block text-[0.7rem] font-black uppercase tracking-wider text-signal">
              Qualidade do Cocho
            </Label>
            <RadioGroup
              value={cochoQuality || ''}
              onValueChange={(v) =>
                onCochoQualityChange(v === 'good' || v === 'bad' ? v : null)
              }
              className="grid grid-cols-2 gap-3"
            >
              <div>
                <RadioGroupItem
                  value="good"
                  id="quality-good"
                  className="peer sr-only"
                />
                <Label
                  htmlFor="quality-good"
                  className={`flex cursor-pointer items-center justify-center rounded-none border-2 p-4 font-extrabold uppercase tracking-wider transition-all peer-data-[state=checked]:border-primary peer-data-[state=checked]:bg-primary/10 peer-data-[state=checked]:text-signal ${
                    cochoQuality !== 'good'
                      ? 'border-border text-muted-foreground hover:border-primary/40'
                      : ''
                  }`}
                >
                  BOA
                </Label>
              </div>
              <div>
                <RadioGroupItem
                  value="bad"
                  id="quality-bad"
                  className="peer sr-only"
                />
                <Label
                  htmlFor="quality-bad"
                  className={`flex cursor-pointer items-center justify-center rounded-none border-2 p-4 font-extrabold uppercase tracking-wider transition-all peer-data-[state=checked]:border-destructive peer-data-[state=checked]:bg-destructive/10 peer-data-[state=checked]:text-destructive ${
                    cochoQuality !== 'bad'
                      ? 'border-border text-muted-foreground hover:border-destructive/40'
                      : ''
                  }`}
                >
                  RUIM
                </Label>
              </div>
            </RadioGroup>
          </div>

          {/* Has Reservoir */}
          <div>
            <Label className="mb-3 block text-[0.7rem] font-black uppercase tracking-wider text-signal">
              Tem Reservatório?
            </Label>
            <RadioGroup
              value={hasReservoir ? 'yes' : 'no'}
              onValueChange={(v) => onHasReservoirChange(v === 'yes')}
              className="grid grid-cols-2 gap-3"
            >
              <div>
                <RadioGroupItem
                  value="yes"
                  id="reservoir-yes"
                  className="peer sr-only"
                />
                <Label
                  htmlFor="reservoir-yes"
                  className={`flex cursor-pointer items-center justify-center rounded-none border-2 p-4 font-extrabold uppercase tracking-wider transition-all peer-data-[state=checked]:border-primary peer-data-[state=checked]:bg-primary/10 peer-data-[state=checked]:text-signal ${
                    hasReservoir
                      ? ''
                      : 'border-border text-muted-foreground hover:border-primary/40'
                  }`}
                >
                  SIM
                </Label>
              </div>
              <div>
                <RadioGroupItem
                  value="no"
                  id="reservoir-no"
                  className="peer sr-only"
                />
                <Label
                  htmlFor="reservoir-no"
                  className={`flex cursor-pointer items-center justify-center rounded-none border-2 p-4 font-extrabold uppercase tracking-wider transition-all peer-data-[state=checked]:border-muted-foreground peer-data-[state=checked]:bg-muted peer-data-[state=checked]:text-foreground ${
                    !hasReservoir
                      ? ''
                      : 'border-border text-muted-foreground hover:border-muted-foreground/40'
                  }`}
                >
                  NÃO
                </Label>
              </div>
            </RadioGroup>
          </div>

          {/* Reservoir Fields (Conditional) */}
          {hasReservoir && (
            <div className="rounded-none border border-border bg-secondary p-5">
              <Label className="mb-4 block text-[0.7rem] font-black uppercase tracking-wider">
                Sacos no Reservatório
              </Label>
              <NumberStepper
                label="Antes do Abastecimento"
                value={reservoirBagsBefore}
                onChange={onReservoirBagsBeforeChange}
              />
              <NumberStepper
                label="Colocou no Reservatório"
                value={reservoirBagsAdded}
                onChange={onReservoirBagsAddedChange}
              />
            </div>
          )}

          {/* Cocho Bags Added */}
          <NumberStepper
            label="Quantidade no Cocho (Sacos)"
            value={cochoBagsAdded}
            onChange={onCochoBagsAddedChange}
          />

          {/* Notes */}
          <div>
            <Label className="mb-2 block text-[0.7rem] font-black uppercase tracking-wider text-signal">
              Observação (Opcional)
            </Label>
            <Textarea
              value={notes}
              onChange={(e) => onNotesChange(e.target.value)}
              placeholder="Ex: cocho danificado, animal doente, falta de acesso..."
              maxLength={500}
              rows={3}
              className="min-h-[80px] resize-y border-border bg-secondary font-semibold"
            />
            {notes.length > 0 && (
              <p className="mt-1 text-right text-[0.6rem] font-bold text-muted-foreground">
                {notes.length}/500
              </p>
            )}
          </div>

          {/* Save Button */}
          <Button
            onClick={onSave}
            disabled={isSaving || !!avisoBloqueio}
            className="h-14 w-full bg-primary text-signal-foreground font-black uppercase tracking-wider text-lg hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isSaving ? (
              <>
                <RefreshCw size={24} className="animate-spin" />
                SALVANDO...
              </>
            ) : (
              <>
                <CheckCircle2 size={24} />
                CONCLUIR ABASTECIMENTO
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* GPS Info */}
      <div className="flex items-start gap-3 rounded-none bg-primary/5 p-4 text-sm text-muted-foreground">
        <Info size={16} className="mt-0.5 shrink-0 text-signal" />
        <p>
          <strong className="text-foreground">GPS Auditoria:</strong>{' '}
          Localização capturada automaticamente no salvamento. Certifique-se de
          estar próximo ao cocho.
        </p>
      </div>
    </div>
  );
};
