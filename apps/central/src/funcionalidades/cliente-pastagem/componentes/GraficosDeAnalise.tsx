import { cn } from '@central/ui';
import type { ReactNode } from 'react';

export type ItemDeBarra = {
  readonly chave: string;
  readonly rotulo: string;
  readonly valor: number;
  readonly texto: string;
  readonly cor: string;
};

export function CartaoDeGrafico(props: {
  readonly titulo: string;
  readonly subtitulo: string;
  readonly className?: string;
  readonly children: ReactNode;
}) {
  return (
    <section
      aria-label={props.titulo}
      className={cn('flex min-w-0 flex-col gap-3 border border-border bg-card p-4 lg:p-6', props.className)}
    >
      <div className="flex flex-col gap-0.5">
        <h3 className="text-titulo-3 font-semibold">{props.titulo}</h3>
        <p className="text-[13px] text-muted-foreground">{props.subtitulo}</p>
      </div>
      {props.children}
    </section>
  );
}

export function BarrasHorizontais(props: {
  readonly rotulo: string;
  readonly itens: readonly ItemDeBarra[];
  readonly aoClicar?: (chave: string) => void;
  readonly ativa?: string | undefined;
}) {
  const maximo = Math.max(1, ...props.itens.map((item) => item.valor));
  return (
    <ul aria-label={props.rotulo} className="flex flex-col gap-1">
      {props.itens.map((item) => {
        const corpo = (
          <>
            <span className="w-28 shrink-0 truncate text-left text-sm">{item.rotulo}</span>
            <span className="h-3.5 grow bg-secondary">
              <span
                className={cn('block h-full', item.cor)}
                style={{ width: `${String((item.valor / maximo) * 100)}%` }}
              />
            </span>
            <span className="w-24 shrink-0 text-right text-sm tabular-nums">{item.texto}</span>
          </>
        );
        return (
          <li key={item.chave}>
            {props.aoClicar === undefined ? (
              <div className="flex min-h-8 items-center gap-3 px-1">{corpo}</div>
            ) : (
              <button
                type="button"
                aria-pressed={props.ativa === item.chave}
                onClick={() => {
                  props.aoClicar?.(item.chave);
                }}
                className={cn(
                  'flex min-h-11 w-full cursor-pointer items-center gap-3 px-1 hover:bg-secondary lg:min-h-8',
                  props.ativa === item.chave && 'bg-secondary',
                )}
              >
                {corpo}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function ListaAberta(props: {
  readonly titulo: string;
  readonly linhas: readonly { readonly chave: string; readonly conteudo: ReactNode }[];
  readonly aoFechar: () => void;
}) {
  return (
    <div
      role="region"
      aria-label={props.titulo}
      className="flex flex-col gap-1 border border-foreground bg-card p-3 text-sm"
    >
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-xs font-semibold tracking-[0.1em] uppercase">{props.titulo}</h4>
        <button
          type="button"
          onClick={props.aoFechar}
          className="min-h-11 cursor-pointer text-[13px] text-muted-foreground lg:min-h-0"
        >
          ✕ Fechar
        </button>
      </div>
      {props.linhas.map((linha) => (
        <p key={linha.chave}>{linha.conteudo}</p>
      ))}
    </div>
  );
}

export function Rosca(props: { readonly percentual: number; readonly cor: string }) {
  const raio = 40;
  const circunferencia = 2 * Math.PI * raio;
  return (
    <svg
      viewBox="0 0 100 100"
      role="img"
      aria-label={`${String(props.percentual)}% de área efetiva`}
      className="size-32 shrink-0"
    >
      <circle cx="50" cy="50" r={raio} fill="none" strokeWidth="12" className="stroke-secondary" />
      <circle
        cx="50"
        cy="50"
        r={raio}
        fill="none"
        strokeWidth="12"
        transform="rotate(-90 50 50)"
        strokeDasharray={`${String((circunferencia * props.percentual) / 100)} ${String(circunferencia)}`}
        className={props.cor}
      />
      <text x="50" y="57" textAnchor="middle" className="fill-foreground text-[22px] font-bold">
        {props.percentual}%
      </text>
    </svg>
  );
}
