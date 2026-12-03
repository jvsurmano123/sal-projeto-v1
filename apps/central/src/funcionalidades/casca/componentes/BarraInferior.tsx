import { Link, useLocation } from 'react-router';
import type { ItemDeMenu } from '../menusDaMaxima.ts';

function estaAtivo(caminho: string, { para, ativoTambemEm = [] }: ItemDeMenu) {
  return [para, ...ativoTambemEm].some((base) => caminho === base || caminho.startsWith(`${base}/`));
}

export function BarraInferior({ itens }: { readonly itens: ReadonlyArray<ItemDeMenu> }) {
  const { pathname } = useLocation();
  const ativo = itens.findLast((item) => estaAtivo(pathname, item));
  return (
    <nav
      aria-label="Atalhos"
      className="fixed inset-x-0 bottom-0 z-20 grid h-16 border-t border-border bg-card md:hidden"
      style={{ gridTemplateColumns: `repeat(${String(itens.length)}, minmax(0, 1fr))` }}
    >
      {itens.map((item) => {
        const { para, rotulo, icone: Icone } = item;
        const aqui = item === ativo;
        return (
          <Link
            key={para}
            to={para}
            aria-current={aqui ? 'page' : undefined}
            className={`flex flex-col items-center justify-center gap-0.5 border-t-3 text-xs ${aqui ? 'border-primary font-semibold text-foreground' : 'border-transparent text-muted-foreground'}`}
          >
            <Icone aria-hidden="true" className={`size-5.5 ${aqui ? 'text-primary' : ''}`} />
            {rotulo}
          </Link>
        );
      })}
    </nav>
  );
}
