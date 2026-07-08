import { describe, it, expect } from 'vitest';
import { parseKmlToPastures } from '../utils/pastureGeo';

// Custom DOMParser since jsdom provides it in vitest environment
const parser = new DOMParser();

describe('KML Robust Parser Tests', () => {
  it('should parse a standard KML with a simple Polygon', () => {
    const kmlText = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <Placemark>
      <name>Pasto Principal</name>
      <Polygon>
        <outerBoundaryIs>
          <LinearRing>
            <coordinates>
              -47.1234,-22.5678,0
              -47.1245,-22.5689,0
              -47.1256,-22.5699,0
              -47.1234,-22.5678,0
            </coordinates>
          </LinearRing>
        </outerBoundaryIs>
      </Polygon>
    </Placemark>
  </Document>
</kml>`;

    const kmlDom = parser.parseFromString(kmlText, 'text/xml');
    const result = parseKmlToPastures(kmlDom);

    expect(result).toHaveLength(1);
    expect(result[0].name).toBe('Pasto Principal');
    expect(result[0].tempId).toBe('pending-0');
    expect(result[0].geometry.geometry.type).toBe('Polygon');
    expect(result[0].geometry.geometry.coordinates[0]).toHaveLength(4);
    expect(result[0].geometry.geometry.coordinates[0][0]).toEqual([-47.1234, -22.5678]); // Altitude 0 removed
  });

  it('should extract multiple polygons from a GeometryCollection', () => {
    // A GeometryCollection might be produced by toGeoJSON for placemarks with multiple geometries
    const kmlText = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <Placemark>
      <name>Pasto Coletivo</name>
      <!-- Placemark containing both a Polygon and a Point or multiple polygons -->
      <MultiGeometry>
        <Polygon>
          <outerBoundaryIs>
            <LinearRing>
              <coordinates>
                -47.1000,-22.1000,0
                -47.1100,-22.1100,0
                -47.1200,-22.1200,0
                -47.1000,-22.1000,0
              </coordinates>
            </LinearRing>
          </outerBoundaryIs>
        </Polygon>
        <Polygon>
          <outerBoundaryIs>
            <LinearRing>
              <coordinates>
                -47.2000,-22.2000,0
                -47.2100,-22.2100,0
                -47.2200,-22.2200,0
                -47.2000,-22.2000,0
              </coordinates>
            </LinearRing>
          </outerBoundaryIs>
        </Polygon>
      </MultiGeometry>
    </Placemark>
  </Document>
</kml>`;

    const kmlDom = parser.parseFromString(kmlText, 'text/xml');
    const result = parseKmlToPastures(kmlDom);

    // Should successfully extract two pastures
    expect(result).toHaveLength(2);
    expect(result[0].name).toBe('Pasto Coletivo - Pág 1');
    expect(result[0].geometry.geometry.type).toBe('Polygon');
    expect(result[1].name).toBe('Pasto Coletivo - Pág 2');
    expect(result[1].geometry.geometry.type).toBe('Polygon');
  });

  it('should ignore non-polygon features (like Points or LineStrings)', () => {
    const kmlText = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <Placemark>
      <name>Cocho Bebedouro</name>
      <Point>
        <coordinates>-47.1234,-22.5678,0</coordinates>
      </Point>
    </Placemark>
    <Placemark>
      <name>Cerca Principal</name>
      <LineString>
        <coordinates>
          -47.1234,-22.5678,0
          -47.1245,-22.5689,0
        </coordinates>
      </LineString>
    </Placemark>
  </Document>
</kml>`;

    const kmlDom = parser.parseFromString(kmlText, 'text/xml');
    const result = parseKmlToPastures(kmlDom);

    // No valid polygons found, should be empty
    expect(result).toHaveLength(0);
  });
});
