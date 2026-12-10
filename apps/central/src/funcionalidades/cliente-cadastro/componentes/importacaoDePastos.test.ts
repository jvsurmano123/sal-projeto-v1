import { describe, expect, it } from 'vitest';
import { strToU8, zipSync } from 'fflate';
import { lerImportacao, pastoExistente, separarPorRetiro } from './importacaoDePastos.ts';

const GEOJSON = JSON.stringify({
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { name: 'Pasto 12' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-51.9, -14.2],
            [-51.8, -14.2],
            [-51.8, -14.1],
            [-51.9, -14.2],
          ],
        ],
      },
    },
  ],
});

const KML = `<?xml version="1.0"?><kml><Document><Placemark><name>Pasto 12</name><Polygon><outerBoundaryIs><LinearRing><coordinates>-51.9,-14.2,0 -51.8,-14.2,0 -51.8,-14.1,0 -51.9,-14.2,0</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark></Document></kml>`;

const PASTOS = [{ id: 'p1', retiroId: 'r1', nome: 'Pasto 12' }];

const bytesDe = (texto: string) => new TextEncoder().encode(texto).buffer;

describe('T-283 · importação de pastos', () => {
  it('lê GeoJSON, calcula a área e casa pelo nome e retiro', async () => {
    const lido = await lerImportacao('pastos.geojson', bytesDe(GEOJSON));
    expect(lido.ok).toBe(true);
    if (!lido.ok) return;
    expect(lido.valor[0]?.nome).toBe('Pasto 12');
    expect(lido.valor[0]?.areaHa).toBeGreaterThan(100);
    expect(pastoExistente(PASTOS, 'pasto 12', 'r1')).toBe('p1');
    expect(pastoExistente(PASTOS, 'Pasto 12', 'r2')).toBeNull();
  });

  it('lê KML e fecha o anel', async () => {
    const lido = await lerImportacao('pastos.kml', bytesDe(KML));
    expect(lido.ok).toBe(true);
    if (!lido.ok) return;
    expect(lido.valor[0]?.geometria.coordinates).toEqual([
      [
        [-51.9, -14.2],
        [-51.8, -14.2],
        [-51.8, -14.1],
        [-51.9, -14.2],
      ],
    ]);
  });

  it('lê o KML de dentro de um KMZ', async () => {
    const kmz = zipSync({ 'doc.kml': strToU8(KML) });
    const lido = await lerImportacao('pastos.kmz', kmz.buffer);
    expect(lido.ok).toBe(true);
    if (!lido.ok) return;
    expect(lido.valor[0]?.nome).toBe('Pasto 12');
    expect(lido.valor[0]?.areaHa).toBeGreaterThan(100);
  });

  it('D-204 · o KMZ gera a mesma geometria e a mesma área do KML equivalente', async () => {
    const kml = await lerImportacao('pastos.kml', bytesDe(KML));
    const kmz = await lerImportacao('pastos.kmz', zipSync({ 'doc.kml': strToU8(KML) }).buffer);
    expect(kml.ok && kmz.ok).toBe(true);
    if (!kml.ok || !kmz.ok) return;
    expect(kmz.valor[0]?.geometria).toEqual(kml.valor[0]?.geometria);
    expect(kmz.valor[0]?.areaHa).toBeCloseTo(kml.valor[0]?.areaHa ?? 0, 6);
  });

  it('recusa arquivo acima de 10 MB antes de ler', async () => {
    const grande = new ArrayBuffer(10 * 1024 * 1024 + 1);
    const lido = await lerImportacao('grande.kmz', grande);
    expect(lido.ok ? '' : lido.erro).toContain('10 MB');
  });

  it('recusa KMZ sem KML dentro', async () => {
    const kmz = zipSync({ 'leia-me.txt': strToU8('sem kml') });
    const lido = await lerImportacao('pastos.kmz', kmz.buffer);
    expect(lido.ok ? '' : lido.erro).toContain('não tem um KML dentro');
  });

  it('separa por retiro quando o nome do polígono começa com o nome do retiro', () => {
    const retiros = [
      { id: 'r1', nome: 'São José' },
      { id: 'r2', nome: 'Retiro Novo' },
    ];
    expect(separarPorRetiro('São José 12', retiros)).toBe('r1');
    expect(separarPorRetiro('Brejinho', retiros)).toBeNull();
  });
});
