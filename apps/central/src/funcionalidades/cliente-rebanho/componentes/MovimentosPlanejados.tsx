import type { MovimentoPlanejadoDaTelaDeRebanho } from '@central/aplicacao';
import { Botao, cn } from '@central/ui';
import { Lock } from 'lucide-react';
import { Cartao } from '../../cliente/index.ts';
import { inteiro } from './formatar.ts';

function LinhaDoMovimento({ movimento }: { readonly movimento: MovimentoPlanejadoDaTelaDeRebanho }) {
  return (
    <tr
      className={cn(
        'border-t border-border',
        movimento.alterado === 'sim' && 'bg-status-warning-soft',
        movimento.travado === 'sim' && 'text-muted-foreground',
      )}
    >
      <td className="py-2 pr-2">{movimento.mes}</td>
      <td className="py-2 pr-2">
        {movimento.tipo}
        {movimento.alterado === 'sim' ? ' •' : ''}
      </td>
      <td className="py-2 pr-2">{movimento.categoria}</td>
      <td className="py-2 pr-2 text-right tabular-nums">{inteiro(movimento.cabecas)}</td>
      <td className="py-2 pr-2 text-right tabular-nums">{inteiro(movimento.pesoKg)} kg</td>
      <td className="py-2">
        {movimento.travado === 'sim' ? (
          <span className="inline-flex items-center gap-1">
            <Lock aria-hidden="true" className="size-3.5" />
            {movimento.origem} · travado
          </span>
        ) : (
          movimento.origem
        )}
      </td>
    </tr>
  );
}

export function MovimentosPlanejados(props: {
  readonly movimentos: readonly MovimentoPlanejadoDaTelaDeRebanho[];
  readonly aoAdicionar?: () => void;
}) {
  return (
    <Cartao
      titulo="Compras e vendas planejadas"
      acao={
        props.aoAdicionar === undefined ? undefined : (
          <Botao variante="texto" onClick={props.aoAdicionar}>
            + Adicionar
          </Botao>
        )
      }
    >
      <div className="overflow-x-auto">
        <table aria-label="Compras e vendas planejadas" className="w-full min-w-[480px] border-collapse text-sm">
          <thead>
            <tr className="text-left text-xs font-semibold text-muted-foreground">
              <th scope="col" className="py-2 pr-2">
                Mês
              </th>
              <th scope="col" className="py-2 pr-2">
                Tipo
              </th>
              <th scope="col" className="py-2 pr-2">
                Categoria
              </th>
              <th scope="col" className="py-2 pr-2 text-right">
                Cabeças
              </th>
              <th scope="col" className="py-2 pr-2 text-right">
                Peso
              </th>
              <th scope="col" className="py-2">
                Origem
              </th>
            </tr>
          </thead>
          <tbody>
            {props.movimentos.map((movimento) => (
              <LinhaDoMovimento key={movimento.id} movimento={movimento} />
            ))}
          </tbody>
        </table>
      </div>
    </Cartao>
  );
}
