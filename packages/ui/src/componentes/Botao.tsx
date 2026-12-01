import { cva } from 'class-variance-authority';
import { LoaderCircle, type LucideIcon } from 'lucide-react';
import type { ComponentProps, MouseEvent, ReactNode } from 'react';

import { cn } from './cn';

export const noPaper = '06 · Componentes · Base/Botões' as const;

type AtributosDoBotao = Omit<ComponentProps<'button'>, 'children'>;

type VarianteComCarregamento = 'primario' | 'secundario' | 'perigo';

export type PropsBotao = AtributosDoBotao & { readonly children: ReactNode } & (
    | {
        readonly variante?: VarianteComCarregamento;
        readonly carregando?: boolean;
        readonly textoCarregando?: string;
      }
    | {
        readonly variante: 'texto';
        readonly carregando?: never;
        readonly textoCarregando?: never;
      }
  );

export type PropsBotaoIcone = Omit<AtributosDoBotao, 'aria-label'> & {
  readonly 'aria-label': string;
  readonly icone: LucideIcon;
  readonly carregando?: boolean;
};

const BASE =
  'inline-flex h-10 shrink-0 items-center gap-2 rounded-none font-body text-sm leading-4.5 font-medium whitespace-nowrap transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 aria-busy:cursor-progress';

const estilosDoBotao = cva(BASE, {
  variants: {
    variante: {
      primario:
        'bg-primary px-4 text-primary-foreground enabled:not-aria-busy:hover:bg-primary-hover aria-busy:opacity-85',
      secundario:
        'border border-input bg-card px-4 text-foreground enabled:not-aria-busy:hover:border-foreground enabled:not-aria-busy:hover:bg-secondary',
      perigo:
        'bg-destructive px-4 text-destructive-foreground focus-visible:outline-destructive enabled:not-aria-busy:hover:bg-destructive-hover aria-busy:opacity-85',
      texto:
        '-mx-1 px-1 text-primary decoration-1 [text-underline-position:from-font] focus-visible:outline-offset-0 enabled:hover:underline',
    },
  },
});

const estiloDoBotaoIcone =
  'size-10 justify-center border border-input bg-card px-0 text-foreground enabled:not-aria-busy:hover:border-foreground enabled:not-aria-busy:hover:bg-secondary';

function impedirClique(evento: MouseEvent<HTMLButtonElement>) {
  evento.preventDefault();
}

export function Botao(props: PropsBotao) {
  const {
    variante = 'primario',
    carregando = false,
    textoCarregando,
    children,
    className,
    onClick,
    type = 'button',
    ...resto
  } = props;

  return (
    <button
      {...resto}
      type={type}
      aria-busy={carregando || undefined}
      aria-disabled={carregando || resto['aria-disabled']}
      onClick={carregando ? impedirClique : onClick}
      className={cn(estilosDoBotao({ variante }), className)}
    >
      {carregando ? (
        <>
          <LoaderCircle aria-hidden size={16} strokeWidth={2.5} className="animate-spin" />
          {textoCarregando ?? children}
        </>
      ) : (
        children
      )}
    </button>
  );
}

export function BotaoIcone(props: PropsBotaoIcone) {
  const { icone: Icone, carregando = false, className, onClick, type = 'button', ...resto } = props;

  return (
    <button
      {...resto}
      type={type}
      aria-busy={carregando || undefined}
      aria-disabled={carregando || resto['aria-disabled']}
      onClick={carregando ? impedirClique : onClick}
      className={cn(BASE, estiloDoBotaoIcone, className)}
    >
      {carregando ? (
        <LoaderCircle aria-hidden size={18} strokeWidth={2.5} className="animate-spin" />
      ) : (
        <Icone aria-hidden size={18} strokeWidth={2} />
      )}
    </button>
  );
}
