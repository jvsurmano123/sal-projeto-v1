import { Link } from 'react-router';
import type { ItemDeMenu } from '../menusDaMaxima.ts';

export function GrupoDeLinks({
  titulo,
  itens,
}: {
  readonly titulo: string;
  readonly itens: ReadonlyArray<ItemDeMenu>;
}) {
  return (
    <section aria-label={titulo} className="flex flex-col">
      <h2 className="font-body pb-2 text-xs leading-4 font-semibold tracking-[0.1em] text-muted-foreground uppercase">
        {titulo}
      </h2>
      <ul className="flex flex-col">
        {itens.map(({ para, rotulo, icone: Icone }) => (
          <li key={para} className="border-b border-border">
            <Link to={para} className="flex h-12 items-center gap-3.5 text-base text-foreground hover:bg-secondary">
              <Icone aria-hidden="true" className="size-5 shrink-0" />
              {rotulo}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
