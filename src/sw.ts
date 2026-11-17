/**
 * Service Worker — Máxima Agronegócios (Offline-First PWA)
 *
 * Estratégia de cache por tipo de recurso:
 *   - Navegação: NetworkFirst com fallback offline (catch handler)
 *   - Google Fonts: CacheFirst (365 dias)
 *   - Supabase (REST/Auth/RPC): NÃO passa pelo SW. Cache por URL servia dado
 *     velho em rede lenta e misturava dados de usuários no mesmo aparelho.
 *     O offline dos dados é responsabilidade do CacheEngine (IndexedDB, por
 *     fazenda/usuário) e das filas do SyncEngine.
 *   - Imagens locais: StaleWhileRevalidate (30 dias)
 *   - Tiles OSM/Leaflet: CacheFirst (30 dias, 500 entradas)
 *   - Leaflet CDN (unpkg): CacheFirst (90 dias)
 *   - Assets precache: gerados automaticamente pelo Workbox (injectManifest)
 *
 * Ciclo de vida:
 *   1. install  → precache automático (__WB_MANIFEST)
 *   2. activate → apaga o cache antigo do Supabase + clients.claim()
 *   3. fetch    → rotas registradas + catch handler global
 *   4. message  → SKIP_WAITING (acionado pelo main.tsx ao detectar update)
 *
 * Background Sync foi removido: ninguém registrava `sync.register`, e o SW não
 * consegue enviar a fila sozinho (a sessão e o supabase-js vivem na página).
 * Com o app aberto, o evento `online` + o backoff do SyncEngine já cobrem.
 */

import { precacheAndRoute } from 'workbox-precaching';
import { registerRoute, NavigationRoute, setCatchHandler } from 'workbox-routing';
import { CacheFirst, NetworkFirst, StaleWhileRevalidate } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';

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
// ACTIVATE — assumir controle imediato de todos os clients
// =============================================================================
// clients.claim() faz com que o SW novo assuma todas as abas abertas
// imediatamente, sem esperar reload. Essencial para updates de PWA.

/** Cache da estratégia antiga (NetworkFirst do Supabase), que não deve mais existir. */
const CACHES_OBSOLETOS = ['supabase-api-cache'];

self.addEventListener('activate', (event) => {
  event.waitUntil(
    Promise.all(
      CACHES_OBSOLETOS.map((nome) =>
        typeof caches !== 'undefined' ? caches.delete(nome).catch(() => false) : false,
      ),
    ).then(() => self.clients.claim()),
  );
});

// =============================================================================
// MESSAGE — SKIP_WAITING (acionado pelo main.tsx ao detectar update)
// =============================================================================

self.addEventListener('message', (event: ExtendableMessageEvent) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
