import type { DadosDoPbcDaTelaDeVisao } from '@central/aplicacao';
import { cn } from '@central/ui';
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

const TOM_DA_VARIACAO = {
  ok: 'text-status-ok',
  danger: 'text-status-danger',
  neutro: 'text-muted-foreground',
} as const;

export function AntesEDepois(props: { readonly comparacao: DadosDoPbcDaTelaDeVisao['antesEDepois'] }) {
  return (
    <Cartao titulo={`Antes × depois · linha de base ${props.comparacao.linhaDeBase}`}>
      <p className="text-[13px] leading-5 text-muted-foreground">
        A linha de base são os 3 primeiros meses depois da implantação da fazenda na Central. Só entra o indicador que
        tem número nesse período.
      </p>
      {props.comparacao.itens.length === 0 ? (
        <p className="text-sm leading-5 font-medium text-muted-foreground">sem base para comparar</p>
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {props.comparacao.itens.map((item) => (
            <li key={item.rotulo} className="flex flex-col gap-0.5">
              <span className="text-[13px] leading-[18px] text-muted-foreground">{item.rotulo}</span>
              <span className="flex items-baseline gap-1.5">
                <span className="text-sm text-muted-foreground tabular-nums line-through">{item.antes}</span>
                <span className="text-2xl leading-7 font-semibold text-foreground tabular-nums">{item.agora}</span>
                <span className="text-xs text-muted-foreground">{item.unidade}</span>
              </span>
              <span className={cn('text-xs font-semibold', TOM_DA_VARIACAO[item.tom ?? 'ok'])}>{item.variacao}</span>
            </li>
          ))}
        </ul>
      )}
    </Cartao>
  );
}
