import { useId, useState, type ComponentProps } from 'react';

export type PropsCampoDeEntrada = Omit<ComponentProps<'input'>, 'type' | 'children'> & {
  readonly rotulo: string;
  readonly erro?: string | undefined;
  readonly tipo: 'email' | 'senha' | 'texto';
};

type Visibilidade = 'escondida' | 'visivel';

function BotaoDeMostrar(props: { readonly visibilidade: Visibilidade; readonly aoTrocar: () => void }) {
  const visivel = props.visibilidade === 'visivel';
  return (
    <button
      type="button"
      aria-pressed={visivel}
      onClick={props.aoTrocar}
      className="flex h-full min-w-11 shrink-0 items-center justify-center px-3.5 text-[13px] leading-4 font-medium text-primary"
    >
      {visivel ? 'Esconder' : 'Mostrar'}
    </button>
  );
}

export function CampoDeEntrada(props: PropsCampoDeEntrada) {
  const { rotulo, erro, tipo, id, ...resto } = props;
  const idGerado = useId();
  const idDoCampo = id ?? idGerado;
  const idDoErro = `${idDoCampo}-erro`;
  const [visibilidade, setVisibilidade] = useState<Visibilidade>('escondida');
  const caixa = erro === undefined ? 'border border-input' : 'border-2 border-destructive';
  const tipoDoInput = tipo === 'email' ? 'email' : tipo === 'texto' || visibilidade === 'visivel' ? 'text' : 'password';

  return (
    <div className="flex flex-col gap-1.5 font-body">
      <label
        htmlFor={idDoCampo}
        className="text-base leading-[22px] font-medium text-foreground md:text-sm md:leading-5"
      >
        {rotulo}
      </label>
      <div
        className={`flex h-14 items-center bg-card has-focus-visible:border-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring md:h-12 ${caixa}`}
      >
        <input
          {...resto}
          id={idDoCampo}
          type={tipoDoInput}
          aria-invalid={erro !== undefined || undefined}
          aria-describedby={erro === undefined ? undefined : idDoErro}
          className="h-full min-w-0 flex-1 bg-transparent px-3.5 text-[17px] text-foreground outline-none md:text-base"
        />
        {tipo === 'senha' ? (
          <BotaoDeMostrar
            visibilidade={visibilidade}
            aoTrocar={() => {
              setVisibilidade(visibilidade === 'visivel' ? 'escondida' : 'visivel');
            }}
          />
        ) : null}
      </div>
      {erro === undefined ? null : (
        <p id={idDoErro} className="text-rotulo text-destructive">
          {erro}
        </p>
      )}
    </div>
  );
}
