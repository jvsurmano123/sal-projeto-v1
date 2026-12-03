import { TriangleAlert } from 'lucide-react';

export function AvisoDoCocho({ children }: { readonly children: string }) {
  return (
    <p className="flex items-start gap-2 border-l-4 border-status-warning bg-status-warning-soft p-3 text-base leading-5">
      <TriangleAlert aria-hidden="true" size={20} className="mt-0.5 shrink-0 text-status-warning" />
      {children}
    </p>
  );
}
