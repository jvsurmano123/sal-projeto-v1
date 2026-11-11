import React, { useState } from 'react';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

interface LoteParaExcluir {
  id: string;
  name: string;
  animal_count?: number | null;
}

interface DeleteLotDialogProps {
  lot: LoteParaExcluir | null;
  isSubmitting: boolean;
  onCancel: () => void;
  onConfirm: (motivo: string) => void;
}

/**
 * Confirmação de exclusão de lote. Quem decide entre apagar e arquivar é o
 * banco (excluir_lote): lote com histórico é arquivado, sem histórico é apagado.
 */
export const DeleteLotDialog: React.FC<DeleteLotDialogProps> = ({ lot, isSubmitting, onCancel, onConfirm }) => (
  <AlertDialog open={!!lot} onOpenChange={(open) => { if (!open && !isSubmitting) onCancel(); }}>
    <AlertDialogContent className="bg-card border border-border rounded-none">
      {/* key: o motivo digitado zera ao trocar de lote */}
      {lot && (
        <ConteudoExclusao
          key={lot.id}
          lot={lot}
          isSubmitting={isSubmitting}
          onCancel={onCancel}
          onConfirm={onConfirm}
        />
      )}
    </AlertDialogContent>
  </AlertDialog>
);

interface ConteudoExclusaoProps extends Omit<DeleteLotDialogProps, 'lot'> {
  lot: LoteParaExcluir;
}

const ConteudoExclusao: React.FC<ConteudoExclusaoProps> = ({ lot, isSubmitting, onCancel, onConfirm }) => {
  const [motivo, setMotivo] = useState('');
  const animais = lot.animal_count || 0;

  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle className="text-card-foreground text-lg font-bold">
          Excluir o lote {lot.name}?
        </AlertDialogTitle>
        <AlertDialogDescription className="text-muted-foreground">
          Se o lote já tiver histórico (distribuições de sal, mortes ou nascimentos), ele será
          arquivado: sai das listas, mas o histórico continua nos relatórios e um administrador
          pode desarquivá-lo. Lote sem nenhum histórico é apagado.
        </AlertDialogDescription>
      </AlertDialogHeader>

      {animais > 0 && (
        <p className="text-sm text-destructive">
          Este lote ainda tem {animais} {animais === 1 ? 'animal' : 'animais'}. Se ele tiver
          histórico, a exclusão será recusada: transfira os animais ou registre a saída antes.
        </p>
      )}

      <div className="space-y-2">
        <Label htmlFor="motivo-exclusao-lote" className="text-sm font-medium text-card-foreground">
          Motivo (opcional)
        </Label>
        <Textarea
          id="motivo-exclusao-lote"
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          placeholder="Ex.: vendido, abatido, juntado a outro lote"
          maxLength={200}
          className="rounded-none border-border"
          disabled={isSubmitting}
        />
      </div>

      <AlertDialogFooter>
        <Button
          variant="outline"
          onClick={onCancel}
          disabled={isSubmitting}
          className="bg-transparent border-border text-card-foreground rounded-none hover:bg-secondary"
        >
          Cancelar
        </Button>
        <Button
          onClick={() => onConfirm(motivo)}
          disabled={isSubmitting}
          className="bg-destructive text-primary-foreground rounded-none hover:bg-destructive/90"
        >
          {isSubmitting ? 'Excluindo...' : 'Excluir lote'}
        </Button>
      </AlertDialogFooter>
    </>
  );
};
