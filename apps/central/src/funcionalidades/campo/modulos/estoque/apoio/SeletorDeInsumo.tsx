import type { InsumoDoCampo } from '@central/dominio';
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
    <label className="flex flex-col gap-2 text-lg leading-6 font-semibold">
      {rotulo}
      <select
        value={valor}
        onChange={({ target }) => {
          aoMudar(target.value);
        }}
        className="h-14 border-2 border-input bg-card px-3 text-lg font-normal"
      >
        {insumos.map(({ id, nome }) => (
          <option key={id} value={id}>
            {nome}
          </option>
        ))}
      </select>
      {atual === undefined ? null : (
        <span className="text-base leading-5 font-normal">{`Saldo hoje: ${numero(atual.quilos, 1)} kg`}</span>
      )}
    </label>
  );
}
