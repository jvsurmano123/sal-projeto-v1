import { cn } from '@central/ui';
import { useId } from 'react';

export type OpcaoDaEscolha<T extends string> = { readonly valor: T; readonly rotulo: string };

type Props<T extends string> = {
  readonly rotulo: string;
  readonly opcoes: ReadonlyArray<OpcaoDaEscolha<T>>;
  readonly valor: T;
  readonly aoEscolher: (valor: T) => void;
};

export function EscolhaEmBotoes<T extends string>({ rotulo, opcoes, valor, aoEscolher }: Props<T>) {
  const id = useId();
  return (
    <div role="radiogroup" aria-labelledby={id} className="flex flex-col gap-1.5">
      <span id={id} className="text-base font-semibold text-foreground">
        {rotulo}
      </span>
      <div className="flex">
        {opcoes.map((opcao) => {
          const ativo = opcao.valor === valor;
          return (
            <button
              key={opcao.valor}
              type="button"
              role="radio"
              aria-checked={ativo}
              onClick={() => {
                aoEscolher(opcao.valor);
              }}
              className={cn(
                'min-h-12 min-w-0 flex-1 border-2 border-input px-2 text-base font-semibold focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-foreground',
                ativo
                  ? 'border-foreground bg-foreground text-background'
                  : 'bg-card text-foreground active:bg-secondary',
              )}
            >
              {opcao.rotulo}
            </button>
          );
        })}
      </div>
    </div>
  );
}
