// tests/unit/useTheme.test.ts
/** @jsxImportSource react */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { ThemeProvider } from '../../src/contexts/ThemeContext';
import { useTheme } from '../../src/hooks/useTheme';
import React from 'react';

/**
 * T013: Testes do hook useTheme
 *
 * Verifica que o hook funciona corretamente:
 * - Toggle entre light/dark
 * - SetTheme manual
 * - Detecção de preferência do sistema
 * - Erro quando usado fora do Provider
 */

// Componente de teste que usa o hook
function TestComponent({ onRender }: { onRender?: (value: ReturnType<typeof useTheme>) => void }) {
  const themeValue = useTheme();

  if (onRender) {
    onRender(themeValue);
  }

  return (
    <div>
      <div data-testid="theme">{themeValue.theme}</div>
      <div data-testid="source">{themeValue.preference.source}</div>
      <button data-testid="toggle" onClick={themeValue.toggleTheme}>Toggle</button>
      <button data-testid="set-dark" onClick={() => themeValue.setTheme('dark')}>Set Dark</button>
      <button data-testid="set-light" onClick={() => themeValue.setTheme('light')}>Set Light</button>
    </div>
  );
}

describe('useTheme Hook', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('T013: deve inicializar com tema light por padrão', () => {
    render(
      <ThemeProvider>
        <TestComponent />
      </ThemeProvider>
    );

    expect(screen.getByTestId('theme').textContent).toBe('light');
  });

  it('T013: deve alternar tema com toggleTheme', async () => {
    render(
      <ThemeProvider>
        <TestComponent />
      </ThemeProvider>
    );

    expect(screen.getByTestId('theme').textContent).toBe('light');

    screen.getByTestId('toggle').click();
    await waitFor(() => {
      expect(screen.getByTestId('theme').textContent).toBe('dark');
    });

    screen.getByTestId('toggle').click();
    await waitFor(() => {
      expect(screen.getByTestId('theme').textContent).toBe('light');
    });
  });

  it('T013: deve definir tema com setTheme', async () => {
    render(
      <ThemeProvider>
        <TestComponent />
      </ThemeProvider>
    );

    screen.getByTestId('set-dark').click();
    await waitFor(() => {
      expect(screen.getByTestId('theme').textContent).toBe('dark');
    });

    screen.getByTestId('set-light').click();
    await waitFor(() => {
      expect(screen.getByTestId('theme').textContent).toBe('light');
    });
  });

  it('T013: deve aplicar atributo data-theme no HTML', async () => {
    render(
      <ThemeProvider>
        <TestComponent />
      </ThemeProvider>
    );

    screen.getByTestId('set-dark').click();
    await waitFor(() => {
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    });

    screen.getByTestId('set-light').click();
    await waitFor(() => {
      expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    });
  });

  it('T013: deve incluir metadados de preferência', async () => {
    let capturedValue: ReturnType<typeof useTheme> | null = null;

    render(
      <ThemeProvider>
        <TestComponent onRender={(value) => { capturedValue = value; }} />
      </ThemeProvider>
    );

    screen.getByTestId('set-dark').click();

    await waitFor(() => {
      expect(capturedValue?.preference.theme).toBe('dark');
      expect(capturedValue?.preference.source).toBe('manual');
      expect(capturedValue?.preference.timestamp).toBeGreaterThan(0);
    });
  });

  it('T013: deve lançar erro quando usado fora do ThemeProvider', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => {
      render(<TestComponent />);
    }).toThrow('useTheme must be used within ThemeProvider');

    consoleError.mockRestore();
  });

  it('T013: deve detectar preferência do sistema (dark)', () => {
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

    render(
      <ThemeProvider>
        <TestComponent />
      </ThemeProvider>
    );

    expect(screen.getByTestId('theme').textContent).toBe('dark');
    expect(screen.getByTestId('source').textContent).toBe('system');
  });

  it('T013: deve detectar preferência do sistema (light)', () => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });

    render(
      <ThemeProvider>
        <TestComponent />
      </ThemeProvider>
    );

    expect(screen.getByTestId('theme').textContent).toBe('light');
  });

  it('T013: toggleTheme deve ser idempotente', async () => {
    render(
      <ThemeProvider>
        <TestComponent />
      </ThemeProvider>
    );

    // Alternar múltiplas vezes rapidamente
    screen.getByTestId('toggle').click();
    screen.getByTestId('toggle').click();
    screen.getByTestId('toggle').click();

    // Deve terminar em dark (3 toggles: light -> dark -> light -> dark)
    await waitFor(() => {
      expect(screen.getByTestId('theme').textContent).toBe('dark');
    });
  });
});
