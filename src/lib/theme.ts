// src/lib/theme.ts

export type Theme = 'light' | 'dark';

export interface ThemePreference {
  theme: Theme;
  source: 'manual' | 'system' | 'default';
  timestamp: number;
}

export interface ThemeContextValue {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  preference: ThemePreference;
}

const STORAGE_KEY = 'theme-preference';

export function getStoredPreference(): ThemePreference | null {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return null;

    const parsed = JSON.parse(stored);
    if (
      typeof parsed.theme === 'string' &&
      ['light', 'dark'].includes(parsed.theme) &&
      typeof parsed.source === 'string' &&
      typeof parsed.timestamp === 'number'
    ) {
      return parsed as ThemePreference;
    }
  } catch {
    console.warn('Failed to parse theme preference');
  }
  return null;
}

export function storePreference(preference: ThemePreference): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(preference));
  } catch (error) {
    console.error('Failed to store theme preference:', error);
  }
}

export function detectSystemTheme(): Theme {
  if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

export function applyTheme(theme: Theme): void {
  document.documentElement.classList.toggle('dark', theme === 'dark');
}
