import type { InsumoDoCampo } from '@central/dominio';
import { NumeroComUnidade } from '@central/ui';
import { Plus, Trash2 } from 'lucide-react';
import type { ExtraDaBatida } from './calculosDaBatida.ts';

export type PropsExtrasDaBatida = {
  readonly insumos: ReadonlyArray<InsumoDoCampo>;
  readonly extras: ReadonlyArray<ExtraDaBatida>;
  readonly aoMudar: (extras: ReadonlyArray<ExtraDaBatida>) => void;
};

export function ExtrasDaBatida({ insumos, extras, aoMudar }: PropsExtrasDaBatida) {
  const primeiro = insumos[0];
  const trocar = (indice: number, parte: Partial<ExtraDaBatida>) => {
    aoMudar(extras.map((extra, posicao) => (posicao === indice ? { ...extra, ...parte } : extra)));
  };
  return (
    <div className="flex flex-col gap-3">
      {extras.map((extra, indice) => (
        <div key={`extra-${String(indice)}`} className="flex flex-col gap-2 border-2 border-dashed border-input p-3">
          <label className="flex flex-col gap-1 text-base leading-5 font-semibold">
            {`Ingrediente extra ${String(indice + 1)}`}
            <select
              value={extra.insumoId}
              onChange={({ target }) => {
                trocar(indice, { insumoId: target.value });
              }}
              className="h-14 border-2 border-input bg-card px-3 text-lg font-normal"
            >
              {insumos.map(({ id, nome }) => (
                <option key={id} value={id}>
                  {nome}
                </option>
              ))}
            </select>
          </label>
          <NumeroComUnidade
            rotulo="Quantidade extra"
            unidade="kg"
            value={extra.quilos}
            onChange={({ target }) => {
              trocar(indice, { quilos: target.value });
            }}
          />
          <button
            type="button"
            onClick={() => {
              aoMudar(extras.filter((_, posicao) => posicao !== indice));
            }}
            className="flex h-12 items-center justify-center gap-2 text-base font-semibold text-status-danger focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground"
          >
            <Trash2 aria-hidden="true" size={20} />
            Tirar este ingrediente
          </button>
        </div>
      ))}
      {primeiro === undefined ? null : (
        <button
          type="button"
          onClick={() => {
            aoMudar([...extras, { insumoId: primeiro.id, quilos: '' }]);
          }}
          className="flex h-14 items-center justify-center gap-2 border-2 border-dashed border-input text-lg font-semibold text-primary focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground"
        >
          <Plus aria-hidden="true" size={22} />
          Adicionar ingrediente
        </button>
      )}
    </div>
  );
}
