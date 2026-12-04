declare module 'leaflet' {
  export type LatLngTuple = readonly [number, number];

  export type Map = { remove(): void };

  type Camada = { addTo(mapa: Map): Camada };
  type Controle = { addTo(mapa: Map): Controle };

  export function map(
    elemento: HTMLElement,
    opcoes: {
      readonly center: LatLngTuple;
      readonly zoom: number;
      readonly minZoom: number;
      readonly maxZoom: number;
      readonly zoomControl: boolean;
    },
  ): Map;

  export function tileLayer(
    url: string,
    opcoes: { readonly attribution: string; readonly minZoom: number; readonly maxZoom: number },
  ): Camada;

  export const control: {
    zoom(opcoes?: { readonly position?: string }): Controle;
    scale(opcoes?: { readonly imperial?: boolean; readonly position?: string }): Controle;
    attribution(opcoes?: { readonly prefix?: boolean; readonly position?: string }): Controle;
  };
}
