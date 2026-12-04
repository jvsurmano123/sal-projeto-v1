export function Indisponivel(props: { readonly motivo: string }) {
  return (
    <section
      role="status"
      className="flex max-w-[640px] flex-col gap-1 border border-dashed border-muted-foreground bg-secondary p-4"
    >
      <p className="text-sm leading-5 font-semibold text-foreground">Indisponível</p>
      <p className="text-sm leading-5 text-muted-foreground">{props.motivo}</p>
    </section>
  );
}
