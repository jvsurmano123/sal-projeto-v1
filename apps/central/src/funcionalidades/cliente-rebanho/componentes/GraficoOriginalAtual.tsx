import type { DadosDaProjecaoDaTelaDeRebanho, PontoDaSerieDaTelaDeRebanho } from '@central/aplicacao';
import { Cartao } from '../../cliente/index.ts';
import { inteiro } from './formatar.ts';
import { SEM_BASE_PARA_COMPARAR } from '../textos.ts';

const LARGURA = 480;
const ALTURA = 140;
const LIMITE_DO_ALERTA = 5;

type Ponto = PontoDaSerieDaTelaDeRebanho;

function valorDesenhavel(valor: number | null | undefined): valor is number {
  return typeof valor === 'number' && Number.isFinite(valor) && valor >= 0;
}

function posicao(entrada: {
  readonly indice: number;
  readonly total: number;
  readonly valor: number;
  readonly minimo: number;
  readonly maximo: number;
}) {
  const passo = entrada.total === 1 ? 0 : LARGURA / (entrada.total - 1);
  const x = entrada.total === 1 ? LARGURA / 2 : entrada.indice * passo;
  const faixa = entrada.maximo - entrada.minimo;
  const y = faixa === 0 ? ALTURA / 2 : ALTURA - ((entrada.valor - entrada.minimo) / faixa) * ALTURA;
  return { x, y };
}

function segmentos(valores: ReadonlyArray<number | null>, minimo: number, maximo: number): ReadonlyArray<string> {
  const partes: string[] = [];
  let atual: string[] = [];
  valores.forEach((valor, indice) => {
    if (!valorDesenhavel(valor)) {
      if (atual.length > 0) partes.push(atual.join(' '));
      atual = [];
      return;
    }
    const ponto = posicao({ indice, total: valores.length, valor, minimo, maximo });
    atual.push(`${String(ponto.x)},${String(ponto.y)}`);
  });
  if (atual.length > 0) partes.push(atual.join(' '));
  return partes;
}

function faixaDaSerie(
  atuais: ReadonlyArray<number | null>,
  originais: ReadonlyArray<number>,
): { readonly minimo: number; readonly maximo: number } {
  const finitos = [...atuais, ...originais].filter(valorDesenhavel);
  return finitos.length === 0
    ? { minimo: 0, maximo: 1 }
    : { minimo: Math.min(...finitos), maximo: Math.max(...finitos) };
}

function temBaseParaComparar(ponto: Ponto | undefined): ponto is Ponto & { readonly atual: number } {
  return (
    ponto !== undefined &&
    ponto.origem !== 'sem-base' &&
    valorDesenhavel(ponto.atual) &&
    Number.isFinite(ponto.original) &&
    ponto.original > 0
  );
}

function desvioDoPonto(ponto: Ponto | undefined): number | null {
  if (!temBaseParaComparar(ponto)) return null;
  return Math.round(((ponto.atual - ponto.original) / ponto.original) * 100);
}

function Variacao({ desvio }: { readonly desvio: number }) {
  if (desvio === 0) return <span className="font-semibold text-muted-foreground">0%</span>;
  const alerta = Math.abs(desvio) > LIMITE_DO_ALERTA;
  return (
    <span className={alerta ? 'font-semibold text-status-danger' : 'font-semibold text-status-warning'}>
      ⚠ {desvio > 0 ? '+' : '−'}
      {String(Math.abs(desvio))}%
    </span>
  );
}

function ResumoDoPonto(props: { readonly ponto: Ponto | undefined; readonly desvio: number | null }) {
  if (props.ponto === undefined) return null;
  const mes = `${props.ponto.mes[0]?.toUpperCase() ?? ''}${props.ponto.mes.slice(1)}`;
  const atual = props.ponto.atual;
  if (props.desvio === null || typeof atual !== 'number') {
    return (
      <p className="text-sm leading-5 text-muted-foreground">
        {mes}: {SEM_BASE_PARA_COMPARAR}.
      </p>
    );
  }
  const rotulo = props.ponto.origem === 'real' ? 'real' : 'reprojetado';
  return (
    <p className="text-sm leading-5 text-foreground">
      {mes}: {inteiro(atual)} {rotulo} × {inteiro(props.ponto.original)} no original (
      <Variacao desvio={props.desvio} />
      ). Acima de {LIMITE_DO_ALERTA}% vira alerta para revisar projeção e PAN (D-322).
    </p>
  );
}

function marcadoresIsolados(
  serie: ReadonlyArray<Ponto>,
  minimo: number,
  maximo: number,
): ReadonlyArray<{ readonly x: number; readonly y: number }> {
  return serie.flatMap((ponto, indice) => {
    if (!valorDesenhavel(ponto.atual)) return [];
    const anterior = serie[indice - 1];
    const proximo = serie[indice + 1];
    const isolado =
      (anterior === undefined || !valorDesenhavel(anterior.atual)) &&
      (proximo === undefined || !valorDesenhavel(proximo.atual));
    return isolado ? [posicao({ indice, total: serie.length, valor: ponto.atual, minimo, maximo })] : [];
  });
}

function Legenda({ projecao }: { readonly projecao: DadosDaProjecaoDaTelaDeRebanho }) {
  const temReal = projecao.serie.some((ponto) => ponto.origem === 'real');
  const temReprojetado = projecao.serie.some((ponto) => ponto.origem === 'reprojetado');
  const temSemBase = projecao.serie.some((ponto) => ponto.origem === 'sem-base');
  const mesAtual = projecao.serie[projecao.mesAtual]?.mes ?? '';
  return (
    <p className="flex flex-wrap gap-x-4 text-xs text-muted-foreground">
      {temReal ? <span>— real até {mesAtual}</span> : null}
      {temReprojetado ? <span>≈ reprojetado</span> : null}
      {temSemBase ? <span className="font-semibold">{SEM_BASE_PARA_COMPARAR}</span> : null}
      <span>- - {projecao.anoOriginal}</span>
    </p>
  );
}

export function GraficoOriginalAtual({ projecao }: { readonly projecao: DadosDaProjecaoDaTelaDeRebanho }) {
  const atuais = projecao.serie.map((ponto) => ponto.atual);
  const reais = projecao.serie.map((ponto) => (ponto.origem === 'real' ? ponto.atual : null));
  const reprojetados = projecao.serie.map((ponto) => (ponto.origem === 'reprojetado' ? ponto.atual : null));
  const originais = projecao.serie.map((ponto) => ponto.original);
  const { minimo, maximo } = faixaDaSerie(atuais, originais);
  const ponto = projecao.serie[projecao.mesAtual];
  const desvio = desvioDoPonto(ponto);
  const marcadores = marcadoresIsolados(projecao.serie, minimo, maximo);
  return (
    <Cartao titulo={`${String(projecao.ano)} · Plano original × atual (cabeças)`}>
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
        {segmentos(reais, minimo, maximo).map((pontos, indice) => (
          <polyline
            key={`real-${String(indice)}`}
            data-origem="real"
            points={pontos}
            fill="none"
            className="stroke-primary"
            strokeWidth="2.5"
          />
        ))}
        {segmentos(reprojetados, minimo, maximo).map((pontos, indice) => (
          <polyline
            key={`reprojetado-${String(indice)}`}
            data-origem="reprojetado"
            points={pontos}
            fill="none"
            strokeDasharray="3 3"
            className="stroke-primary"
            strokeWidth="2.5"
          />
        ))}
        {marcadores.map((marcador, indice) => (
          <circle key={`isolado-${String(indice)}`} cx={marcador.x} cy={marcador.y} r="3" className="fill-primary" />
        ))}
      </svg>
      <Legenda projecao={projecao} />
      <ResumoDoPonto ponto={ponto} desvio={desvio} />
    </Cartao>
  );
}
