/// <reference types="vite/client" />
/**
 * Service Worker — Máxima Agronegócios (Offline-First PWA)
 *
 * Estratégia de cache por tipo de recurso:
 *   - Navegação: index.html do PRECACHE (createHandlerBoundToURL), sem rede.
 *     Abrir/recarregar qualquer rota (ex.: `/campo`) funciona offline.
 *     Catch handler: documento que falhar recebe o index.html do precache.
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
 *   2. activate → apaga caches obsoletos (Supabase, pages-cache) + clients.claim()
 *   3. fetch    → rotas registradas + catch handler global
 *   4. message  → SKIP_WAITING. O SW novo fica em espera até o usuário tocar em
 *      "Atualizar" (registerType 'prompt'); o app só oferece a troca quando não
 *      há registros pendentes de envio (ver src/lib/atualizacaoPwa.ts).
 *
 * Background Sync foi removido: ninguém registrava `sync.register`, e o SW não
 * consegue enviar a fila sozinho (a sessão e o supabase-js vivem na página).
 * Com o app aberto, o evento `online` + o backoff do SyncEngine já cobrem.
 */

import {
  precacheAndRoute,
  createHandlerBoundToURL,
  matchPrecache,
  cleanupOutdatedCaches,
} from 'workbox-precaching';
import { registerRoute, NavigationRoute, setCatchHandler } from 'workbox-routing';
import { CacheFirst, StaleWhileRevalidate } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';

declare const self: ServiceWorkerGlobalScope;

// =============================================================================
// PRECACHE AUTOMÁTICO (injetado pelo VitePWA)
// =============================================================================

precacheAndRoute(self.__WB_MANIFEST);

// Apaga do Cache Storage os precaches de versões antigas (a cota do celular é apertada).
cleanupOutdatedCaches();

// =============================================================================
// NAVEGAÇÃO — App Shell servido do PRECACHE
// =============================================================================
// Toda navegação (abrir `/`, recarregar `/campo`, atalho do manifest...) recebe
// o `index.html` do precache, sem depender da rede. É o que permite abrir e
// recarregar o app depois de dias sem sinal. O `index.html` só muda quando sai
// uma versão nova do app, e aí ele vem junto com o SW novo (precache revisado).
//
// Dev (`vite dev` com `devOptions.enabled`): o plugin troca o `__WB_MANIFEST`
// por `[{ url: 'index.html' }]` (via `devOptions.navigateFallback` no
// vite.config.ts), senão o `createHandlerBoundToURL` lançaria `non-precached-url`
// e o SW nem instalaria. Em dev só `/` cai no fallback; as outras rotas seguem
// para o servidor do Vite (que já faz o fallback de SPA e o HMR).

const allowlistNavegacao: RegExp[] | undefined = import.meta.env.DEV ? [/^\/$/] : undefined;

registerRoute(
  new NavigationRoute(createHandlerBoundToURL('/index.html'), {
    allowlist: allowlistNavegacao,
    // Chamadas de API nunca recebem o index.html.
    denylist: [/^\/api/],
  }),
);

// =============================================================================
// CATCH HANDLER GLOBAL — último recurso para documentos
// =============================================================================
// Se alguma rota falhar ao servir um documento (ex.: rede caiu no meio de uma
// navegação que não passou pela rota acima), devolve o index.html do precache.
// Outros recursos falham normalmente, para não esconder erros.

setCatchHandler(async ({ request }) => {
  if (request?.destination === 'document') {
    const indexEmPrecache = await matchPrecache('/index.html');
    if (indexEmPrecache) return indexEmPrecache;
  }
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

/**
 * Caches de estratégias antigas que não devem mais existir:
 * - `supabase-api-cache`: NetworkFirst do Supabase (dado velho/misturado entre usuários);
 * - `pages-cache`: NetworkFirst da navegação, trocado pelo index.html do precache.
 */
const CACHES_OBSOLETOS = ['supabase-api-cache', 'pages-cache'];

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
