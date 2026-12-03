import type { CategoriaDoFechamentoDaTelaDeNutricao, DadosDoFechamentoDaTelaDeNutricao } from '@central/aplicacao';
import { Cartao } from '../../cliente/index.ts';
import { foraDaTolerancia } from './calculosDoFechamento.ts';
import { percentualComSinal, variacaoEmPercentual } from './formatar.ts';

const LARGURA = 400;
const ALTURA = 130;
const LARGURA_DA_BARRA = 36;
const TOPO = 18;

function BarraDaCategoria(props: {
  readonly categoria: CategoriaDoFechamentoDaTelaDeNutricao;
  readonly maximo: number;
  readonly x: number;
}) {
  const { categoria, x } = props;
  const real = (categoria.realGramas / props.maximo) * ALTURA;
  const alvo = (categoria.alvoGramas / props.maximo) * ALTURA;
  const fora = foraDaTolerancia(categoria);
  const centro = x + LARGURA_DA_BARRA / 2;
  return (
    <g>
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
          x={centro}
          y={TOPO + ALTURA - Math.max(real, alvo) - 4}
          textAnchor="middle"
          className="fill-foreground text-[11px]"
        >
          {percentualComSinal(variacaoEmPercentual(categoria.realGramas, categoria.alvoGramas))}
        </text>
      ) : null}
      <text x={centro} y={TOPO + ALTURA + 15} textAnchor="middle" className="fill-muted-foreground text-[11px]">
        {categoria.nome.split(' ')[0]}
      </text>
    </g>
  );
}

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
        {conteudo.categorias.map((categoria, indice) => (
          <BarraDaCategoria
            key={categoria.id}
            categoria={categoria}
            maximo={maximo}
            x={indice * passo + (passo - LARGURA_DA_BARRA) / 2}
          />
        ))}
        <line x1={0} x2={LARGURA} y1={TOPO + ALTURA} y2={TOPO + ALTURA} className="stroke-border" />
      </svg>
      <p className="text-[13px] leading-[18px] text-muted-foreground">
        barra = real · tracejado = alvo do PAN · dourado = fora da tolerância
      </p>
    </Cartao>
  );
}
