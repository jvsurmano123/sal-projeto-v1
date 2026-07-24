/**
 * Service Worker — Máxima Agronegócios (Offline-First PWA)
 *
 * Estratégia de cache por tipo de recurso:
 *   - Navegação: NetworkFirst com fallback offline (catch handler)
 *   - Google Fonts: CacheFirst (365 dias)
 *   - Supabase API: NetworkFirst com timeout de 3s + cache de 24h
 *   - Imagens locais: StaleWhileRevalidate (30 dias)
 *   - Tiles OSM/Leaflet: CacheFirst (30 dias, 500 entradas)
 *   - Leaflet CDN (unpkg): CacheFirst (90 dias)
 *   - Assets precache: gerados automaticamente pelo Workbox (injectManifest)
 *
 * Ciclo de vida:
 *   1. install  → precache automático (__WB_MANIFEST)
 *   2. activate → clients.claim() assume controle imediato
 *   3. fetch    → rotas registradas + catch handler global
 *   4. message  → SKIP_WAITING (acionado pelo main.tsx ao detectar update)
 *   5. sync     → Background Sync (dispara postMessage para SyncEngine)
 */

import { precacheAndRoute } from 'workbox-precaching';
import { registerRoute, NavigationRoute, setCatchHandler } from 'workbox-routing';
import { CacheFirst, NetworkFirst, StaleWhileRevalidate } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';
import { CacheableResponsePlugin } from 'workbox-cacheable-response';

declare const self: ServiceWorkerGlobalScope;

// =============================================================================
// PRECACHE AUTOMÁTICO (injetado pelo VitePWA)
// =============================================================================

precacheAndRoute(self.__WB_MANIFEST);

// =============================================================================
// ROTAS DE NAVEGAÇÃO — NetworkFirst com fallback offline
// =============================================================================

const navigationRoute = new NavigationRoute(
  new NetworkFirst({
    cacheName: 'pages-cache',
    plugins: [
      new ExpirationPlugin({
        maxEntries: 50,
        maxAgeSeconds: 7 * 24 * 60 * 60, // 7 dias
      }),
    ],
  }),
  {
    // Exclui chamadas à API do cache de navegação
    denylist: [/^\/api/],
  }
);
registerRoute(navigationRoute);

// =============================================================================
// CATCH HANDLER GLOBAL — serve index.html do cache em caso de falha offline
// =============================================================================
// Quando o usuário está offline e uma requisição de navegação falha
// (ou não está em cache), este handler serve o index.html do cache
// para garantir que o app sempre carregue, mesmo sem rede.

setCatchHandler(async ({ request }) => {
  // Apenas para requisições de documento (navegação HTML)
  if (request?.destination === 'document') {
    const cache = await caches.open('pages-cache');
    // Tenta index.html primeiro (fallback universal para SPAs)
    const cachedIndex = await cache.match('/index.html');
    if (cachedIndex) return cachedIndex;
    // Fallback final: tenta a URL original no cache
    const cachedRequest = request ? await cache.match(request) : undefined;
    if (cachedRequest) return cachedRequest;
  }
  // Para outros tipos de recurso, retorna erro para não esconder falhas
  return Response.error();
});

// =============================================================================
// GOOGLE FONTS — CacheFirst (365 dias)
// =============================================================================

registerRoute(
  /^https:\/\/fonts\.googleapis\.com\/.*/i,
  new CacheFirst({
    cacheName: 'google-fonts-cache',
    plugins: [
      new ExpirationPlugin({ maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 }),
    ],
  })
);

registerRoute(
  /^https:\/\/fonts\.gstatic\.com\/.*/i,
  new CacheFirst({
    cacheName: 'gstatic-fonts-cache',
    plugins: [
      new ExpirationPlugin({ maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 }),
    ],
  })
);

// =============================================================================
// SUPABASE API — NetworkFirst com timeout de 3s + cache de 24h
// =============================================================================

registerRoute(
  /^https:\/\/.*\.supabase\.co\/.*/i,
  new NetworkFirst({
    cacheName: 'supabase-api-cache',
    networkTimeoutSeconds: 3,
    plugins: [
      new ExpirationPlugin({ maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 }),
      new CacheableResponsePlugin({ statuses: [200] }),
    ],
  })
);

// =============================================================================
// IMAGENS LOCAIS — StaleWhileRevalidate (30 dias)
// =============================================================================

registerRoute(
  /\.(?:png|jpg|jpeg|svg|gif)$/,
  new StaleWhileRevalidate({
    cacheName: 'image-cache',
    plugins: [
      new ExpirationPlugin({ maxEntries: 50, maxAgeSeconds: 60 * 60 * 24 * 30 }),
    ],
  })
);

// =============================================================================
// TILES OPENSTREETMAP — CacheFirst (30 dias, 500 entradas)
// =============================================================================

registerRoute(
  /^https:\/\/tile\.openstreetmap\.org\//i,
  new CacheFirst({
    cacheName: 'leaflet-tiles-cache',
    plugins: [
      new ExpirationPlugin({ maxEntries: 500, maxAgeSeconds: 30 * 24 * 60 * 60 }),
    ],
  })
);

// Subdomínio genérico de tiles OSM (a, b, c)
registerRoute(
  /^https:\/\/.*\.tile\.openstreetmap\.org\//i,
  new CacheFirst({
    cacheName: 'leaflet-tiles-cache',
    plugins: [
      new ExpirationPlugin({ maxEntries: 500, maxAgeSeconds: 30 * 24 * 60 * 60 }),
    ],
  })
);

// =============================================================================
// LEAFLET CDN (unpkg) — CacheFirst (90 dias)
// =============================================================================
// Leaflet CSS/JS são carregados via CDN no index.html.
// Cache agressivo porque a versão é fixa (1.9.4) e raramente muda.

registerRoute(
  /^https:\/\/unpkg\.com\/leaflet@.*/i,
  new CacheFirst({
    cacheName: 'leaflet-cdn-cache',
    plugins: [
      new ExpirationPlugin({ maxEntries: 20, maxAgeSeconds: 90 * 24 * 60 * 60 }),
    ],
  })
);

// =============================================================================
// BACKGROUND SYNC — dispara postMessage para o SyncEngine
// =============================================================================
// O SW apenas notifica a UI sobre o evento de sync.
// O SyncEngine (src/sync/) é responsável por executar a sincronização real
// dos dados pendentes com o Supabase.

const SYNC_TAGS = [
  'sync-distributions',
  'sync-mortality',
  'sync-confinement',
  'sync-replacement',
  'sync-batch',
  'sync-transfer',
] as const;

self.addEventListener('sync', ((event: ExtendableEvent & { readonly tag: string }) => {
  if ((SYNC_TAGS as readonly string[]).includes(event.tag)) {
    event.waitUntil(
      self.clients.matchAll().then((clients) => {
        clients.forEach((client) => {
          client.postMessage({
            type: 'BACKGROUND_SYNC_TRIGGER',
            message: `Background sync requested for ${event.tag}`,
            tag: event.tag,
          });
        });
      })
    );
  }
}) as EventListener);

// =============================================================================
// ACTIVATE — assumir controle imediato de todos os clients
// =============================================================================
// clients.claim() faz com que o SW novo assuma todas as abas abertas
// imediatamente, sem esperar reload. Essencial para updates de PWA.

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// =============================================================================
// MESSAGE — SKIP_WAITING (acionado pelo main.tsx ao detectar update)
// =============================================================================

self.addEventListener('message', (event: ExtendableMessageEvent) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
