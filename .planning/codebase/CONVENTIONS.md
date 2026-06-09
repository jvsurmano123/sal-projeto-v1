# Coding Conventions

**Analysis Date:** 2026-06-08

## Naming Patterns

**Files:**
- Components: PascalCase, `.tsx` → `TransferWizard.tsx`, `Sidebar.tsx`, `ErrorBoundary.tsx`
- Hooks: camelCase with `use` prefix, `.ts` → `useTheme.ts`, `useTransferWizard.ts`, `useOfflineData.ts`
- Services: camelCase with `Service` suffix, `.ts` → `pastoService.ts`, `transferService.ts`, `syncService.ts`
- Utils: camelCase, `.ts` → `validation.ts`, `offline.ts`, `feedback.ts`, `offlineCache.ts`
- Contexts: PascalCase with `Context` suffix, `.tsx` → `ThemeContext.tsx`
- Types: Single barrel file `types/index.ts` containing all domain interfaces
- CSS: lowercase, hyphen-separated → `index.css`, `App.css`

**Functions:**
- camelCase throughout: `listarDisponiveis`, `verificarBloqueio`, `checkConnectivity`
- Services use Portuguese names matching domain: `criarTransferencia`, `sincronizarPendentes`, `obterPasto`
- React hooks follow `use` prefix: `useTheme`, `useOfflineSync`, `useTransferWizard`
- Validation functions use `validar` prefix: `validarQuantidade`, `validarDestinos`, `validarTransferencia`

**Variables:**
- camelCase for all variables and parameters: `pastureOrigemId`, `quantidadeTotal`, `isOnline`
- Constants: UPPER_SNAKE_CASE for cache keys and config: `PASTOS_CACHE_KEY`, `SYNC_QUEUE_KEY`, `CACHE_TTL_MS`

**Types/Interfaces:**
- PascalCase for all types: `Transferencia`, `PastureDisponivel`, `ValidationResult`, `SyncQueueItem`
- Domain types in Portuguese matching DB: `Transferencia`, `TransferenciaAprovacao`, `Retiro`, `PastureBloqueio`
- Props interfaces: Component name + `Props` suffix: `SidebarProps`, `TransferWizardProps`, `ToastProps`
- Result/Return types: descriptive names: `TransferenciaResult`, `CriarTransferenciaParams`, `ProcessarFilaOutput`

## Code Style

**Formatting:**
- No Prettier or formatting config detected — relies on ESLint + manual style
- Indentation: 2 spaces (observed across all files)
- Single quotes for strings in TypeScript, double quotes in JSX attributes
- Semicolons: used consistently at statement ends

**Linting:**
- Config: `eslint.config.js` (flat config format)
- Plugins: `@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`
- TypeScript strictness: `noUnusedLocals: true`, `noUnusedParameters: true`, `noFallthroughCasesInSwitch: true` (in `tsconfig.app.json`)
- ESLint ignores: `dist/` directory

## Import Organization

**Order:**
1. React/framework imports: `import React, { useState, useEffect } from 'react'`
2. Third-party libraries: `import { BrowserRouter, Routes, Route } from 'react-router-dom'`
3. Local services/lib: `import { supabase } from './lib/supabase'`
4. Local types: `import type { Profile } from './types'`
5. Local components: `import Logo from './components/Logo'`
6. Local hooks: `import { useTheme } from '../hooks/useTheme'`

**Path Aliases:**
- No path aliases configured — all imports use relative paths: `../services/transferService`, `../../hooks/useTheme`

**Type Imports:**
- Use `import type` for type-only imports: `import type { Profile } from './types'`
- Mixed: some files use inline `type` keyword, others don't consistently

## Error Handling

**Patterns:**
- Services throw errors upward — callers handle: `if (error) throw error;` (in `pastoService.ts`, `transferService.ts`)
- Try/catch with fallback returns for offline/cached data: `catch { return []; }`
- Console logging levels: `console.error` for failures, `console.warn` for degraded states, `console.debug` for verbose
- Validation returns structured objects: `{ valid: boolean, errors: string[] }` (in `src/utils/validation.ts`)
- Error boundaries wrap page-level routes: `<ErrorBoundary>` in `src/App.tsx`
- Graceful degradation: offline queue stores failed items, auto-retry with exponential backoff

**Error Boundary Pattern:**
```typescript
// src/components/ErrorBoundary.tsx
class ErrorBoundary extends Component<Props, State> {
  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }
  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
  }
  render() {
    if (this.state.hasError) return <OfflineFallback />;
    return this.props.children;
  }
}
```

## Logging

**Framework:** `console` API (no external logging library)

**Patterns:**
- `console.error(...)` — service failures, critical errors
- `console.warn(...)` — degraded state, fallback to cache, non-critical issues
- `console.log(...)` — sync status messages, connection state changes
- `console.debug(...)` — verbose PWA update checks
- Portuguese messages for user-facing logs, English for technical logs

## Comments

**When to Comment:**
- Section headers using block comments: `{/* ── Offline Banner ── */}`, `// Pages - Core (Eagerly Loaded)`
- Deprecation markers: `// Legacy fields (deprecated - kept for historical data)`
- TODO-style: not frequently used; inline explanatory comments preferred
- JSDoc for service methods: `/** Inclui aprovações onde o usuário é o capataz_id OU é capataz do retiro destino */`

**Language:** Portuguese for business logic comments, English for technical comments

## Function Design

**Size:** Functions generally stay under 50 lines. Complex operations extracted into service methods.

**Parameters:**
- Objects for 3+ parameters: `criarTransferencia(params: CriarTransferenciaParams)`
- Individual params for 1-2 values: `obterPasto(id: string)`, `validarQuantidade(quantidade, disponivel)`

**Return Values:**
- Services return typed promises: `Promise<PastureDisponivel[]>`, `Promise<TransferenciaResult>`
- Validation returns `ValidationResult`: `{ valid: boolean, errors: string[] }`
- Boolean checks return `Promise<boolean>`: `isCacheStale()`, `checkConnectivity()`

## Module Design

**Exports:**
- Components: `export default ComponentName` (single default export per file)
- Services: `export const ServiceName = { ... }` (named export, object literal pattern)
- Hooks: `export function useHookName()` (named export)
- Utils: Named exports for individual functions: `export function checkConnectivity()`
- Types: All from barrel file: `export interface Profile { ... }` in `types/index.ts`

**Barrel Files:**
- `src/types/index.ts` — single barrel for all domain types
- No barrel files for components, hooks, or services — direct imports preferred

**Service Pattern:**
```typescript
// Exemplo: src/services/pastoService.ts
export const PastoService = {
  async listarDisponiveis(farmId?: string): Promise<PastureDisponivel[]> {
    // Implementation
  },
  async obterPasto(id: string): Promise<Pasture | null> {
    // Implementation
  },
};
```

**Hook Pattern (Complex State):**
```typescript
// Exemplo: src/hooks/useTransferWizard.ts
export function useTransferWizard() {
  const [state, dispatch] = useReducer(wizardReducer, initialState);
  // Wrapped callbacks with useCallback
  const setOrigin = useCallback(
    (pastureId: string, pastureNome: string, retiroNome: string) =>
      dispatch({ type: 'SET_ORIGIN', pastureId, pastureNome, retiroNome }),
    []
  );
  return { state, actions: { setOrigin, ... } };
}
```

**Context Pattern:**
```typescript
// Exemplo: src/contexts/ThemeContext.tsx + src/hooks/useTheme.ts
// 1. Create context with undefined default
const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

// 2. Provider component in contexts/
export function ThemeProvider({ children }) { ... }

// 3. Separate hook file in hooks/
export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) throw new Error('useTheme must be used within ThemeProvider');
  return context;
}
```

## Styling Conventions

**Approach:** Hybrid — CSS classes + inline style objects

**CSS Variables (Theming):**
- Use `var(--bg-primary)`, `var(--text-primary)`, `var(--accent)`, `var(--border)` for all colors
- Never hardcode colors directly in components — always reference CSS custom properties
- Theme toggle via `data-theme` attribute on `<html>`

**Inline Styles:**
- Heavy use of inline `style={{ }}` objects for layout and spacing
- Dynamic styles based on props/state: `style={{ opacity: isCollapsed ? 0 : 1 }}`
- Transitions applied inline: `transition: 'all 0.2s ease'`

**CSS Classes:**
- BEM-like naming for theme components: `theme-switch`, `theme-switch--on`, `theme-switch__thumb`
- Functional class names: `sidebar`, `nav-link`, `input-field`, `btn-primary`, `card`, `toast-message`

## Component Patterns

**Type Annotations:**
- All components typed as `React.FC<Props>`: `const Sidebar: React.FC<SidebarProps> = ({ ... }) => { ... }`
- Props defined as interfaces directly above component

**Lazy Loading:**
```typescript
// Secondary pages use React.lazy for code splitting
const Supplements = React.lazy(() => import('./pages/Supplements'));
const Users = React.lazy(() => import('./pages/Users'));
// Core pages loaded eagerly for offline reliability
import Dashboard from './pages/Dashboard';
```

**Data Flow:**
- Profile passed as prop from `App.tsx` to child pages: `profile={profile}`
- Services called directly in components or via hooks — no Redux/Zustand
- State managed locally with `useState`/`useReducer` — no global state library

## TypeScript Configuration

**Strictness (from `tsconfig.app.json`):**
- `noUnusedLocals: true` — no unused variables allowed
- `noUnusedParameters: true` — no unused function parameters
- `noFallthroughCasesInSwitch: true` — switch cases must break/return
- `verbatimModuleSyntax: true` — explicit `import type` required
- `erasableSyntaxOnly: true` — no enums, use union types
- Target: `es2023`, Module: `esnext`, JSX: `react-jsx`

---

*Convention analysis: 2026-06-08*
