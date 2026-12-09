import { esquemaDaGeometriaDoPasto, type GeometriaDoPasto } from '@central/contratos';
import { calcularAreaDoPoligono, falha, sucesso, type Resultado } from '@central/dominio';

export type PastoImportado = {
  readonly id: string;
  readonly nome: string;
  readonly geometria: GeometriaDoPasto;
  readonly areaHa: number;
};

function geometriaValida(valor: unknown): GeometriaDoPasto | null {
  const lida = esquemaDaGeometriaDoPasto.safeParse(valor);
  return lida.success ? lida.data : null;
}

function pastoDe(id: string, nome: string, geometria: GeometriaDoPasto | null): readonly PastoImportado[] {
  if (geometria === null) return [];
  const area = calcularAreaDoPoligono(geometria);
  return area.ok ? [{ id, nome, geometria, areaHa: area.valor }] : [];
}

function nomeDe(propriedades: unknown, padrao: string): string {
  if (typeof propriedades !== 'object' || propriedades === null) return padrao;
  const nome: unknown = Reflect.get(propriedades, 'name') ?? Reflect.get(propriedades, 'nome');
  return typeof nome === 'string' && nome.trim() !== '' ? nome.trim() : padrao;
}

function deGeoJson(texto: string): Resultado<readonly PastoImportado[], string> {
  let lido: unknown;
  try {
    lido = JSON.parse(texto);
  } catch {
    return falha('O arquivo não é um GeoJSON válido.');
  }
  if (typeof lido !== 'object' || lido === null) return falha('O GeoJSON não tem feições.');
  const tipo: unknown = Reflect.get(lido, 'type');
  const feicoes: unknown =
    tipo === 'FeatureCollection'
      ? Reflect.get(lido, 'features')
      : tipo === 'Feature'
        ? [lido]
        : geometriaValida(lido) === null
          ? null
          : [{ type: 'Feature', geometry: lido, properties: null }];
  if (!Array.isArray(feicoes)) return falha('O GeoJSON não tem feições Polygon ou MultiPolygon.');
  const importados = feicoes.flatMap((feicao, indice) => {
    if (typeof feicao !== 'object' || feicao === null) return [];
    const geometria = geometriaValida(Reflect.get(feicao, 'geometry'));
    return pastoDe(
      `geojson-${String(indice)}`,
      nomeDe(Reflect.get(feicao, 'properties'), `Polígono ${String(indice + 1)}`),
      geometria,
    );
  });
  return importados.length === 0 ? falha('Nenhum polígono válido encontrado no GeoJSON.') : sucesso(importados);
}

function anelDeCoordenadas(texto: string): ReadonlyArray<readonly [number, number]> {
  const pontos = texto
    .trim()
    .split(/\s+/)
    .flatMap((ponto) => {
      const [lng, lat] = ponto.split(',');
      const x = Number(lng);
      const y = Number(lat);
      return Number.isFinite(x) && Number.isFinite(y) ? [[x, y] as const] : [];
    });
  if (pontos.length < 4) return [];
  const primeiro = pontos[0];
  const ultimo = pontos[pontos.length - 1];
  if (primeiro === undefined || ultimo === undefined) return [];
  return primeiro[0] === ultimo[0] && primeiro[1] === ultimo[1] ? pontos : [...pontos, primeiro];
}

function deKml(texto: string): Resultado<readonly PastoImportado[], string> {
  const documento = new DOMParser().parseFromString(texto, 'application/xml');
  if (documento.getElementsByTagName('parsererror').length > 0) return falha('O KML não pôde ser lido.');
  const placemarks = [...documento.getElementsByTagName('Placemark')];
  const importados = placemarks.flatMap((placemark, indice) => {
    const elementoNome = placemark.getElementsByTagName('name').item(0);
    const nome =
      elementoNome === null
        ? `Polígono ${String(indice + 1)}`
        : elementoNome.textContent.trim() || `Polígono ${String(indice + 1)}`;
    const elementoCoordenadas = placemark.getElementsByTagName('coordinates').item(0);
    const anel = anelDeCoordenadas(elementoCoordenadas === null ? '' : elementoCoordenadas.textContent);
    if (anel.length < 4) return [];
    const geometria = geometriaValida({ type: 'Polygon', coordinates: [anel] });
    return pastoDe(`kml-${String(indice)}`, nome, geometria);
  });
  return importados.length === 0 ? falha('Nenhum polígono válido encontrado no KML.') : sucesso(importados);
}

async function descompactarKmz(bytes: ArrayBuffer): Promise<Resultado<string, string>> {
  const { unzipSync, strFromU8 } = await import('fflate');
  let arquivos: Record<string, Uint8Array>;
  try {
    arquivos = unzipSync(new Uint8Array(bytes), {
      filter: (arquivo) =>
        arquivo.name.toLowerCase().endsWith('.kml') && arquivo.originalSize <= LIMITE_DO_KML_DESCOMPACTADO_EM_BYTES,
    });
  } catch {
    return falha('O KMZ não pôde ser descompactado. Confira se o arquivo está íntegro.');
  }
  const kml = Object.entries(arquivos).find(([nome]) => nome.toLowerCase().endsWith('.kml'));
  if (kml === undefined) return falha('O KMZ não tem um KML dentro (ou o KML passa de 20 MB).');
  return sucesso(strFromU8(kml[1]));
}

export async function lerImportacao(
  nomeDoArquivo: string,
  bytes: ArrayBuffer,
): Promise<Resultado<readonly PastoImportado[], string>> {
  if (bytes.byteLength > LIMITE_DO_ARQUIVO_EM_BYTES) {
    return falha('O arquivo passa de 10 MB. Envie um KML ou KMZ menor.');
  }
  const minusculo = nomeDoArquivo.toLowerCase();
  if (minusculo.endsWith('.kmz')) {
    const kml = await descompactarKmz(bytes);
    return kml.ok ? deKml(kml.valor) : kml;
  }
  const texto = new TextDecoder().decode(bytes);
  return minusculo.endsWith('.kml') ? deKml(texto) : deGeoJson(texto);
}

function normalizar(nome: string): string {
  return nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

export function pastoExistente(
  pastos: ReadonlyArray<{ readonly id: string; readonly nome: string; readonly retiroId: string }>,
  nome: string,
  retiroId: string,
): string | null {
  return pastos.find((pasto) => pasto.retiroId === retiroId && normalizar(pasto.nome) === normalizar(nome))?.id ?? null;
}

export function separarPorRetiro(
  nome: string,
  retiros: ReadonlyArray<{ readonly id: string; readonly nome: string }>,
): string | null {
  const procurado = normalizar(nome);
  return retiros.find((retiro) => procurado.startsWith(normalizar(retiro.nome)))?.id ?? null;
}

const LIMITE_DO_ARQUIVO_EM_BYTES = 10 * 1024 * 1024;
const LIMITE_DO_KML_DESCOMPACTADO_EM_BYTES = 20 * 1024 * 1024;

const LARGURA_DO_MAPA = 320;
const ALTURA_DO_MAPA = 280;
const MARGEM_DO_MAPA = 16;

function anelExterno(geometria: GeometriaDoPasto): ReadonlyArray<readonly [number, number]> {
  return geometria.type === 'Polygon' ? (geometria.coordinates[0] ?? []) : (geometria.coordinates[0]?.[0] ?? []);
}

export function pontosDoMapa(
  poligonos: ReadonlyArray<{ readonly id: string; readonly geometria: GeometriaDoPasto }>,
): ReadonlyMap<string, string> {
  const aneis = poligonos.map((poligono) => ({ id: poligono.id, anel: anelExterno(poligono.geometria) }));
  const pontos = aneis.flatMap((item) => item.anel);
  if (pontos.length === 0) return new Map();
  const longitudes = pontos.map(([lng]) => lng);
  const latitudes = pontos.map(([, lat]) => lat);
  const minimoX = Math.min(...longitudes);
  const maximoX = Math.max(...longitudes);
  const minimoY = Math.min(...latitudes);
  const maximoY = Math.max(...latitudes);
  const escalaX = (LARGURA_DO_MAPA - 2 * MARGEM_DO_MAPA) / Math.max(maximoX - minimoX, Number.EPSILON);
  const escalaY = (ALTURA_DO_MAPA - 2 * MARGEM_DO_MAPA) / Math.max(maximoY - minimoY, Number.EPSILON);
  const escala = Math.min(escalaX, escalaY);
  const projetar = ([lng, lat]: readonly [number, number]) =>
    `${(MARGEM_DO_MAPA + (lng - minimoX) * escala).toFixed(1)},${(MARGEM_DO_MAPA + (maximoY - lat) * escala).toFixed(1)}`;
  return new Map(aneis.map((item) => [item.id, item.anel.map(projetar).join(' ')]));
}
