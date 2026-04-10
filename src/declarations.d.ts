declare module 'togeojson';
declare module 'leaflet';
/// <reference types="vite-plugin-pwa/client" />

interface ServiceWorkerGlobalScope {
  __WB_MANIFEST: any[];
}

interface Window {
  __pwaUpdateSW?: () => void;
}
