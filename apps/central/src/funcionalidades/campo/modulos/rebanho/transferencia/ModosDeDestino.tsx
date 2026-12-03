import { cn } from '@central/ui';
import { numero } from '../../../componentes/formatos.ts';
import { modoDoValor, type ModoDeDestino } from './estadoDaTransferencia.ts';

const MODOS: ReadonlyArray<{ readonly valor: ModoDeDestino; readonly rotulo: (total: number) => string }> = [
  { valor: 'todos', rotulo: (total) => `Mover todos os ${numero(total)} para um pasto` },
  { valor: 'dividir', rotulo: () => 'Dividir entre vários pastos (parcial)' },
  { valor: 'outro_retiro', rotulo: () => 'Outro retiro (o capataz de lá aprova)' },
];

export type PropsModosDeDestino = {
  readonly modo: ModoDeDestino;
  readonly total: number;
  readonly aoEscolher: (modo: ModoDeDestino) => void;
};

export function ModosDeDestino({ modo, total, aoEscolher }: PropsModosDeDestino) {
  return (
    <fieldset className="flex flex-col gap-2.5">
      <legend className="pb-2.5 font-body text-lg leading-5.5 font-semibold">Para onde vai o gado?</legend>
      {MODOS.map(({ valor, rotulo }) => (
        <label
          key={valor}
          className={cn(
            'flex min-h-14 cursor-pointer items-center gap-3 border-2 bg-card px-3.5 py-2 text-base leading-5 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-foreground',
            modo === valor ? 'border-primary font-semibold' : 'border-input',
          )}
        >
          <input
            type="radio"
            name="modo-de-destino"
            value={valor}
            checked={modo === valor}
            onChange={(evento) => {
              aoEscolher(modoDoValor(evento.target.value));
            }}
            className="size-5.5 shrink-0 appearance-none rounded-full border-2 border-input checked:border-6 checked:border-primary"
          />
          {rotulo(total)}
        </label>
      ))}
    </fieldset>
  );
}
