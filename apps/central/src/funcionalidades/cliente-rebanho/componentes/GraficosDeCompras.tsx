import type { OperacaoDeAnimaisDaTelaDeRebanho } from '@central/aplicacao';
import { Cartao } from '../../cliente/index.ts';
import { somar } from './formatar.ts';

const LARGURA = 560;
const ALTURA = 140;
const LARGURA_DA_BARRA = 18;

function porMes(operacoes: readonly OperacaoDeAnimaisDaTelaDeRebanho[], mes: string, tipo: 'compra' | 'saida') {
  return somar(
    operacoes
      .filter((operacao) => operacao.mes === mes && (operacao.tipo === 'Compra') === (tipo === 'compra'))
      .map((operacao) => operacao.cabecas),
  );
}

export function GraficoDeVolume(props: {
  readonly meses: readonly string[];
  readonly operacoes: readonly OperacaoDeAnimaisDaTelaDeRebanho[];
}) {
  const passo = LARGURA / props.meses.length;
  const maximo = Math.max(
    1,
    ...props.meses.flatMap((mes) => [porMes(props.operacoes, mes, 'compra'), porMes(props.operacoes, mes, 'saida')]),
  );
  return (
    <Cartao titulo="Cabeças por mês · compra × saída">
      <svg
        role="img"
        aria-label="Cabeças compradas e vendidas por mês"
        viewBox={`0 0 ${String(LARGURA)} ${String(ALTURA + 20)}`}
        className="h-44 w-full"
      >
        {props.meses.map((mes, indice) => {
          const compra = (porMes(props.operacoes, mes, 'compra') / maximo) * ALTURA;
          const saida = (porMes(props.operacoes, mes, 'saida') / maximo) * ALTURA;
          const x = indice * passo + passo / 2;
          return (
            <g key={mes}>
              <rect
                x={x - LARGURA_DA_BARRA}
                y={ALTURA - compra}
                width={LARGURA_DA_BARRA}
                height={compra}
                className="fill-primary"
              />
              <rect x={x} y={ALTURA - saida} width={LARGURA_DA_BARRA} height={saida} className="fill-accent" />
              <text x={x} y={ALTURA + 14} textAnchor="middle" className="fill-muted-foreground text-[11px]">
                {mes}
              </text>
            </g>
          );
        })}
      </svg>
      <p className="flex gap-4 text-xs text-muted-foreground">
        <span>■ compras</span>
        <span>■ vendas e abates</span>
      </p>
    </Cartao>
  );
}

function linha(
  meses: readonly string[],
  valores: readonly (number | undefined)[],
  faixa: { readonly minimo: number; readonly maximo: number },
) {
  const { minimo, maximo } = faixa;
  const passo = LARGURA / meses.length;
  return valores
    .map((valor, indice) =>
      valor === undefined
        ? undefined
        : `${String(indice * passo + passo / 2)},${String(ALTURA - ((valor - minimo) / (maximo - minimo)) * ALTURA)}`,
    )
    .filter((ponto) => ponto !== undefined)
    .join(' ');
}

function mediaDoMes(operacoes: readonly OperacaoDeAnimaisDaTelaDeRebanho[], mes: string, tipo: 'compra' | 'saida') {
  const doMes = operacoes.filter(
    (operacao) => operacao.mes === mes && (operacao.tipo === 'Compra') === (tipo === 'compra'),
  );
  const precos = doMes.flatMap((operacao) => (operacao.precoArroba === null ? [] : [operacao.precoArroba]));
  return precos.length === 0 ? undefined : somar(precos) / precos.length;
}

export function GraficoDoPreco(props: {
  readonly meses: readonly string[];
  readonly operacoes: readonly OperacaoDeAnimaisDaTelaDeRebanho[];
}) {
  const compras = props.meses.map((mes) => mediaDoMes(props.operacoes, mes, 'compra'));
  const saidas = props.meses.map((mes) => mediaDoMes(props.operacoes, mes, 'saida'));
  const todos = [...compras, ...saidas].filter((valor): valor is number => valor !== undefined);
  const minimo = todos.length === 0 ? 0 : Math.min(...todos) - 5;
  const maximo = todos.length === 0 ? 1 : Math.max(...todos) + 5;
  return (
    <Cartao titulo="Preço da @ (R$) · evolução">
      <svg
        role="img"
        aria-label="Preço da arroba na compra e na venda"
        viewBox={`0 0 ${String(LARGURA)} ${String(ALTURA)}`}
        className="h-44 w-full overflow-visible"
      >
        <polyline
          points={linha(props.meses, compras, { minimo, maximo })}
          fill="none"
          strokeWidth="2.5"
          className="stroke-primary"
        />
        <polyline
          points={linha(props.meses, saidas, { minimo, maximo })}
          fill="none"
          strokeWidth="2.5"
          className="stroke-accent"
        />
      </svg>
      <p className="flex gap-4 text-xs text-muted-foreground">
        <span>— compra (verde)</span>
        <span>— venda (dourado)</span>
      </p>
    </Cartao>
  );
}
