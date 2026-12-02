import type { NomeNaPastagem } from '@central/aplicacao';
import { useId } from 'react';

export function CampoDoRetiro(props: {
  readonly retiros: ReadonlyArray<NomeNaPastagem>;
  readonly retiroId: string;
  readonly erro?: string | undefined;
  readonly aoMudar: (retiroId: string) => void;
}) {
  const id = useId();
  return (
    <div className="flex flex-1 flex-col gap-1.5">
      <label htmlFor={id} className="text-sm leading-[18px] font-medium text-foreground">
        Retiro
      </label>
      <select
        id={id}
        value={props.retiroId}
        aria-describedby={props.erro === undefined ? undefined : `${id}-erro`}
        aria-invalid={props.erro === undefined ? undefined : true}
        onChange={(evento) => {
          props.aoMudar(evento.target.value);
        }}
        className={`flex h-10 items-center bg-card px-3 text-sm leading-[18px] text-foreground ${props.erro === undefined ? 'border border-input' : 'border-2 border-destructive'}`}
      >
        {props.retiros.map((retiro) => (
          <option key={retiro.id} value={retiro.id}>
            {retiro.nome}
          </option>
        ))}
      </select>
      {props.erro === undefined ? null : (
        <p id={`${id}-erro`} className="text-sm leading-5 text-destructive">
          {props.erro}
        </p>
      )}
    </div>
  );
}
