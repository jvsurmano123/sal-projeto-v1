import { cn } from '@central/ui';
import { Calendar } from 'lucide-react';

export type PropsInterruptor = { readonly ligado: boolean; readonly aoAlternar: () => void };

export type PropsPainelDoRetroativo = PropsInterruptor & {
  readonly dia: string;
  readonly ontem: string;
  readonly valido: boolean;
  readonly aoMudarDia: (dia: string) => void;
};

function Interruptor({ ligado, aoAlternar }: PropsInterruptor) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={ligado}
      aria-label="Modo correção"
      onClick={aoAlternar}
      className={cn(
        'flex h-9 w-16 shrink-0 items-center rounded-full p-1 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground',
        ligado ? 'justify-end bg-status-warning' : 'justify-start border-2 border-input bg-secondary',
      )}
    >
      <span aria-hidden="true" className="size-7 rounded-full bg-card" />
    </button>
  );
}

export function PainelDoRetroativo({ ligado, aoAlternar, dia, ontem, valido, aoMudarDia }: PropsPainelDoRetroativo) {
  return (
    <section
      aria-label="Lançamento retroativo"
      className="flex flex-col gap-3 border-2 border-status-warning bg-card p-4"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="flex flex-col">
          <span className="text-lg leading-6 font-semibold">Lançamento retroativo</span>
          <span className="text-base leading-5">Só para administradores</span>
        </span>
        <Interruptor ligado={ligado} aoAlternar={aoAlternar} />
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="dia-da-correcao" className="text-lg leading-6 font-semibold">
          Dia da fazenda em que aconteceu
        </label>
        <div className="flex items-center gap-3 border-2 border-input bg-card px-3">
          <Calendar aria-hidden="true" size={24} className="shrink-0" />
          <input
            id="dia-da-correcao"
            type="date"
            max={ontem}
            value={dia}
            onChange={({ target }) => {
              aoMudarDia(target.value);
            }}
            className="h-14 min-w-0 grow bg-transparent text-lg font-semibold outline-none"
          />
        </div>
        <p className="text-base leading-6">Fuso da fazenda. Vai até ontem, nunca no futuro.</p>
        {valido ? null : (
          <p role="alert" className="text-base leading-6 font-semibold text-status-danger">
            Escolha um dia anterior a hoje.
          </p>
        )}
      </div>
    </section>
  );
}
