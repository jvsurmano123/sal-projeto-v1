import { ChevronRight } from 'lucide-react';
import { ANEL_DE_FOCO, ANEL_DE_FOCO_NA_CAIXA, ROTULO_DE_CAMPO } from '../compartilhado/classes.ts';

type Opcao = { readonly valor: string; readonly rotulo: string };

type Props = {
  readonly rotulo: string;
  readonly opcoes: ReadonlyArray<Opcao>;
  readonly valor: string;
  readonly aoEscolher: (valor: string) => void;
};

function SeletorSobreposto({ rotulo, opcoes, valor, aoEscolher }: Props) {
  return (
    <select
      aria-label={rotulo}
      value={valor}
      onChange={(evento) => {
        aoEscolher(evento.target.value);
      }}
      className={`absolute inset-0 size-full cursor-pointer appearance-none opacity-0 ${ANEL_DE_FOCO}`}
    >
      {opcoes.map((opcao) => (
        <option key={opcao.valor} value={opcao.valor}>
          {opcao.rotulo}
        </option>
      ))}
    </select>
  );
}

function rotuloEscolhido({ opcoes, valor }: Props): string {
  return opcoes.find((opcao) => opcao.valor === valor)?.rotulo ?? '';
}

export function CaixaDeEscolha(props: Props) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      <span aria-hidden="true" className={ROTULO_DE_CAMPO}>
        {props.rotulo}
      </span>
      <div
        className={`relative flex h-13 items-center border-2 border-input bg-card px-2.5 text-base text-foreground ${ANEL_DE_FOCO_NA_CAIXA}`}
      >
        {rotuloEscolhido(props)}
        <SeletorSobreposto {...props} />
      </div>
    </div>
  );
}

export function LinhaDeEscolha(props: Props) {
  return (
    <div className="relative flex min-h-13 items-center justify-between border-b border-border px-3 text-base text-foreground last:border-b-0">
      {props.rotulo}
      <span className="flex items-center font-semibold">
        {rotuloEscolhido(props)}
        <ChevronRight aria-hidden="true" size={20} />
      </span>
      <SeletorSobreposto {...props} />
    </div>
  );
}
