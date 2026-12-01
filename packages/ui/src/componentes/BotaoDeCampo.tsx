import { Check, LoaderCircle } from 'lucide-react';
import type { ComponentProps, MouseEvent, ReactNode } from 'react';

import { cn } from './cn';

export const noPaper = '08 · Componentes · Campo/Grade de módulos e botão grande/Botão grande de campo' as const;

export const TEXTO_SALVANDO_NO_APARELHO = 'Salvando no aparelho…';

export type PropsBotaoDeCampo = Omit<ComponentProps<'button'>, 'children' | 'disabled'> & {
  readonly children: ReactNode;
  readonly oQueFalta?: string;
  readonly carregando?: boolean;
  readonly confirmacao?: string;
};

type Estado = 'padrao' | 'falta' | 'carregando' | 'confirmado';

type Situacao = {
  readonly children: ReactNode;
  readonly oQueFalta: string | undefined;
  readonly carregando: boolean | undefined;
  readonly confirmacao: string | undefined;
};

const ESTILO_DO_ESTADO: Record<Estado, string> = {
  padrao: 'bg-primary text-xl leading-6 text-primary-foreground active:scale-[0.98] active:bg-success',
  falta: 'cursor-not-allowed border-2 border-dashed border-input bg-secondary text-lg leading-5.5 text-foreground',
  carregando: 'cursor-progress bg-primary text-xl leading-6 text-primary-foreground',
  confirmado: 'border-2 border-status-ok bg-status-ok-soft text-xl leading-6 text-status-ok',
};

function estadoDoBotao({ oQueFalta, carregando, confirmacao }: Situacao): Estado {
  if (confirmacao !== undefined) return 'confirmado';
  if (carregando) return 'carregando';
  if (oQueFalta !== undefined) return 'falta';
  return 'padrao';
}

function conteudoDoEstado(estado: Estado, { children, oQueFalta, confirmacao }: Situacao) {
  switch (estado) {
    case 'confirmado':
      return (
        <>
          <Check aria-hidden size={24} strokeWidth={2.5} />
          {confirmacao}
        </>
      );
    case 'carregando':
      return (
        <>
          <LoaderCircle aria-hidden size={22} strokeWidth={2.5} className="animate-spin" />
          {TEXTO_SALVANDO_NO_APARELHO}
        </>
      );
    case 'falta':
      return oQueFalta;
    case 'padrao':
      return children;
  }
}

export function BotaoDeCampo(props: PropsBotaoDeCampo) {
  const { oQueFalta, carregando, confirmacao, children, className, onClick, type = 'button', ...resto } = props;
  const situacao = { children, oQueFalta, carregando, confirmacao };
  const estado = estadoDoBotao(situacao);
  const podeClicar = estado === 'padrao';

  const aoClicar = (evento: MouseEvent<HTMLButtonElement>) => {
    if (!podeClicar) {
      evento.preventDefault();
      return;
    }
    onClick?.(evento);
  };

  return (
    <button
      {...resto}
      type={type}
      aria-disabled={!podeClicar || undefined}
      aria-busy={estado === 'carregando' || undefined}
      onClick={aoClicar}
      className={cn(
        'flex h-18 w-full items-center justify-center gap-2.5 rounded-none font-body font-semibold transition-[background-color,transform] duration-150 focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-foreground',
        ESTILO_DO_ESTADO[estado],
        className,
      )}
    >
      {conteudoDoEstado(estado, situacao)}
    </button>
  );
}
