
/** @jsxImportSource react */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, cleanup } from '@testing-library/react';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { useTheme } from '@/hooks/useTheme';
import { getStoredPreference, storePreference } from '@/lib/theme';
import React from 'react';

/** matchMedia não existe no jsdom; cada teste parte de "sistema claro". */
function mockMatchMedia(prefereEscuro: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: (query: string) => ({
      matches: prefereEscuro && query === '(prefers-color-scheme: dark)',
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => true,
    }),
  });
}

/**
 * T014: Testes de persistência de tema
 *
 * Verifica que a preferência de tema persiste corretamente:
 * - Salva em localStorage quando definido manualmente
 * - Carrega de localStorage na inicialização
 * - Preferência manual sobrescreve preferência do sistema
 * - Persiste entre "sessões" (re-renders do Provider)
 */

function TestComponent() {
  const { theme, setTheme, toggleTheme, preference } = useTheme();

  return (
    <div>
      <div data-testid="theme">{theme}</div>
      <div data-testid="source">{preference.source}</div>
      <button data-testid="toggle" onClick={toggleTheme}>Toggle</button>
      <button data-testid="set-dark" onClick={() => setTheme('dark')}>Set Dark</button>
      <button data-testid="set-light" onClick={() => setTheme('light')}>Set Light</button>
    </div>
  );
}

describe('Theme Persistence', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');
    mockMatchMedia(false);
  });

  afterEach(() => {
    cleanup();
  });

  it('T014: deve persistir tema em localStorage quando definido manualmente', async () => {
    render(
      <ThemeProvider>
        <TestComponent />
      </ThemeProvider>
    );

    screen.getByTestId('set-dark').click();

    await waitFor(() => {
      const stored = getStoredPreference();
      expect(stored).not.toBeNull();
      expect(stored?.theme).toBe('dark');
      expect(stored?.source).toBe('manual');
    });
  });

  it('T014: deve carregar tema de localStorage na inicialização', () => {
    storePreference({
      theme: 'dark',
      source: 'manual',
      timestamp: Date.now(),
    });

    render(
      <ThemeProvider>
        <TestComponent />
      </ThemeProvider>
    );

    expect(screen.getByTestId('theme').textContent).toBe('dark');
    expect(screen.getByTestId('source').textContent).toBe('manual');
  });

  it('T014: deve persistir tema após toggle', async () => {
    render(
      <ThemeProvider>
        <TestComponent />
      </ThemeProvider>
    );

    screen.getByTestId('toggle').click();

    await waitFor(() => {
      const stored = getStoredPreference();
      expect(stored?.theme).toBe('dark');
      expect(stored?.source).toBe('manual');
    });
  });

  it('T014: deve manter preferência manual entre "sessões"', async () => {
    const { unmount } = render(
      <ThemeProvider>
        <TestComponent />
      </ThemeProvider>
    );

    screen.getByTestId('set-dark').click();

    await waitFor(() => {
      expect(screen.getByTestId('theme').textContent).toBe('dark');
    });

    unmount();

    render(
      <ThemeProvider>
        <TestComponent />
      </ThemeProvider>
    );

    expect(screen.getByTestId('theme').textContent).toBe('dark');
    expect(screen.getByTestId('source').textContent).toBe('manual');
  });

  it('T014: preferência manual deve sobrescrever preferência do sistema', () => {
    mockMatchMedia(false);

    storePreference({
      theme: 'dark',
      source: 'manual',
      timestamp: Date.now(),
    });

    render(
      <ThemeProvider>
        <TestComponent />
      </ThemeProvider>
    );

    expect(screen.getByTestId('theme').textContent).toBe('dark');
    expect(screen.getByTestId('source').textContent).toBe('manual');
  });

  it('T014: deve usar preferência do sistema quando não há preferência manual', () => {
    mockMatchMedia(true);

    render(
      <ThemeProvider>
        <TestComponent />
      </ThemeProvider>
    );

    expect(screen.getByTestId('theme').textContent).toBe('dark');
    expect(screen.getByTestId('source').textContent).toBe('system');
  });

  it('T014: deve lidar com localStorage corrompido graciosamente', () => {
    localStorage.setItem('theme-preference', 'invalid-json{');

    render(
      <ThemeProvider>
        <TestComponent />
      </ThemeProvider>
    );

    const theme = screen.getByTestId('theme').textContent;
    expect(['light', 'dark']).toContain(theme);
  });

  it('T014: deve atualizar timestamp ao mudar tema', async () => {
    render(
      <ThemeProvider>
        <TestComponent />
      </ThemeProvider>
    );

    const timestampBefore = Date.now();

    screen.getByTestId('set-dark').click();

    await waitFor(() => {
      const stored = getStoredPreference();
      expect(stored?.timestamp).toBeGreaterThanOrEqual(timestampBefore);
    });
  });

  it('T014: deve persistir apenas preferências manuais', () => {
    mockMatchMedia(true);

    render(
      <ThemeProvider>
        <TestComponent />
      </ThemeProvider>
    );

    const stored = localStorage.getItem('theme-preference');
    expect(stored).toBeNull();
  });
});

describe('Theme Persistence - Edge Cases', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');
    mockMatchMedia(false);
  });

  afterEach(() => {
    cleanup();
  });

  it('T014: deve lidar com localStorage desabilitado', async () => {
    const originalSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = () => {
      throw new Error('localStorage disabled');
    };

    render(
      <ThemeProvider>
        <TestComponent />
      </ThemeProvider>
    );

    expect(() => {
      screen.getByTestId('set-dark').click();
    }).not.toThrow();

    Storage.prototype.setItem = originalSetItem;
  });

  it('T014: deve validar estrutura de preferência ao carregar', () => {
    localStorage.setItem('theme-preference', JSON.stringify({
      theme: 'invalid-theme',
      source: 'manual',
      timestamp: Date.now(),
    }));

    render(
      <ThemeProvider>
        <TestComponent />
      </ThemeProvider>
    );

    const theme = screen.getByTestId('theme').textContent;
    expect(['light', 'dark']).toContain(theme);
  });
});
