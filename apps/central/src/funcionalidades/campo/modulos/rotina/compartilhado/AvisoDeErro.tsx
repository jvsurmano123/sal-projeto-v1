import { CircleX } from 'lucide-react';
import type { EstadoDoLancamento } from './useLancar.ts';

export function AvisoDeErro({ estado }: { readonly estado: EstadoDoLancamento }) {
  if (estado.tipo !== 'erro') return null;
  return (
    <p
      role="alert"
      className="flex items-start gap-2 border-l-3 border-status-danger bg-status-danger-soft p-3 text-base leading-6 font-semibold text-status-danger"
    >
      <CircleX aria-hidden="true" size={20} className="mt-0.5 shrink-0" />
      {estado.mensagem}
    </p>
  );
}
