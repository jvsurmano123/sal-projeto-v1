import type { PastoDaTelaDeCadastro } from '@central/aplicacao';
import { describe, expect, it } from 'vitest';
import { casarComPastos, lerImportacao } from './importacaoDePastos.ts';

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

const PASTO: PastoDaTelaDeCadastro = {
  id: 'p1',
  retiroId: 'r1',
  nome: 'Pasto 12',
  areaHa: 120,
  areaEstimada: 'nao',
  capacidadeUa: null,
  capim: 'Mombaça',
  cochos: 1,
};

describe('T-283 · importação de pastos', () => {
  it('lê GeoJSON e casa pelo nome do pasto', () => {
    const lido = lerImportacao('pastos.geojson', GEOJSON);
    expect(lido.ok).toBe(true);
    if (!lido.ok) return;
    expect(lido.valor[0]?.nome).toBe('Pasto 12');
    expect(casarComPastos(lido.valor, [PASTO])[0]?.pastoId).toBe('p1');
  });

  it('lê KML e fecha o anel', () => {
    const lido = lerImportacao('pastos.kml', KML);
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

  it('KMZ fica indisponível e nome sem correspondência não cria pasto', () => {
    const kmz = lerImportacao('pastos.kmz', 'binario');
    expect(kmz.ok ? '' : kmz.erro).toContain('Indisponível');
    const lido = lerImportacao('pastos.geojson', GEOJSON);
    if (!lido.ok) return;
    expect(casarComPastos(lido.valor, [{ ...PASTO, nome: 'Outro' }])[0]?.pastoId).toBeNull();
  });
});
