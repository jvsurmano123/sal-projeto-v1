import { Calendar } from 'lucide-react';
import { diaCurto } from '../../../componentes/formatos.ts';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';

export function DiaDoLancamento({ rotulo }: { readonly rotulo: string }) {
  const { diaDoLancamento, campo } = useFazendaNoCampo();
  return (
    <div className="flex flex-col gap-2">
      <span className="text-lg leading-6 font-semibold">{rotulo}</span>
      <p className="flex items-center gap-3 border-2 border-input bg-card px-3 py-4 text-lg">
        <Calendar aria-hidden="true" size={24} className="shrink-0" />
        {`${diaCurto(diaDoLancamento)}${diaDoLancamento === campo.hoje ? ' (hoje)' : ''}`}
      </p>
    </div>
  );
}
