import type { CasoRecente, MaterialDeApoio } from '../tipos.ts';

function Linha(props: { readonly tipo: string; readonly titulo: string; readonly detalhe: string }) {
  return (
    <li className="flex items-start gap-3 border-t border-border px-4 py-3">
      <span className="w-24 shrink-0 rounded-[3px] bg-secondary px-2 py-0.5 text-center text-rotulo font-semibold text-foreground">
        {props.tipo}
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-sm leading-[18px] font-medium">{props.titulo}</span>
        <span className="text-rotulo text-muted-foreground">{props.detalhe}</span>
      </span>
    </li>
  );
}

export function MateriaisDaBase({ materiais }: { readonly materiais: ReadonlyArray<MaterialDeApoio> }) {
  return (
    <ul className="flex flex-col border border-border bg-card">
      {materiais.map((material) => (
        <Linha key={material.id} tipo={material.tipo} titulo={material.titulo} detalhe={material.origem} />
      ))}
    </ul>
  );
}

export function CasosDaBase({ casos }: { readonly casos: ReadonlyArray<CasoRecente> }) {
  return (
    <ul className="flex flex-col border border-border bg-card">
      {casos.map((caso) => (
        <li key={caso.id} className="flex flex-col gap-0.5 border-t border-border px-4 py-3 first:border-t-0">
          <span className="text-sm leading-[18px] font-medium">
            {caso.titulo} <span className="font-normal text-muted-foreground">· {caso.data}</span>
          </span>
          <span className="text-rotulo text-muted-foreground">{caso.resumo}</span>
        </li>
      ))}
    </ul>
  );
}

export function NovosNaBase(props: {
  readonly materiais: ReadonlyArray<MaterialDeApoio>;
  readonly casos: ReadonlyArray<CasoRecente>;
}) {
  return (
    <section className="flex min-w-0 flex-col border border-border bg-card">
      <h2 className="px-4 py-4 font-body text-titulo-3 font-semibold">Novos na base</h2>
      <ul className="flex flex-col">
        {props.materiais.map((material) => (
          <Linha key={material.id} tipo={material.tipo} titulo={material.titulo} detalhe={material.origem} />
        ))}
        {props.casos.map((caso) => (
          <Linha key={caso.id} tipo="Caso" titulo={caso.titulo} detalhe={caso.data} />
        ))}
      </ul>
    </section>
  );
}
