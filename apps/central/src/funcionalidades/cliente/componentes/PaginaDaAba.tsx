import type { ReactNode } from 'react';
import { FalhaDaLeitura } from '../../carteira/index.ts';
import type { LeituraDaTela } from '../dados/useDadosDaTela.ts';

export function AvisoDeDadosDeExemplo() {
  return (
    <p
      role="note"
      className="flex flex-wrap items-center gap-x-2 border border-dashed border-muted-foreground bg-status-estimated-soft px-3 py-2 text-[13px] leading-[18px] text-foreground"
    >
      <span className="font-semibold">Dados de exemplo</span>
      <span>Os números desta tela são de demonstração. Nada do que você fizer aqui é gravado.</span>
    </p>
  );
}

function EsqueletoDaPagina() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-4">
      <span className="sr-only">Carregando…</span>
      {['h-24', 'h-10', 'h-64'].map((altura) => (
        <span
          key={altura}
          aria-hidden="true"
          className={`${altura} w-full animate-pulse bg-secondary [animation-duration:1.5s] motion-reduce:animate-none`}
        />
      ))}
    </div>
  );
}

export function CabecalhoDaAba(props: {
  readonly sobretitulo?: string;
  readonly titulo: string;
  readonly descricao?: ReactNode;
  readonly acoes?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        {props.sobretitulo === undefined ? null : (
          <p className="text-xs leading-4 font-semibold tracking-[0.1em] text-muted-foreground uppercase">
            {props.sobretitulo}
          </p>
        )}
        <h2 className="font-display text-titulo-1 font-semibold text-foreground">{props.titulo}</h2>
        {props.descricao === undefined ? null : (
          <div className="text-sm leading-5 text-muted-foreground">{props.descricao}</div>
        )}
      </div>
      {props.acoes === undefined ? null : <div className="flex flex-wrap items-center gap-2">{props.acoes}</div>}
    </div>
  );
}

export function MolduraDaAba({ children }: { readonly children: ReactNode }) {
  return <section className="flex flex-col gap-5 px-4 py-6 lg:px-12">{children}</section>;
}

export function PaginaDaAba<T>(props: {
  readonly sobretitulo?: string;
  readonly titulo: string;
  readonly descricao?: ReactNode;
  readonly acoes?: ReactNode;
  readonly leitura: LeituraDaTela<T>;
  readonly children: (conteudo: T) => ReactNode;
}) {
  const { leitura, children, ...cabecalho } = props;
  const { estado } = leitura;
  return (
    <MolduraDaAba>
      <CabecalhoDaAba {...cabecalho} />
      {estado.tipo === 'carregando' ? <EsqueletoDaPagina /> : null}
      {estado.tipo === 'falhou' ? (
        <FalhaDaLeitura erro={estado.erro} oQue={props.titulo} aoTentarDeNovo={leitura.tentarDeNovo} />
      ) : null}
      {estado.tipo === 'pronta' ? (
        <>
          {estado.origem === 'exemplo' ? <AvisoDeDadosDeExemplo /> : null}
          {children(estado.conteudo)}
        </>
      ) : null}
    </MolduraDaAba>
  );
}
