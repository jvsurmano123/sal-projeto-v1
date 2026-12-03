import { LogoDaMaxima } from '../../acesso';
import type { RelatorioGerencialDeExemplo } from '../tiposDosCustos.ts';
import { BarraDeCarga, percentualSeHouverBase, textoDoPercentual } from './BarraDeCarga.tsx';

export function PreviaDoRelatorio(props: {
  readonly relatorio: RelatorioGerencialDeExemplo;
  readonly secoes: ReadonlyArray<string>;
}) {
  const { relatorio, secoes } = props;
  return (
    <div className="bg-secondary p-4 md:p-6">
      <article
        aria-label="Prévia do relatório"
        className="mx-auto flex max-w-[520px] flex-col gap-4 bg-card p-5 md:p-6"
      >
        <LogoDaMaxima className="h-10 w-auto self-start" />
        <p className="flex flex-wrap justify-between gap-2 border-b-2 border-foreground pb-2 text-xs">
          <span className="font-semibold tracking-[0.1em] uppercase">Relatório gerencial · interno</span>
          <span className="text-muted-foreground">
            {relatorio.periodo} · {relatorio.regiao}
          </span>
        </p>
        <h2 className="font-display text-titulo-2 font-semibold">{relatorio.manchete}</h2>
        <p className="text-sm leading-5">{relatorio.resumo}</p>
        {secoes.includes('saude') ? (
          <dl className="grid grid-cols-2 gap-3 border-y border-border py-3 sm:grid-cols-4">
            {relatorio.indicadores.map(({ rotulo, valor }) => (
              <div key={rotulo} className="flex flex-col">
                <dt className="text-xs text-muted-foreground">{rotulo}</dt>
                <dd className="text-xl font-semibold tabular-nums">{valor}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        {secoes.includes('equipe') ? (
          <section className="flex flex-col gap-1.5">
            <h3 className="text-sm font-semibold">Carga da equipe</h3>
            {relatorio.carga.map(({ id, nome, horas, capacidade }) => (
              <div key={id} className="grid grid-cols-[4rem_minmax(0,1fr)_2.5rem] items-center gap-2 text-xs">
                {nome}
                <BarraDeCarga horas={horas} capacidade={capacidade} />
                <span className="text-right tabular-nums">
                  {textoDoPercentual(percentualSeHouverBase(horas, capacidade))}
                </span>
              </div>
            ))}
          </section>
        ) : null}
        <p className="text-xs text-muted-foreground">{relatorio.geradoEm}</p>
      </article>
    </div>
  );
}
