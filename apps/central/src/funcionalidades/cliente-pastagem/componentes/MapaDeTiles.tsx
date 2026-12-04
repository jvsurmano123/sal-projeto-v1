import type { MapaBase } from '@central/aplicacao';
import * as L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';

const CENTRO_DO_BRASIL: L.LatLngTuple = [-14.235, -51.925];

export function MapaDeTiles({ mapa }: { readonly mapa: MapaBase }) {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (container.current === null) return;
    const mapaDoLeaflet = L.map(container.current, {
      center: CENTRO_DO_BRASIL,
      zoom: 4,
      minZoom: mapa.zoomMinimo,
      maxZoom: mapa.zoomMaximo,
      zoomControl: false,
    });
    L.control.zoom({ position: 'topright' }).addTo(mapaDoLeaflet);
    L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(mapaDoLeaflet);
    L.control.attribution({ prefix: false, position: 'bottomright' }).addTo(mapaDoLeaflet);
    L.tileLayer(mapa.urlDosTiles, {
      attribution: mapa.atribuicao,
      minZoom: mapa.zoomMinimo,
      maxZoom: mapa.zoomMaximo,
    }).addTo(mapaDoLeaflet);
    return () => {
      mapaDoLeaflet.remove();
    };
  }, [mapa]);

  return <div ref={container} aria-label="Mapa base do OpenStreetMap" className="h-[520px] w-full lg:h-[620px]" />;
}
