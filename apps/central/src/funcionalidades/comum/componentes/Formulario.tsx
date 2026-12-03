import { useId, type ComponentProps, type ReactNode } from 'react';

const CAIXA =
  'w-full min-w-0 rounded-none border border-input bg-card px-3 text-sm text-foreground disabled:border-border disabled:bg-secondary disabled:opacity-55 aria-invalid:border-2 aria-invalid:border-destructive';

function Moldura(props: {
  readonly id: string;
  readonly rotulo: string;
  readonly erro?: string | undefined;
  readonly children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={props.id} className="text-rotulo font-medium text-foreground">
        {props.rotulo}
      </label>
      {props.children}
      {props.erro === undefined ? null : (
        <p id={`${props.id}-erro`} role="alert" className="text-rotulo text-destructive">
          {props.erro}
        </p>
      )}
    </div>
  );
}

function ligarErro(id: string, erro: string | undefined) {
  return {
    'aria-invalid': erro === undefined ? undefined : true,
    'aria-describedby': erro === undefined ? undefined : `${id}-erro`,
  };
}

export type OpcaoDaEscolha = { readonly valor: string; readonly rotulo: string };

export function Escolha(
  props: Pick<ComponentProps<'select'>, 'disabled'> & {
    readonly rotulo: string;
    readonly valor: string;
    readonly opcoes: ReadonlyArray<OpcaoDaEscolha>;
    readonly aoMudar: (valor: string) => void;
    readonly erro?: string | undefined;
  },
) {
  const id = useId();
  return (
    <Moldura id={id} rotulo={props.rotulo} erro={props.erro}>
      <select
        id={id}
        value={props.valor}
        disabled={props.disabled}
        {...ligarErro(id, props.erro)}
        onChange={(evento) => {
          props.aoMudar(evento.target.value);
        }}
        className={`${CAIXA} h-11 md:h-10`}
      >
        {props.opcoes.map(({ valor, rotulo }) => (
          <option key={valor} value={valor}>
            {rotulo}
          </option>
        ))}
      </select>
    </Moldura>
  );
}

export function TextoLongo(props: {
  readonly rotulo: string;
  readonly valor: string;
  readonly aoMudar: (valor: string) => void;
  readonly erro?: string | undefined;
  readonly linhas?: number;
}) {
  const id = useId();
  return (
    <Moldura id={id} rotulo={props.rotulo} erro={props.erro}>
      <textarea
        id={id}
        value={props.valor}
        rows={props.linhas ?? 3}
        {...ligarErro(id, props.erro)}
        onChange={(evento) => {
          props.aoMudar(evento.target.value);
        }}
        className={`${CAIXA} py-2`}
      />
    </Moldura>
  );
}

export function Entrada(
  props: Omit<ComponentProps<'input'>, 'id' | 'className' | 'onChange' | 'value'> & {
    readonly rotulo: string;
    readonly valor: string;
    readonly aoMudar: (valor: string) => void;
    readonly erro?: string | undefined;
  },
) {
  const id = useId();
  const { rotulo, valor, aoMudar, erro, ...resto } = props;
  return (
    <Moldura id={id} rotulo={rotulo} erro={erro}>
      <input
        {...resto}
        id={id}
        value={valor}
        {...ligarErro(id, erro)}
        onChange={(evento) => {
          aoMudar(evento.target.value);
        }}
        className={`${CAIXA} h-11 md:h-10`}
      />
    </Moldura>
  );
}

export function Marcador(
  props: Pick<ComponentProps<'input'>, 'checked' | 'disabled'> & {
    readonly rotulo: string;
    readonly aoMudar: (marcado: boolean) => void;
  },
) {
  return (
    <label className="flex min-h-11 items-center gap-2.5 text-sm text-foreground md:min-h-8">
      <input
        type="checkbox"
        checked={props.checked}
        disabled={props.disabled}
        onChange={(evento) => {
          props.aoMudar(evento.target.checked);
        }}
        className="size-5 shrink-0 accent-primary"
      />
      {props.rotulo}
    </label>
  );
}

export function Filtros<V extends string>(props: {
  readonly rotulo: string;
  readonly opcoes: ReadonlyArray<{ readonly valor: V; readonly rotulo: string }>;
  readonly ativo: V;
  readonly aoMudar: (valor: V) => void;
}) {
  return (
    <div role="group" aria-label={props.rotulo} className="flex flex-wrap gap-2">
      {props.opcoes.map(({ valor, rotulo }) => (
        <button
          key={valor}
          type="button"
          aria-pressed={valor === props.ativo}
          onClick={() => {
            props.aoMudar(valor);
          }}
          className={`h-11 rounded-[3px] border px-3 text-[13px] font-medium md:h-8 ${valor === props.ativo ? 'border-foreground bg-foreground text-background' : 'border-input bg-card text-foreground hover:bg-secondary'}`}
        >
          {rotulo}
        </button>
      ))}
    </div>
  );
}
