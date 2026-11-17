import { useState } from 'react';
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
import { contarPendentesDeSync } from '@/lib/limparDadosLocais';
import { authService } from '../services/authService';

/**
 * Logout com aviso de registros não enviados.
 *
 * `pedirSaida()` conta o que ainda está nas filas offline. Se houver algo,
 * abre o diálogo ("há X registros não enviados — sair mesmo assim?");
 * senão, sai direto. Renderize `dialogoSaida` no componente que usa o hook.
 */
export function useSair() {
  const [pendentes, setPendentes] = useState<number | null>(null);
  const [saindo, setSaindo] = useState(false);

  const sair = async () => {
    setSaindo(true);
    try {
      await authService.sair();
    } finally {
      setSaindo(false);
    }
  };

  const pedirSaida = async () => {
    if (saindo) return;
    const total = await contarPendentesDeSync();
    if (total > 0) {
      setPendentes(total);
      return;
    }
    await sair();
  };

  const dialogoSaida = (
    <AlertDialog open={pendentes !== null} onOpenChange={(aberto) => { if (!aberto) setPendentes(null); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Sair com registros não enviados?</AlertDialogTitle>
          <AlertDialogDescription>
            {pendentes === 1
              ? 'Há 1 registro não enviado ao servidor.'
              : `Há ${pendentes ?? 0} registros não enviados ao servidor.`}{' '}
            Ao sair, os dados deste aparelho são apagados e esses registros serão perdidos.
            Conecte-se à internet e espere a sincronização para não perder nada.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={saindo}>Continuar no app</AlertDialogCancel>
          <AlertDialogAction
            disabled={saindo}
            onClick={(e) => { e.preventDefault(); void sair(); }}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {saindo ? 'Saindo...' : 'Sair mesmo assim'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );

  return { pedirSaida, dialogoSaida, saindo };
}
