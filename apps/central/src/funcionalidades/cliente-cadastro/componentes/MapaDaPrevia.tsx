import type { PoligonoDaTelaDeCadastro } from '@central/aplicacao';
import { cn } from '@central/ui';

function centro(pontos: string) {
  const lista = pontos.split(' ').map((par) => par.split(',').map(Number));
  const media = (indice: number) => lista.reduce((soma, par) => soma + (par[indice] ?? 0), 0) / lista.length;
  return { x: media(0), y: media(1) };
}

type Sim = 'sim' | 'nao';

function classeDo(incluido: Sim, selecionado: Sim, semRetiro: Sim) {
  if (selecionado === 'sim')
    return semRetiro === 'sim' ? 'fill-status-danger-soft stroke-destructive' : 'fill-status-ok-soft stroke-primary';
  return incluido === 'sim'
    ? 'fill-status-ok-soft stroke-foreground'
    : 'fill-transparent stroke-muted-foreground [stroke-dasharray:4_3]';
}

export function MapaDaPrevia(props: {
  readonly poligonos: readonly PoligonoDaTelaDeCadastro[];
  readonly incluidos: readonly string[];
  readonly selecionadoId: string | undefined;
  readonly semRetiroIds: readonly string[];
}) {
  return (
    <svg
      role="img"
      aria-label={`Prévia no mapa: ${String(props.incluidos.length)} de ${String(props.poligonos.length)} polígonos selecionados`}
      viewBox="0 0 320 280"
      className="h-auto w-full border-0 bg-secondary"
    >
      {props.poligonos.map((poligono) => {
        const selecionado = poligono.id === props.selecionadoId;
        const semRetiro = props.semRetiroIds.includes(poligono.id);
        const ponto = centro(poligono.pontos);
        return (
          <g key={poligono.id}>
            <polygon
              points={poligono.pontos}
              strokeWidth={selecionado ? 3 : 1.5}
              className={classeDo(
                props.incluidos.includes(poligono.id) ? 'sim' : 'nao',
                selecionado ? 'sim' : 'nao',
                semRetiro ? 'sim' : 'nao',
              )}
            />
            {selecionado ? (
              <text
                x={ponto.x}
                y={ponto.y}
                textAnchor="middle"
                className={cn('text-[10px] font-semibold', semRetiro ? 'fill-destructive' : 'fill-foreground')}
              >
                {semRetiro ? `${poligono.nome} · sem retiro` : poligono.nome}
              </text>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}
