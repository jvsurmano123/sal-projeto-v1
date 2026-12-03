import type { DadosDoPbcDaTelaDeVisao } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { Cartao } from '../../cliente/index.ts';

export function IndiceDeExecucao({ indice }: { readonly indice: DadosDoPbcDaTelaDeVisao['indiceDeExecucao'] }) {
  return (
    <section className="flex flex-col gap-2 border border-border border-t-3 border-t-status-warning bg-card p-4 lg:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[15px] leading-5 text-foreground">Índice de execução · só Máxima (D-876)</h3>
        <span className="rounded-[3px] bg-status-warning-soft px-2 py-0.5 text-xs font-semibold text-status-warning">
          ⚠ {indice.palavra}
        </span>
      </div>
      <p className="flex items-baseline gap-2">
        <span className="font-display text-5xl leading-none font-semibold text-foreground tabular-nums">
          {indice.valor}
        </span>
        <span className="text-sm text-muted-foreground">/ {indice.escala}</span>
      </p>
      <p className="text-[13px] leading-5 text-muted-foreground">{indice.composicao}</p>
    </section>
  );
}

export function AntesEDepois(props: {
  readonly comparacao: DadosDoPbcDaTelaDeVisao['antesEDepois'];
  readonly aoExplicar: () => void;
}) {
  return (
    <Cartao
      titulo={`Antes × depois · linha de base ${props.comparacao.linhaDeBase}`}
      acao={
        <Botao variante="texto" onClick={props.aoExplicar}>
          Como é calculado →
        </Botao>
      }
    >
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {props.comparacao.itens.map((item) => (
          <li key={item.rotulo} className="flex flex-col gap-0.5">
            <span className="text-[13px] leading-[18px] text-muted-foreground">{item.rotulo}</span>
            <span className="flex items-baseline gap-1.5">
              <span className="text-sm text-muted-foreground tabular-nums line-through">{item.antes}</span>
              <span className="text-2xl leading-7 font-semibold text-foreground tabular-nums">{item.agora}</span>
              <span className="text-xs text-muted-foreground">{item.unidade}</span>
            </span>
            <span className="text-xs font-semibold text-status-ok">{item.variacao}</span>
          </li>
        ))}
      </ul>
    </Cartao>
  );
}
