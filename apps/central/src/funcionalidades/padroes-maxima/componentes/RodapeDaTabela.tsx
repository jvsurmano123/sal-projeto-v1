export function RodapeDaTabela(props: { readonly erro: string | null; readonly nota: string }) {
  return (
    <>
      {props.erro === null ? null : (
        <p role="alert" className="text-[13px] leading-5 text-destructive">
          {props.erro}
        </p>
      )}
      <p className="text-[13px] leading-5 text-muted-foreground">{props.nota}</p>
    </>
  );
}
