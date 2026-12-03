import { useId } from 'react';

type Props = {
  readonly rotulo: string;
  readonly valor: string;
  readonly aoMudar: (valor: string) => void;
};

export function CampoDeData({ rotulo, valor, aoMudar }: Props) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-base font-semibold text-foreground">
        {rotulo}
      </label>
      <input
        id={id}
        type="date"
        value={valor}
        onChange={(evento) => {
          aoMudar(evento.target.value);
        }}
        className="h-12 w-full rounded-none border-2 border-input bg-card px-3 text-base text-foreground tabular-nums focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground"
      />
    </div>
  );
}
