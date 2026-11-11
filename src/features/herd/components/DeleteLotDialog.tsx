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
import { Checkbox } from '@/components/ui/checkbox';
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
  /** Admin ou capataz: quem pode zerar os animais de um lote (o banco confere de novo). */
  podeZerarAnimais?: boolean;
  onCancel: () => void;
  /** `zerarAnimais` só vem true quando o lote tem animais e o usuário confirmou zerar. */
  onConfirm: (motivo: string, zerarAnimais: boolean) => void;
}

/**
 * Confirmação de exclusão de lote. Quem decide entre apagar e arquivar é o
 * banco (excluir_lote): lote com histórico ou com animais é arquivado; sem
 * animais e sem histórico é apagado. Lote com animais só é arquivado com a
 * quantidade zerada, depois da confirmação explícita aqui.
 */
export const DeleteLotDialog: React.FC<DeleteLotDialogProps> = ({
  lot,
  isSubmitting,
  podeZerarAnimais = true,
  onCancel,
  onConfirm,
}) => (
  <AlertDialog open={!!lot} onOpenChange={(open) => { if (!open && !isSubmitting) onCancel(); }}>
    <AlertDialogContent className="bg-card border border-border rounded-none">
      {/* key: motivo e confirmação zeram ao trocar de lote */}
      {lot && (
        <ConteudoExclusao
          key={lot.id}
          lot={lot}
          isSubmitting={isSubmitting}
          podeZerarAnimais={podeZerarAnimais}
          onCancel={onCancel}
          onConfirm={onConfirm}
        />
      )}
    </AlertDialogContent>
  </AlertDialog>
);

interface ConteudoExclusaoProps extends Omit<DeleteLotDialogProps, 'lot' | 'podeZerarAnimais'> {
  lot: LoteParaExcluir;
  podeZerarAnimais: boolean;
}

const ConteudoExclusao: React.FC<ConteudoExclusaoProps> = ({
  lot,
  isSubmitting,
  podeZerarAnimais,
  onCancel,
  onConfirm,
}) => {
  const [motivo, setMotivo] = useState('');
  const [confirmouZerar, setConfirmouZerar] = useState(false);
  const animais = Math.max(0, lot.animal_count || 0);
  const temAnimais = animais > 0;
  const rotulo = animais === 1 ? 'animal' : 'animais';
  const aguardandoConfirmacao = temAnimais && (!podeZerarAnimais || !confirmouZerar);

  let textoBotao = temAnimais ? 'Zerar e arquivar' : 'Excluir lote';
  if (isSubmitting) textoBotao = temAnimais ? 'Arquivando...' : 'Excluindo...';

  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle className="text-card-foreground text-lg font-bold">
          Excluir o lote {lot.name}?
        </AlertDialogTitle>
        <AlertDialogDescription className="text-muted-foreground">
          Lote com histórico (distribuições de sal, mortes ou nascimentos) ou com animais é
          arquivado: sai das listas, mas o histórico continua nos relatórios e um administrador
          pode desarquivá-lo. Lote sem animais e sem histórico é apagado.
        </AlertDialogDescription>
      </AlertDialogHeader>

      {temAnimais && (
        <div className="space-y-3 border border-destructive/40 bg-destructive/5 p-3">
          <p className="text-sm text-destructive">
            Este lote ainda tem {animais} {rotulo}. Para arquivá-lo, a quantidade será zerada
            ({animais} → 0). O número fica guardado no lote arquivado e volta se ele for
            desarquivado.
          </p>
          {podeZerarAnimais ? (
            <div className="flex items-start gap-2">
              <Checkbox
                id="confirmar-zerar-animais"
                checked={confirmouZerar}
                onCheckedChange={(valor) => setConfirmouZerar(valor === true)}
                disabled={isSubmitting}
                className="mt-0.5"
              />
              <Label
                htmlFor="confirmar-zerar-animais"
                className="text-sm font-medium leading-snug text-card-foreground"
              >
                Zerar a quantidade ({animais} {rotulo}) e arquivar o lote
              </Label>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Só administrador ou capataz do retiro pode zerar os animais de um lote.
            </p>
          )}
        </div>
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
          onClick={() => onConfirm(motivo, temAnimais && confirmouZerar)}
          disabled={isSubmitting || aguardandoConfirmacao}
          className="bg-destructive text-primary-foreground rounded-none hover:bg-destructive/90"
        >
          {textoBotao}
        </Button>
      </AlertDialogFooter>
    </>
  );
};
