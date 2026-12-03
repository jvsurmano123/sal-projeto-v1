import { Botao } from '@central/ui';
import { Search } from 'lucide-react';
import type { Dispatch, SetStateAction } from 'react';
import { Vazio } from '../../comum';
import type { DistribuicaoLancada } from '../tipos.ts';
import { TabelaDeDistribuicoes, type TotaisDaTabela } from './TabelaDeDistribuicoes.tsx';

function BarraDeSelecao(props: {
  readonly quantidade: number;
  readonly visiveis: number;
  readonly aoMarcarTodos: () => void;
  readonly aoLimpar: () => void;
  readonly aoExcluir: () => void;
}) {
  return (
    <div className="flex min-h-11 flex-wrap items-center gap-3 bg-foreground px-3 py-1.5 text-sm text-background">
      <span className="font-semibold">{props.quantidade} selecionados</span>
      <button type="button" onClick={props.aoMarcarTodos} className="opacity-80 hover:underline">
        · Selecionar todos os {props.visiveis} do filtro
      </button>
      <span className="grow" />
      <button type="button" onClick={props.aoLimpar} className="font-medium hover:underline">
        Limpar
      </button>
      <Botao variante="perigo" className="h-8" onClick={props.aoExcluir}>
        Excluir selecionados
      </Botao>
    </div>
  );
}

const CAIXA = 'flex h-10 items-center gap-2 border border-input bg-card px-3 text-sm';

export function BarraDeFiltros(props: {
  readonly periodo: string;
  readonly retiro: string;
  readonly retiros: ReadonlyArray<string>;
  readonly busca: string;
  readonly atualizacao: string;
  readonly aoMudarRetiro: (retiro: string) => void;
  readonly aoMudarBusca: (busca: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <p className={CAIXA}>
        <span className="text-muted-foreground">Período</span>
        <span className="font-medium tabular-nums">{props.periodo}</span>
      </p>
      <label className={CAIXA}>
        <span className="text-muted-foreground">Retiro</span>
        <select
          value={props.retiro}
          onChange={(evento) => {
            props.aoMudarRetiro(evento.target.value);
          }}
          className="bg-transparent font-medium"
        >
          <option value="todos">Todos os retiros</option>
          {props.retiros.map((nome) => (
            <option key={nome} value={nome}>
              {nome}
            </option>
          ))}
        </select>
      </label>
      <label className={`${CAIXA} w-full focus-within:outline-2 focus-within:outline-ring md:w-[280px]`}>
        <Search aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        <input
          type="search"
          aria-label="Buscar pasto ou lote"
          placeholder="Pasto ou lote…"
          value={props.busca}
          onChange={(evento) => {
            props.aoMudarBusca(evento.target.value);
          }}
          className="w-full bg-transparent outline-none placeholder:text-muted-foreground"
        />
      </label>
      <p className="ml-auto text-[13px] leading-4 text-muted-foreground">{props.atualizacao}</p>
    </div>
  );
}

export function ListaDasDistribuicoes(props: {
  readonly lancamentos: ReadonlyArray<DistribuicaoLancada>;
  readonly selecionados: ReadonlyArray<string>;
  readonly podeExcluir: 'sim' | 'nao';
  readonly totais: TotaisDaTabela;
  readonly aoMudarMarcados: Dispatch<SetStateAction<ReadonlyArray<string>>>;
  readonly aoExcluir: (ids: ReadonlyArray<string>) => void;
  readonly aoVerMais: () => void;
}) {
  if (props.lancamentos.length === 0) {
    return <Vazio titulo="Nenhuma distribuição neste período">Mude o período, o retiro ou a busca.</Vazio>;
  }
  const { aoMudarMarcados, selecionados } = props;
  const todos = props.lancamentos.map((lancamento) => lancamento.id);
  const marcarTodos = () => {
    aoMudarMarcados(selecionados.length === todos.length ? [] : todos);
  };
  return (
    <div className="flex flex-col border border-border bg-card">
      {props.podeExcluir === 'sim' && selecionados.length > 0 ? (
        <BarraDeSelecao
          quantidade={selecionados.length}
          visiveis={todos.length}
          aoMarcarTodos={() => {
            aoMudarMarcados(todos);
          }}
          aoLimpar={() => {
            aoMudarMarcados([]);
          }}
          aoExcluir={() => {
            props.aoExcluir(selecionados);
          }}
        />
      ) : null}
      <TabelaDeDistribuicoes
        lancamentos={props.lancamentos}
        selecionados={selecionados}
        podeExcluir={props.podeExcluir}
        totais={props.totais}
        aoMarcarTodos={marcarTodos}
        aoMarcar={(id) => {
          aoMudarMarcados((atual) => (atual.includes(id) ? atual.filter((outro) => outro !== id) : [...atual, id]));
        }}
        aoExcluir={(id) => {
          props.aoExcluir([id]);
        }}
        aoVerMais={props.aoVerMais}
      />
    </div>
  );
}
