import { cn } from '@central/ui';
import { Calendar } from 'lucide-react';
import { diaComSemana } from './datas.ts';

export type PropsInterruptor = { readonly ligado: boolean; readonly aoAlternar: () => void };

export type PropsPainelDoRetroativo = PropsInterruptor & {
  readonly dia: string;
  readonly ontem: string;
  readonly valido: boolean;
  readonly foraDaJanela: boolean;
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
        'flex h-8 w-13 shrink-0 items-center rounded-full p-[3px] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground',
        ligado ? 'justify-end bg-status-warning' : 'justify-start border-2 border-input bg-secondary',
      )}
    >
      <span aria-hidden="true" className="size-6.5 rounded-full bg-card" />
    </button>
  );
}

export function PainelDoRetroativo({
  ligado,
  aoAlternar,
  dia,
  ontem,
  valido,
  foraDaJanela,
  aoMudarDia,
}: PropsPainelDoRetroativo) {
  return (
    <section
      aria-label="Lançamento retroativo"
      className="flex flex-col gap-4 border-2 border-status-warning bg-card p-4"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="flex flex-col">
          <span className="text-base leading-5 font-semibold">Lançamento retroativo</span>
          <span className="text-base leading-5">Só para administradores</span>
        </span>
        <Interruptor ligado={ligado} aoAlternar={aoAlternar} />
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="dia-da-correcao" className="text-base leading-5 font-semibold">
          Dia da fazenda em que aconteceu
        </label>
        <div className="relative flex h-14 items-center gap-2.5 border-2 border-input bg-card px-3.5 focus-within:border-foreground">
          <Calendar aria-hidden="true" size={20} className="shrink-0" />
          <span className="grow text-lg leading-5.5 font-semibold">
            {dia === '' ? 'Escolha o dia' : diaComSemana(dia)}
          </span>
          <input
            id="dia-da-correcao"
            type="date"
            max={ontem}
            value={dia}
            onChange={({ target }) => {
              aoMudarDia(target.value);
            }}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          />
        </div>
        <p className="text-base leading-5">Fuso da fazenda. Vai até ontem: o dia de hoje é o lançamento normal.</p>
        {valido ? null : (
          <p role="alert" className="text-base leading-6 font-semibold text-status-danger">
            Escolha um dia anterior a hoje.
          </p>
        )}
        {foraDaJanela ? (
          <p role="alert" className="text-base leading-6 font-semibold text-status-danger">
            O celular guarda 62 dias. Este dia já saiu da janela e o servidor vai recusar o lançamento.
          </p>
        ) : null}
      </div>
    </section>
  );
}
