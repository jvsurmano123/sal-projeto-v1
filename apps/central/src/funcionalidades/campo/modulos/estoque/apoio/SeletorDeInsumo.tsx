import type { InsumoDoCampo } from '@central/dominio';
import { ChevronDown } from 'lucide-react';
import { numero } from '../../../componentes/formatos.ts';

export type PropsSeletorDeInsumo = {
  readonly rotulo: string;
  readonly insumos: ReadonlyArray<InsumoDoCampo>;
  readonly valor: string;
  readonly aoMudar: (insumoId: string) => void;
};

export function SeletorDeInsumo({ rotulo, insumos, valor, aoMudar }: PropsSeletorDeInsumo) {
  const atual = insumos.find(({ id }) => id === valor);
  return (
    <label className="flex flex-col gap-1.5 text-base leading-5 font-semibold">
      {rotulo}
      <span className="relative flex">
        <select
          value={valor}
          onChange={({ target }) => {
            aoMudar(target.value);
          }}
          className="h-14 w-full appearance-none border-2 border-input bg-card pr-11 pl-3.5 text-[17px] leading-5.5 font-normal"
        >
          {insumos.map(({ id, nome }) => (
            <option key={id} value={id}>
              {nome}
            </option>
          ))}
        </select>
        <ChevronDown aria-hidden="true" size={20} className="pointer-events-none absolute top-4 right-3.5" />
      </span>
      {atual === undefined ? null : (
        <span className="text-base leading-5 font-normal">{`Saldo hoje: ${numero(atual.quilos, 1)} kg`}</span>
      )}
    </label>
  );
}
