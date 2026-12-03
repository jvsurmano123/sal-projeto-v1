import { Calendar } from 'lucide-react';

type Props = { readonly rotulo: string; readonly texto: string; readonly comIcone?: boolean };

export function DiaDoLancamento({ rotulo, texto, comIcone }: Props) {
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-base leading-5 font-semibold text-foreground">{rotulo}</p>
      <p className="flex h-14 items-center gap-2.5 border-2 border-input bg-card px-3 text-lg text-foreground tabular-nums">
        {comIcone === true ? <Calendar aria-hidden="true" size={20} className="shrink-0" /> : null}
        {texto}
      </p>
    </div>
  );
}
