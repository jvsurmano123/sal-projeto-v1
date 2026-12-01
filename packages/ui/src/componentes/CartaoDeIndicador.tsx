import type { ReactNode } from 'react';

import { SeloDeStatus } from './SeloDeStatus';

export const noPaper = '01 · Design system/07 · Componentes · Dados/Cartões de indicador' as const;

export type SemaforoDoIndicador = 'ok' | 'warning' | 'danger';

type Detalhe = {
  variacao?: string;
  texto: string;
};

type IndicadorComSemaforo = {
  situacao: SemaforoDoIndicador;
  valor: string;
  unidade: string;
  detalhe?: Detalhe;
};

type IndicadorEstimado = {
  situacao: 'estimated';
  valor: string;
  unidade: string;
  explicacao: string;
};

type IndicadorSemBase = {
  situacao: 'sem-base';
  semBase: string;
  acao: string;
};

export type Indicador = IndicadorComSemaforo | IndicadorEstimado | IndicadorSemBase;

type PropsDoCartaoDeIndicador = {
  rotulo: string;
  href: string;
  indicador: Indicador;
};

const CARTAO = 'flex min-w-0 flex-1 flex-col gap-2.5 bg-card font-body text-foreground no-underline';

const FAIXA_DO_SEMAFORO: Record<SemaforoDoIndicador, string> = {
  ok: 'border-t-status-ok',
  warning: 'border-t-status-warning',
  danger: 'border-t-status-danger',
};

const COR_DA_VARIACAO: Record<SemaforoDoIndicador, string> = {
  ok: 'text-status-ok',
  warning: 'text-status-warning',
  danger: 'text-status-danger',
};

function classesDoCartao(indicador: Indicador) {
  switch (indicador.situacao) {
    case 'ok':
    case 'warning':
    case 'danger':
      return `${CARTAO} border-t-3 border-solid p-5 ${FAIXA_DO_SEMAFORO[indicador.situacao]}`;
    case 'estimated':
      return `${CARTAO} border border-dashed border-muted-foreground p-4.75`;
    case 'sem-base':
      return `${CARTAO} border border-border p-5`;
  }
}

function Cabecalho({ rotulo, indicador }: { rotulo: string; indicador: Indicador }) {
  return (
    <span className="flex items-center justify-between gap-2">
      <span className="text-[13px] leading-4 font-medium text-muted-foreground">{rotulo}</span>
      {indicador.situacao === 'sem-base' ? null : (
        <span className="shrink-0 whitespace-nowrap">
          <SeloDeStatus estado={indicador.situacao} />
        </span>
      )}
    </span>
  );
}

function Valor({ valor, unidade }: { valor: string; unidade: string }) {
  return (
    <span className="flex items-baseline gap-1.5">
      <span className="text-[32px] leading-9 font-semibold tabular-nums">{valor}</span>
      <span className="text-sm leading-[18px] text-muted-foreground">{unidade}</span>
    </span>
  );
}

function Rodape({ children }: { children: ReactNode }) {
  return <span className="text-[13px] leading-4">{children}</span>;
}

function Corpo({ indicador }: { indicador: Indicador }) {
  switch (indicador.situacao) {
    case 'ok':
    case 'warning':
    case 'danger':
      return (
        <>
          <Valor valor={indicador.valor} unidade={indicador.unidade} />
          {indicador.detalhe ? (
            <Rodape>
              {indicador.detalhe.variacao ? (
                <>
                  <span className={`font-bold ${COR_DA_VARIACAO[indicador.situacao]}`}>
                    {indicador.detalhe.variacao}
                  </span>{' '}
                </>
              ) : null}
              {indicador.detalhe.texto}
            </Rodape>
          ) : null}
        </>
      );
    case 'estimated':
      return (
        <>
          <Valor valor={`≈ ${indicador.valor}`} unidade={indicador.unidade} />
          <Rodape>{indicador.explicacao}</Rodape>
        </>
      );
    case 'sem-base':
      return (
        <>
          <span className="text-[22px] leading-9 font-semibold text-muted-foreground">{indicador.semBase}</span>
          <span className="text-[13px] leading-4 font-medium text-primary">{indicador.acao} →</span>
        </>
      );
  }
}

export function CartaoDeIndicador({ rotulo, href, indicador }: PropsDoCartaoDeIndicador) {
  return (
    <a href={href} data-situacao={indicador.situacao} className={classesDoCartao(indicador)}>
      <Cabecalho rotulo={rotulo} indicador={indicador} />
      <Corpo indicador={indicador} />
    </a>
  );
}

export function EsqueletoDoCartaoDeIndicador() {
  return (
    <div
      role="status"
      aria-label="Carregando indicador"
      className="flex min-w-0 flex-1 animate-pulse flex-col gap-2.5 border border-border bg-card p-4 [animation-duration:1.5s] motion-reduce:animate-none"
    >
      <span className="h-3 w-2/5 bg-secondary" />
      <span className="h-7 w-[70%] bg-secondary" />
      <span className="h-3 w-[55%] bg-secondary" />
    </div>
  );
}
