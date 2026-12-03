import type { PastoDaTelaDePastagem } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { TabelaDeLeitura } from '../../cliente/index.ts';
import { colunasDePastos } from './colunasDePastos.tsx';

type PropsDaBarra = {
  readonly visiveis: number;
  readonly total: number;
  readonly marcados: number;
  readonly todos: 'sim' | 'nao';
  readonly aoMarcarTodos: () => void;
  readonly aoLimpar: () => void;
  readonly aoExcluir: () => void;
  readonly aoExportar: () => void;
};

function BarraDaLista(props: PropsDaBarra) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <h3 className="text-xs font-semibold tracking-[0.1em] text-muted-foreground uppercase">Pastos cadastrados</h3>
      <span className="text-sm text-muted-foreground">{props.total} pastos no total</span>
      <span className="grow" />
      <label className="inline-flex min-h-11 items-center gap-2 text-sm lg:min-h-0">
        <input
          type="checkbox"
          checked={props.todos === 'sim'}
          onChange={props.aoMarcarTodos}
          className="size-5 accent-primary"
        />
        Selecionar todos ({props.visiveis})
      </label>
      {props.marcados > 0 ? (
        <>
          <span className="bg-secondary px-2 py-1 text-[13px] font-semibold">{props.marcados} selecionados</span>
          <Botao variante="texto" onClick={props.aoLimpar}>
            Limpar
          </Botao>
          <Botao variante="perigo" onClick={props.aoExcluir}>
            Excluir selecionados
          </Botao>
        </>
      ) : null}
      <Botao variante="secundario" onClick={props.aoExportar}>
        Exportar
      </Botao>
    </div>
  );
}

export function ListaDePastos(props: {
  readonly pastos: readonly PastoDaTelaDePastagem[];
  readonly total: number;
  readonly marcados: ReadonlySet<string>;
  readonly aoMarcar: (id: string) => void;
  readonly aoMarcarTodos: () => void;
  readonly aoLimpar: () => void;
  readonly aoExcluir: () => void;
  readonly aoExportar: () => void;
  readonly selecionadoId: string | undefined;
  readonly aoSelecionar: (id: string) => void;
}) {
  const todos = props.pastos.length > 0 && props.pastos.every((pasto) => props.marcados.has(pasto.id)) ? 'sim' : 'nao';
  return (
    <section aria-label="Pastos cadastrados" className="flex flex-col gap-3 border border-border bg-card p-4 lg:p-6">
      <BarraDaLista
        visiveis={props.pastos.length}
        total={props.total}
        marcados={props.marcados.size}
        todos={todos}
        aoMarcarTodos={props.aoMarcarTodos}
        aoLimpar={props.aoLimpar}
        aoExcluir={props.aoExcluir}
        aoExportar={props.aoExportar}
      />
      <TabelaDeLeitura
        rotulo="Pastos cadastrados"
        colunas={colunasDePastos(props)}
        linhas={props.pastos}
        chaveDaLinha={(pasto) => pasto.id}
        vazio="Nenhum pasto encontrado para esse filtro."
      />
    </section>
  );
}
