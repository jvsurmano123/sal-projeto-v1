import { cn } from '@central/ui';
import { useId } from 'react';
import { ROTULO_DE_CAMPO } from './classes.ts';

export type OpcaoDaEscolha<T extends string> = { readonly valor: T; readonly rotulo: string };

type Props<T extends string> = {
  readonly rotulo: string;
  readonly opcoes: ReadonlyArray<OpcaoDaEscolha<T>>;
  readonly valor: T;
  readonly aoEscolher: (valor: T) => void;
  readonly segmentada?: boolean;
};

const FOCO = 'focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-primary';

export function EscolhaEmBotoes<T extends string>({ rotulo, opcoes, valor, aoEscolher, segmentada }: Props<T>) {
  const id = useId();
  const junta = segmentada === true;
  return (
    <div role="radiogroup" aria-labelledby={id} className="flex flex-col gap-1.5">
      <span id={id} className={ROTULO_DE_CAMPO}>
        {rotulo}
      </span>
      <div className={cn('flex', junta ? 'border-2 border-foreground' : 'gap-2')}>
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
                'min-w-0 flex-1 px-2 text-base font-semibold',
                FOCO,
                junta ? 'h-12 border-r border-border last:border-r-0' : 'h-13 border-2 border-input',
                ativo ? 'bg-foreground text-background' : 'bg-card text-foreground active:bg-secondary',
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
