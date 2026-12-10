import type { LucideIcon } from 'lucide-react';

import { cn } from '../componentes/cn';

export const noPaper = '08 · Componentes · Campo/Grade de módulos e botão grande/Grade de módulos (T-500)' as const;

export type PendenciasDoTile = { readonly quantidade: number; readonly situacao: 'a_fazer' | 'atrasado' };

export type PropsTileDaGrade = {
  readonly rotulo: string;
  readonly icone: LucideIcon;
  readonly href: string;
  readonly pendencias?: PendenciasDoTile;
  readonly indisponivel?: string;
};

const PALAVRA_DA_PENDENCIA: Record<PendenciasDoTile['situacao'], string> = {
  a_fazer: 'a fazer',
  atrasado: 'atrasadas',
};

const COR_DO_CONTADOR: Record<PendenciasDoTile['situacao'], string> = {
  a_fazer: 'bg-status-warning text-status-warning-soft',
  atrasado: 'bg-status-danger text-status-danger-soft',
};

const BASE =
  'relative flex h-28 min-w-12 flex-1 basis-0 flex-col items-center justify-center rounded-none border-2 bg-card font-body text-foreground';

function contadorVisivel(pendencias: PendenciasDoTile): boolean {
  return pendencias.quantidade > 0;
}

function nomeAcessivel(
  rotulo: string,
  pendencias: PendenciasDoTile | undefined,
  indisponivel: string | undefined,
): string {
  if (indisponivel !== undefined) return `${rotulo}, ${indisponivel}`;
  if (pendencias === undefined || !contadorVisivel(pendencias)) return rotulo;
  return `${rotulo}, ${String(pendencias.quantidade)} ${PALAVRA_DA_PENDENCIA[pendencias.situacao]}`;
}

function Contador({ pendencias }: { readonly pendencias: PendenciasDoTile }) {
  return (
    <span
      aria-hidden="true"
      data-contador
      className={cn(
        'absolute top-1.5 right-1.5 flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-rotulo font-bold tabular-nums',
        COR_DO_CONTADOR[pendencias.situacao],
      )}
    >
      {pendencias.quantidade}
    </span>
  );
}

export function TileDaGrade({ rotulo, icone: Icone, href, pendencias, indisponivel }: PropsTileDaGrade) {
  const contador = pendencias !== undefined && contadorVisivel(pendencias);
  const nome = nomeAcessivel(rotulo, pendencias, indisponivel);
  const nomeSoParaLeitor = indisponivel !== undefined || contador;
  if (indisponivel !== undefined) {
    return (
      <a role="link" aria-disabled="true" className={cn(BASE, 'gap-1.5 border-dashed border-input opacity-60')}>
        <Icone aria-hidden="true" size={32} strokeWidth={2} />
        <span aria-hidden={nomeSoParaLeitor} className="text-base leading-5 font-semibold">
          {rotulo}
        </span>
        <span aria-hidden="true" className="text-xs leading-4">
          {indisponivel}
        </span>
        <span className="sr-only">{nome}</span>
      </a>
    );
  }
  return (
    <a
      href={href}
      className={cn(
        BASE,
        'gap-2.5 border-foreground transition-colors duration-150 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary active:bg-secondary',
      )}
    >
      <Icone aria-hidden="true" size={32} strokeWidth={2} />
      <span aria-hidden={nomeSoParaLeitor} className="text-base leading-5 font-semibold">
        {rotulo}
      </span>
      {contador ? <Contador pendencias={pendencias} /> : null}
      {nomeSoParaLeitor ? <span className="sr-only">{nome}</span> : null}
    </a>
  );
}
