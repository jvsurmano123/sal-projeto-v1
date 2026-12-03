import type { InsumoDoCampo } from '@central/dominio';
import { NumeroComUnidade, cn } from '@central/ui';
import { Trash2 } from 'lucide-react';
import { NUMERO_DE_CAMPO } from './classesDeCampo.ts';
import type { ExtraDaBatida } from './calculosDaBatida.ts';

export type PropsExtrasDaBatida = {
  readonly insumos: ReadonlyArray<InsumoDoCampo>;
  readonly extras: ReadonlyArray<ExtraDaBatida>;
  readonly aoMudar: (extras: ReadonlyArray<ExtraDaBatida>) => void;
};

type PropsDoItemExtra = {
  readonly insumos: ReadonlyArray<InsumoDoCampo>;
  readonly extra: ExtraDaBatida;
  readonly posicao: number;
  readonly aoTrocar: (parte: Partial<ExtraDaBatida>) => void;
  readonly aoTirar: () => void;
};

function ItemExtra({ insumos, extra, posicao, aoTrocar, aoTirar }: PropsDoItemExtra) {
  return (
    <div className="my-3 flex flex-col gap-2 border-2 border-dashed border-input p-3">
      <label className="flex flex-col gap-1 text-base leading-5 font-semibold">
        {`Ingrediente extra ${String(posicao)}`}
        <select
          value={extra.insumoId}
          onChange={({ target }) => {
            aoTrocar({ insumoId: target.value });
          }}
          className="h-14 border-2 border-input bg-card px-3.5 text-[17px] font-normal"
        >
          {insumos.map(({ id, nome }) => (
            <option key={id} value={id}>
              {nome}
            </option>
          ))}
        </select>
      </label>
      <NumeroComUnidade
        className={NUMERO_DE_CAMPO}
        rotulo="Quantidade extra"
        unidade="kg"
        value={extra.quilos}
        onChange={({ target }) => {
          aoTrocar({ quilos: target.value });
        }}
      />
      <button
        type="button"
        onClick={() => {
          aoTirar();
        }}
        className="flex h-12 items-center justify-center gap-2 text-base font-semibold text-status-danger focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground"
      >
        <Trash2 aria-hidden="true" size={20} />
        Tirar este ingrediente
      </button>
    </div>
  );
}

export function ExtrasDaBatida({ insumos, extras, aoMudar }: PropsExtrasDaBatida) {
  const primeiro = insumos[0];
  const trocar = (indice: number, parte: Partial<ExtraDaBatida>) => {
    aoMudar(extras.map((extra, posicao) => (posicao === indice ? { ...extra, ...parte } : extra)));
  };
  return (
    <div className="flex flex-col">
      {extras.map((extra, indice) => (
        <ItemExtra
          key={`extra-${String(indice)}`}
          insumos={insumos}
          extra={extra}
          posicao={indice + 1}
          aoTrocar={(parte) => {
            trocar(indice, parte);
          }}
          aoTirar={() => {
            aoMudar(extras.filter((_, posicao) => posicao !== indice));
          }}
        />
      ))}
      {primeiro === undefined ? null : (
        <button
          type="button"
          onClick={() => {
            aoMudar([...extras, { insumoId: primeiro.id, quilos: '' }]);
          }}
          className={cn(
            'flex h-12 items-center justify-center gap-1.5 border border-border bg-card text-base leading-5 font-semibold text-primary focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground',
            extras.length === 0 && '-mt-px',
          )}
        >
          + Adicionar ingrediente
        </button>
      )}
    </div>
  );
}
