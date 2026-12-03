import { TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';

export function AvisoDoCocho({ children }: { readonly children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 border-l-[3px] border-status-warning bg-status-warning-soft p-2.5 text-base leading-5">
      <TriangleAlert aria-hidden="true" size={20} className="shrink-0 text-status-warning" />
      <span>{children}</span>
    </p>
  );
}

export function AvisoSemPlano() {
  return (
    <AvisoDoCocho>
      <span className="font-bold">Sem plano para esta categoria.</span> Coloque o que achar certo e lance a quantidade.
      O consultor já foi avisado.
    </AvisoDoCocho>
  );
}
