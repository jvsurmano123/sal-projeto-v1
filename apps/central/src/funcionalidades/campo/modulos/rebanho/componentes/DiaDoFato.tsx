import { Calendar } from 'lucide-react';
import { diaCompletoEDiaDaSemana, diaEDiaDaSemana } from '../apoioDoRebanho.ts';
import { EntradaDoDia } from '../../../componentes/EntradaDoDia.tsx';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';

export type PropsDiaDoFato = {
  readonly rotulo?: string;
  readonly completo?: boolean;
  readonly dica?: string;
};

export function DiaDoFato({ rotulo = 'Dia', completo = false, dica }: PropsDiaDoFato) {
  const { diaDoLancamento, campo } = useFazendaNoCampo();
  const texto = completo ? diaCompletoEDiaDaSemana(diaDoLancamento) : diaEDiaDaSemana(diaDoLancamento);
  const hoje = completo && diaDoLancamento === campo.hoje ? ' (hoje)' : '';
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="text-base leading-5 font-semibold">{rotulo}</span>
      <div className="relative flex h-14 items-center gap-2.5 border-2 border-input bg-card px-3 text-base focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-foreground">
        {completo ? <Calendar aria-hidden="true" size={20} className="shrink-0" /> : null}
        <span aria-hidden="true" className="truncate">{`${texto}${hoje}`}</span>
        <EntradaDoDia rotulo={`${rotulo}: ${texto}${hoje}`} />
      </div>
      {dica === undefined ? null : <span className="text-base leading-5">{dica}</span>}
    </div>
  );
}
