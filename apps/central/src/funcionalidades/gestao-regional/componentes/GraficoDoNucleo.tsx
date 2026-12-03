import { textoDoNumero } from '../../comum';
import type { EpocaDoMes } from '../tipos.ts';

const FAIXA_DA_EPOCA: Record<EpocaDoMes, string> = {
  aguas: 'bg-status-info-soft text-status-info',
  seca: 'bg-status-warning-soft text-status-warning',
};

const ROTULO_DA_EPOCA: Record<EpocaDoMes, string> = { aguas: 'Águas', seca: 'Seca' };

export function GraficoDoNucleo(props: {
  readonly meses: ReadonlyArray<string>;
  readonly epocas: ReadonlyArray<EpocaDoMes>;
  readonly totais: ReadonlyArray<number>;
}) {
  const maior = Math.max(...props.totais, 1);
  const total = props.totais.reduce((soma, valor) => soma + valor, 0);
  const picoMes = props.totais.indexOf(Math.max(...props.totais));
  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="flex flex-wrap items-baseline gap-x-3">
        <span className="text-[13px] text-muted-foreground">Total previsto em 12 meses</span>
        <span className="text-3xl font-semibold tabular-nums">{textoDoNumero(total)} t</span>
        <span className="text-[13px] text-muted-foreground">
          pico em {props.meses[picoMes] ?? ''} · {textoDoNumero(props.totais[picoMes] ?? 0)} t
        </span>
      </figcaption>
      <div
        role="img"
        aria-label={`Toneladas por mês: ${props.totais.map((valor, mes) => `${props.meses[mes] ?? ''} ${String(valor)}`).join(', ')}`}
        className="grid h-44 grid-cols-12 items-end gap-1"
      >
        {props.totais.map((valor, mes) => {
          const epoca = props.epocas[mes] ?? 'aguas';
          return (
            <div key={props.meses[mes]} className="flex h-full min-w-0 flex-col justify-end gap-1">
              <span className={`text-center text-[11px] ${FAIXA_DA_EPOCA[epoca]}`}>{ROTULO_DA_EPOCA[epoca]}</span>
              <span className="block w-full bg-status-ok" style={{ height: `${String((valor / maior) * 80)}%` }} />
            </div>
          );
        })}
      </div>
    </figure>
  );
}
