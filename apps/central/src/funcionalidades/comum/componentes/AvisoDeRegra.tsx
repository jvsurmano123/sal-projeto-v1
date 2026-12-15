import { Info } from 'lucide-react';

export function AvisoDeRegra(props: { readonly titulo: string; readonly texto: string }) {
  return (
    <section
      role="note"
      aria-label={props.titulo}
      className="flex max-w-[720px] gap-2 border-l-3 border-status-info bg-status-info-soft p-3"
    >
      <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-status-info" />
      <div className="flex flex-col gap-0.5">
        <p className="text-sm leading-5 font-semibold text-foreground">{props.titulo}</p>
        <p className="text-sm leading-5 text-foreground">{props.texto}</p>
      </div>
    </section>
  );
}
