# Technology Stack

**Analysis Date:** 2026-06-08

## Languages

**Primary:**
- TypeScript 6.0+ - Componentes React, serviços, hooks, utilitários
- HTML5/CSS3 - Layout e estilização (CSS custom properties para temas)

**Secondary:**
- SQL - Supabase RPC functions, migrations
- JavaScript - Configuração ESLint, testes

## Runtime

**Environment:**
- Browser (SPA) - Executa em clientes modernos
- Service Worker - Workbox para cache offline (PWA)

**Package Manager:**
- npm / pnpm - Gerenciador de pacotes
- Lockfile: `package-lock.json` (presente)

## Frameworks

**Core:**
- React 19.2+ - UI library (componentes funcionais + hooks)
- Vite 8.0+ - Build tool e dev server (HMR)
- React Router 7.14+ - Client-side routing (BrowserRouter)

**Testing:**
- Vitest 4.1+ - Unit tests (config: `playwright.config.ts`)
- Playwright 1.59+ - E2E tests (config: `playwright.config.ts`)
- @testing-library/react 16.3+ - Testes de componentes React

**Build/Dev:**
- Vite 8.0+ - Dev server e produção
- vite-plugin-pwa 1.2+ - PWA com Workbox
- TypeScript 6.0+ - Type checking

## Key Dependencies

**Critical:**
- `@supabase/supabase-js` 2.103+ - Cliente Supabase (auth, database, realtime)
- `react` 19.2+ + `react-dom` 19.2+ - UI framework
- `react-router-dom` 7.14+ - Navegação client-side
- `idb-keyval` 6.2+ - IndexedDB wrapper para cache offline

**Infrastructure:**
- `vite-plugin-pwa` 1.2+ - Service Worker e manifest PWA
- `workbox-*` 7.4+ - Cache offline (precaching, routing, strategies)
- `leaflet` 1.9+ + `react-leaflet` 5.0+ - Mapas interativos (GeoJSON)
- `lucide-react` 1.8+ - Ícones SVG

**Utilitários:**
- `exceljs` 4.4+ - Exportação Excel (relatórios)
- `jspdf` 4.2+ + `jspdf-autotable` 5.0+ - Geração PDF
- `file-saver` 2.0+ - Download de arquivos
- `date-fns` 4.1+ - Manipulação de datas
- `togeojson` 0.16+ - Conversão KML para GeoJSON
- `xmldom` 0.6+ - Parsing XML (KML)

**Dev:**
- `eslint` 9.39+ + `typescript-eslint` 8.58+ - Linting
- `jsdom` 29.0+ - DOM simulation para testes
- `@testing-library/jest-dom` 6.9+ - Matchers de DOM para testes
- `@dyad-sh/react-vite-component-tagger` 0.8+ - Tags de componentes

## Configuration

**Environment:**
- `.env` - Variáveis de ambiente (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY)
- Variáveis expostas via `import.meta.env.VITE_*`

**Build:**
- `vite.config.ts` - Configuração Vite (plugins: React, PWA, Dyad)
- `tsconfig.json` - Referências TS (app + node)
- `tsconfig.app.json` - Config TS para código fonte (target: ES2023, JSX: react-jsx)
- `tsconfig.node.json` - Config TS para Vite config
- `eslint.config.js` - ESLint flat config (JS, TS, React hooks, React refresh)

**PWA:**
- `vite.config.ts` → VitePWA plugin - Manifest, service worker, cache strategies
- `src/sw.ts` - Service worker customizado (Workbox)

## Platform Requirements

**Development:**
- Node.js 20+ (compatível com ES2023)
- npm ou pnpm
- Porta padrão: 5173 (Vite dev server)

**Production:**
- Vercel (SPA hosting com rewrites para index.html)
- Configuração: `vercel.json` - SPA fallback rewrite

---

*Stack analysis: 2026-06-08*
