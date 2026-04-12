import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';

type ThemePreference = 'light' | 'dark' | 'auto';

interface UseThemeReturn {
  theme: ThemePreference;
  effectiveTheme: 'light' | 'dark';
  setTheme: (theme: ThemePreference) => void;
}

const THEME_STORAGE_KEY = 'maxima-theme-preference';

function isDarkHours(): boolean {
  const hour = new Date().getHours();
  return hour < 6 || hour >= 18;
}

function calculateEffectiveTheme(theme: ThemePreference): 'light' | 'dark' {
  if (theme === 'auto') {
    return isDarkHours() ? 'dark' : 'light';
  }
  return theme;
}

export function useTheme(profileId?: string | null): UseThemeReturn {
  const [theme, setThemeState] = useState<ThemePreference>('light');

  // Load theme preference
  useEffect(() => {
    let mounted = true;

    const loadTheme = async () => {
      // Try to load from profile first
      if (profileId) {
        const { data } = await supabase
          .from('profiles')
          .select('theme_preference')
          .eq('id', profileId)
          .single();

        if (mounted) {
          if (data?.theme_preference && ['light', 'dark', 'auto'].includes(data.theme_preference)) {
            setThemeState(data.theme_preference as ThemePreference);
            return;
          }
        }
      }

      // Fallback to localStorage
      const stored = localStorage.getItem(THEME_STORAGE_KEY);
      if (stored && ['light', 'dark', 'auto'].includes(stored)) {
        if (mounted) {
          setThemeState(stored as ThemePreference);
        }
      }
    };

    loadTheme();

    return () => {
      mounted = false;
    };
  }, [profileId]);

  // Apply theme to document
  useEffect(() => {
    const effective = calculateEffectiveTheme(theme);
    document.documentElement.setAttribute('data-theme', effective);
  }, [theme]);

  // Update theme preference
  const setTheme = useCallback(async (newTheme: ThemePreference) => {
    setThemeState(newTheme);
    localStorage.setItem(THEME_STORAGE_KEY, newTheme);

    // Save to profile if user is authenticated
    if (profileId) {
      await supabase
        .from('profiles')
        .update({ theme_preference: newTheme })
        .eq('id', profileId);
    }
  }, [profileId]);

  const effectiveTheme = calculateEffectiveTheme(theme);

  return { theme, effectiveTheme, setTheme };
}
