import { cn } from '@central/ui';
import type { ReactNode } from 'react';

export function ChipDeFiltro(props: {
  readonly ativo: 'sim' | 'nao';
  readonly aoClicar: () => void;
  readonly children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={props.ativo === 'sim'}
      onClick={props.aoClicar}
      className={cn(
        'h-11 cursor-pointer rounded-[3px] border px-3 text-[13px] leading-4 font-medium lg:h-8',
        props.ativo === 'sim'
          ? 'border-foreground bg-foreground text-background'
          : 'border-input bg-card text-foreground hover:bg-secondary',
      )}
    >
      {props.children}
    </button>
  );
}

export function FiltroPorChips<T extends string>(props: {
  readonly rotulo: string;
  readonly opcoes: readonly { readonly valor: T; readonly rotulo: string }[];
  readonly valor: T;
  readonly aoMudar: (valor: T) => void;
}) {
  return (
    <div role="group" aria-label={props.rotulo} className="flex flex-wrap gap-2">
      {props.opcoes.map((opcao) => (
        <ChipDeFiltro
          key={opcao.valor}
          ativo={opcao.valor === props.valor ? 'sim' : 'nao'}
          aoClicar={() => {
            props.aoMudar(opcao.valor);
          }}
        >
          {opcao.rotulo}
        </ChipDeFiltro>
      ))}
    </div>
  );
}
