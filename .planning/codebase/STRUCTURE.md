# Estrutura do Codebase

**Data da Análise:** 2026-06-08

## Layout de Diretórios

```
sal-distribuicao/
├── .env                          # Variáveis de ambiente (Supabase URL + anon key)
├── .gitignore
├── index.html                    # Ponto de entrada HTML (Vite)
├── package.json                  # Dependências e scripts
├── pnpm-lock.yaml                # Lockfile do pnpm
├── vite.config.ts                # Configuração Vite + PWA
├── tsconfig.json                 # Configuração TypeScript (referência)
├── tsconfig.app.json             # Configuração TS para app (ES2023, react-jsx)
├── tsconfig.node.json            # Configuração TS para node
├── eslint.config.js              # ESLint flat config
├── playwright.config.ts          # Configuração Playwright (E2E)
├── vercel.json                   # Deploy Vercel (SPA rewrite)
├── public/                       # Assets estáticos (copiados para dist/)
│   ├── favicon.svg
│   ├── icons.svg
│   ├── pwa-192x192.png
│   ├── pwa-512x512.png
│   ├── apple-touch-icon.png
│   └── SUBLOGO PNG 2.png
├── src/                          # Código-fonte da aplicação
│   ├── main.tsx                  # Bootstrap: Service Worker + React root
│   ├── App.tsx                   # Root: Auth + Rotas + Layout
│   ├── index.css                 # Estilos globais + tema (3146 linhas)
│   ├── App.css                   # Estilos do App (Vite boilerplate)
│   ├── sw.ts                     # Service Worker (Workbox)
│   ├── declarations.d.ts         # Declarações de módulos (togeojson, leaflet)
│   ├── assets/                   # Assets importados pelo código
│   ├── components/               # Componentes React
│   ├── contexts/                 # React Context providers
│   ├── hooks/                    # Custom hooks
│   ├── lib/                      # Clients e infraestrutura
│   ├── pages/                    # Componentes de página (rotas)
│   ├── services/                 # Lógica de negócio e chamadas API
│   ├── styles/                   # (vazio — estilos centralizados em index.css)
│   ├── types/                    # Definições TypeScript
│   └── utils/                    # Funções utilitárias puras
├── supabase/                     # Configuração Supabase
│   └── migrations/               # Migrations SQL (0000-0021)
├── tests/                        # Testes
│   ├── setup.ts
│   ├── unit/
│   ├── integration/
│   └── e2e/
├── docs/                         # Documentação do projeto
│   └── TRANSFERENCIA-OFFLINE.md
├── relatorio/                    # Relatórios
│   └── RELATORIO.md
├── scratch/                      # Arquivos temporários/rascunhos
└── .planning/                    # Documentação de planejamento GSD
    └── codebase/
```

## Propósitos dos Diretórios

### `src/pages/`
- **Propósito:** Componentes de nível de rota — cada arquivo é uma página da aplicação
- **Contém:** 16 páginas
- **Arquivos-chave:**
  - `Dashboard.tsx` — Página principal com KPIs, ações rápidas, relatórios
  - `FieldMode.tsx` — Modo campo para distribuição offline (982 linhas — maior página)
  - `TransferPage.tsx` — Página de transferência de lotes
  - `Pastures.tsx` — Mapa de pastos com Leaflet
  - `Herd.tsx` — Gestão de rebanho/lotes
  - `Login.tsx` / `Signup.tsx` — Autenticação
  - `PasturesLayout.tsx` — Layout wrapper com sub-navegação (usa `<Outlet />`)
  - `ApprovalsPage.tsx` — Aprovações de transferências (capataz)
  - `TransferHistory.tsx` — Histórico de transferências
  - `DistributionHistory.tsx` — Histórico de distribuições
  - `Supplements.tsx` — Gestão de suplementos
  - `Users.tsx` — Gestão de equipe (admin)
  - `PastureCadastroPage.tsx` — Cadastro de pastos
  - `PastureRetirosPage.tsx` — Gestão de retiros
  - `PastureImportacaoPage.tsx` — Importação de pastos (KML)

### `src/components/`
- **Propósito:** Componentes React reutilizáveis, organizados por feature
- **Contém:** Componentes de UI, componentes de feature, componentes de layout
- **Subdiretórios:**
  - `common/` — Componentes genéricos (`ValidationMessage.tsx`)
  - `dashboard/` — (vazio)
  - `field/` — (vazio)
  - `herd/` — (vazio)
  - `mapeamento/` — (vazio)
  - `pastures/` — Sub-navegação de pastos (`PasturesSubNav.tsx`)
  - `transfers/` — Feature de transferências (15 arquivos)
    - `steps/` — Etapas do wizard (`OriginStep.tsx`, `DestinationStep.tsx`, `ReviewStep.tsx`)
  - `ui/` — (vazio)
- **Arquivos-chave na raiz:**
  - `Sidebar.tsx` — Menu lateral (417 linhas — maior componente)
  - `BottomNav.tsx` — Navegação inferior mobile
  - `Logo.tsx` — Logo adaptativa ao tema
  - `ErrorBoundary.tsx` — Boundary de erros React (classe)
  - `OfflineFallback.tsx` — Fallback para erros de chunk offline
  - `PWAUpdateToast.tsx` — Toast de atualização PWA
  - `SyncStatus.tsx` — Indicador de status de sincronização
  - `ThemeToggle.tsx` — Toggle de tema
  - `Toast.tsx` — Componente de notificação
  - `PastureMap.tsx` — Mapa Leaflet de pastos
  - `DeliverySchedule.tsx` — Escala de distribuição

### `src/services/`
- **Propósito:** Lógica de negócio, orquestração de dados, gerenciamento de filas offline
- **Contém:** 3 serviços
- **Arquivos-chave:**
  - `pastoService.ts` — Operações de pastos (listar, bloquear, remover bloqueio) com cache offline
  - `transferService.ts` — Criar, listar, sincronizar, excluir, reverter transferências; gerenciar aprovações
  - `syncService.ts` — Fila de sincronização de transferências com retry exponencial

### `src/lib/`
- **Propósito:** Infraestrutura de baixo nível — clients, cache, sincronização
- **Contém:** 4 arquivos
- **Arquivos-chave:**
  - `supabase.ts` — Inicialização do cliente Supabase (URL + anon key de env vars)
  - `offlineSync.ts` — Fila de distribuições pendentes (`pending_distributions_queue`) com validação, anti-duplicação, retry exponencial
  - `offlineCache.ts` — Cache genérico com prefixo `offline_cache_`, TTL de 5min, metadados de idade
  - `theme.ts` — Utilitários de tema (ler/salvar localStorage, detectar SO, aplicar data-theme)

### `src/hooks/`
- **Propósito:** Custom hooks para lógica reativa compartilhada
- **Contém:** 9 hooks
- **Arquivos-chave:**
  - `useOfflineData.ts` — Hook genérico para dados com cache offline (usado extensivamente no Dashboard)
  - `useOfflineSync.ts` — Status de sincronização + force sync (para transferências)
  - `useTransferWizard.ts` — Máquina de estados para wizard de transferência (useReducer)
  - `useTheme.ts` — Consumer do ThemeContext
  - `useToast.tsx` — Provider + hook de toast (define ToastProvider e useToast)
  - `usePastoValidation.ts` — Validação de bloqueio de pastos com Realtime subscription
  - `usePullToRefresh.ts` — Gesto de pull-to-refresh (touch events)
  - `useMediaQuery.ts` — Detecção de media query
  - `useTransferOffline.ts` — (presente no diretório)

### `src/contexts/`
- **Propósito:** React Context providers para estado global
- **Contém:** 1 contexto
- **Arquivo-chave:**
  - `ThemeContext.tsx` — Provider de tema com detecção de SO, persistência em localStorage, toggle manual

### `src/types/`
- **Propósito:** Definições TypeScript centralizadas
- **Contém:** 1 arquivo com todas as interfaces de domínio
- **Arquivo-chave:**
  - `index.ts` — 223 linhas com interfaces: `Farm`, `Profile`, `Retiro`, `Pasture`, `Supplement`, `Lot`, `Reservoir`, `DistributionLog`, `DeliverySchedule`, `DeliveryStop`, `DeliveryChecklist`, `Transferencia`, `TransferenciaDestino`, `TransferenciaAprovacao`, `SyncQueueItem`, `PastureBloqueio`, `PastureDisponivel`

### `src/utils/`
- **Propósito:** Funções utilitárias puras (sem estado, sem efeitos colaterais)
- **Contém:** 7 arquivos
- **Arquivos-chave:**
  - `validation.ts` — Validações: `validarQuantidade`, `validarDestinos`, `validarPasto`, `validarTransferencia`
  - `offline.ts` — `checkConnectivity` (fetch /health com timeout), `onConnectivityChanged`, `getLastKnownConnectivity`
  - `routeCalculator.ts` — Cálculo de rotas de distribuição por retiro/capacidade do caminhão
  - `pdfGenerator.ts` — Geração de PDF com jsPDF + autotable (330 linhas)
  - `excelExport.ts` — Exportação Excel com ExcelJS + file-saver (446 linhas)
  - `pastureGeo.ts` — `sanitizeCoordinates` para normalizar GeoJSON
  - `feedback.ts` — Funções de feedback

### `src/assets/`
- **Propósito:** Assets importados diretamente pelo código TypeScript (processados pelo Vite)
- **Contém:** `hero.png`, `logo.svg`, `react.svg`, `vite.svg`

### `public/`
- **Propósito:** Assets estáticos servidos diretamente (não processados pelo Vite)
- **Contém:** Ícones PWA, favicon, logo

### `supabase/migrations/`
- **Propósito:** Migrations SQL versionadas para o banco de dados Supabase
- **Contém:** 22 migrations (0000-0021)
- **Padrão de nomenclatura:** `NNNN_desricao_em_snake_case.sql`

### `tests/`
- **Propósito:** Testes automatizados
- **Contém:**
  - `setup.ts` — Configuração global de testes
  - `unit/` — Testes unitários (3: `contrast.test.ts`, `logo.test.ts`, `useTheme.test.tsx`)
  - `integration/` — Testes de integração (1: `theme-persistence.test.tsx`)
  - `e2e/` — Testes E2E com Playwright (1: `theme-switching.spec.ts`)

## Localizações de Arquivos-Chave

### Pontos de Entrada
- `src/main.tsx` — Bootstrap da aplicação (Service Worker + React root)
- `src/App.tsx` — Componente raiz (auth + rotas + layout)
- `src/sw.ts` — Service Worker (Workbox)
- `index.html` — HTML host (Vite entry)

### Configuração
- `package.json` — Dependências e scripts npm
- `vite.config.ts` — Configuração Vite + PWA plugin
- `tsconfig.app.json` — Configuração TypeScript (ES2023, react-jsx, noUnusedLocals)
- `tsconfig.node.json` — Configuração TypeScript para scripts Node
- `eslint.config.js` — ESLint flat config (typescript-eslint + react-hooks + react-refresh)
- `playwright.config.ts` — Configuração Playwright para testes E2E
- `vercel.json` — Deploy na Vercel (SPA rewrite)

### Lógica Core
- `src/lib/offlineSync.ts` — Fila de sincronização de distribuições (372 linhas — maior lib)
- `src/services/transferService.ts` — Service de transferências (310 linhas)
- `src/services/pastoService.ts` — Service de pastos (145 linhas)
- `src/services/syncService.ts` — Service de sincronização (177 linhas)
- `src/hooks/useOfflineData.ts` — Hook genérico de dados offline (118 linhas)
- `src/hooks/useTransferWizard.ts` — Máquina de estados do wizard (220 linhas)
- `src/types/index.ts` — Todas as interfaces de domínio (223 linhas)

### Testes
- `tests/unit/` — Testes unitários
- `tests/integration/` — Testes de integração
- `tests/e2e/` — Testes E2E

## Convenções de Nomenclatura

### Arquivos
- **Componentes React:** PascalCase com extensão `.tsx` → `Dashboard.tsx`, `TransferWizard.tsx`, `Sidebar.tsx`
- **Hooks:** camelCase com prefixo `use` e extensão `.ts` → `useOfflineData.ts`, `useTheme.ts`, `useTransferWizard.ts`
- **Services:** camelCase com sufixo `Service` e extensão `.ts` → `pastoService.ts`, `transferService.ts`, `syncService.ts`
- **Utilitários:** camelCase e extensão `.ts` → `validation.ts`, `offline.ts`, `routeCalculator.ts`
- **Contexts:** PascalCase com sufixo `Context` e extensão `.tsx` → `ThemeContext.tsx`
- **Types:** `index.ts` em `src/types/`
- **Libs:** camelCase e extensão `.ts` → `supabase.ts`, `offlineSync.ts`, `offlineCache.ts`
- **Migrations SQL:** `NNNN_snake_case.sql`

### Diretórios
- **Componentes de feature:** lowercase singular → `transfers/`, `pastures/`, `dashboard/`
- **Componentes compartilhados:** lowercase → `common/`, `ui/`
- **Etapas de wizard:** plural → `steps/`

## Onde Adicionar Novo Código

### Nova Feature
- **Código principal:** `src/pages/` (novo componente de página)
- **Sub-componentes da feature:** `src/components/{nome-feature}/`
- **Service dedicado:** `src/services/{nome}Service.ts`
- **Hook dedicado:** `src/hooks/use{Nome}.ts`
- **Tipos de domínio:** Adicionar em `src/types/index.ts`
- **Testes:** `tests/unit/`, `tests/integration/`
- **Migration SQL:** `supabase/migrations/NNNN_descricao.sql`

### Novo Componente Genérico
- **Implementação:** `src/components/common/` ou `src/components/ui/`

### Novo Hook
- **Implementação:** `src/hooks/use{Nome}.ts`

### Novo Utilitário
- **Implementação:** `src/utils/{nome}.ts`

### Nova Rota
- **Adicionar em:** `src/App.tsx` (dentro do `<Routes>`)
- **Se lazy-loaded:** Usar `React.lazy(() => import('./pages/{Nome}'))`

### Novo Estilo Global
- **Adicionar em:** `src/index.css` (se for variável CSS ou estilo global)
- **Se for de um componente:** Usar CSS inline (padrão atual do projeto) ou CSS modules

## Diretórios Especiais

### `dist/`
- **Propósito:** Build de produção gerenciado pelo Vite
- **Gerado:** Sim (via `npm run build`)
- **Committed:** Não (no .gitignore)

### `node_modules/`
- **Propósito:** Dependências instaladas
- **Gerado:** Sim (via `pnpm install`)
- **Committed:** Não

### `.planning/`
- **Propósito:** Documentação de planejamento GSD (codebase maps, plans)
- **Gerado:** Manualmente
- **Committed:** Sim

### `scratch/`
- **Propósito:** Arquivos temporários, rascunhos
- **Gerado:** Manualmente
- **Committed:** Sim

### `relatorio/`
- **Propósito:** Relatórios do projeto
- **Gerado:** Manualmente
- **Committed:** Sim

### `supabase/.temp/`
- **Propósito:** Arquivos temporários do Supabase CLI
- **Gerado:** Automaticamente
- **Committed:** Não

---

*Análise de estrutura: 2026-06-08*
