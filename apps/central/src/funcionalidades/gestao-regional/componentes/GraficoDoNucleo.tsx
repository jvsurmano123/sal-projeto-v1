import { textoDoNumero } from '../../comum';
import type { EpocaDoMes } from '../tipos.ts';

const FAIXA_DA_EPOCA: Record<EpocaDoMes, string> = {
  aguas: 'bg-status-info-soft text-status-info',
  seca: 'bg-status-warning-soft text-status-warning',
};

const ROTULO_DA_EPOCA: Record<EpocaDoMes, string> = { aguas: 'Águas', seca: 'Seca' };

type FaixaDeEpoca = { readonly epoca: EpocaDoMes; readonly meses: number };

function faixasDasEpocas(epocas: ReadonlyArray<EpocaDoMes>): FaixaDeEpoca[] {
  return epocas.reduce<FaixaDeEpoca[]>((faixas, epoca) => {
    const ultima = faixas.at(-1);
    if (ultima?.epoca === epoca) return [...faixas.slice(0, -1), { epoca, meses: ultima.meses + 1 }];
    return [...faixas, { epoca, meses: 1 }];
  }, []);
}

const COLUNAS = 'grid grid-flow-col auto-cols-fr';

export function GraficoDoNucleo(props: {
  readonly meses: ReadonlyArray<string>;
  readonly epocas: ReadonlyArray<EpocaDoMes>;
  readonly totais: ReadonlyArray<number>;
}) {
  const maior = Math.max(...props.totais, 1);
  const total = props.totais.reduce((soma, valor) => soma + valor, 0);
  const picoMes = props.totais.indexOf(Math.max(...props.totais));
  return (
    <figure className="flex">
      <figcaption className="flex w-64 shrink-0 flex-col justify-end gap-0.5 px-3 pb-3">
        <span className="text-[13px] text-muted-foreground">Total previsto em 12 meses</span>
        <span className="text-4xl font-semibold tabular-nums">{textoDoNumero(total)} t</span>
        <span className="text-[13px] text-muted-foreground">
          pico em {props.meses[picoMes] ?? ''} · {textoDoNumero(props.totais[picoMes] ?? 0)} t
        </span>
      </figcaption>
      <div className="flex min-w-0 grow flex-col">
        <div className={COLUNAS}>
          {faixasDasEpocas(props.epocas).map((faixa, indice) => (
            <span
              key={`${faixa.epoca}-${String(indice)}`}
              style={{ gridColumn: `span ${String(faixa.meses)}` }}
              className={`py-1.5 text-center text-xs font-medium ${FAIXA_DA_EPOCA[faixa.epoca]}`}
            >
              {ROTULO_DA_EPOCA[faixa.epoca]}
            </span>
          ))}
        </div>
        <div
          role="img"
          aria-label={`Toneladas por mês: ${props.totais.map((valor, mes) => `${props.meses[mes] ?? ''} ${String(valor)}`).join(', ')}`}
          className={`${COLUNAS} h-44 items-end`}
        >
          {props.totais.map((valor, mes) => (
            <span
              key={props.meses[mes]}
              className="mx-auto block w-8 bg-status-ok"
              style={{ height: `${String((valor / maior) * 85)}%` }}
            />
          ))}
        </div>
      </div>
      <div className="w-32 shrink-0" />
    </figure>
  );
}
