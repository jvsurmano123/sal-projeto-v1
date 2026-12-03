import type { SerieDeConsumoDaTelaDeEstoque } from '@central/aplicacao';
import { inteiroPtBr } from '../../cliente/index.ts';

function Serie(props: { readonly serie: SerieDeConsumoDaTelaDeEstoque; readonly meses: readonly string[] }) {
  const maior = Math.max(...props.serie.valores, 1);
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <h4 className="text-sm leading-5 font-semibold text-foreground">
        {props.serie.nome} <span className="font-normal text-muted-foreground">({props.serie.unidade})</span>
      </h4>
      <ul aria-label={`Consumo de ${props.serie.nome}`} className="flex flex-col gap-1.5">
        {props.serie.valores.map((valor, indice) => (
          <li key={props.meses[indice]} className="flex items-center gap-3 text-[13px] leading-4">
            <span className="w-8 shrink-0 text-muted-foreground">{props.meses[indice]}</span>
            <span className="h-3 min-w-0 flex-1 bg-secondary">
              <span className="block h-full bg-chart-1" style={{ width: `${String((valor / maior) * 100)}%` }} />
            </span>
            <span className="w-16 shrink-0 text-right text-foreground tabular-nums">{inteiroPtBr(valor)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function GraficoDeConsumo(props: {
  readonly meses: readonly string[];
  readonly series: readonly SerieDeConsumoDaTelaDeEstoque[];
}) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {props.series.map((serie) => (
        <Serie key={serie.nome} serie={serie} meses={props.meses} />
      ))}
    </div>
  );
}
