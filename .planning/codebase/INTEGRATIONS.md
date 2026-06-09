# External Integrations

**Analysis Date:** 2026-06-08

## APIs & External Services

**Supabase (Backend-as-a-Service):**
- Autenticação - Login/signup, sessões, JWT tokens
- Banco de Dados PostgreSQL - Tabelas: farms, profiles, retiros, pastures, lots, supplements, distributions, transferencias, etc.
- Realtime - Subscrições PostgreSQL para atualizações em tempo real (transferencias_aprovacoes)
- RPC Functions - Funções de banco: listar_pastures_disponiveis, executar_transferencia, reverter_transferencia, criar_bloqueio_pasture, remover_bloqueio_pasture, responder_aprovacao_transferencia
- SDK/Client: `@supabase/supabase-js` v2.103+
- Auth: VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY (variáveis de ambiente)
- Configuração: `src/lib/supabase.ts`

**OpenStreetMap (Mapas):**
- Tiles - Mapa base para visualização de pastos
- URL: `https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png`
- Uso: Componente PastureMap (`src/components/PastureMap.tsx`)
- Cache: Service Worker cacheia tiles por 30 dias

**Google Fonts:**
- Fontes: Montserrat (display) e Inter (body)
- URL: `https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700;800;900&family=Inter:wght@400;500;600;700;800&display=swap`
- Uso: Estilos globais (`src/index.css`)
- Cache: Service Worker cacheia por 1 ano

## Data Storage

**Banco de Dados:**
- Supabase PostgreSQL (hosted)
- Acesso via cliente Supabase (`src/lib/supabase.ts`)
- ORM: Supabase JS client (queries diretas, RPC)
- RLS (Row Level Security) habilitado - filtra dados por role e retiros

**Armazenamento Local (Offline):**
- IndexedDB via `idb-keyval` 6.2+
- Cache offline: `src/lib/offlineCache.ts`
- Sync queue: `src/lib/offlineSync.ts`
- Dados offline: `src/hooks/useOfflineData.ts`
- Cache de pastos: `src/services/pastoService.ts`
- Chaves: offline_cache_*, pending_distributions_queue, transfer_sync_queue

**File Storage:**
- Supabase Storage (não detectado uso ativo no código)
- Local filesystem apenas (exportações Excel/PDF)

**Caching:**
- Service Worker (Workbox) - Cache de páginas, API, fontes, tiles
- IndexedDB - Cache de dados offline (TTL: 5 min para pastos, 24h para outros)
- localStorage - Preferências de tema (`src/lib/theme.ts`)

## Authentication & Identity

**Auth Provider:**
- Supabase Auth
- Métodos: Email/Password (signup/login)
- JWT tokens gerenciados pelo cliente Supabase
- Implementação: `src/lib/supabase.ts`
- Sessão: `supabase.auth.getSession()`, `supabase.auth.onAuthStateChange()`

**Perfis de Usuário:**
- Tabela: `profiles` (id, farm_id, role, full_name, email, whatsapp_number)
- Roles: admin, controller, foreman, cowboy, supplementer, viewer
- Farm vinculada via `farm_id`
- RLS filtra dados por role e retiros permitidos

## Realtime & Events

**Supabase Realtime:**
- Canal: `approvals_${profileId}` para aprovações de transferências
- Tabela: `transferencias_aprovacoes`
- Filtros: `capataz_id=eq.${profileId}`, `retiro_destino_id=eq.${rid}`
- Implementação: `src/services/transferService.ts` → `subscribeApprovals()`

**Custom Events (Browser):**
- `sync-queued` - Item adicionado à fila offline
- `sync-completed` - Sincronização concluída
- `sync-status-change` - Status da sincronização mudou
- `transfer-sync-queued` - Transferência adicionada à fila
- `transfer-sync-completed` - Transferência sincronizada
- `transfer-sync-status-change` - Status da transferência mudou
- `pwa-update-available` - Atualização PWA disponível
- `update-approvals-count` - Contagem de aprovações atualizada

## Monitoring & Observability

**Error Tracking:**
- Console logging apenas (console.error, console.warn)
- ErrorBoundary React (`src/components/ErrorBoundary.tsx`)

**Logs:**
- Console do navegador
- Service Worker logs para cache/sync

## CI/CD & Deployment

**Hosting:**
- Vercel
- Configuração: `vercel.json` - SPA rewrite para `index.html`
- Build: `tsc -b && vite build`

**CI Pipeline:**
- Não detectado arquivo de CI (.github/workflows, .gitlab-ci.yml, etc.)

**Build Commands:**
- `npm run dev` - Vite dev server
- `npm run build` - TypeScript build + Vite production
- `npm run test` - Vitest (unit tests)
- `npm run test:run` - Vitest single run
- `npm run test:coverage` - Vitest com cobertura
- `npm run lint` - ESLint

## Environment Configuration

**Required env vars:**
- `VITE_SUPABASE_URL` - URL do projeto Supabase
- `VITE_SUPABASE_ANON_KEY` - Chave anônima do Supabase

**Secrets location:**
- `.env` - Variáveis de ambiente locais (não commitado)

## Webhooks & Callbacks

**Incoming:**
- Nenhum detectado (SPA sem backend customizado)

**Outgoing:**
- Supabase API (REST + RPC)
- OpenStreetMap tiles
- Google Fonts CDN

## PWA & Offline

**Service Worker:**
- Precaching: Assets estáticos (JS, CSS, HTML, imagens)
- Runtime caching:
  - Páginas: NetworkFirst (10s timeout)
  - Supabase API: NetworkFirst (10s timeout, 24h TTL)
  - Google Fonts: CacheFirst (1 ano)
  - Tiles Leaflet: CacheFirst (30 dias)
  - Imagens: StaleWhileRevalidate (30 dias)

**Background Sync:**
- Tag: `sync-distributions`
- Fallback: Event listeners online/offline no client

**Offline Queue:**
- Distribuições pendentes: `src/lib/offlineSync.ts` (max 200 itens, retry com backoff exponencial)
- Transferências pendentes: `src/services/syncService.ts` (max 100 itens, retry com backoff)

---

*Integration audit: 2026-06-08*
