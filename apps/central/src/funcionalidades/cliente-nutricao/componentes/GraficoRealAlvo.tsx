import type { DadosDoFechamentoDaTelaDeNutricao } from '@central/aplicacao';
import { Cartao } from '../../cliente/index.ts';
import { foraDaTolerancia } from './calculosDoFechamento.ts';
import { percentualComSinal, variacaoEmPercentual } from './formatar.ts';

const LARGURA = 400;
const ALTURA = 130;
const LARGURA_DA_BARRA = 36;
const TOPO = 18;

export function GraficoRealAlvo({ conteudo }: { readonly conteudo: DadosDoFechamentoDaTelaDeNutricao }) {
  const maximo = Math.max(
    1,
    ...conteudo.categorias.flatMap((categoria) => [categoria.realGramas, categoria.alvoGramas]),
  );
  const passo = LARGURA / conteudo.categorias.length;
  return (
    <Cartao titulo="Real × alvo · g/cab/dia">
      <svg
        id="grafico-real-alvo"
        role="img"
        aria-label="Consumo real e alvo por categoria"
        viewBox={`0 0 ${String(LARGURA)} ${String(TOPO + ALTURA + 22)}`}
        className="w-full"
      >
        {conteudo.categorias.map((categoria, indice) => {
          const real = (categoria.realGramas / maximo) * ALTURA;
          const alvo = (categoria.alvoGramas / maximo) * ALTURA;
          const x = indice * passo + (passo - LARGURA_DA_BARRA) / 2;
          const fora = foraDaTolerancia(categoria);
          return (
            <g key={categoria.id}>
              <rect
                x={x}
                y={TOPO + ALTURA - real}
                width={LARGURA_DA_BARRA}
                height={real}
                className={fora ? 'fill-chart-2' : 'fill-chart-1'}
              />
              <line
                x1={x - 4}
                x2={x + LARGURA_DA_BARRA + 4}
                y1={TOPO + ALTURA - alvo}
                y2={TOPO + ALTURA - alvo}
                strokeDasharray="4 2"
                strokeWidth={2}
                className="stroke-foreground"
              />
              {fora ? (
                <text
                  x={x + LARGURA_DA_BARRA / 2}
                  y={TOPO + ALTURA - Math.max(real, alvo) - 4}
                  textAnchor="middle"
                  className="fill-foreground text-[11px]"
                >
                  {percentualComSinal(variacaoEmPercentual(categoria.realGramas, categoria.alvoGramas))}
                </text>
              ) : null}
              <text
                x={x + LARGURA_DA_BARRA / 2}
                y={TOPO + ALTURA + 15}
                textAnchor="middle"
                className="fill-muted-foreground text-[11px]"
              >
                {categoria.nome.split(' ')[0]}
              </text>
            </g>
          );
        })}
        <line x1={0} x2={LARGURA} y1={TOPO + ALTURA} y2={TOPO + ALTURA} className="stroke-border" />
      </svg>
      <p className="text-[13px] leading-[18px] text-muted-foreground">
        barra = real · tracejado = alvo do PAN · dourado = fora da tolerância
      </p>
    </Cartao>
  );
}
