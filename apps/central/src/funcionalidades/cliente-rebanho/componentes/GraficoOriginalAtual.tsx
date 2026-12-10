import type { DadosDaProjecaoDaTelaDeRebanho } from '@central/aplicacao';
import { Cartao } from '../../cliente/index.ts';
import { inteiro } from './formatar.ts';
import { LEGENDA_DA_SERIE, SEM_BASE_PARA_COMPARAR } from '../textos.ts';

const LARGURA = 480;
const ALTURA = 140;
const LIMITE_DO_ALERTA = 5;

type Ponto = DadosDaProjecaoDaTelaDeRebanho['serie'][number];

function valorDesenhavel(valor: number): boolean {
  return Number.isFinite(valor) && valor >= 0;
}

function segmentos(valores: readonly number[], minimo: number, maximo: number): ReadonlyArray<string> {
  if (valores.length === 0) return [];
  const passo = valores.length === 1 ? 0 : LARGURA / (valores.length - 1);
  const faixa = maximo - minimo;
  const partes: string[] = [];
  let atual: string[] = [];
  valores.forEach((valor, indice) => {
    if (!valorDesenhavel(valor)) {
      if (atual.length > 0) partes.push(atual.join(' '));
      atual = [];
      return;
    }
    const x = valores.length === 1 ? LARGURA / 2 : indice * passo;
    const y = faixa === 0 ? ALTURA / 2 : ALTURA - ((valor - minimo) / faixa) * ALTURA;
    atual.push(`${String(x)},${String(y)}`);
  });
  if (atual.length > 0) partes.push(atual.join(' '));
  return partes;
}

function faixaDaSerie(
  atuais: readonly number[],
  originais: readonly number[],
): { readonly minimo: number; readonly maximo: number } {
  const finitos = [...atuais, ...originais].filter(valorDesenhavel);
  return finitos.length === 0
    ? { minimo: 0, maximo: 1 }
    : { minimo: Math.min(...finitos), maximo: Math.max(...finitos) };
}

function temBaseParaComparar(ponto: Ponto | undefined): ponto is Ponto {
  return (
    ponto !== undefined &&
    Number.isFinite(ponto.atual) &&
    ponto.atual >= 0 &&
    Number.isFinite(ponto.original) &&
    ponto.original > 0
  );
}

function desvioDoPonto(ponto: Ponto | undefined): number | null {
  if (!temBaseParaComparar(ponto)) return null;
  return Math.round(((ponto.atual - ponto.original) / ponto.original) * 100);
}

function ResumoDoPonto(props: { readonly ponto: Ponto | undefined; readonly desvio: number | null }) {
  if (props.ponto === undefined) return null;
  const mes = `${props.ponto.mes[0]?.toUpperCase() ?? ''}${props.ponto.mes.slice(1)}`;
  const atualVisivel = Number.isFinite(props.ponto.atual) && props.ponto.atual >= 0;
  if (props.desvio === null) {
    return (
      <p className="text-sm leading-5 text-muted-foreground">
        {mes}: {atualVisivel ? `${inteiro(props.ponto.atual)} real · ` : ''}
        {SEM_BASE_PARA_COMPARAR}.
      </p>
    );
  }
  const alerta = Math.abs(props.desvio) > LIMITE_DO_ALERTA;
  const variacao = props.desvio === 0 ? '0%' : `${props.desvio > 0 ? '+' : '−'}${Math.abs(props.desvio)}%`;
  return (
    <p className="text-sm leading-5 text-foreground">
      {mes}: {inteiro(props.ponto.atual)} real × {inteiro(props.ponto.original)} no original (
      <span
        className={
          props.desvio === 0
            ? 'font-semibold text-muted-foreground'
            : alerta
              ? 'font-semibold text-status-danger'
              : 'font-semibold text-status-warning'
        }
      >
        {props.desvio === 0 ? '' : '⚠ '}
        {variacao}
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
        {segmentos(originais, minimo, maximo).map((pontos, indice) => (
          <polyline
            key={`original-${String(indice)}`}
            points={pontos}
            fill="none"
            strokeDasharray="5 4"
            className="stroke-foreground"
            strokeWidth="2"
          />
        ))}
        {segmentos(atuais, minimo, maximo).map((pontos, indice) => (
          <polyline
            key={`atual-${String(indice)}`}
            points={pontos}
            fill="none"
            className="stroke-primary"
            strokeWidth="2.5"
          />
        ))}
      </svg>
      <p className="flex flex-wrap gap-x-4 text-xs text-muted-foreground">
        <span>{LEGENDA_DA_SERIE}</span>
        <span>- - {projecao.anoOriginal}</span>
        {desvio === null ? <span className="font-semibold text-muted-foreground">{SEM_BASE_PARA_COMPARAR}</span> : null}
      </p>
      <ResumoDoPonto ponto={ponto} desvio={desvio} />
    </Cartao>
  );
}
