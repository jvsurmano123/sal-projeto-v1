import type { PastoDaTelaDePastagem } from '@central/aplicacao';
import { legendaDoMapa, TITULO_DA_LEGENDA, type IndicadorDoMapa } from './indicadoresDoMapa.ts';

export function LegendaDoMapa(props: {
  readonly indicador: IndicadorDoMapa;
  readonly pastos: readonly PastoDaTelaDePastagem[];
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border bg-card px-4 py-3 text-[13px]">
      <span className="text-xs font-semibold tracking-[0.1em] text-muted-foreground uppercase">
        {TITULO_DA_LEGENDA[props.indicador]}
      </span>
      {legendaDoMapa(props.indicador, props.pastos).map(({ faixa, quantidade }) => (
        <span key={faixa.chave} className="inline-flex items-center gap-1.5 text-foreground">
          <svg viewBox="0 0 10 10" aria-hidden="true" className="size-3.5">
            <rect x="1" y="1" width="8" height="8" strokeWidth="1.2" className={faixa.classes} />
          </svg>
          {faixa.rotulo} · {quantidade}
        </span>
      ))}
    </div>
  );
}
