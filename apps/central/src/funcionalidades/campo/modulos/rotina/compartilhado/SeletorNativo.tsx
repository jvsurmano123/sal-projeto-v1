import { useId } from 'react';

export type OpcaoDoSeletor = { readonly valor: string; readonly rotulo: string };

type Props = {
  readonly rotulo: string;
  readonly vazio: string;
  readonly opcoes: ReadonlyArray<OpcaoDoSeletor>;
  readonly valor: string;
  readonly aoEscolher: (valor: string) => void;
};

export function SeletorNativo({ rotulo, vazio, opcoes, valor, aoEscolher }: Props) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-base font-semibold text-foreground">
        {rotulo}
      </label>
      <select
        id={id}
        value={valor}
        onChange={(evento) => {
          aoEscolher(evento.target.value);
        }}
        className="h-12 w-full rounded-none border-2 border-input bg-card px-3 text-base text-foreground focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground"
      >
        <option value="">{vazio}</option>
        {opcoes.map((opcao) => (
          <option key={opcao.valor} value={opcao.valor}>
            {opcao.rotulo}
          </option>
        ))}
      </select>
    </div>
  );
}
