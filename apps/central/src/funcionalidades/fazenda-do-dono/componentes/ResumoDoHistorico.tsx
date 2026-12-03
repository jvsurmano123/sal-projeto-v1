import { TriangleAlert } from 'lucide-react';
import { Link } from 'react-router';
import { caminhoNaFazenda } from '../../casca';
import { textoDoNumero } from '../../comum';
import type { HistoricoDeDistribuicoes } from '../tipos.ts';

function Celula(props: {
  readonly rotulo: string;
  readonly valor: string;
  readonly unidade?: string;
  readonly detalhe: string;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1 border-border md:grow md:basis-0 px-5 py-4 not-first:border-t md:not-first:border-t-0 md:not-first:border-l">
      <span className="text-[13px] leading-4 font-medium text-muted-foreground">{props.rotulo}</span>
      <span className="text-[32px] leading-[38px] font-semibold tabular-nums">
        {props.valor}
        {props.unidade === undefined ? null : (
          <span className="ml-1.5 text-sm font-normal text-muted-foreground">{props.unidade}</span>
        )}
      </span>
      <span className="text-[13px] leading-4 text-muted-foreground">{props.detalhe}</span>
    </div>
  );
}

function PastosSemDistribuicao(props: { readonly pastos: ReadonlyArray<string>; readonly fazendaId: string }) {
  if (props.pastos.length === 0) return null;
  return (
    <div className="flex min-w-0 flex-col md:grow-[1.3] md:basis-0 gap-1.5 border-border bg-status-warning-soft px-5 py-4 not-first:border-t md:not-first:border-t-0 md:not-first:border-l">
      <p className="flex items-center gap-1.5 text-[13px] leading-4 font-semibold text-status-warning">
        <TriangleAlert aria-hidden="true" className="size-4 shrink-0" />
        {props.pastos.length} pastos sem distribuição
      </p>
      <p className="text-sm leading-5">{props.pastos.join(' · ')}</p>
      <Link
        to={caminhoNaFazenda(props.fazendaId, 'pastagem')}
        className="text-[13px] font-medium text-primary hover:underline"
      >
        Ver no mapa →
      </Link>
    </div>
  );
}

function pesoDistribuido(historico: HistoricoDeDistribuicoes): string {
  if (historico.pesoDoSacoKg === null) return 'peso do saco sem base';
  const toneladas = (historico.totalDeSacos * historico.pesoDoSacoKg) / 1000;
  return `${toneladas.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} t · saco de ${String(historico.pesoDoSacoKg)} kg`;
}

export function ResumoDoHistorico(props: { readonly historico: HistoricoDeDistribuicoes; readonly fazendaId: string }) {
  const { historico } = props;
  return (
    <div className="flex flex-col border border-border bg-card md:flex-row">
      <Celula
        rotulo="Pastos atendidos"
        valor={String(historico.pastosAtendidos)}
        unidade={`de ${String(historico.pastosTotal)}`}
        detalhe="com distribuição no período"
      />
      <Celula
        rotulo="Lançamentos"
        valor={textoDoNumero(historico.totalDeLancamentos)}
        detalhe={`registros de auditoria · ${historico.lancamentosPorDia} por dia`}
      />
      <Celula
        rotulo="Sacos distribuídos"
        valor={textoDoNumero(historico.totalDeSacos)}
        unidade="sacos"
        detalhe={pesoDistribuido(historico)}
      />
      <PastosSemDistribuicao pastos={historico.pastosSemDistribuicao} fazendaId={props.fazendaId} />
    </div>
  );
}
