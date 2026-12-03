import type { InsumoDoCampo } from '@central/dominio';
import { NumeroComUnidade } from '@central/ui';
import { Plus, Trash2 } from 'lucide-react';
import type { ItemDaBaixa, ValoresDaBaixa } from './calculosDaBaixa.ts';
import { DiaDoLancamento } from './DiaDoLancamento.tsx';
import { SeletorDeInsumo } from './SeletorDeInsumo.tsx';

export type PropsCamposDaBaixa = {
  readonly insumos: ReadonlyArray<InsumoDoCampo>;
  readonly valores: ValoresDaBaixa;
  readonly aoMudar: (valores: ValoresDaBaixa) => void;
};

const BOTAO_TRACEJADO =
  'flex h-14 items-center justify-center gap-2 border-2 border-dashed border-input text-lg font-semibold text-primary focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground';

type PropsDoItem = {
  readonly insumos: ReadonlyArray<InsumoDoCampo>;
  readonly item: ItemDaBaixa;
  readonly posicao: number;
  readonly aoMudar: (parte: Partial<ItemDaBaixa>) => void;
  readonly aoTirar: (() => void) | undefined;
};

function CartaoDoItem({ insumos, item, posicao, aoMudar, aoTirar }: PropsDoItem) {
  return (
    <div className="flex flex-col gap-2 border-2 border-input bg-card p-3">
      <SeletorDeInsumo
        rotulo={`Insumo ${String(posicao)}`}
        insumos={insumos}
        valor={item.insumoId}
        aoMudar={(insumoId) => {
          aoMudar({ insumoId });
        }}
      />
      <NumeroComUnidade
        rotulo="Quantidade que saiu"
        unidade="kg"
        value={item.quilos}
        onChange={({ target }) => {
          aoMudar({ quilos: target.value });
        }}
      />
      {aoTirar === undefined ? null : (
        <button
          type="button"
          onClick={aoTirar}
          className="flex h-12 items-center justify-center gap-2 text-base font-semibold text-status-danger focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground"
        >
          <Trash2 aria-hidden="true" size={20} />
          Tirar este insumo
        </button>
      )}
    </div>
  );
}

function MotivoDaBaixa({ motivo, aoMudar }: { readonly motivo: string; readonly aoMudar: (motivo: string) => void }) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="motivo-da-baixa" className="text-lg leading-6 font-semibold">
        Motivo <span className="text-destructive">(obrigatório)</span>
      </label>
      <textarea
        id="motivo-da-baixa"
        rows={3}
        value={motivo}
        onChange={({ target }) => {
          aoMudar(target.value);
        }}
        aria-describedby="ajuda-do-motivo"
        className="min-h-28 border-2 border-input bg-card p-3 text-lg leading-6 focus-visible:border-foreground focus-visible:outline-none"
      />
      <p id="ajuda-do-motivo" className="text-base leading-6">
        Escreva para onde foi e por quê. Ex.: &quot;Sacos molhados na chuva&quot;, &quot;Ração dos cavalos&quot;.
      </p>
    </div>
  );
}

export function CamposDaBaixa({ insumos, valores, aoMudar }: PropsCamposDaBaixa) {
  const { itens, motivo } = valores;
  const primeiro = insumos[0];
  return (
    <>
      <h2 className="text-lg leading-6 font-semibold">Insumos que saíram</h2>
      {itens.map((item, indice) => (
        <CartaoDoItem
          key={`item-${String(indice)}`}
          insumos={insumos}
          item={item}
          posicao={indice + 1}
          aoMudar={(parte) => {
            aoMudar({
              ...valores,
              itens: itens.map((atual, lugar) => (lugar === indice ? { ...atual, ...parte } : atual)),
            });
          }}
          aoTirar={
            itens.length > 1
              ? () => {
                  aoMudar({ ...valores, itens: itens.filter((_, lugar) => lugar !== indice) });
                }
              : undefined
          }
        />
      ))}
      {primeiro === undefined ? null : (
        <button
          type="button"
          onClick={() => {
            aoMudar({ ...valores, itens: [...itens, { insumoId: primeiro.id, quilos: '' }] });
          }}
          className={BOTAO_TRACEJADO}
        >
          <Plus aria-hidden="true" size={22} />
          Adicionar insumo
        </button>
      )}
      <DiaDoLancamento rotulo="Dia da baixa" />
      <MotivoDaBaixa
        motivo={motivo}
        aoMudar={(novo) => {
          aoMudar({ ...valores, motivo: novo });
        }}
      />
    </>
  );
}
