import type { SerieDeConsumoDaTelaDeEstoque } from '@central/aplicacao';
import { inteiroPtBr } from '../../cliente/index.ts';

const LARGURA = 386;
const ALTURA = 72;
const CORES = ['stroke-chart-1', 'stroke-chart-2', 'stroke-chart-3'] as const;

function pontos(valores: readonly number[], maior: number) {
  const passo = valores.length > 1 ? LARGURA / (valores.length - 1) : 0;
  return valores
    .map(
      (valor, indice) =>
        `${indice === 0 ? 'M' : 'L'}${(indice * passo).toFixed(0)} ${(ALTURA - 4 - (valor / maior) * (ALTURA - 12)).toFixed(0)}`,
    )
    .join(' ');
}

function variacao(serie: SerieDeConsumoDaTelaDeEstoque | undefined) {
  const primeiro = serie?.valores[0] ?? 0;
  const ultimo = serie?.valores[serie.valores.length - 1] ?? 0;
  return primeiro > 0 ? Math.floor(((ultimo - primeiro) / primeiro) * 100) : 0;
}

function ListaAcessivel(props: { readonly serie: SerieDeConsumoDaTelaDeEstoque; readonly meses: readonly string[] }) {
  return (
    <ul aria-label={`Consumo de ${props.serie.nome}`} className="sr-only">
      {props.serie.valores.map((valor, indice) => (
        <li
          key={props.meses[indice]}
        >{`${props.meses[indice] ?? ''}: ${inteiroPtBr(valor)} ${props.serie.unidade}`}</li>
      ))}
    </ul>
  );
}

export function GraficoDeConsumo(props: {
  readonly meses: readonly string[];
  readonly series: readonly SerieDeConsumoDaTelaDeEstoque[];
}) {
  if (props.series.length === 0) {
    return <p className="text-sm leading-5 text-muted-foreground">Sem consumo registrado nos últimos 6 meses.</p>;
  }
  const maior = Math.max(...props.series.flatMap((serie) => serie.valores), 1);
  const legenda = props.series.map((serie) => `— ${serie.nome} (${serie.unidade})`).join(' · ');
  const periodo = `${props.meses[0] ?? ''} → ${props.meses[props.meses.length - 1] ?? ''}`;
  const alta = variacao(props.series[0]);
  return (
    <>
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${String(LARGURA)} ${String(ALTURA)}`}
        preserveAspectRatio="none"
        className="h-[72px] w-full"
      >
        {props.series.map((serie, indice) => (
          <path
            key={serie.nome}
            d={pontos(serie.valores, maior)}
            fill="none"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
            className={CORES[indice % CORES.length]}
          />
        ))}
      </svg>
      {props.series.map((serie) => (
        <ListaAcessivel key={serie.nome} serie={serie} meses={props.meses} />
      ))}
      <p className="text-xs leading-4 text-muted-foreground">
        {`${legenda} · ${periodo}`}
        {alta > 0 ? ` · o consumo de ${props.series[0]?.nome ?? ''} subiu ${String(alta)}%` : ''}
      </p>
    </>
  );
}
