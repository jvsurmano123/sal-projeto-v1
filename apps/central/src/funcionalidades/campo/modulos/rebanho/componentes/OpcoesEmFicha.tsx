import { cn } from '@central/ui';

export type OpcaoEmFicha = { readonly valor: string; readonly rotulo: string };

export type PropsOpcoesEmFicha = {
  readonly rotulo: string;
  readonly valor: string;
  readonly opcoes: ReadonlyArray<OpcaoEmFicha>;
  readonly aoEscolher: (valor: string) => void;
};

export function OpcoesEmFicha({ rotulo, valor, opcoes, aoEscolher }: PropsOpcoesEmFicha) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-base leading-5 font-semibold">{rotulo}</span>
      <div role="radiogroup" aria-label={rotulo} className="flex gap-2">
        {opcoes.map((opcao) => (
          <button
            key={opcao.valor}
            type="button"
            role="radio"
            aria-checked={opcao.valor === valor}
            onClick={() => {
              aoEscolher(opcao.valor);
            }}
            className={cn(
              'h-13 min-w-0 flex-1 px-2 text-base font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground',
              opcao.valor === valor ? 'bg-foreground text-background' : 'border-2 border-input bg-card text-foreground',
            )}
          >
            {opcao.rotulo}
          </button>
        ))}
      </div>
    </div>
  );
}
