import { textoDoNumero } from '../../comum';
import type { DistribuicaoLancada } from '../tipos.ts';
import { LinhaDaDistribuicao } from './LinhaDaDistribuicao.tsx';

const CABECALHOS = ['Data', 'Pasto', 'Retiro', 'Sacos', 'Cocho', 'Sobra antes', 'Local', 'Lançado por', 'Situação'];

function ColunaDeAcao({ rotulo }: { readonly rotulo: string }) {
  return (
    <th scope="col" className="w-10 px-3 py-2">
      <span className="sr-only">{rotulo}</span>
    </th>
  );
}

function CabecalhoDaTabela({ podeExcluir }: { readonly podeExcluir: 'sim' | 'nao' }) {
  return (
    <thead className="bg-secondary text-left text-xs font-semibold text-muted-foreground">
      <tr>
        {podeExcluir === 'sim' ? <ColunaDeAcao rotulo="Selecionar" /> : null}
        {CABECALHOS.map((nome) => (
          <th key={nome} scope="col" className={`px-3 py-2 ${nome === 'Sacos' ? 'text-right' : ''}`}>
            {nome}
          </th>
        ))}
        {podeExcluir === 'sim' ? <ColunaDeAcao rotulo="Excluir" /> : null}
      </tr>
    </thead>
  );
}

function RodapeDoTotal(props: { readonly lancamentos: number; readonly sacos: number }) {
  return (
    <tfoot>
      <tr className="border-t border-foreground font-semibold">
        <th scope="row" className="px-3 py-2 text-left">
          Total
        </th>
        <td colSpan={2} className="px-3 py-2 text-muted-foreground">
          {props.lancamentos} lançamentos
        </td>
        <td className="px-3 py-2 text-right tabular-nums">{textoDoNumero(props.sacos)}</td>
        <td colSpan={5} />
      </tr>
    </tfoot>
  );
}

export function TabelaDeDistribuicoes(props: {
  readonly lancamentos: ReadonlyArray<DistribuicaoLancada>;
  readonly selecionados: ReadonlyArray<string>;
  readonly podeExcluir: 'sim' | 'nao';
  readonly aoMarcar: (id: string) => void;
  readonly aoExcluir: (id: string) => void;
}) {
  const total = props.lancamentos.reduce((soma, lancamento) => soma + lancamento.sacos, 0);
  return (
    <div className="overflow-x-auto border border-border bg-card">
      <table aria-label="Distribuições lançadas" className="w-full border-collapse text-sm">
        <CabecalhoDaTabela podeExcluir={props.podeExcluir} />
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
        <RodapeDoTotal lancamentos={props.lancamentos.length} sacos={total} />
      </table>
    </div>
  );
}
