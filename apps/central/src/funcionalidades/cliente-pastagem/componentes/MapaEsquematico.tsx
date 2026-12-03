import type { PastoDaTelaDePastagem } from '@central/aplicacao';
import { cn } from '@central/ui';
import type { KeyboardEvent } from 'react';
import { faixaDoPasto, valorDoPasto, type IndicadorDoMapa } from './indicadoresDoMapa.ts';

function centro(pasto: PastoDaTelaDePastagem) {
  const total = pasto.poligono.length;
  const x = pasto.poligono.reduce((soma, ponto) => soma + ponto[0], 0) / total;
  const y = pasto.poligono.reduce((soma, ponto) => soma + ponto[1], 0) / total;
  return { x, y };
}

function aoTeclar(evento: KeyboardEvent<SVGGElement>, selecionar: () => void) {
  if (evento.key !== 'Enter' && evento.key !== ' ') return;
  evento.preventDefault();
  selecionar();
}

export function MapaEsquematico(props: {
  readonly pastos: readonly PastoDaTelaDePastagem[];
  readonly indicador: IndicadorDoMapa;
  readonly selecionadoId: string | undefined;
  readonly aoSelecionar: (id: string) => void;
}) {
  return (
    <div className="overflow-x-auto bg-secondary">
      <svg
        viewBox="0 0 100 64"
        role="group"
        aria-label="Mapa esquemático dos pastos"
        className="h-auto min-w-[560px] w-full"
      >
        {props.pastos.map((pasto) => {
          const faixa = faixaDoPasto(props.indicador, pasto);
          const valor = valorDoPasto(props.indicador, pasto);
          const { x, y } = centro(pasto);
          const selecionado = pasto.id === props.selecionadoId;
          const selecionar = () => {
            props.aoSelecionar(pasto.id);
          };
          return (
            <g
              key={pasto.id}
              role="button"
              tabIndex={0}
              aria-pressed={selecionado}
              aria-label={`${pasto.nome}: ${valor}`}
              onClick={selecionar}
              onKeyDown={(evento) => {
                aoTeclar(evento, selecionar);
              }}
              className="cursor-pointer outline-none focus-visible:[&_polygon]:stroke-foreground"
            >
              <polygon
                points={pasto.poligono.map((ponto) => `${String(ponto[0])},${String(ponto[1])}`).join(' ')}
                strokeWidth={selecionado ? 1.1 : 0.4}
                className={cn(faixa.classes, selecionado && 'stroke-foreground [stroke-dasharray:none]')}
              />
              <text x={x} y={y - 1} textAnchor="middle" className="fill-foreground text-[2.5px] font-semibold">
                {pasto.nome}
              </text>
              <text x={x} y={y + 2.4} textAnchor="middle" className="fill-foreground text-[2.2px]">
                {valor}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
