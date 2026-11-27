import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

interface ConfirmarAcaoProps {
  aberto: boolean;
  onAbertoChange: (aberto: boolean) => void;
  titulo: string;
  descricao: React.ReactNode;
  rotuloConfirmar: string;
  /** Ação destrutiva (apagar): botão em tom de alerta. */
  destrutiva?: boolean;
  /** Se lançar erro, o diálogo fica aberto e mostra a mensagem do erro. */
  onConfirmar: () => Promise<void>;
}

/** Confirmação de ação irreversível (apagar, cancelar) do Plano tático. */
export function ConfirmarAcao({
  aberto,
  onAbertoChange,
  titulo,
  descricao,
  rotuloConfirmar,
  destrutiva = false,
  onConfirmar,
}: ConfirmarAcaoProps) {
  const [executando, setExecutando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (aberto) setErro(null);
  }, [aberto]);

  const confirmar = async (e: React.MouseEvent) => {
    e.preventDefault();
    setExecutando(true);
    setErro(null);
    try {
      await onConfirmar();
      onAbertoChange(false);
    } catch (err) {
      // O diálogo fica aberto com o motivo (ex.: sistema que já tem entradas).
      setErro(err instanceof Error ? err.message : 'Não foi possível concluir.');
    } finally {
      setExecutando(false);
    }
  };

  return (
    <AlertDialog open={aberto} onOpenChange={(v) => !executando && onAbertoChange(v)}>
      <AlertDialogContent className="rounded-none border border-border bg-card">
        <AlertDialogHeader>
          <AlertDialogTitle className="font-display text-lg font-bold text-card-foreground">{titulo}</AlertDialogTitle>
          <AlertDialogDescription className="text-muted-foreground">{descricao}</AlertDialogDescription>
        </AlertDialogHeader>
        {erro && (
          <p role="alert" className="border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {erro}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel className="rounded-none" disabled={executando}>
            Voltar
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={confirmar}
            disabled={executando}
            className={
              destrutiva
                ? 'rounded-none bg-destructive text-destructive-foreground hover:bg-destructive/90'
                : 'rounded-none bg-signal text-signal-foreground hover:bg-signal/90'
            }
          >
            {executando && <Loader2 className="animate-spin" />}
            {rotuloConfirmar}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
