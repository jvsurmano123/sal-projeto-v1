/** Normaliza coordenadas GeoJSON para mapa (remove pontos inválidos). */
export function sanitizeCoordinates(coords: unknown): unknown {
  if (!Array.isArray(coords)) return null;

  if (
    coords.length >= 2 &&
    typeof coords[0] === 'number' &&
    typeof coords[1] === 'number'
  ) {
    if (!isNaN(coords[0]) && !isNaN(coords[1])) {
      return [coords[0], coords[1]];
    }
    return null;
  }

  const sanitized = (coords as unknown[])
    .map((child: unknown) => sanitizeCoordinates(child))
    .filter(
      (child) =>
        child !== null && (!Array.isArray(child) || child.length > 0)
    );

  return sanitized.length > 0 ? sanitized : null;
}
