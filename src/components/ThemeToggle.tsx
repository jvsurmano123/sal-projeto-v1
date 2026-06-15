// src/components/ThemeToggle.tsx

import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../hooks/useTheme';

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();

  return (
    <button
      onClick={toggleTheme}
      style={{
        backgroundColor: 'var(--background)',
        color: 'var(--foreground)',
        border: '1px solid var(--glass-border)',
        borderRadius: '12px',
        padding: '12px 16px',
        cursor: 'pointer',
        fontSize: '0.9rem',
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        minWidth: '44px',
        minHeight: '44px',
        fontWeight: 600,
        transition: 'all 0.2s ease',
      }}
      aria-label={`Alternar para modo ${theme === 'light' ? 'escuro' : 'claro'}`}
      title={`Alternar para modo ${theme === 'light' ? 'escuro' : 'claro'}`}
    >
      {theme === 'light' ? <Moon size={20} /> : <Sun size={20} />}
      <span style={{ display: 'none' }}>
        {theme === 'light' ? 'Escuro' : 'Claro'}
      </span>
    </button>
  );
}
