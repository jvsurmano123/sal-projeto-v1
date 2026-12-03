import { diaCurto } from '../../../componentes/formatos.ts';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';

export function DiaDoFato() {
  const { diaDoLancamento } = useFazendaNoCampo();
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-base leading-5 font-medium">Dia</span>
      <p
        aria-label={`Dia do fato: ${diaCurto(diaDoLancamento)}`}
        className="flex min-h-12 flex-col justify-center border-2 border-input bg-secondary px-3 text-base leading-5"
      >
        <span>{diaCurto(diaDoLancamento)}</span>
        <span className="text-base">dia da fazenda</span>
      </p>
    </div>
  );
}
