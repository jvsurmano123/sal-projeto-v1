# Testing Patterns

**Analysis Date:** 2026-06-08

## Test Framework

**Runner:**
- Unit/Integration: Vitest 4.1.4 (no separate vitest config — uses Vite defaults)
- E2E: Playwright 1.59.1
- Config: `playwright.config.ts` (Playwright only — Vitest uses Vite config defaults)

**Assertion Library:**
- Vitest built-in (`expect`, `describe`, `it`, `beforeEach`, `afterEach`)
- DOM matchers: `@testing-library/jest-dom/vitest` (provides `toBeInTheDocument`, `toHaveAttribute`, etc.)

**Test Utilities:**
- `@testing-library/react` 16.3.2 — `render`, `screen`, `waitFor`, `cleanup`
- `jsdom` 29.0.2 — DOM environment for unit/integration tests

**Run Commands:**
```bash
pnpm test              # Run all tests in watch mode (vitest)
pnpm test:run          # Run all tests once (no watch)
pnpm test:ui           # Vitest UI dashboard
pnpm test:coverage     # Run with coverage report
```

## Test File Organization

**Location:**
- Tests in dedicated `tests/` directory at project root — NOT co-located with source
- Three tiers: `tests/unit/`, `tests/integration/`, `tests/e2e/`

**Naming:**
- Unit/Integration: `*.test.ts` or `*.test.tsx`
- E2E: `*.spec.ts`

**Structure:**
```
tests/
├── setup.ts                    # Global test setup (cleanup, mocks)
├── unit/
│   ├── contrast.test.ts        # WCAG contrast ratio tests
│   ├── logo.test.ts            # Logo visibility in dark/light mode
│   └── useTheme.test.tsx       # useTheme hook behavior
├── integration/
│   └── theme-persistence.test.tsx  # Theme persistence with localStorage
└── e2e/
    └── theme-switching.spec.ts     # Full browser theme switching
```

## Test Setup

**Global Setup (`tests/setup.ts`):**
```typescript
import { expect, afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';

// Cleanup after each test
afterEach(() => {
  cleanup();
});

// Mock matchMedia for tests
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => true,
  }),
});

// Mock localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => { store[key] = value.toString(); },
    removeItem: (key: string) => { delete store[key]; },
    clear: () => { store = {}; },
  };
})();
Object.defineProperty(window, 'localStorage', { value: localStorageMock });
```

## Test Structure

**Unit Tests (`tests/unit/*.test.ts`):**
```typescript
import { describe, it, expect, beforeEach } from 'vitest';

describe('Contrast Tests - Dark Mode', () => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-theme', 'dark');
  });

  it('T011: bgPrimary vs textPrimary deve ter contraste >= 7:1', () => {
    const ratio = getContrastRatio(darkColors.bgPrimary, darkColors.textPrimary);
    expect(ratio).toBeGreaterThanOrEqual(7);
  });
});
```

**Integration Tests (`tests/integration/*.test.tsx`):**
```typescript
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, cleanup } from '@testing-library/react';
import { ThemeProvider } from '../../src/contexts/ThemeContext';
import { useTheme } from '../../src/hooks/useTheme';

function TestComponent() {
  const { theme, setTheme, toggleTheme, preference } = useTheme();
  return (
    <div>
      <div data-testid="theme">{theme}</div>
      <button data-testid="toggle" onClick={toggleTheme}>Toggle</button>
    </div>
  );
}

describe('Theme Persistence', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  afterEach(() => { cleanup(); });

  it('T014: deve persistir tema em localStorage quando definido manualmente', async () => {
    render(
      <ThemeProvider>
        <TestComponent />
      </ThemeProvider>
    );
    screen.getByTestId('toggle').click();
    await waitFor(() => {
      const stored = getStoredPreference();
      expect(stored?.theme).toBe('dark');
    });
  });
});
```

**E2E Tests (`tests/e2e/*.spec.ts`):**
```typescript
import { test, expect } from '@playwright/test';

test.describe('Theme Switching E2E', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
  });

  test('T031: deve alternar tema ao clicar no toggle', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    const initialTheme = await page.getAttribute('html', 'data-theme');
    expect(initialTheme).toBe('light');

    const toggleButton = page.locator('button[aria-label*="Alternar"]').first();
    await toggleButton.click();
    await page.waitForTimeout(300);

    const newTheme = await page.getAttribute('html', 'data-theme');
    expect(newTheme).toBe('dark');
  });
});
```

## Mocking

**Framework:** Vitest built-in (`vi.fn()`, `vi.mock()`, `vi.spyOn()`)

**Patterns:**
```typescript
// Mocking window.matchMedia per-test
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation((query: string) => ({
    matches: query === '(prefers-color-scheme: dark)',
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});

// Spy on console methods
const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
// ... test ...
consoleError.mockRestore();

// Mock localStorage.setItem to throw (edge case testing)
const originalSetItem = Storage.prototype.setItem;
Storage.prototype.setItem = () => { throw new Error('localStorage disabled'); };
// ... test ...
Storage.prototype.setItem = originalSetItem;
```

**What to Mock:**
- Browser APIs not available in jsdom: `matchMedia`, `navigator.vibrate`, `navigator.onLine`
- `localStorage` for isolation between tests (global mock in setup.ts)
- Supabase client — NOT currently mocked in tests (no supabase mocking observed)
- Service Worker APIs — NOT currently tested

**What NOT to Mock:**
- React component rendering — use real components with `@testing-library/react`
- Custom hooks — test via wrapper components, not directly mocked
- CSS variables and computed styles — test via `getComputedStyle()` in jsdom

## Fixtures and Factories

**Test Data:**
- No formal factory library (no Faker, no MSW)
- Inline test data in each test file
- Constants defined at describe-block level:

```typescript
// tests/unit/contrast.test.ts
const darkColors = {
  bgPrimary: '#1a2620',
  bgSecondary: '#243028',
  textPrimary: '#ffffff',
  textSecondary: '#c5d4ca',
  accent: '#76ab3d',
};

// tests/integration/theme-persistence.test.tsx
function TestComponent() {
  const { theme, setTheme, toggleTheme, preference } = useTheme();
  return (
    <div>
      <div data-testid="theme">{theme}</div>
      <button data-testid="toggle" onClick={toggleTheme}>Toggle</button>
    </div>
  );
}
```

**Location:**
- Test helper components defined inline within test files
- No shared fixtures directory
- No shared test utilities beyond `tests/setup.ts`

## Coverage

**Requirements:** None enforced — no coverage thresholds configured in `package.json` or vitest config.

**View Coverage:**
```bash
pnpm test:coverage    # Generates coverage report
```

## Test Types

**Unit Tests:**
- Scope: Individual utility functions, pure logic
- Examples: WCAG contrast calculations (`tests/unit/contrast.test.ts`), Logo SVG behavior (`tests/unit/logo.test.ts`)
- Approach: Pure function calls, DOM manipulation via jsdom, computed style checks

**Integration Tests:**
- Scope: Hooks + Context providers working together, localStorage persistence
- Examples: ThemeProvider + useTheme + localStorage round-trip (`tests/integration/theme-persistence.test.tsx`)
- Approach: Render with providers, interact via `screen.getByTestId`, assert with `waitFor`

**E2E Tests:**
- Scope: Full browser behavior, page navigation, accessibility
- Framework: Playwright with Chromium, Firefox, WebKit
- Config: `playwright.config.ts` — baseURL `http://localhost:5173`, webServer starts `npm run dev`
- Examples: Theme toggle via UI click, persistence across page reload, keyboard accessibility (`tests/e2e/theme-switching.spec.ts`)
- Approach: `page.goto()`, `page.locator()`, `page.waitForTimeout()`, `page.getAttribute()`

## Test Naming Convention

**ID Prefix Pattern:**
- All test descriptions start with a task/requirement ID: `T011:`, `T012:`, `T013:`, `T014:`, `T031:`, `T032:`
- IDs trace back to specification requirements
- Format: `T{number}: {Portuguese description}`

**Language:** Portuguese for all test descriptions

**Examples:**
```typescript
it('T011: bgPrimary vs textPrimary deve ter contraste >= 7:1', () => { ... });
it('T013: deve inicializar com tema light por padrão', () => { ... });
it('T014: deve persistir tema em localStorage quando definido manualmente', async () => { ... });
test('T031: deve alternar tema ao clicar no toggle', async ({ page }) => { ... });
```

## E2E Configuration

**Playwright Config (`playwright.config.ts`):**
- Test directory: `./tests/e2e`
- Parallel: `fullyParallel: true` (CI: `workers: 1`)
- Retries: CI = 2, local = 0
- Browsers: Chromium, Firefox, WebKit
- Base URL: `http://localhost:5173`
- Web server: auto-starts `npm run dev` and waits for URL
- Tracing: `on-first-retry`
- Reporter: `html`

## Common Patterns

**Async Testing:**
```typescript
// waitFor for state updates
screen.getByTestId('toggle').click();
await waitFor(() => {
  expect(screen.getByTestId('theme').textContent).toBe('dark');
});

// waitFor with async assertions
await waitFor(() => {
  const stored = getStoredPreference();
  expect(stored?.theme).toBe('dark');
  expect(stored?.source).toBe('manual');
});
```

**Error Testing:**
```typescript
// Testing error boundary behavior
it('T013: deve lançar erro quando usado fora do ThemeProvider', () => {
  const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
  expect(() => {
    render(<TestComponent />);
  }).toThrow('useTheme must be used within ThemeProvider');
  consoleError.mockRestore();
});

// Testing corrupted localStorage gracefully
it('T014: deve lidar com localStorage corrompido graciosamente', () => {
  localStorage.setItem('theme-preference', 'invalid-json{');
  render(<ThemeProvider><TestComponent /></ThemeProvider>);
  const theme = screen.getByTestId('theme').textContent;
  expect(['light', 'dark']).toContain(theme);
});
```

**DOM Manipulation (Non-React):**
```typescript
// Direct DOM for SVG/Logo tests
const container = document.createElement('div');
container.innerHTML = `<svg>...</svg>`;
document.body.appendChild(container);
const textElement = container.querySelector('.logo-text') as SVGPathElement;
expect(textElement).toBeTruthy();
document.body.removeChild(container);
```

**Playwright Patterns:**
```typescript
// Page setup and teardown
test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

// Locator patterns
const toggleButton = page.locator('button[aria-label*="Alternar"]').first();
const navLinks = page.locator('nav a');

// Emulating media
await context.emulateMedia({ colorScheme: 'dark' });
await context.emulateMedia({ reducedMotion: 'reduce' });

// Accessibility checks
const isFocused = await toggleButton.evaluate((el) => el === document.activeElement);
expect(isFocused).toBe(true);
```

## Gaps and Recommendations

**Not Tested:**
- Services (`pastoService.ts`, `transferService.ts`, `syncService.ts`) — no unit tests
- Components beyond Logo/Theme — no component tests for Sidebar, TransferWizard, Login, etc.
- Supabase client integration — no mocking or integration tests
- Offline sync logic (`offlineSync.ts`, `offlineCache.ts`) — no tests
- Validation functions (`validation.ts`) — no tests
- Custom hooks beyond `useTheme` — no tests for `useOfflineData`, `useOfflineSync`, `useTransferWizard`
- PWA behavior — no tests for service worker registration or caching

**Test Infrastructure Gaps:**
- No shared test utilities or custom render functions
- No MSW or API mocking setup for Supabase calls
- No coverage thresholds enforced
- No test database or fixtures for integration testing against real Supabase

---

*Testing analysis: 2026-06-08*
