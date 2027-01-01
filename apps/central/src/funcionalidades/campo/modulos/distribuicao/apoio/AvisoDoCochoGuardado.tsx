import { TriangleAlert } from 'lucide-react';
import { Link } from 'react-router';

export function AvisoDoCochoGuardado({
  texto,
  pendencias,
}: {
  readonly texto: string | null;
  readonly pendencias: string;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div role="status" aria-live="polite">
        {texto === null ? null : (
          <p className="flex items-start gap-2 rounded-none border-2 border-status-warning bg-status-warning-soft p-3 text-base leading-5">
            <TriangleAlert aria-hidden="true" size={20} className="shrink-0 text-status-warning" />
            <span className="min-w-0 break-words">
              <span className="font-bold">Atenção: </span>
              {texto}
            </span>
          </p>
        )}
      </div>
      {texto === null ? null : (
        <Link
          to={pendencias}
          className="flex min-h-14 items-center justify-center border-2 border-input bg-card px-4 text-lg font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground active:bg-secondary"
        >
          Ver em Pendências
        </Link>
      )}
    </div>
  );
}
