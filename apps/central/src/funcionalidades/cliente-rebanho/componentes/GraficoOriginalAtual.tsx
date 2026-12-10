import type { DadosDaProjecaoDaTelaDeRebanho } from '@central/aplicacao';
import { Cartao } from '../../cliente/index.ts';
import { inteiro } from './formatar.ts';

const LARGURA = 480;
const ALTURA = 140;
const LIMITE_DO_ALERTA = 5;

function pontos(valores: readonly number[], minimo: number, maximo: number) {
  if (valores.length === 0) return '';
  const passo = valores.length === 1 ? 0 : LARGURA / (valores.length - 1);
  const faixa = maximo - minimo;
  return valores
    .map((valor, indice) => {
      const x = valores.length === 1 ? LARGURA / 2 : indice * passo;
      const y = !Number.isFinite(valor) || faixa === 0 ? ALTURA / 2 : ALTURA - ((valor - minimo) / faixa) * ALTURA;
      return `${String(x)},${String(y)}`;
    })
    .join(' ');
}

function valorSeguro(valor: number | undefined): number {
  return valor === undefined || !Number.isFinite(valor) ? 0 : valor;
}

function faixaDaSerie(
  atuais: readonly number[],
  originais: readonly number[],
): { readonly minimo: number; readonly maximo: number } {
  const finitos = [...atuais, ...originais].filter((valor) => Number.isFinite(valor));
  return finitos.length === 0
    ? { minimo: 0, maximo: 1 }
    : { minimo: Math.min(...finitos), maximo: Math.max(...finitos) };
}

function desvioDoPonto(ponto: DadosDaProjecaoDaTelaDeRebanho['serie'][number] | undefined): number {
  if (
    ponto === undefined ||
    !Number.isFinite(ponto.atual) ||
    !Number.isFinite(ponto.original) ||
    ponto.original === 0
  ) {
    return 0;
  }
  return Math.round(((ponto.atual - ponto.original) / ponto.original) * 100);
}

function ResumoDoPonto(props: {
  readonly ponto: DadosDaProjecaoDaTelaDeRebanho['serie'][number] | undefined;
  readonly desvio: number;
}) {
  if (props.ponto === undefined) return null;
  const alerta = Math.abs(props.desvio) > LIMITE_DO_ALERTA;
  return (
    <p className="text-sm leading-5 text-foreground">
      {props.ponto.mes[0]?.toUpperCase()}
      {props.ponto.mes.slice(1)}: {inteiro(valorSeguro(props.ponto.atual))} real ×{' '}
      {inteiro(valorSeguro(props.ponto.original))} no original (
      <span className={alerta ? 'font-semibold text-status-danger' : 'font-semibold text-status-warning'}>
        ⚠ {props.desvio > 0 ? '+' : '−'}
        {Math.abs(props.desvio)}%
      </span>
      ). Acima de {LIMITE_DO_ALERTA}% vira alerta para revisar projeção e PAN (D-322).
    </p>
  );
}

export function GraficoOriginalAtual({ projecao }: { readonly projecao: DadosDaProjecaoDaTelaDeRebanho }) {
  const atuais = projecao.serie.map((ponto) => ponto.atual);
  const originais = projecao.serie.map((ponto) => ponto.original);
  const { minimo, maximo } = faixaDaSerie(atuais, originais);
  const ponto = projecao.serie[projecao.mesAtual];
  const desvio = desvioDoPonto(ponto);
  return (
    <Cartao titulo="2026 · Plano original × atual (cabeças)">
      <svg
        role="img"
        aria-label="Cabeças reais e reprojetadas contra o plano original"
        viewBox={`0 0 ${String(LARGURA)} ${String(ALTURA)}`}
        className="h-36 w-full overflow-visible"
      >
        <polyline
          points={pontos(originais, minimo, maximo)}
          fill="none"
          strokeDasharray="5 4"
          className="stroke-foreground"
          strokeWidth="2"
        />
        <polyline points={pontos(atuais, minimo, maximo)} fill="none" className="stroke-primary" strokeWidth="2.5" />
      </svg>
      <p className="flex flex-wrap gap-x-4 text-xs text-muted-foreground">
        <span>— real até nov + reprojetado</span>
        <span>- - {projecao.anoOriginal}</span>
      </p>
      <ResumoDoPonto ponto={ponto} desvio={desvio} />
    </Cartao>
  );
}
