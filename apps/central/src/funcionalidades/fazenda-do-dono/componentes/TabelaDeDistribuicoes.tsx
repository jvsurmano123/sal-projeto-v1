import { Botao } from '@central/ui';
import { ArrowDown } from 'lucide-react';
import { textoDoNumero } from '../../comum';
import type { DistribuicaoLancada } from '../tipos.ts';
import { LinhaDaDistribuicao } from './LinhaDaDistribuicao.tsx';

const CABECALHOS = [
  { nome: 'Pasto', largura: '', direita: false },
  { nome: 'Retiro', largura: 'w-[90px]', direita: false },
  { nome: 'Sacos', largura: 'w-14', direita: true },
  { nome: 'Cocho', largura: 'w-[104px]', direita: false },
  { nome: 'Sobra antes', largura: 'w-24', direita: false },
  { nome: 'Local', largura: 'w-[120px]', direita: false },
  { nome: 'Lançado por', largura: 'w-[110px]', direita: false },
  { nome: 'Situação', largura: 'w-[190px]', direita: false },
];

const COLUNA = 'px-3 py-2.5 text-xs leading-4 font-semibold text-muted-foreground';

function CabecalhoDaTabela(props: {
  readonly podeExcluir: 'sim' | 'nao';
  readonly todosMarcados: 'sim' | 'nao';
  readonly aoMarcarTodos: () => void;
}) {
  return (
    <thead className="bg-secondary text-left">
      <tr className="h-10">
        {props.podeExcluir === 'sim' ? (
          <th scope="col" className="w-10 px-3">
            <input
              type="checkbox"
              aria-label="Selecionar todos os lançamentos"
              checked={props.todosMarcados === 'sim'}
              onChange={props.aoMarcarTodos}
              className="size-5 accent-primary"
            />
          </th>
        ) : null}
        <th scope="col" className={`${COLUNA} w-24`}>
          <span className="inline-flex items-center gap-1">
            Data
            <ArrowDown aria-hidden="true" className="size-3.5" />
          </span>
        </th>
        {CABECALHOS.map((coluna) => (
          <th
            key={coluna.nome}
            scope="col"
            className={`${COLUNA} ${coluna.largura} ${coluna.direita ? 'text-right' : ''}`}
          >
            {coluna.nome}
          </th>
        ))}
        {props.podeExcluir === 'sim' ? (
          <th scope="col" className="w-12 px-1">
            <span className="sr-only">Excluir</span>
          </th>
        ) : null}
      </tr>
    </thead>
  );
}

export type TotaisDaTabela = {
  readonly lancamentos: number;
  readonly pastos: number;
  readonly sacos: number;
  readonly cochoRuim: number;
  readonly restantes: number;
};

function RodapeDoTotal(props: {
  readonly totais: TotaisDaTabela;
  readonly podeExcluir: 'sim' | 'nao';
  readonly aoVerMais: () => void;
}) {
  const { totais } = props;
  const percentual = totais.lancamentos === 0 ? 0 : Math.round((totais.cochoRuim / totais.lancamentos) * 100);
  return (
    <tfoot>
      <tr className="h-10 border-t-2 border-foreground text-sm">
        {props.podeExcluir === 'sim' ? <td /> : null}
        <th scope="row" className="px-3 text-left font-semibold">
          Total
        </th>
        <td colSpan={2} className="px-3 text-muted-foreground">
          {textoDoNumero(totais.lancamentos)} lançamentos · {textoDoNumero(totais.pastos)} pastos
        </td>
        <td className="px-3 text-right font-semibold tabular-nums">{textoDoNumero(totais.sacos)}</td>
        <td colSpan={3} className="px-3 text-muted-foreground">
          cocho ruim em {textoDoNumero(totais.cochoRuim)} lançamentos ({percentual}%)
        </td>
        <td colSpan={props.podeExcluir === 'sim' ? 3 : 2} className="px-3 text-right">
          {totais.restantes > 0 ? (
            <Botao variante="texto" onClick={props.aoVerMais}>
              Ver mais {textoDoNumero(totais.restantes)} ↓
            </Botao>
          ) : null}
        </td>
      </tr>
    </tfoot>
  );
}

export function TabelaDeDistribuicoes(props: {
  readonly lancamentos: ReadonlyArray<DistribuicaoLancada>;
  readonly selecionados: ReadonlyArray<string>;
  readonly podeExcluir: 'sim' | 'nao';
  readonly totais: TotaisDaTabela;
  readonly aoMarcar: (id: string) => void;
  readonly aoMarcarTodos: () => void;
  readonly aoExcluir: (id: string) => void;
  readonly aoVerMais: () => void;
}) {
  return (
    <div className="overflow-x-auto">
      <table aria-label="Distribuições lançadas" className="w-full min-w-[960px] border-collapse">
        <CabecalhoDaTabela
          podeExcluir={props.podeExcluir}
          todosMarcados={props.selecionados.length === props.lancamentos.length ? 'sim' : 'nao'}
          aoMarcarTodos={props.aoMarcarTodos}
        />
        <tbody>
          {props.lancamentos.map((lancamento) => (
            <LinhaDaDistribuicao
              key={lancamento.id}
              lancamento={lancamento}
              marcado={props.selecionados.includes(lancamento.id) ? 'sim' : 'nao'}
              podeExcluir={props.podeExcluir}
              aoMarcar={props.aoMarcar}
              aoExcluir={props.aoExcluir}
            />
          ))}
        </tbody>
        <RodapeDoTotal totais={props.totais} podeExcluir={props.podeExcluir} aoVerMais={props.aoVerMais} />
      </table>
    </div>
  );
}
