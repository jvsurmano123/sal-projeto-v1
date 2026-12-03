import type { Visita } from '@central/dominio';
import { SeloDeStatus } from '@central/ui';
import { Link } from 'react-router';
import { CAMINHOS_DA_MAXIMA } from '../../casca';
import { SELO_DA_VISITA } from '../textos.ts';

export function caminhoDaVisita(id: string) {
  return `${CAMINHOS_DA_MAXIMA.visitas}/${encodeURIComponent(id)}`;
}

export function LinhaDaVisita({ visita, fazenda }: { readonly visita: Visita; readonly fazenda: string }) {
  return (
    <Link
      to={caminhoDaVisita(visita.id)}
      className="flex min-h-11 flex-wrap items-center gap-x-4 gap-y-1 border-t border-border py-3 hover:bg-secondary"
    >
      <span className="w-12 text-sm font-semibold tabular-nums">{visita.hora.slice(0, 5)}</span>
      <span className="min-w-0 grow">
        <span className="block font-semibold text-foreground">{fazenda}</span>
        <span className="block text-sm text-muted-foreground">{visita.objetivo}</span>
      </span>
      <SeloDeStatus {...SELO_DA_VISITA[visita.situacao]} />
    </Link>
  );
}
