import { useId } from 'react';
import { ANEL_DE_FOCO, ROTULO_DE_CAMPO } from './classes.ts';

type Props = {
  readonly rotulo: string;
  readonly valor: string;
  readonly aoMudar: (valor: string) => void;
};

export function CampoDeData({ rotulo, valor, aoMudar }: Props) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className={ROTULO_DE_CAMPO}>
        {rotulo}
      </label>
      <input
        id={id}
        type="date"
        value={valor}
        onChange={(evento) => {
          aoMudar(evento.target.value);
        }}
        className={`h-14 w-full min-w-0 rounded-none border-2 border-input bg-card px-3 text-base text-foreground tabular-nums ${ANEL_DE_FOCO}`}
      />
    </div>
  );
}
