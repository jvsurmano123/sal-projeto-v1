import { ArrowDown, ArrowUp, CircleCheck, CircleX, TriangleAlert } from 'lucide-react';
import { Link } from 'react-router';
import { caminhoNaFazenda } from '../../casca';
import { textoEmReais } from '../../comum';
import { CartaoDeSecao } from './CartaoDeSecao.tsx';
import type { CotacaoDoDia, IndicadorDoInicio, InicioDaFazenda, SituacaoDoIndicador } from '../tipos.ts';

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

export function BarrasDeChuva({ inicio }: { readonly inicio: InicioDaFazenda }) {
  const maior = Math.max(...inicio.chuvaDiaria, 1);
  return (
    <CartaoDeSecao titulo="Tempo · próximos 15 dias">
      <p className="text-[13px] leading-4 text-muted-foreground">
        Chuva prevista <span className="font-semibold text-foreground tabular-nums">{inicio.chuvaPrevistaMm} mm</span> ·
        média de dez {inicio.chuvaMediaMm} mm
      </p>
      <div
        role="img"
        aria-label={`Chuva prevista por dia, maior ${String(maior)} mm`}
        className="flex h-16 items-end gap-1.5 border-b border-border"
      >
        {inicio.chuvaDiaria.map((milimetros, posicao) => (
          <span
            key={String(posicao)}
            className="min-h-0.5 grow bg-chart-3"
            style={{ height: `${String((milimetros / maior) * 100)}%` }}
          />
        ))}
      </div>
      <p className="text-xs leading-4 text-muted-foreground">Previsão de exemplo, sem consulta a serviço de tempo.</p>
    </CartaoDeSecao>
  );
}

function Variacao({ cotacao }: { readonly cotacao: CotacaoDoDia }) {
  if (cotacao.variacao === 0) return <span className="text-muted-foreground">= 0,0%</span>;
  const sobe = cotacao.variacao > 0;
  const Seta = sobe ? ArrowUp : ArrowDown;
  return (
    <span className={`inline-flex items-center gap-0.5 ${sobe ? 'text-status-ok' : 'text-status-danger'}`}>
      <Seta aria-hidden="true" className="size-3.5" />
      {String(Math.abs(cotacao.variacao)).replace('.', ',')}%
    </span>
  );
}

export function QuadroDeCotacoes({ cotacoes }: { readonly cotacoes: ReadonlyArray<CotacaoDoDia> }) {
  return (
    <CartaoDeSecao titulo="Cotações · praça mais próxima">
      <ul className="flex flex-col divide-y divide-border text-sm leading-5">
        {cotacoes.map((cotacao) => (
          <li
            key={cotacao.produto}
            className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0 tabular-nums"
          >
            <span>{cotacao.produto}</span>
            <span>
              <span className="font-semibold">{textoEmReais(cotacao.preco)}</span>/{cotacao.unidade}{' '}
              <Variacao cotacao={cotacao} />
            </span>
          </li>
        ))}
      </ul>
      <p className="text-xs leading-4 text-muted-foreground">
        Cotações de exemplo. Só dono e gerente veem valores em R$.
      </p>
    </CartaoDeSecao>
  );
}
