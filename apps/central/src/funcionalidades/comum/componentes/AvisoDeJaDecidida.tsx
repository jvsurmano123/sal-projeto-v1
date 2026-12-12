import { Info } from 'lucide-react';

export function AvisoDeJaDecidida() {
  return (
    <p
      role="status"
      className="flex items-start gap-2 bg-status-info-soft px-4 py-3 text-sm leading-5 text-status-info"
    >
      <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <span>Esta sugestão já tinha sido decidida. A lista foi atualizada com a situação atual.</span>
    </p>
  );
}
