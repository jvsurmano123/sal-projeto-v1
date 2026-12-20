import { Minus, Plus } from 'lucide-react';
import { lerQuantidade } from './numeros.ts';
import { rolarParaVisivel } from './rolarParaVisivel.ts';

const PASSO =
  'flex h-18 w-18 shrink-0 items-center justify-center border-2 border-foreground bg-card focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground active:bg-secondary aria-disabled:border-dashed aria-disabled:border-input aria-disabled:bg-secondary';

export const CAMPO_DE_SACOS = 'sacos-do-cocho';

export type PropsContadorDeSacos = {
  readonly rotulo: string;
  readonly sacos: number | null;
  readonly aoMudar: (sacos: number | null) => void;
  readonly dicaId?: string | null;
};

export function ContadorDeSacos({ rotulo, sacos, aoMudar, dicaId = null }: PropsContadorDeSacos) {
  const semQuantidade = sacos === null || sacos <= 0;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={CAMPO_DE_SACOS} className="text-base leading-5 font-semibold">
        {rotulo}
      </label>
      <div className="flex">
        <button
          type="button"
          aria-label="Menos um saco"
          aria-disabled={semQuantidade ? 'true' : undefined}
          onClick={() => {
            if (sacos !== null && sacos > 0) aoMudar(sacos - 1);
          }}
          className={PASSO}
        >
          <Minus aria-hidden="true" size={28} strokeWidth={3} />
        </button>
        <div className="flex min-w-0 grow items-center justify-center gap-2 border-y-2 border-foreground bg-card">
          <input
            id={CAMPO_DE_SACOS}
            inputMode="numeric"
            placeholder="—"
            aria-describedby={dicaId ?? undefined}
            value={sacos === null ? '' : String(sacos)}
            onFocus={(evento) => {
              rolarParaVisivel(evento.currentTarget);
            }}
            onChange={({ target }) => {
              const lido = lerQuantidade(target.value);
              aoMudar(lido === null ? null : Math.max(0, Math.trunc(lido)));
            }}
            className="w-20 bg-transparent text-center text-4xl font-bold tabular-nums outline-none"
          />
          <span className="text-lg leading-5.5 font-medium">sacos</span>
        </div>
        <button
          type="button"
          aria-label="Mais um saco"
          onClick={() => {
            aoMudar((sacos ?? 0) + 1);
          }}
          className={PASSO}
        >
          <Plus aria-hidden="true" size={28} strokeWidth={3} />
        </button>
      </div>
    </div>
  );
}
