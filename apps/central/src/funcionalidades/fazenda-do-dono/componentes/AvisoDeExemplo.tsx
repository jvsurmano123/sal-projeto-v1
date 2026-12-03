export function AvisoDeExemplo(props: { readonly mensagem: string | null; readonly prefixo?: string }) {
  if (props.mensagem === null) return null;
  return (
    <p
      role="status"
      className="border-l-3 border-status-info bg-status-info-soft p-3 text-sm leading-5 text-foreground"
    >
      {props.prefixo ?? 'Exemplo: nada foi gravado.'} {props.mensagem}
    </p>
  );
}
