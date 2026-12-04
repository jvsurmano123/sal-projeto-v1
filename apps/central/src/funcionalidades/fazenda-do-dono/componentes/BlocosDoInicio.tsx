import { CircleCheck, CircleX, TriangleAlert } from 'lucide-react';
import { Link } from 'react-router';
import { caminhoNaFazenda } from '../../casca';
import { CartaoDeSecao } from './CartaoDeSecao.tsx';
import type { IndicadorDoInicio, SituacaoDoIndicador } from '../tipos.ts';

const FAIXA: Record<SituacaoDoIndicador, string> = {
  ok: 'border-border border-t-3 border-t-status-ok bg-card',
  warning: 'border-border border-t-3 border-t-status-warning bg-card',
  danger: 'border-border border-t-3 border-t-status-danger bg-card',
  estimado: 'border-dashed border-muted-foreground bg-secondary',
  sem_base: 'border-border bg-card',
};

const ICONE = { ok: CircleCheck, warning: TriangleAlert, danger: CircleX } as const;

const COR_DO_DETALHE: Record<SituacaoDoIndicador, string> = {
  ok: 'text-status-ok font-semibold',
  warning: 'text-status-warning font-semibold',
  danger: 'text-status-danger font-semibold',
  estimado: 'text-muted-foreground',
  sem_base: 'text-muted-foreground',
};

function Detalhe({ indicador }: { readonly indicador: IndicadorDoInicio }) {
  const { situacao } = indicador;
  const Icone = situacao === 'ok' || situacao === 'warning' || situacao === 'danger' ? ICONE[situacao] : null;
  return (
    <span className={`flex items-start gap-1 text-xs leading-4 ${COR_DO_DETALHE[situacao]}`}>
      {Icone === null ? null : <Icone aria-hidden="true" className="mt-px size-3.5 shrink-0" />}
      {indicador.detalhe}
    </span>
  );
}

export function CartaoDoIndicador(props: { readonly indicador: IndicadorDoInicio; readonly fazendaId: string }) {
  const { indicador } = props;
  const semBase = indicador.situacao === 'sem_base';
  return (
    <Link
      to={caminhoNaFazenda(props.fazendaId, indicador.trecho)}
      className={`flex min-w-0 flex-col gap-1 border p-3 hover:bg-secondary ${FAIXA[indicador.situacao]}`}
    >
      <span className="text-[13px] leading-4 font-medium text-muted-foreground">{indicador.rotulo}</span>
      {semBase ? (
        <>
          <span className="text-xl leading-8 font-semibold text-muted-foreground">sem pesagem</span>
          <span className="text-[13px] font-medium text-primary">Lançar pesagem →</span>
        </>
      ) : (
        <>
          <span className="flex items-baseline gap-1.5">
            <span className="text-[28px] leading-8 font-semibold tabular-nums">
              {indicador.situacao === 'estimado' ? '≈ ' : ''}
              {indicador.valor}
            </span>
            <span className="text-xs text-muted-foreground">{indicador.unidade}</span>
          </span>
          <Detalhe indicador={indicador} />
        </>
      )}
    </Link>
  );
}

export function BarrasDeChuva() {
  return (
    <CartaoDeSecao titulo="Tempo · próximos 15 dias">
      <p className="text-sm leading-5 text-foreground">Indisponível: falta configurar o provedor de tempo.</p>
    </CartaoDeSecao>
  );
}

export function QuadroDeCotacoes() {
  return (
    <CartaoDeSecao titulo="Cotações · praça mais próxima">
      <p className="text-sm leading-5 text-foreground">Indisponível: falta configurar o provedor de cotações.</p>
      <p className="text-xs leading-4 text-muted-foreground">
        Só dono e gerente veem valores em R$ quando o provedor existir.
      </p>
    </CartaoDeSecao>
  );
}
