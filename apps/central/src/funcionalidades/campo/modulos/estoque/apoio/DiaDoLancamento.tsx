import { Calendar } from 'lucide-react';
import { EntradaDoDia } from '../../../componentes/EntradaDoDia.tsx';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';
import { diaComSemana } from './datas.ts';

export function DiaDoLancamento({ rotulo }: { readonly rotulo: string }) {
  const { diaDoLancamento, campo } = useFazendaNoCampo();
  const texto = `${diaComSemana(diaDoLancamento)}${diaDoLancamento === campo.hoje ? ' (hoje)' : ''}`;
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-base leading-5 font-semibold">{rotulo}</span>
      <div className="relative flex h-14 items-center gap-2.5 border-2 border-input bg-card px-3.5 text-[17px] leading-5.5 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-foreground">
        <Calendar aria-hidden="true" size={20} className="shrink-0" />
        <span aria-hidden="true">{texto}</span>
        <EntradaDoDia rotulo={`${rotulo}: ${texto}`} />
      </div>
    </div>
  );
}
