# Arquitetura

**Data da Análise:** 2026-06-08

## Visão Geral do Padrão

**Padrão Geral:** SPA (Single Page Application) com arquitetura Offline-First via PWA

**Características Principais:**
- React 19 + TypeScript 6 + Vite 8 como framework front-end
- Supabase como backend (PostgreSQL + Auth + Realtime + RPC)
- IndexedDB via idb-keyval para cache offline e filas de sincronização
- Workbox via vite-plugin-pwa para Service Worker e caching de recursos
- Nenhum framework de gerenciamento de estado global (Redux/Zustand) — usa React hooks + Context API

## Camadas

### Camada de Apresentação (Pages & Components)
- **Propósito:** Interface do usuário, navegação e renderização visual
- **Localização:** `src/pages/`, `src/components/`
- **Contém:** Componentes React funcionais de classe, organizados por feature
- **Depende de:** Hooks, Services, Contexts, Types
- **Usado por:** Nenhum (ponto final da cadeia de renderização)

### Camada de Hooks (Estado & Lógica Reativa)
- **Propósito:** Encapsular lógica reativa, efeitos colaterais e estado derivado
- **Localização:** `src/hooks/`
- **Contém:** Custom hooks reutilizáveis para dados offline, sincronização, validação, tema, notificações
- **Depende de:** Services, Libs, Contexts
- **Usado por:** Pages e Components

### Camada de Context (Estado Global)
- **Propósito:** Fornecer estado compartilhado sem prop drilling
- **Localização:** `src/contexts/`
- **Contém:** `ThemeContext.tsx` — tema claro/escuro com detecção de SO
- **Depende de:** `src/lib/theme.ts`
- **Usado por:** Hooks (useTheme), Components (ThemeToggle, Sidebar)

### Camada de Services (Lógica de Negócio)
- **Propósito:** Orquestrar operações de dados, gerenciar fila offline e chamar Supabase
- **Localização:** `src/services/`
- **Contém:** `pastoService.ts`, `transferService.ts`, `syncService.ts`
- **Depende de:** `src/lib/supabase.ts`, `src/lib/offlineSync.ts`, `src/utils/offline.ts`, IndexedDB
- **Usado por:** Hooks, Pages, Components

### Camada de Lib (Infraestrutura & Clients)
- **Propósito:** Clients de infraestrutura, gerenciamento de cache e sincronização de baixo nível
- **Localização:** `src/lib/`
- **Contém:**
  - `supabase.ts` — Inicialização do cliente Supabase
  - `offlineSync.ts` — Fila de sincronização de distribuições (IndexedDB)
  - `offlineCache.ts` — Cache genérico de dados offline (IndexedDB)
  - `theme.ts` — Funções utilitárias de tema (localStorage)
- **Depende de:** `@supabase/supabase-js`, `idb-keyval`
- **Usado por:** Services, Hooks

### Camada de Utils (Funções Puras)
- **Propósito:** Funções utilitárias sem estado, sem efeitos colaterais
- **Localização:** `src/utils/`
- **Contém:**
  - `validation.ts` — Validação de quantidades, destinos, transferências
  - `offline.ts` — Verificação de conectividade
  - `pastureGeo.ts` — Normalização de coordenadas GeoJSON
  - `routeCalculator.ts` — Cálculo de rotas de distribuição
  - `pdfGenerator.ts` — Geração de relatórios PDF (jsPDF)
  - `excelExport.ts` — Exportação para Excel (ExcelJS)
  - `feedback.ts` — Funções de feedback
- **Depende de:** Apenas tipos e bibliotecas externas
- **Usado por:** Services, Hooks, Components

### Camada de Types (Contratos de Dados)
- **Propósito:** Definir interfaces TypeScript compartilhadas em toda a aplicação
- **Localização:** `src/types/index.ts`
- **Contém:** Interfaces de domínio: `Farm`, `Profile`, `Retiro`, `Pasture`, `Lot`, `Supplement`, `DistributionLog`, `Transferencia`, `TransferenciaAprovacao`, `SyncQueueItem`, etc.
- **Depende de:** Nenhum
- **Usado por:** Todas as outras camadas

### Camada de Estilos (Visual)
- **Propósito:** Definir aparência visual, temas e responsividade
- **Localização:** `src/index.css` (3146 linhas), `src/App.css`
- **Contém:** CSS custom properties para tema, estilos globais, classes utilitárias
- **Depende de:** Nenhum
- **Usado por:** Todos os componentes via classes CSS e variáveis

### Camada de Infraestrutura (Build & Service Worker)
- **Propósito:** Configuração de build, caching de recursos e suporte PWA
- **Localização:** `src/sw.ts`, `vite.config.ts`, `index.html`
- **Contém:** Service Worker Workbox com estratégias de cache por tipo de recurso
- **Depende de:** workbox-*, vite-plugin-pwa
- **Usado por:** Browser (registrado em `src/main.tsx`)

## Fluxo de Dados

### Fluxo Online (Leitura)
1. Componente chama hook (ex: `useOfflineData`)
2. Hook chama método do Service (ex: `PastoService.listarDisponiveis`)
3. Service verifica conectividade (`checkConnectivity`)
4. Service → Supabase Client (`supabase.from(...)` ou `supabase.rpc(...)`)
5. Supabase Client → Supabase Cloud (PostgreSQL/Edge Functions)
6. Service salva resposta no IndexedDB para uso offline
7. Dados retornam ao Componente via state do hook

### Fluxo Online (Escrita)
1. Componente chama método do Service (ex: `TransferService.criarTransferencia`)
2. Service verifica conectividade
3. Se online: Service → Supabase RPC (`executar_transferencia`)
4. RPC executa lógica de negócio no servidor (PostgreSQL functions)
5. Resultado retorna ao Componente

### Fluxo Offline (Leitura)
1. Componente chama hook
2. Hook chama método do Service
3. Service verifica conectividade → offline
4. Service lê dados do IndexedDB cache
5. Dados retornam ao Componente (potencialmente desatualizados)

### Fluxo Offline (Escrita)
1. Componente chama método do Service
2. Service verifica conectividade → offline
3. Service gera UUID local para o registro
4. Service salva operação na fila IndexedDB (`pending_distributions_queue` ou `transfer_sync_queue`)
5. Evento `CustomEvent` dispara para atualizar UI (contadores pendentes)
6. Resultado retorna ao Componente com flag `offline: true`

### Mecanismo de Sincronização
- **Distribuições:** `src/lib/offlineSync.ts` — fila `pending_distributions_queue` com retry exponencial + jitter
- **Transferências:** `src/services/syncService.ts` — fila `transfer_sync_queue` com retry exponencial
- **Trigger automático:** Evento `online` do browser → `syncPendingData()` / `SyncService.processarFila()`
- **Background Sync:** Service Worker registra `sync-distributions` → envia mensagem ao client → client sincroniza
- **Reconciliação:** UUID local como chave de idempotência (unique constraint no PostgreSQL detecta duplicatas)
- **Backoff:** Delay exponencial com jitter, cap de 1h para distribuições, 60s para transferências
- **Máximo de retries:** 5 tentativas para distribuições, `max_tentativas` configurável para transferências
- **Lock global:** Variável `isSyncing` previne concorrência

### Gerenciamento de Estado
- **Estado local:** `useState` em componentes e hooks
- **Estado global:** `ThemeContext` via React Context API
- **Estado persistido:** IndexedDB (via idb-keyval) para cache offline e filas
- **Preferências:** localStorage para tema (`theme-preference`)

## Abstrações Principais

### `useOfflineData<T>` (Hook genérico)
- **Propósito:** Buscar dados com cache offline automático
- **Exemplos:** `src/hooks/useOfflineData.ts`
- **Padrão:** Aceita configuração (key, tableName, select, filter, staleTime) → retorna `{ data, loading, error, isOffline, isStale, refresh }`
- **Uso:** Dashboard usa para lots, retiros, pastures, farms, supplements

### `useTransferWizard` (Máquina de estados)
- **Propósito:** Gerenciar fluxo multi-etapa de transferência
- **Exemplos:** `src/hooks/useTransferWizard.ts`
- **Padrão:** `useReducer` com actions tipadas → retorna `{ state, actions, canGoNext, canGoPrev }`
- **Etapas:** `origin` → `destination` → `review`

### `useOfflineSync` (Hook de sincronização)
- **Propósito:** Monitorar status de sincronização e forçar sincronização
- **Exemplos:** `src/hooks/useOfflineSync.ts`
- **Padrão:** Escuta eventos CustomEvent + verifica conectividade → retorna `{ isOnline, pendingCount, isSyncing, forceSync }`

### `useTheme` / `ThemeProvider` (Context de tema)
- **Propósito:** Alternar entre temas claro/escuro com persistência
- **Exemplos:** `src/hooks/useTheme.ts`, `src/contexts/ThemeContext.tsx`
- **Padrão:** Context Provider com detecção de SO + localStorage

### `useToast` / `ToastProvider` (Context de notificações)
- **Propósito:** Mostrar notificações temporizadas ao usuário
- **Exemplos:** `src/hooks/useToast.tsx`
- **Padrão:** Context Provider com fila de toasts

### `PastoService` (Service de pastos)
- **Propósito:** CRUD de pastos com cache offline e bloqueio
- **Exemplos:** `src/services/pastoService.ts`
- **Padrão:** Objeto literal com métodos assíncronos, verifica conectividade antes de cada operação

### `TransferService` (Service de transferências)
- **Propósito:** Criar, listar, sincronizar e gerenciar transferências de lotes
- **Exemplos:** `src/services/transferService.ts`
- **Padrão:** Objeto literal com métodos para online/offline, usa RPC do Supabase

## Pontos de Entrada

### `src/main.tsx`
- **Localização:** `src/main.tsx`
- **Triggers:** Browser carrega `index.html` → script module
- **Responsabilidades:** Registrar Service Worker (Workbox), renderizar `<App />` em `StrictMode`

### `src/App.tsx`
- **Localização:** `src/App.tsx`
- **Triggers:** Renderizado por `main.tsx`
- **Responsabilidades:** Gerenciar sessão auth, buscar perfil do usuário, configurar rotas, renderizar layout (Sidebar + BottomNav + Routes), configurar listeners de online/offline, sincronizar dados pendentes

### `src/sw.ts`
- **Localização:** `src/sw.ts`
- **Triggers:** Browser registra Service Worker
- **Responsabilidades:** Configurar cache de precaching (Workbox), rotas de cache por tipo de recurso (fonts, API, images, tiles), Background Sync

## Tratamento de Erros

**Estratégia:** Camadas de proteção em cascata

**Padrões:**
- `ErrorBoundary` (componente de classe) envolve o conteúdo principal — captura erros de renderização e erros de chunk loading
- `OfflineFallback` exibido quando há erro de carregamento de módulo dinâmico (chunk error)
- `try/catch` nos Services com `console.error` — erros não propagam para UI
- Toast notifications para erros visíveis ao usuário (`showToast(message, 'error')`)
- Validação client-side antes de chamadas ao servidor (`utils/validation.ts`, `validarTransferencia`)

## Preocupações Transversais

**Autenticação:** Supabase Auth — sessão gerenciada em `App.tsx` via `supabase.auth.getSession()` e `onAuthStateChange`

**Autorização (RLS):** Supabase Row Level Security — perfis com roles (`admin`, `controller`, `foreman`, `cowboy`, `supplementer`, `viewer`) determinam acesso via RLS policies no PostgreSQL. A tabela `retiro_capatazes` restringe quais retiros um foreman pode acessar.

**Tempo Real:** Supabase Realtime — subscription em `transferencias_aprovacoes` para notificar capatazes sobre novas aprovações pendentes

**PWA:** vite-plugin-pwa com Workbox — precaching de assets, cache de navegação (NetworkFirst), cache de API Supabase (NetworkFirst), cache de tiles Leaflet (CacheFirst)

**Tema:** CSS custom properties (`var(--primary-dark)`, etc.) + atributo `data-theme` no `<html>` — transição de 250ms, respeita `prefers-reduced-motion`

**Offline Banner:** Barra fixa no topo quando `navigator.onLine` é false

**Pull to Refresh:** Hook `usePullToRefresh` para gesto nativo em mobile (>120px swipe down)

**Bloqueio de Pastos:** `pasture_bloqueios` tabela com expiração temporal — previne edição concorrente via `PastoService.criarBloqueio` / `removerBloqueio`

**Idempotência:** UUID local como Primary Key em registros offline — violação unique (`error.code === '23505'`) detecta sincronização duplicada e remove da fila

---

*Análise de arquitetura: 2026-06-08*
