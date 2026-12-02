import { Botao } from '@central/ui';
import type { ReactNode } from 'react';

const PULSO = 'animate-pulse bg-secondary [animation-duration:1.5s] motion-reduce:animate-none';

export function EsperaDosPastos({ rotulo }: { readonly rotulo: string }) {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-3">
      <span className="sr-only">{rotulo}</span>
      <span aria-hidden="true" className={`h-7 w-60 ${PULSO}`} />
      <span aria-hidden="true" className={`h-3 w-[360px] ${PULSO}`} />
      <span aria-hidden="true" className={`h-44 w-full ${PULSO}`} />
      <span aria-hidden="true" className={`h-3 w-full ${PULSO}`} />
      <span aria-hidden="true" className={`h-3 w-80 ${PULSO}`} />
    </div>
  );
}

export function AvisoDosPastos(props: {
  readonly titulo: string;
  readonly children: ReactNode;
  readonly acao?: ReactNode;
}) {
  return (
    <section className="flex max-w-[560px] flex-col items-start gap-3 py-4">
      <h2 className="font-display text-titulo-2 font-semibold text-foreground">{props.titulo}</h2>
      <p className="text-sm leading-5 text-muted-foreground">{props.children}</p>
      {props.acao}
    </section>
  );
}

export type FalhaDaLeitura = 'sem_sinal' | 'erro';

export function FalhaDosPastos(props: {
  readonly falha: FalhaDaLeitura;
  readonly oQue: string;
  readonly aoTentarDeNovo: () => void;
}) {
  const semSinal = props.falha === 'sem_sinal';
  return (
    <div className="flex max-w-[560px] flex-col items-start gap-4">
      <div
        role="alert"
        className={`flex flex-col gap-0.5 self-stretch border-l-3 p-3 ${semSinal ? 'border-status-offline bg-status-offline-soft' : 'border-destructive bg-status-danger-soft'}`}
      >
        <p className={`text-sm leading-5 font-semibold ${semSinal ? 'text-status-offline' : 'text-destructive'}`}>
          {semSinal ? 'Sem sinal' : `Não foi possível abrir ${props.oQue}`}
        </p>
        <p className="text-[13px] leading-[18px] text-foreground">
          {semSinal
            ? 'Os pastos precisam de internet para abrir. Confira a conexão e tente de novo.'
            : 'O servidor não respondeu. Tente de novo em alguns minutos.'}
        </p>
      </div>
      <Botao variante="secundario" onClick={props.aoTentarDeNovo}>
        Tentar de novo
      </Botao>
    </div>
  );
}
