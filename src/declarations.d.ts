declare module 'togeojson';
declare module 'leaflet';
/// <reference types="vite-plugin-pwa/client" />

interface ServiceWorkerGlobalScope {
  __WB_MANIFEST: any[];
}

interface Window {
  __pwaUpdateSW?: () => void;
}

/** Identificação do build (definida em vite.config.ts); ausente fora do Vite/Vitest. */
declare const __APP_BUILD__: string | undefined;
declare const __APP_VERSAO__: string | undefined;
