import { useId } from 'react';

type Props = {
  readonly rotulo: string;
  readonly valor: string;
  readonly aoMudar: (valor: string) => void;
  readonly detalhe?: string | undefined;
};

export function CampoDoKm({ rotulo, valor, aoMudar, detalhe }: Props) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-base leading-5 font-semibold text-foreground">
        {rotulo}
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          inputMode="decimal"
          value={valor}
          onChange={(evento) => {
            aoMudar(evento.target.value);
          }}
          className="h-14 min-w-0 grow rounded-none border-2 border-foreground bg-card px-3 text-right text-2xl leading-[30px] font-bold text-foreground tabular-nums"
        />
        <span className="flex h-14 w-18 shrink-0 items-center justify-center bg-secondary text-base text-foreground">
          km
        </span>
      </div>
      {detalhe === undefined ? null : <p className="text-[15px] leading-[18px] font-semibold">{detalhe}</p>}
    </div>
  );
}
