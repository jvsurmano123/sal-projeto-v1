// tests/integration/theme-persistence.test.ts

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { renderHook, act, cleanup } from '@testing-library/react';
import { ThemeProvider } from '../../src/contexts/ThemeContext';
import { useTheme } from '../../src/hooks/useTheme';
import { getStoredPreference, storePreference } from '../../src/lib/theme';
import type { ReactNode } from 'react';

/**
 * T014: Testes de persistência de tema
 *
 * Verifica que a preferência de tema persiste corretamente:
 * - Salva em localStorage quando definido manualmente
 * - Carrega de localStorage na inicialização
 * - Preferência manual sobrescreve preferência do sistema
 * - Persiste entre "sessões" (re-renders do Provider)
 */

describe('Theme Persistence', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  afterEach(() => {
    cleanup();
  });

  const wrapper = ({ children }: { children: ReactNode }) => (
    <ThemeProvider>{children}</ThemeProvider>
  );

  it('T014: deve persistir tema em localStorage quando definido manualmente', () => {
    const { result } = renderHook(() => useTheme(), { wrapper });

    act(() => {
      result.current.setTheme('dark');
    });

    const stored = getStoredPreference();
    expect(stored).not.toBeNull();
    expect(stored?.theme).toBe('dark');
    expect(stored?.source).toBe('manual');
  });

  it('T014: deve carregar tema de localStorage na inicialização', () => {
    // Pré-popular localStorage
    storePreference({
      theme: 'dark',
      source: 'manual',
      timestamp: Date.now(),
    });

    const { result } = renderHook(() => useTheme(), { wrapper });

    expect(result.current.theme).toBe('dark');
    expect(result.current.preference.source).toBe('manual');
  });

  it('T014: deve persistir tema após toggle', () => {
    const { result } = renderHook(() => useTheme(), { wrapper });

    act(() => {
      result.current.toggleTheme();
    });

    const stored = getStoredPreference();
    expect(stored?.theme).toBe('dark');
    expect(stored?.source).toBe('manual');
  });

  it('T014: deve manter preferência manual entre "sessões"', () => {
    // Primeira "sessão"
    const { result: result1, unmount } = renderHook(() => useTheme(), { wrapper });

    act(() => {
      result1.current.setTheme('dark');
    });

    expect(result1.current.theme).toBe('dark');

    // Desmontar (simular fechamento da aplicação)
    unmount();

    // Segunda "sessão" (novo render do Provider)
    const { result: result2 } = renderHook(() => useTheme(), { wrapper });

    // Deve carregar tema dark de localStorage
    expect(result2.current.theme).toBe('dark');
    expect(result2.current.preference.source).toBe('manual');
  });

  it('T014: preferência manual deve sobrescrever preferência do sistema', () => {
    // Simular preferência do sistema como light
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: (query: string) => ({
        matches: false, // Sistema prefere light
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => true,
      }),
    });

    // Pré-popular localStorage com preferência manual dark
    storePreference({
      theme: 'dark',
      source: 'manual',
      timestamp: Date.now(),
    });

    const { result } = renderHook(() => useTheme(), { wrapper });

    // Deve usar preferência manual (dark) ao invés do sistema (light)
    expect(result.current.theme).toBe('dark');
    expect(result.current.preference.source).toBe('manual');
  });

  it('T014: deve usar preferência do sistema quando não há preferência manual', () => {
    // Simular preferência do sistema como dark
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: (query: string) => ({
        matches: query === '(prefers-color-scheme: dark)',
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => true,
      }),
    });

    // localStorage vazio (sem preferência manual)
    const { result } = renderHook(() => useTheme(), { wrapper });

    expect(result.current.theme).toBe('dark');
    expect(result.current.preference.source).toBe('system');
  });

  it('T014: deve lidar com localStorage corrompido graciosamente', () => {
    // Inserir JSON inválido em localStorage
    localStorage.setItem('theme-preference', 'invalid-json{');

    const { result } = renderHook(() => useTheme(), { wrapper });

    // Deve usar fallback (preferência do sistema ou light)
    expect(['light', 'dark']).toContain(result.current.theme);
  });

  it('T014: deve atualizar timestamp ao mudar tema', () => {
    const { result } = renderHook(() => useTheme(), { wrapper });

    const timestampBefore = Date.now();

    act(() => {
      result.current.setTheme('dark');
    });

    const stored = getStoredPreference();
    expect(stored?.timestamp).toBeGreaterThanOrEqual(timestampBefore);
  });

  it('T014: deve persistir apenas preferências manuais', () => {
    // Simular preferência do sistema
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: (query: string) => ({
        matches: query === '(prefers-color-scheme: dark)',
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => true,
      }),
    });

    renderHook(() => useTheme(), { wrapper });

    // Preferência do sistema não deve ser salva em localStorage
    const stored = localStorage.getItem('theme-preference');
    expect(stored).toBeNull();
  });
});

describe('Theme Persistence - Edge Cases', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  const wrapper = ({ children }: { children: ReactNode }) => (
    <ThemeProvider>{children}</ThemeProvider>
  );

  it('T014: deve lidar com localStorage desabilitado', () => {
    // Mock localStorage.setItem para lançar erro
    const originalSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = () => {
      throw new Error('localStorage disabled');
    };

    const { result } = renderHook(() => useTheme(), { wrapper });

    // Não deve lançar erro, apenas logar
    expect(() => {
      act(() => {
        result.current.setTheme('dark');
      });
    }).not.toThrow();

    // Restaurar
    Storage.prototype.setItem = originalSetItem;
  });

  it('T014: deve validar estrutura de preferência ao carregar', () => {
    // Salvar preferência com estrutura inválida
    localStorage.setItem('theme-preference', JSON.stringify({
      theme: 'invalid-theme',
      source: 'manual',
      timestamp: Date.now(),
    }));

    const { result } = renderHook(() => useTheme(), { wrapper });

    // Deve ignorar preferência inválida e usar fallback
    expect(['light', 'dark']).toContain(result.current.theme);
  });
});
