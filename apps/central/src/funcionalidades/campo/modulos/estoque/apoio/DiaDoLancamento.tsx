import { Calendar } from 'lucide-react';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';
import { diaComSemana } from './datas.ts';

export function DiaDoLancamento({ rotulo }: { readonly rotulo: string }) {
  const { diaDoLancamento, campo } = useFazendaNoCampo();
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-base leading-5 font-semibold">{rotulo}</span>
      <p className="flex h-14 items-center gap-2.5 border-2 border-input bg-card px-3.5 text-[17px] leading-5.5">
        <Calendar aria-hidden="true" size={20} className="shrink-0" />
        {`${diaComSemana(diaDoLancamento)}${diaDoLancamento === campo.hoje ? ' (hoje)' : ''}`}
      </p>
    </div>
  );
}
