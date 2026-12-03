import { useEffect } from 'react';
import { useFazendaNoCampo } from '../dados/fazendaNoCampo.tsx';

export function EntradaDoDia({ rotulo }: { readonly rotulo: string }) {
  const { campo, diaDoLancamento, modoCorrecao, escolherDia } = useFazendaNoCampo();
  useEffect(
    () => () => {
      escolherDia(null);
    },
    [escolherDia],
  );
  if (modoCorrecao !== null) return null;
  return (
    <input
      type="date"
      aria-label={rotulo}
      value={diaDoLancamento}
      max={campo.hoje}
      required
      onChange={(evento) => {
        const dia = evento.target.value;
        escolherDia(dia === '' || dia > campo.hoje ? null : dia);
      }}
      className="absolute inset-0 size-full cursor-pointer opacity-0"
    />
  );
}
