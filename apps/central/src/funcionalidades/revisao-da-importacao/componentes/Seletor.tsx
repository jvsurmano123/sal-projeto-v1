export type OpcaoDoSeletor = { readonly valor: string; readonly rotulo: string };

export type AparenciaDoSeletor = 'padrao' | 'invalido';

export type DisponibilidadeDoSeletor = 'livre' | 'travado' | 'gravando';

export function Seletor(props: {
  readonly rotulo: string;
  readonly valor: string;
  readonly textoVazio: string;
  readonly opcoes: ReadonlyArray<OpcaoDoSeletor>;
  readonly aparencia?: AparenciaDoSeletor;
  readonly disponibilidade?: DisponibilidadeDoSeletor;
  readonly aoEscolher: (valor: string) => void;
}) {
  const { aparencia = 'padrao', disponibilidade = 'livre' } = props;
  return (
    <div className="relative flex w-full">
      <select
        aria-label={props.rotulo}
        aria-invalid={aparencia === 'invalido' || undefined}
        aria-busy={disponibilidade === 'gravando' || undefined}
        disabled={disponibilidade !== 'livre'}
        value={props.valor}
        onChange={(evento) => {
          props.aoEscolher(evento.target.value);
        }}
        className={[
          'h-9 w-full cursor-pointer appearance-none rounded-none bg-card pr-7 pl-2.5 font-body text-sm leading-5 tabular-nums disabled:cursor-default',
          aparencia === 'invalido' ? 'border-2 border-destructive' : 'border border-input',
          props.valor === '' ? 'text-muted-foreground' : 'text-foreground',
          disponibilidade === 'gravando' ? 'cursor-progress opacity-85' : '',
        ].join(' ')}
      >
        <option value="" disabled>
          {props.textoVazio}
        </option>
        {props.opcoes.map((opcao) => (
          <option key={opcao.valor} value={opcao.valor}>
            {opcao.rotulo}
          </option>
        ))}
      </select>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 font-body text-xs leading-5 text-muted-foreground"
      >
        ▾
      </span>
    </div>
  );
}
