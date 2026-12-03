import { Calendar } from 'lucide-react';
import { diaCompletoEDiaDaSemana, diaEDiaDaSemana } from '../apoioDoRebanho.ts';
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
      <p
        aria-label={`${rotulo}: ${texto}${hoje}`}
        className="flex h-14 items-center gap-2.5 border-2 border-input bg-card px-3 text-base"
      >
        {completo ? <Calendar aria-hidden="true" size={20} className="shrink-0" /> : null}
        <span className="truncate">{`${texto}${hoje}`}</span>
      </p>
      {dica === undefined ? null : <span className="text-base leading-5">{dica}</span>}
    </div>
  );
}
