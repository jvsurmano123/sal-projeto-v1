import type { InsumoDoCampo, PacoteDoCampo } from '@central/dominio';
import { NumeroComUnidade, cn } from '@central/ui';
import { numero } from '../../../componentes/formatos.ts';
import type { CalculoDaEntrada, ValoresDaEntrada } from './calculosDaEntrada.ts';
import { NUMERO_DE_CAMPO } from './classesDeCampo.ts';
import { DiaDoLancamento } from './DiaDoLancamento.tsx';
import { SeletorDeInsumo } from './SeletorDeInsumo.tsx';
import { AvisoDoLimite } from '../../../componentes/AvisoDoLimite.tsx';
import { marcasDoLimite } from '../../../componentes/limiteDoTexto.ts';

type EmbalagemDoInsumo = PacoteDoCampo['embalagens'][number];

export type PropsCamposDaEntrada = {
  readonly insumos: ReadonlyArray<InsumoDoCampo>;
  readonly embalagens: ReadonlyArray<EmbalagemDoInsumo>;
  readonly valores: ValoresDaEntrada;
  readonly calculo: CalculoDaEntrada;
  readonly aoMudar: (parte: Partial<ValoresDaEntrada>) => void;
};

function EscolhaDaEmbalagem({
  embalagens,
  escolhida,
  aoEscolher,
}: {
  readonly embalagens: ReadonlyArray<EmbalagemDoInsumo>;
  readonly escolhida: string | null;
  readonly aoEscolher: (id: string | null) => void;
}) {
  const opcoes = [...embalagens.map(({ id, nome }) => ({ id, nome })), { id: null, nome: 'kg' }];
  return (
    <div role="radiogroup" aria-label="Embalagem" className="flex flex-col gap-1.5">
      <span className="text-base leading-5 font-semibold">Embalagem</span>
      <div className="flex flex-wrap gap-2">
        {opcoes.map(({ id, nome }) => (
          <button
            key={id ?? 'kg'}
            type="button"
            role="radio"
            aria-checked={id === escolhida}
            onClick={() => {
              aoEscolher(id);
            }}
            className={cn(
              'h-12 min-w-24 flex-1 border-2 px-3 text-base leading-5 font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground',
              id === escolhida ? 'border-foreground bg-foreground text-background' : 'border-input bg-card',
            )}
          >
            {nome}
          </button>
        ))}
      </div>
    </div>
  );
}

function AvisoDePreco() {
  return (
    <section aria-label="Aviso sobre o valor" className="flex flex-col gap-1.5 border border-dashed border-input p-3">
      <p className="flex items-center justify-between gap-2 text-base leading-5 font-semibold">
        Preço
        <span className="rounded-[3px] bg-status-warning-soft px-2 py-[3px] text-base leading-4 font-semibold text-status-warning">
          — pendente
        </span>
      </p>
      <p className="text-base leading-5">
        Você lança só a quantidade. O preço fica pendente até o gerente ou o dono completar no escritório.
      </p>
    </section>
  );
}

export function CamposDaEntrada({ insumos, embalagens, valores, calculo, aoMudar }: PropsCamposDaEntrada) {
  const { insumo, quilos } = calculo;
  return (
    <>
      <SeletorDeInsumo
        rotulo="Insumo"
        insumos={insumos}
        valor={insumo.id}
        aoMudar={(insumoId) => {
          aoMudar({ insumoId, embalagemId: null });
        }}
      />
      <EscolhaDaEmbalagem
        embalagens={embalagens}
        escolhida={calculo.embalagemId}
        aoEscolher={(embalagemId) => {
          aoMudar({ embalagemId });
        }}
      />
      <div className="flex flex-col gap-1.5">
        <NumeroComUnidade
          className={NUMERO_DE_CAMPO}
          rotulo="Quantidade recebida"
          unidade={calculo.embalagemId === null ? 'kg' : 'embalagens'}
          value={valores.quantidade}
          onChange={({ target }) => {
            aoMudar({ quantidade: target.value });
          }}
        />
        {quilos === undefined ? null : (
          <p className="text-base leading-5">{`= ${numero(quilos, 1)} kg · o saldo passa a ${numero(insumo.quilos + quilos, 1)} kg`}</p>
        )}
      </div>
      <AvisoDePreco />
      <DiaDoLancamento rotulo="Dia da chegada" />
      <div className="flex flex-col gap-1.5">
        <label htmlFor="observacao-da-entrada" className="text-base leading-5 font-semibold">
          Observação <span className="font-normal">(se quiser)</span>
        </label>
        <input
          id="observacao-da-entrada"
          {...marcasDoLimite('observacao-da-entrada', valores.observacao)}
          value={valores.observacao}
          onChange={({ target }) => {
            aoMudar({ observacao: target.value });
          }}
          placeholder="Ex.: NF 1234, fornecedor"
          className="h-14 border-2 border-input aria-invalid:border-destructive bg-card px-3.5 text-base leading-5 placeholder:text-muted-foreground focus-visible:border-foreground focus-visible:outline-none"
        />
        <AvisoDoLimite campoId="observacao-da-entrada" texto={valores.observacao} />
      </div>
    </>
  );
}
