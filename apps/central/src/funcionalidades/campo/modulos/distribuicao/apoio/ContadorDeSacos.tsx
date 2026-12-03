import { Minus, Plus } from 'lucide-react';
import { lerQuantidade } from './numeros.ts';

const PASSO =
  'flex h-18 w-18 shrink-0 items-center justify-center border-2 border-foreground bg-card focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground active:bg-secondary';

export type PropsContadorDeSacos = {
  readonly rotulo: string;
  readonly sacos: number;
  readonly aoMudar: (sacos: number) => void;
};

export function ContadorDeSacos({ rotulo, sacos, aoMudar }: PropsContadorDeSacos) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="sacos-do-cocho" className="text-base leading-5 font-semibold">
        {rotulo}
      </label>
      <div className="flex">
        <button
          type="button"
          aria-label="Menos um saco"
          onClick={() => {
            aoMudar(Math.max(0, sacos - 1));
          }}
          className={PASSO}
        >
          <Minus aria-hidden="true" size={28} strokeWidth={3} />
        </button>
        <div className="flex min-w-0 grow items-center justify-center gap-2 border-y-2 border-foreground bg-card">
          <input
            id="sacos-do-cocho"
            inputMode="numeric"
            value={String(sacos)}
            onChange={({ target }) => {
              const lido = lerQuantidade(target.value);
              aoMudar(lido === null ? 0 : Math.max(0, Math.trunc(lido)));
            }}
            className="w-20 bg-transparent text-center text-4xl font-bold tabular-nums outline-none"
          />
          <span className="text-lg leading-5.5 font-medium">sacos</span>
        </div>
        <button
          type="button"
          aria-label="Mais um saco"
          onClick={() => {
            aoMudar(sacos + 1);
          }}
          className={PASSO}
        >
          <Plus aria-hidden="true" size={28} strokeWidth={3} />
        </button>
      </div>
    </div>
  );
}
