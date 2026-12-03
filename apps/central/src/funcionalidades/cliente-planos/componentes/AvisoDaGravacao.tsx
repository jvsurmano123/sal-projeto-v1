import { cn } from '@central/ui';
import type { AvisoDaGravacao as Aviso } from './useGravacaoDoCalendario.ts';

export function AvisoDaGravacao({ aviso }: { readonly aviso: Aviso | undefined }) {
  if (aviso === undefined) return null;
  return (
    <p
      role="status"
      className={cn(
        'border-l-4 px-3 py-2 text-sm text-foreground',
        aviso.tom === 'ok' ? 'border-status-ok bg-status-ok-soft' : 'border-status-danger bg-status-danger-soft',
      )}
    >
      {aviso.texto}
    </p>
  );
}
