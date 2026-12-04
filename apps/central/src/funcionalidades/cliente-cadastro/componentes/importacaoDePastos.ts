import type { PastoDaTelaDeCadastro } from '@central/aplicacao';
import { falha, sucesso, type Resultado } from '@central/dominio';

export type GeometriaImportada = {
  readonly type: 'Polygon' | 'MultiPolygon';
  readonly coordinates: unknown;
};

export type PastoImportado = {
  readonly id: string;
  readonly nome: string;
  readonly geometria: GeometriaImportada;
};

export type PastoImportadoCasar = PastoImportado & { readonly pastoId: string | null };

function ehGeometria(valor: unknown): valor is GeometriaImportada {
  if (typeof valor !== 'object' || valor === null) return false;
  const tipo: unknown = Reflect.get(valor, 'type');
  const coordinates: unknown = Reflect.get(valor, 'coordinates');
  return (tipo === 'Polygon' || tipo === 'MultiPolygon') && Array.isArray(coordinates);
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
        : ehGeometria(lido)
          ? [{ type: 'Feature', geometry: lido, properties: null }]
          : null;
  if (!Array.isArray(feicoes)) return falha('O GeoJSON não tem feições Polygon ou MultiPolygon.');
  const importados = feicoes.flatMap((feicao, indice) => {
    if (typeof feicao !== 'object' || feicao === null) return [];
    const geometria: unknown = Reflect.get(feicao, 'geometry');
    if (!ehGeometria(geometria)) return [];
    return [
      {
        id: `geojson-${String(indice)}`,
        nome: nomeDe(Reflect.get(feicao, 'properties'), `Polígono ${String(indice + 1)}`),
        geometria,
      },
    ];
  });
  return importados.length === 0 ? falha('Nenhum polígono encontrado no GeoJSON.') : sucesso(importados);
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
    const coordenadas = elementoCoordenadas === null ? '' : elementoCoordenadas.textContent;
    const anel = anelDeCoordenadas(coordenadas);
    if (anel.length < 4) return [];
    return [{ id: `kml-${String(indice)}`, nome, geometria: { type: 'Polygon' as const, coordinates: [anel] } }];
  });
  return importados.length === 0 ? falha('Nenhum polígono encontrado no KML.') : sucesso(importados);
}

export function lerImportacao(nomeDoArquivo: string, texto: string): Resultado<readonly PastoImportado[], string> {
  if (nomeDoArquivo.toLowerCase().endsWith('.kmz')) {
    return falha('Indisponível: KMZ exige descompactação e não há dependência aprovada para isso.');
  }
  return nomeDoArquivo.toLowerCase().endsWith('.kml') ? deKml(texto) : deGeoJson(texto);
}

function normalizar(nome: string): string {
  return nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

export function casarComPastos(
  importados: readonly PastoImportado[],
  pastos: readonly PastoDaTelaDeCadastro[],
): readonly PastoImportadoCasar[] {
  return importados.map((importado) => {
    const encontrado = pastos.find((pasto) => normalizar(pasto.nome) === normalizar(importado.nome));
    return { ...importado, pastoId: encontrado?.id ?? null };
  });
}
