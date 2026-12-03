import { CircleCheck, CircleX } from 'lucide-react';
import type { AvisoDaGravacao as Aviso } from '../dados/usePadraoDocumental.ts';

export function AvisoDaGravacao({ aviso }: { readonly aviso: Aviso | null }) {
  if (aviso === null) return null;
  if (aviso.tipo === 'falhou') {
    return (
      <p
        role="alert"
        className="flex items-center gap-3 border-l-3 border-status-danger bg-status-danger-soft px-4 py-3 text-sm"
      >
        <CircleX aria-hidden="true" className="size-4 shrink-0 text-status-danger" />
        <span>{aviso.texto}</span>
      </p>
    );
  }
  return (
    <p
      role="status"
      className="flex items-center gap-3 border-l-3 border-status-ok bg-status-ok-soft px-4 py-3 text-sm"
    >
      <CircleCheck aria-hidden="true" className="size-4 shrink-0 text-status-ok" />
      <span>{aviso.tipo === 'salvo' ? 'Rascunho salvo.' : 'Versão publicada.'}</span>
    </p>
  );
}
