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
    <fieldset className="flex flex-col gap-2">
      <legend className="pb-2 text-lg leading-6 font-semibold">Para onde vai o gado?</legend>
      {MODOS.map(({ valor, rotulo }) => (
        <label
          key={valor}
          className={cn(
            'flex min-h-14 cursor-pointer items-center gap-3 border-2 bg-card px-3 text-base leading-5',
            modo === valor ? 'border-primary bg-status-ok-soft' : 'border-input',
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
            className="size-6 accent-primary"
          />
          {rotulo(total)}
        </label>
      ))}
    </fieldset>
  );
}
