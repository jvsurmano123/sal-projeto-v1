import type { DadosDaProjecaoDaTelaDeRebanho } from '@central/aplicacao';
import { Cartao } from '../../cliente/index.ts';
import { inteiro } from './formatar.ts';

const LARGURA = 480;
const ALTURA = 140;
const LIMITE_DO_ALERTA = 5;

function pontos(valores: readonly number[], minimo: number, maximo: number) {
  const passo = LARGURA / (valores.length - 1);
  return valores
    .map(
      (valor, indice) =>
        `${String(indice * passo)},${String(ALTURA - ((valor - minimo) / (maximo - minimo)) * ALTURA)}`,
    )
    .join(' ');
}

export function GraficoOriginalAtual({ projecao }: { readonly projecao: DadosDaProjecaoDaTelaDeRebanho }) {
  const atuais = projecao.serie.map((ponto) => ponto.atual);
  const originais = projecao.serie.map((ponto) => ponto.original);
  const minimo = Math.min(...atuais, ...originais);
  const maximo = Math.max(...atuais, ...originais);
  const ponto = projecao.serie[projecao.mesAtual];
  const desvio = ponto === undefined ? 0 : Math.round(((ponto.atual - ponto.original) / ponto.original) * 100);
  const alerta = Math.abs(desvio) > LIMITE_DO_ALERTA;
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
      {ponto === undefined ? null : (
        <p className="text-sm leading-5 text-foreground">
          {ponto.mes[0]?.toUpperCase()}
          {ponto.mes.slice(1)}: {inteiro(ponto.atual)} real × {inteiro(ponto.original)} no original (
          <span className={alerta ? 'font-semibold text-status-danger' : 'font-semibold text-status-warning'}>
            ⚠ {desvio > 0 ? '+' : '−'}
            {Math.abs(desvio)}%
          </span>
          ). Acima de {LIMITE_DO_ALERTA}% vira alerta para revisar projeção e PAN (D-322).
        </p>
      )}
    </Cartao>
  );
}
