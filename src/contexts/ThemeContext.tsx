// src/contexts/ThemeContext.tsx

import React, { createContext, useContext, useEffect, useState } from 'react';
import type {
  Theme,
  ThemePreference,
  ThemeContextValue,
} from '../lib/theme';
import {
  getStoredPreference,
  storePreference,
  detectSystemTheme,
  applyTheme,
} from '../lib/theme';

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}

export const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

interface ThemeProviderProps {
  children: React.ReactNode;
  defaultTheme?: Theme;
}

export function ThemeProvider({ children, defaultTheme }: ThemeProviderProps) {
  const [preference, setPreference] = useState<ThemePreference>(() => {
    // 1. Tentar ler do localStorage
    const stored = getStoredPreference();
    if (stored) return stored;

    // 2. Usar defaultTheme se fornecido
    if (defaultTheme) {
      return {
        theme: defaultTheme,
        source: 'default',
        timestamp: Date.now(),
      };
    }

    // 3. Detectar preferência do sistema
    const systemTheme = detectSystemTheme();
    return {
      theme: systemTheme,
      source: 'system',
      timestamp: Date.now(),
    };
  });

  // Aplicar tema ao HTML
  useEffect(() => {
    applyTheme(preference.theme);
  }, [preference.theme]);

  // Persistir mudanças
  useEffect(() => {
    if (preference.source === 'manual') {
      storePreference(preference);
    }
  }, [preference]);

  // Listener para mudanças do sistema
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    const handleChange = (e: MediaQueryListEvent) => {
      // Só atualizar se não houver preferência manual
      setPreference((prev) => {
        if (prev.source === 'manual') return prev;

        return {
          theme: e.matches ? 'dark' : 'light',
          source: 'system',
          timestamp: Date.now(),
        };
      });
    };

    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  const setTheme = (theme: Theme) => {
    setPreference({
      theme,
      source: 'manual',
      timestamp: Date.now(),
    });
  };

  const toggleTheme = () => {
    setTheme(preference.theme === 'light' ? 'dark' : 'light');
  };

  const value: ThemeContextValue = {
    theme: preference.theme,
    setTheme,
    toggleTheme,
    preference,
  };

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}
