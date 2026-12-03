export type OpcaoDaCelula = { readonly valor: string; readonly rotulo: string };

function classesDaCelula(alterada: 'sim' | 'nao'): string {
  return alterada === 'sim'
    ? 'border border-border bg-status-warning-soft'
    : 'border border-transparent bg-transparent hover:border-input';
}

export function CelulaDeTexto(props: {
  readonly rotulo: string;
  readonly valor: string;
  readonly original: string | null;
  readonly opcoes: ReadonlyArray<OpcaoDaCelula>;
  readonly aoMudar: (valor: string) => void;
}) {
  const alterada = props.valor !== props.original;
  const classes = `h-9 w-full rounded-none px-2 text-sm ${classesDaCelula(alterada ? 'sim' : 'nao')}`;
  return (
    <span className="relative flex items-center">
      {alterada ? (
        <span aria-hidden="true" className="absolute -left-1 text-xs">
          •
        </span>
      ) : null}
      {props.opcoes.length === 0 ? (
        <input
          aria-label={props.rotulo}
          value={props.valor}
          onChange={(evento) => {
            props.aoMudar(evento.target.value);
          }}
          className={classes}
        />
      ) : (
        <select
          aria-label={props.rotulo}
          value={props.valor}
          onChange={(evento) => {
            props.aoMudar(evento.target.value);
          }}
          className={classes}
        >
          {props.opcoes.map((opcao) => (
            <option key={opcao.valor} value={opcao.valor}>
              {opcao.rotulo}
            </option>
          ))}
        </select>
      )}
    </span>
  );
}
