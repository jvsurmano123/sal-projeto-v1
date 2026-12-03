import type { PoligonoDaTelaDeCadastro } from '@central/aplicacao';
import { cn } from '@central/ui';

export function MapaDaPrevia(props: {
  readonly poligonos: readonly PoligonoDaTelaDeCadastro[];
  readonly incluidos: readonly string[];
}) {
  return (
    <svg
      role="img"
      aria-label={`Prévia no mapa: ${String(props.incluidos.length)} de ${String(props.poligonos.length)} polígonos selecionados`}
      viewBox="0 0 320 280"
      className="h-auto w-full border border-border bg-secondary"
    >
      {props.poligonos.map((poligono) => (
        <polygon
          key={poligono.id}
          points={poligono.pontos}
          strokeWidth={2}
          className={cn(
            props.incluidos.includes(poligono.id)
              ? 'fill-primary/20 stroke-primary'
              : 'fill-transparent stroke-muted-foreground [stroke-dasharray:4_3]',
          )}
        />
      ))}
    </svg>
  );
}
