import type { RetiroDaLista } from '@central/aplicacao';
import { Search } from 'lucide-react';
import { FILTROS_DE_FAIXA, type FaixaDoFiltro, type Filtros } from './faixaDoPasto.ts';

const CHIP =
  'inline-flex h-8 items-center gap-1.5 rounded-[3px] px-2.5 text-[13px] leading-4 font-medium transition-colors duration-150';

function ChipsDeFaixa(props: {
  readonly filtros: Filtros;
  readonly contagem: (faixa: FaixaDoFiltro | undefined) => number;
  readonly aoMudar: (filtros: Filtros) => void;
}) {
  const { filtros, aoMudar } = props;
  return (
    <div role="group" aria-label="Faixa de lotação" className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        aria-pressed={filtros.faixa === undefined}
        onClick={() => {
          aoMudar({ ...filtros, faixa: undefined });
        }}
        className={`${CHIP} ${filtros.faixa === undefined ? 'bg-foreground text-background' : 'border border-input'}`}
      >
        Todas as faixas · {props.contagem(undefined)}
      </button>
      {FILTROS_DE_FAIXA.map((filtro) => {
        const ativo = filtros.faixa === filtro.id;
        return (
          <button
            key={filtro.id}
            type="button"
            aria-pressed={ativo}
            onClick={() => {
              aoMudar({ ...filtros, faixa: ativo ? undefined : filtro.id });
            }}
            className={`${CHIP} ${ativo ? 'bg-foreground text-background' : 'border border-input text-foreground'}`}
          >
            <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${filtro.cor}`} />
            {filtro.rotulo} · {props.contagem(filtro.id)}
          </button>
        );
      })}
    </div>
  );
}

export function FiltrosDosPastos(props: {
  readonly retiros: ReadonlyArray<RetiroDaLista>;
  readonly filtros: Filtros;
  readonly contagem: (faixa: FaixaDoFiltro | undefined) => number;
  readonly aoMudar: (filtros: Filtros) => void;
}) {
  const { filtros, aoMudar } = props;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex h-9 w-[300px] shrink-0 items-center gap-2 border border-input bg-card px-3 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring">
        <Search aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        <span className="sr-only">Buscar pasto, retiro ou lote</span>
        <input
          type="search"
          value={filtros.busca}
          placeholder="Buscar pasto, retiro ou lote"
          onChange={(evento) => {
            aoMudar({ ...filtros, busca: evento.target.value });
          }}
          className="h-full min-w-0 flex-1 bg-transparent text-sm leading-[18px] text-foreground outline-none placeholder:text-muted-foreground"
        />
      </label>
      <label className="flex h-9 items-center border border-input bg-card px-3">
        <span className="sr-only">Retiro</span>
        <select
          value={filtros.retiroId ?? ''}
          onChange={(evento) => {
            aoMudar({ ...filtros, retiroId: evento.target.value === '' ? undefined : evento.target.value });
          }}
          className="bg-transparent text-sm leading-[18px] text-foreground outline-none"
        >
          <option value="">Todos os retiros</option>
          {props.retiros.map((retiro) => (
            <option key={retiro.retiroId} value={retiro.retiroId}>
              Retiro {retiro.nome}
            </option>
          ))}
        </select>
      </label>
      <span aria-hidden="true" className="mx-1 h-6 w-px shrink-0 bg-border" />
      <ChipsDeFaixa filtros={filtros} contagem={props.contagem} aoMudar={aoMudar} />
    </div>
  );
}
