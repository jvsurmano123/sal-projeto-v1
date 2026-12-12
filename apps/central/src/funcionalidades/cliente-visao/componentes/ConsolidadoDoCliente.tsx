import type { DadosDoConsolidadoDaTelaDeVisao, LeitorDaTela } from '@central/aplicacao';
import { cn } from '@central/ui';
import { Cartao, useDadosDaTela } from '../../cliente/index.ts';
import type { VisaoDoPbc } from './BlocoDoPbc.tsx';
import { TEXTO_DO_TOM } from './NumeroDoPbc.tsx';

function Totais({ totais }: { readonly totais: DadosDoConsolidadoDaTelaDeVisao['totais'] }) {
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {totais.map((total) => (
        <div
          key={total.rotulo}
          className={cn(
            'flex flex-col gap-1 border bg-card p-3',
            total.tom === 'estimado'
              ? 'border-dashed border-muted-foreground bg-status-estimated-soft'
              : 'border-border',
          )}
        >
          <dt className="text-[13px] leading-[18px] font-medium text-muted-foreground">{total.rotulo}</dt>
          <dd className="flex items-baseline gap-1">
            <span className="text-2xl leading-7 font-semibold text-foreground tabular-nums">{total.valor}</span>
            {total.unidade === null ? null : <span className="text-sm text-muted-foreground">{total.unidade}</span>}
          </dd>
          {total.detalhe === null ? null : <dd className="text-xs leading-4 text-muted-foreground">{total.detalhe}</dd>}
        </div>
      ))}
    </dl>
  );
}

function TabelaPorFazenda(props: {
  readonly fazendas: DadosDoConsolidadoDaTelaDeVisao['porFazenda'];
  readonly visao: VisaoDoPbc;
}) {
  const equipe = props.visao === 'equipe';
  return (
    <div className="overflow-x-auto">
      <table aria-label="Fazendas do cliente" className="w-full border-collapse text-sm">
        <thead className="bg-secondary text-xs font-semibold text-muted-foreground">
          <tr>
            <th scope="col" className="px-3 py-2 text-left">
              Fazenda
            </th>
            {equipe ? (
              <th scope="col" className="px-3 py-2 text-right">
                Índice de execução
              </th>
            ) : null}
            <th scope="col" className="px-3 py-2 text-right">
              Alertas críticos
            </th>
            <th scope="col" className="px-3 py-2 text-left">
              Linha de base
            </th>
            <th scope="col" className="px-3 py-2 text-left">
              Lotação
            </th>
          </tr>
        </thead>
        <tbody>
          {props.fazendas.map((fazenda) => (
            <tr key={fazenda.fazendaId} className="h-9 border-t border-border hover:bg-secondary">
              <th scope="row" className="px-3 py-2 text-left font-normal text-foreground">
                {fazenda.nome}
              </th>
              {equipe ? (
                <td className={cn('px-3 text-right font-medium tabular-nums', TEXTO_DO_TOM[fazenda.indice.tom])}>
                  {fazenda.indice.valor}
                </td>
              ) : null}
              <td className={cn('px-3 text-right font-medium tabular-nums', TEXTO_DO_TOM[fazenda.alertasCriticos.tom])}>
                {fazenda.alertasCriticos.valor}
              </td>
              <td className="px-3 text-muted-foreground tabular-nums">{fazenda.linhaDeBase}</td>
              <td className="px-3 text-muted-foreground">
                {fazenda.naLotacao === 'sim' ? 'na conta' : 'sem área · fora'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ConsolidadoDoCliente(props: {
  readonly leitor: LeitorDaTela<DadosDoConsolidadoDaTelaDeVisao>;
  readonly visao: VisaoDoPbc;
}) {
  const { estado } = useDadosDaTela(props.leitor);
  if (estado.tipo === 'carregando') {
    return <span aria-hidden="true" className="h-40 w-full animate-pulse bg-secondary motion-reduce:animate-none" />;
  }
  if (estado.tipo === 'falhou') {
    return (
      <Cartao titulo="Consolidado do cliente">
        <p role="alert" className="text-sm text-destructive">
          Não foi possível somar as fazendas do cliente agora.
        </p>
      </Cartao>
    );
  }
  const consolidado = estado.conteudo;
  if (consolidado.fazendas === 0) return null;
  if (consolidado.fazendas < 2 && consolidado.foraDoConsolidado === null) return null;
  return (
    <Cartao titulo={`Consolidado do cliente · ${consolidado.cliente} · ${String(consolidado.fazendas)} fazendas`}>
      {consolidado.foraDoConsolidado === null ? null : (
        <p className="text-sm leading-5 text-muted-foreground">{consolidado.foraDoConsolidado}</p>
      )}
      <Totais totais={consolidado.totais} />
      <TabelaPorFazenda fazendas={consolidado.porFazenda} visao={props.visao} />
    </Cartao>
  );
}
