import type { MapaBase, PastoDaTelaDePastagem } from '@central/aplicacao';
import type { CorDoIndicador } from '@central/dominio';
import * as L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';

const CENTRO_DO_BRASIL: L.LatLngTuple = [-14.235, -51.925];

const COR_DO_LEAFLET: Readonly<Record<CorDoIndicador, string>> = {
  verde: 'var(--signal)',
  amarelo: 'var(--status-warning)',
  vermelho: 'var(--destructive)',
  cinza: 'var(--muted-foreground)',
};

export function MapaDeTiles({
  mapa,
  pastos,
  corDoPasto,
}: {
  readonly mapa: MapaBase;
  readonly pastos: readonly PastoDaTelaDePastagem[];
  readonly corDoPasto?: (pasto: PastoDaTelaDePastagem) => CorDoIndicador;
}) {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (container.current === null) return;
    const mapaDoLeaflet = L.map(container.current, {
      center: CENTRO_DO_BRASIL,
      zoom: 4,
      minZoom: mapa.zoomMinimo,
      maxZoom: mapa.zoomMaximo,
      zoomControl: false,
      attributionControl: false,
    });
    L.control.zoom({ position: 'topright' }).addTo(mapaDoLeaflet);
    L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(mapaDoLeaflet);
    if (mapa.urlDosTiles !== '') {
      L.control.attribution({ prefix: false, position: 'bottomright' }).addTo(mapaDoLeaflet);
      L.tileLayer(mapa.urlDosTiles, {
        attribution: mapa.atribuicao,
        minZoom: mapa.zoomMinimo,
        maxZoom: mapa.zoomMaximo,
      }).addTo(mapaDoLeaflet);
    }
    const camadas = pastos
      .filter((pasto) => pasto.poligono.length >= 3)
      .map((pasto) => {
        const cor = COR_DO_LEAFLET[corDoPasto?.(pasto) ?? 'verde'];
        return L.polygon(
          pasto.poligono.map((ponto) => ({ lat: ponto[0], lng: ponto[1] })),
          {
            color: cor,
            fillColor: cor,
            fillOpacity: 0.24,
            weight: 2,
          },
        )
          .addTo(mapaDoLeaflet)
          .bindTooltip(pasto.nome);
      });
    if (camadas.length > 0) {
      const grupo = L.featureGroup(camadas).addTo(mapaDoLeaflet);
      mapaDoLeaflet.fitBounds(grupo.getBounds(), { padding: [24, 24] });
    }
    return () => {
      mapaDoLeaflet.remove();
    };
  }, [mapa, pastos, corDoPasto]);

  return <div ref={container} aria-label="Desenho dos pastos" className="h-[520px] w-full bg-secondary lg:h-[620px]" />;
}
