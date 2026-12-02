import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router';

export type ModoDoMenu = 'aberto' | 'recolhido';

export type PropsDoItemDoMenu = {
  readonly para: string;
  readonly rotulo: string;
  readonly icone: LucideIcon;
  readonly modo: ModoDoMenu;
  readonly contador?: ReactNode;
  readonly ativoTambemEm?: ReadonlyArray<string>;
};

const BASE =
  'group relative flex h-10 shrink-0 items-center gap-3 font-body text-sm leading-5 text-foreground transition-colors duration-150 focus-visible:-outline-offset-2';

const FORMA: Record<ModoDoMenu, { readonly ativo: string; readonly inativo: string }> = {
  aberto: { ativo: 'pr-3 pl-[9px]', inativo: 'px-3' },
  recolhido: { ativo: 'w-12 justify-center', inativo: 'w-12 justify-center' },
};

type EstadoDoItem = 'ativo' | 'inativo';

function classesDoItem(modo: ModoDoMenu, estado: EstadoDoItem) {
  return estado === 'ativo'
    ? `${BASE} ${FORMA[modo].ativo} border-l-3 border-primary bg-card font-semibold`
    : `${BASE} ${FORMA[modo].inativo} font-medium hover:bg-card`;
}

function estaDentro(caminho: string, base: string) {
  return caminho === base || caminho.startsWith(`${base}/`);
}

function DicaDoItem({ rotulo }: { readonly rotulo: string }) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute top-1/2 left-full z-20 ml-2 hidden -translate-y-1/2 bg-foreground px-3 py-1.5 text-sm leading-5 font-medium whitespace-nowrap text-background group-hover:block group-focus-visible:block"
    >
      {rotulo}
    </span>
  );
}

export function ItemDoMenu({ para, rotulo, icone: Icone, modo, contador, ativoTambemEm = [] }: PropsDoItemDoMenu) {
  const { pathname } = useLocation();
  const estado: EstadoDoItem = [para, ...ativoTambemEm].some((base) => estaDentro(pathname, base))
    ? 'ativo'
    : 'inativo';
  return (
    <Link
      to={para}
      aria-label={modo === 'recolhido' ? rotulo : undefined}
      aria-current={estado === 'ativo' ? 'page' : undefined}
      className={classesDoItem(modo, estado)}
    >
      <Icone
        aria-hidden="true"
        className={`size-5 shrink-0 ${estado === 'ativo' ? 'text-primary' : 'text-muted-foreground'}`}
      />
      {modo === 'recolhido' ? (
        <DicaDoItem rotulo={rotulo} />
      ) : (
        <>
          <span className="min-w-0 grow truncate">{rotulo}</span>
          {contador}
        </>
      )}
    </Link>
  );
}
