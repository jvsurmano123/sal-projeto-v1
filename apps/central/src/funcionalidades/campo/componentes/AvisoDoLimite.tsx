import { cn } from '@central/ui';
import { avisoDoLimite, idDoAvisoDoLimite, passouDoLimite } from './limiteDoTexto.ts';

export function AvisoDoLimite({ campoId, texto }: { readonly campoId: string; readonly texto: string }) {
  const aviso = avisoDoLimite(texto);
  if (aviso === undefined) return null;
  return (
    <p
      id={idDoAvisoDoLimite(campoId)}
      className={cn('text-base leading-5', passouDoLimite(texto) && 'font-semibold text-destructive')}
    >
      {aviso}
    </p>
  );
}
