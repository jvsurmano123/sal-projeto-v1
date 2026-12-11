import { CircleX } from 'lucide-react';
import type { ReactNode } from 'react';
import { SEM_GPS } from './dadosDaVisita.ts';

export const ALERTA_DA_VISITA =
  'flex items-start gap-2 border-l-3 border-status-danger bg-status-danger-soft p-3 text-base leading-6 font-semibold text-status-danger';

export function AlertaDaVisita({ children }: { readonly children: ReactNode }) {
  return (
    <p role="alert" className={ALERTA_DA_VISITA}>
      <CircleX aria-hidden="true" size={20} className="mt-0.5 shrink-0" />
      {children}
    </p>
  );
}

export function AlertaSemGps() {
  return <AlertaDaVisita>{SEM_GPS}</AlertaDaVisita>;
}
