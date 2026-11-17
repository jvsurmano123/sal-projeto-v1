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

type Posicao = [number, number];

function mesmaPosicao(a: Posicao, b: Posicao): boolean {
  return a[0] === b[0] && a[1] === b[1];
}

/**
 * Valida um anel de polígono (GeoJSON): precisa ser fechado (primeiro ponto =
 * último) e ter pelo menos 4 posições. Um anel aberto com 3+ pontos distintos
 * é fechado repetindo o primeiro ponto. Devolve `null` se não der para usar.
 */
export function validarAnel(anel: unknown): Posicao[] | null {
  if (!Array.isArray(anel)) return null;
  const pontos = anel.filter(
    (p): p is Posicao =>
      Array.isArray(p) && p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]),
  ).map((p) => [p[0], p[1]] as Posicao);
  if (pontos.length === 0) return null;

  // Remove pontos repetidos em sequência (comum em KML exportado)
  const semRepeticao: Posicao[] = [];
  for (const p of pontos) {
    const anterior = semRepeticao[semRepeticao.length - 1];
    if (!anterior || !mesmaPosicao(anterior, p)) semRepeticao.push(p);
  }

  const fechado = semRepeticao.length > 1 && mesmaPosicao(semRepeticao[0], semRepeticao[semRepeticao.length - 1]);
  const anelFechado = fechado ? semRepeticao : [...semRepeticao, semRepeticao[0]];
  return anelFechado.length >= 4 ? anelFechado : null;
}

/** Polígono válido: anel externo válido; buracos inválidos são descartados. */
export function validarPoligono(coords: unknown): Posicao[][] | null {
  if (!Array.isArray(coords) || coords.length === 0) return null;
  const externo = validarAnel(coords[0]);
  if (!externo) return null;
  const buracos = coords
    .slice(1)
    .map(validarAnel)
    .filter((a): a is Posicao[] => a !== null);
  return [externo, ...buracos];
}

/** Valida as coordenadas de um Polygon ou MultiPolygon (null se nada sobrar). */
export function validarGeometriaDePasto(tipo: string, coords: unknown): Posicao[][] | Posicao[][][] | null {
  if (tipo === 'Polygon') return validarPoligono(coords);
  if (tipo === 'MultiPolygon') {
    if (!Array.isArray(coords)) return null;
    const poligonos = coords
      .map(validarPoligono)
      .filter((p): p is Posicao[][] => p !== null);
    return poligonos.length > 0 ? poligonos : null;
  }
  return null;
}

/** Nome comparável de pasto/retiro: sem acento, sem diferença de caixa e de espaços. */
export function normalizarNomePasto(nome: string | null | undefined): string {
  return (nome ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLocaleLowerCase('pt-BR');
}

/**
 * Prefixo do nome do pasto usado para sugerir o retiro na importação
 * ("São José 12" → "São José"; "Água Limpa-3" → "Água Limpa").
 * Aceita letras acentuadas (`\p{L}`); sem prefixo de letras, devolve "Geral".
 */
export function prefixoDoNomeDoPasto(nome: string): string {
  const match = nome.trim().match(/^([\p{L}\s-]+?)([\s-]*\d.*)?$/u);
  let prefixo = match && match[1].trim() ? match[1].trim() : 'Geral';
  prefixo = prefixo.replace(/[-_]$/, '').trim();
  return prefixo || 'Geral';
}

export interface ResultadoDeduplicacao<T> {
  /** Pastos novos para inserir */
  novos: T[];
  /** Pastos ignorados porque o retiro já tem um pasto com o mesmo nome (ou repetido no arquivo) */
  ignorados: T[];
}

/**
 * Separa os pastos do KML que já existem no retiro escolhido (comparando o
 * nome normalizado) e os repetidos dentro do próprio arquivo, para não duplicar.
 */
export function separarPastosDuplicados<T extends { name: string; retiro_id: string }>(
  pendentes: readonly T[],
  existentes: ReadonlyArray<{ name: string; retiro_id: string }>,
): ResultadoDeduplicacao<T> {
  const chave = (retiroId: string, nome: string) => `${retiroId}::${normalizarNomePasto(nome)}`;
  const usados = new Set(existentes.map((p) => chave(p.retiro_id, p.name)));
  const novos: T[] = [];
  const ignorados: T[] = [];
  for (const p of pendentes) {
    const k = chave(p.retiro_id, p.name);
    if (usados.has(k)) {
      ignorados.push(p);
    } else {
      usados.add(k);
      novos.push(p);
    }
  }
  return { novos, ignorados };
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
      const sanitized = sanitizeCoordinates(geomCoords);
      if (!sanitized) return;
      // Anel com menos de 4 pontos ou sem fechar não é polígono válido
      const cleanCoords = validarGeometriaDePasto(geomType, sanitized);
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

