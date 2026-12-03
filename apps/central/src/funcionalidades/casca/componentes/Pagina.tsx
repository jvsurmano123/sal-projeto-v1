import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { CAMINHO_DA_CARTEIRA } from '../caminhos.ts';

export function CabecalhoDaPagina(props: {
  readonly sobretitulo?: string;
  readonly titulo: string;
  readonly children?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-1">
      {props.sobretitulo === undefined ? null : (
        <p className="text-xs leading-4 font-semibold tracking-[0.1em] text-muted-foreground uppercase">
          {props.sobretitulo}
        </p>
      )}
      <h1 className="font-display text-titulo-1 font-semibold text-foreground">{props.titulo}</h1>
      {props.children === undefined ? null : (
        <p className="text-sm leading-5 text-muted-foreground">{props.children}</p>
      )}
    </header>
  );
}

export function AvisoDaTela(props: {
  readonly titulo: string;
  readonly nivel: 1 | 2;
  readonly children: ReactNode;
  readonly acoes?: ReactNode;
}) {
  const Titulo = props.nivel === 1 ? 'h1' : 'h2';
  return (
    <section className="flex max-w-[560px] flex-col items-start gap-3">
      <Titulo className="font-display text-titulo-2 font-semibold text-foreground">{props.titulo}</Titulo>
      <p className="text-sm leading-5 text-muted-foreground">{props.children}</p>
      {props.acoes === undefined ? null : <div className="flex items-center gap-6 pt-2">{props.acoes}</div>}
    </section>
  );
}

export function LinkComoBotao(props: { readonly para: string; readonly children: ReactNode }) {
  return (
    <Link
      to={props.para}
      className="inline-flex h-10 shrink-0 items-center border border-input bg-card px-4 font-body text-sm leading-4.5 font-medium whitespace-nowrap text-foreground transition-colors duration-150 hover:border-foreground hover:bg-secondary"
    >
      {props.children}
    </Link>
  );
}

export function MolduraDaPagina({ children }: { readonly children: ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-conteudo flex-col gap-6 px-4 pt-6 pb-12 md:px-12 md:pt-12">
      {children}
    </div>
  );
}

export function TelaSemPermissao(props: { readonly titulo: string; readonly children: ReactNode }) {
  return (
    <MolduraDaPagina>
      <AvisoDaTela
        nivel={1}
        titulo={props.titulo}
        acoes={<LinkComoBotao para={CAMINHO_DA_CARTEIRA}>Voltar à carteira</LinkComoBotao>}
      >
        {props.children}
      </AvisoDaTela>
    </MolduraDaPagina>
  );
}
