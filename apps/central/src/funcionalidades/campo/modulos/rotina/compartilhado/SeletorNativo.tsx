import { ChevronDown } from 'lucide-react';
import { useId } from 'react';
import { ANEL_DE_FOCO, ROTULO_DE_CAMPO } from './classes.ts';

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
      <label htmlFor={id} className={ROTULO_DE_CAMPO}>
        {rotulo}
      </label>
      <div className="relative">
        <select
          id={id}
          value={valor}
          onChange={(evento) => {
            aoEscolher(evento.target.value);
          }}
          className={`h-14 w-full appearance-none rounded-none border-2 border-input bg-card pr-11 pl-3 text-base text-foreground ${ANEL_DE_FOCO}`}
        >
          <option value="">{vazio}</option>
          {opcoes.map((opcao) => (
            <option key={opcao.valor} value={opcao.valor}>
              {opcao.rotulo}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden="true"
          size={20}
          className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-foreground"
        />
      </div>
    </div>
  );
}
