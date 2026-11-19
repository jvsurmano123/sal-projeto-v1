import { useId, useState } from 'react';
import { Link, useInRouterContext } from 'react-router-dom';
import { toast } from 'sonner';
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
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { contarPendentesDeSync } from '@/lib/limparDadosLocais';
import { baixarPendencias } from '@/features/pendencias/lib/exportar';
import { authService } from '../services/authService';

/** Diálogo fechado. `null` aberto = não foi possível conferir as pendências. */
const FECHADO = undefined;

/**
 * Logout bloqueado enquanto houver lançamentos não enviados.
 *
 * `pedirSaida()` conta as pendências da outbox (`contarPendencias`). Sem
 * pendências, sai direto. Com pendências (ou se não deu para conferir), abre o
 * aviso: explica que os lançamentos serão perdidos, oferece "Ver pendências" e
 * "Exportar", e só deixa sair depois de uma confirmação explícita.
 * Renderize `dialogoSaida` no componente que usa o hook.
 */
export function useSair() {
  const [pendentes, setPendentes] = useState<number | null | undefined>(FECHADO);
  const [entendi, setEntendi] = useState(false);
  const [saindo, setSaindo] = useState(false);
  const [exportando, setExportando] = useState(false);
  const dentroDoRouter = useInRouterContext();
  const idConfirmacao = useId();

  const aberto = pendentes !== FECHADO;

  const fechar = () => {
    setPendentes(FECHADO);
    setEntendi(false);
  };

  const sair = async () => {
    setSaindo(true);
    try {
      const limpeza = await authService.sair();
      if (limpeza && !limpeza.ok) {
        // A sessão já foi encerrada, mas parte dos dados ficou no aparelho (#17).
        toast.error(
          'Não foi possível apagar todos os dados deste aparelho. Feche as outras abas do app e tente sair de novo.',
          { duration: Infinity },
        );
      }
    } finally {
      setSaindo(false);
    }
  };

  const pedirSaida = async () => {
    if (saindo) return;
    const total = await contarPendentesDeSync();
    if (total === null || total > 0) {
      setEntendi(false);
      setPendentes(total);
      return;
    }
    await sair();
  };

  const exportar = async () => {
    setExportando(true);
    try {
      const nome = await baixarPendencias();
      toast.success(`Arquivo ${nome} gerado. Guarde-o antes de sair.`);
    } catch (e) {
      toast.error(e instanceof Error && e.message ? e.message : 'Não foi possível exportar as pendências.');
    } finally {
      setExportando(false);
    }
  };

  const quantidade =
    pendentes === null
      ? 'Não foi possível conferir se há lançamentos não enviados neste aparelho.'
      : pendentes === 1
        ? 'Há 1 lançamento que ainda não chegou ao servidor.'
        : `Há ${pendentes ?? 0} lançamentos que ainda não chegaram ao servidor.`;

  const textoConfirmacao =
    pendentes === null
      ? 'Entendo que lançamentos não enviados serão perdidos.'
      : pendentes === 1
        ? 'Entendo que 1 lançamento será perdido.'
        : `Entendo que ${pendentes ?? 0} lançamentos serão perdidos.`;

  const classeLink =
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-none border border-border bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

  const dialogoSaida = (
    <AlertDialog open={aberto} onOpenChange={(abrir) => { if (!abrir) fechar(); }}>
      <AlertDialogContent className="rounded-none">
        <AlertDialogHeader>
          <AlertDialogTitle className="font-display text-xl font-bold">
            Sair com lançamentos não enviados?
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="flex flex-col gap-2 text-sm text-muted-foreground">
              <p className="font-medium text-foreground">{quantidade}</p>
              <p>
                Ao sair, os dados deste aparelho são apagados e esses lançamentos serão perdidos.
                Conecte-se à internet e espere o envio, ou exporte um arquivo com eles antes de sair.
                Se a limpeza não puder ser concluída, feche as outras abas do app e repita.
              </p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="flex flex-wrap gap-2">
          {dentroDoRouter ? (
            <Link to="/pendencias" onClick={fechar} className={classeLink}>
              Ver pendências
            </Link>
          ) : (
            <a href="/pendencias" className={classeLink}>Ver pendências</a>
          )}
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            disabled={exportando}
            onClick={() => void exportar()}
          >
            {exportando ? 'Exportando…' : 'Exportar'}
          </Button>
        </div>

        <label htmlFor={idConfirmacao} className="flex min-h-11 items-center gap-3 border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm font-medium text-destructive">
          <Checkbox
            id={idConfirmacao}
            checked={entendi}
            onCheckedChange={(v) => setEntendi(v === true)}
            className="size-5"
          />
          {textoConfirmacao}
        </label>

        <AlertDialogFooter>
          <AlertDialogCancel className="min-h-11" disabled={saindo}>Continuar no app</AlertDialogCancel>
          <AlertDialogAction
            disabled={saindo || !entendi}
            onClick={(e) => { e.preventDefault(); if (entendi) void sair(); }}
            className="min-h-11 bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {saindo ? 'Saindo...' : 'Sair e perder os lançamentos'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );

  return { pedirSaida, dialogoSaida, saindo };
}
