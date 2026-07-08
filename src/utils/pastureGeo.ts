import toGeoJSON from 'togeojson';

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

interface ParsedKmlPasture {
  tempId: string;
  name: string;
  geometry: any;
}

/**
 * Converte um Documento KML em um array de feições de pastos pendentes para importação.
 * Suporta Polygon, MultiPolygon e extração de polígonos de dentro de GeometryCollection.
 */
export function parseKmlToPastures(kmlDom: Document): ParsedKmlPasture[] {
  // Resolução resiliente da importação do toGeoJSON para evitar incompatibilidades ESM/CJS do Vite
  const parser = toGeoJSON.kml ? toGeoJSON : (toGeoJSON as any).default;
  if (!parser || typeof parser.kml !== 'function') {
    throw new Error('Biblioteca toGeoJSON não foi carregada corretamente.');
  }

  const geojson = parser.kml(kmlDom);
  if (!geojson || !Array.isArray(geojson.features)) {
    return [];
  }

  const imported: ParsedKmlPasture[] = [];

  geojson.features.forEach((feature: any, index: number) => {
    if (!feature?.geometry) return;
    const { type, coordinates, geometries } = feature.geometry;

    const processGeometry = (geomType: string, geomCoords: any, nameSuffix = '') => {
      if (geomType !== 'Polygon' && geomType !== 'MultiPolygon') return;
      const cleanCoords = sanitizeCoordinates(geomCoords);
      if (!cleanCoords) return;

      imported.push({
        tempId: `pending-${imported.length}`,
        name: (feature.properties?.name || `Pasto ${index + 1}`) + nameSuffix,
        geometry: {
          ...feature,
          geometry: {
            type: geomType,
            coordinates: cleanCoords,
          },
        },
      });
    };

    if (type === 'GeometryCollection' && Array.isArray(geometries)) {
      geometries.forEach((geom: any, geomIndex: number) => {
        processGeometry(
          geom.type,
          geom.coordinates,
          geometries.length > 1 ? ` - Pág ${geomIndex + 1}` : ''
        );
      });
    } else {
      processGeometry(type, coordinates);
    }
  });

  return imported;
}

