import { useId } from 'react';

export function Seletor(props: {
  readonly rotulo: string;
  readonly valor: string;
  readonly opcoes: readonly { readonly valor: string; readonly rotulo: string }[];
  readonly aoMudar: (valor: string) => void;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] leading-4 font-medium text-foreground">
        {props.rotulo}
      </label>
      <select
        id={id}
        value={props.valor}
        onChange={(evento) => {
          props.aoMudar(evento.target.value);
        }}
        className="h-11 border border-input bg-card px-3 text-sm text-foreground lg:h-10"
      >
        {props.opcoes.map((opcao) => (
          <option key={opcao.valor} value={opcao.valor}>
            {opcao.rotulo}
          </option>
        ))}
      </select>
    </div>
  );
}
