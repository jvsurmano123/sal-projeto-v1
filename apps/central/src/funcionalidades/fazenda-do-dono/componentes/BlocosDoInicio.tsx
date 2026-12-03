import { SeloDeStatus } from '@central/ui';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { Link } from 'react-router';
import { caminhoNaFazenda } from '../../casca';
import { Cartao, textoEmReais } from '../../comum';
import type { CotacaoDoDia, IndicadorDoInicio, InicioDaFazenda, SituacaoDoIndicador } from '../tipos.ts';

const FAIXA: Record<SituacaoDoIndicador, string> = {
  ok: 'border-t-3 border-t-status-ok',
  warning: 'border-t-3 border-t-status-warning',
  danger: 'border-t-3 border-t-status-danger',
  estimado: 'border-dashed border-muted-foreground',
  sem_base: '',
};

function Selo({ situacao }: { readonly situacao: SituacaoDoIndicador }) {
  if (situacao === 'estimado') return <SeloDeStatus estado="estimated" />;
  if (situacao === 'sem_base') return null;
  return <SeloDeStatus estado={situacao} />;
}

export function CartaoDoIndicador(props: { readonly indicador: IndicadorDoInicio; readonly fazendaId: string }) {
  const { indicador } = props;
  const semBase = indicador.situacao === 'sem_base';
  return (
    <Link
      to={caminhoNaFazenda(props.fazendaId, indicador.trecho)}
      className={`flex min-w-0 flex-col gap-2 border border-border bg-card p-4 hover:bg-secondary ${FAIXA[indicador.situacao]}`}
    >
      <span className="flex items-center justify-between gap-2 text-[13px] font-medium text-muted-foreground">
        {indicador.rotulo}
        <Selo situacao={indicador.situacao} />
      </span>
      {semBase ? (
        <>
          <span className="text-xl font-semibold text-muted-foreground">sem pesagem</span>
          <span className="text-[13px] font-medium text-primary">Lançar pesagem →</span>
        </>
      ) : (
        <>
          <span className="flex items-baseline gap-1.5">
            <span className="text-[32px] leading-9 font-semibold tabular-nums">
              {indicador.situacao === 'estimado' ? '≈ ' : ''}
              {indicador.valor}
            </span>
            <span className="text-sm text-muted-foreground">{indicador.unidade}</span>
          </span>
          <span className="text-[13px] text-muted-foreground">{indicador.detalhe}</span>
        </>
      )}
    </Link>
  );
}

export function BarrasDeChuva({ inicio }: { readonly inicio: InicioDaFazenda }) {
  const maior = Math.max(...inicio.chuvaDiaria, 1);
  return (
    <Cartao titulo="Tempo · próximos 15 dias">
      <p className="text-sm">
        Chuva prevista <span className="font-semibold tabular-nums">{inicio.chuvaPrevistaMm} mm</span> · média de dez{' '}
        {inicio.chuvaMediaMm} mm
      </p>
      <div
        role="img"
        aria-label={`Chuva prevista por dia, maior ${String(maior)} mm`}
        className="flex h-24 items-end gap-1 border-b border-border"
      >
        {inicio.chuvaDiaria.map((milimetros, posicao) => (
          <span
            key={String(posicao)}
            className="min-h-0.5 grow bg-chart-3"
            style={{ height: `${String((milimetros / maior) * 100)}%` }}
          />
        ))}
      </div>
      <p className="text-[13px] text-muted-foreground">Previsão de exemplo, sem consulta a serviço de tempo.</p>
    </Cartao>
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
    <Cartao titulo="Cotações · praça mais próxima">
      <ul className="flex flex-col divide-y divide-border text-sm">
        {cotacoes.map((cotacao) => (
          <li key={cotacao.produto} className="flex items-center justify-between gap-2 py-1.5 tabular-nums">
            <span>{cotacao.produto}</span>
            <span className="font-semibold">
              {textoEmReais(cotacao.preco)}/{cotacao.unidade} <Variacao cotacao={cotacao} />
            </span>
          </li>
        ))}
      </ul>
      <p className="text-[13px] text-muted-foreground">Cotações de exemplo. Só dono e gerente veem valores em R$.</p>
    </Cartao>
  );
}

