# Quickstart: Implementando Modo Dark

**Feature**: 001-modo-dark-melhorias  
**Tempo Estimado**: 2-3 horas para implementação básica  
**Pré-requisitos**: Conhecimento de React, TypeScript, CSS

---

## Visão Geral

Este guia mostra como implementar o sistema de modo dark no projeto Sal Distribuição. Ao final, você terá:

✅ Modo dark com alto contraste (7:1 WCAG AAA)  
✅ Detecção automática de preferência do SO  
✅ Toggle manual para usuário  
✅ Persistência entre sessões  
✅ Transição suave (250ms)  
✅ Logo adaptada para modo dark

---

## Passo 1: Definir CSS Custom Properties (10 min)

Adicione as variáveis de tema no arquivo `src/index.css`:

```css
/* src/index.css */

/* Modo Light (padrão) */
:root {
  --bg-primary: #ffffff;
  --bg-secondary: #f5f5f5;
  --text-primary: #1a1a1a;
  --text-secondary: #4a5568;
  --text-muted: #a0aec0;
  --accent: #22c55e;
  --border: #e2e8f0;
  --error: #ef4444;
  --success: #22c55e;
  --warning: #f59e0b;
}

/* Modo Dark */
[data-theme="dark"] {
  --bg-primary: #0a1a0f;
  --bg-secondary: #152820;
  --text-primary: #ffffff;
  --text-secondary: #f5f5dc;
  --text-muted: #a0a0a0;
  --accent: #4ade80;
  --border: #2d3d32;
  --error: #ff6b6b;
  --success: #51cf66;
  --warning: #fbbf24;
}

/* Transição suave */
* {
  transition: 
    background-color 250ms ease-in-out,
    color 250ms ease-in-out,
    border-color 250ms ease-in-out;
}

/* Respeitar preferência de movimento reduzido */
@media (prefers-reduced-motion: reduce) {
  * {
    transition: none !important;
  }
}
```

**✅ Checkpoint**: Abra DevTools e verifique que as variáveis CSS estão definidas em `:root`.

---

## Passo 2: Criar Tipos TypeScript (5 min)

Crie o arquivo `src/lib/theme.ts`:

```typescript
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
  document.documentElement.setAttribute('data-theme', theme);
}
```

**✅ Checkpoint**: Importe o arquivo em outro lugar para verificar que não há erros de TypeScript.

---

## Passo 3: Criar Context e Provider (15 min)

Crie o arquivo `src/contexts/ThemeContext.tsx`:

```typescript
// src/contexts/ThemeContext.tsx

import React, { createContext, useEffect, useState } from 'react';
import {
  Theme,
  ThemePreference,
  ThemeContextValue,
  getStoredPreference,
  storePreference,
  detectSystemTheme,
  applyTheme,
} from '../lib/theme';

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
```

**✅ Checkpoint**: Verifique que não há erros de TypeScript.

---

## Passo 4: Criar Hook useTheme (5 min)

Crie o arquivo `src/hooks/useTheme.ts`:

```typescript
// src/hooks/useTheme.ts

import { useContext } from 'react';
import { ThemeContext } from '../contexts/ThemeContext';

export function useTheme() {
  const context = useContext(ThemeContext);
  
  if (context === undefined) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  
  return context;
}
```

**✅ Checkpoint**: Importe o hook em um componente de teste.

---

## Passo 5: Adicionar ThemeProvider ao App (5 min)

Atualize `src/App.tsx`:

```typescript
// src/App.tsx

import { ThemeProvider } from './contexts/ThemeContext';
// ... outros imports

function App() {
  return (
    <ThemeProvider>
      {/* Seu app existente */}
      <YourExistingApp />
    </ThemeProvider>
  );
}

export default App;
```

**✅ Checkpoint**: Execute `npm run dev` e verifique que o app carrega sem erros.

---

## Passo 6: Criar Componente ThemeToggle (15 min)

Crie o arquivo `src/components/ThemeToggle.tsx`:

```typescript
// src/components/ThemeToggle.tsx

import { useTheme } from '../hooks/useTheme';

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();

  return (
    <button
      onClick={toggleTheme}
      style={{
        backgroundColor: 'var(--bg-secondary)',
        color: 'var(--text-primary)',
        border: '1px solid var(--border)',
        borderRadius: '8px',
        padding: '8px 16px',
        cursor: 'pointer',
        fontSize: '16px',
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        minWidth: '44px',
        minHeight: '44px',
      }}
      aria-label={`Alternar para modo ${theme === 'light' ? 'escuro' : 'claro'}`}
    >
      {theme === 'light' ? '🌙' : '☀️'}
      <span>{theme === 'light' ? 'Escuro' : 'Claro'}</span>
    </button>
  );
}
```

Adicione o toggle em algum lugar visível (ex: Sidebar ou BottomNav):

```typescript
// src/components/Sidebar.tsx (exemplo)

import { ThemeToggle } from './ThemeToggle';

export function Sidebar() {
  return (
    <aside>
      {/* Conteúdo existente */}
      <ThemeToggle />
    </aside>
  );
}
```

**✅ Checkpoint**: Clique no botão e veja o tema mudar. Recarregue a página e verifique que a preferência persiste.

---

## Passo 7: Migrar Componentes Existentes (30-60 min)

Para cada componente, substitua cores hardcoded por variáveis CSS.

**Exemplo - Antes**:
```typescript
<div style={{ backgroundColor: '#ffffff', color: '#1a1a1a' }}>
  Conteúdo
</div>
```

**Exemplo - Depois**:
```typescript
<div style={{ backgroundColor: 'var(--bg-primary)', color: 'var(--text-primary)' }}>
  Conteúdo
</div>
```

**Componentes Prioritários** (migrar primeiro):
1. `BottomNav.tsx` - Navegação principal
2. `Sidebar.tsx` - Menu lateral
3. `DeliverySchedule.tsx` - Tela principal
4. `PastureMap.tsx` - Mapa
5. Outros componentes conforme necessário

**Dica**: Use busca global por cores hex (`#[0-9a-f]{6}`) para encontrar todas as ocorrências.

**✅ Checkpoint**: Após migrar cada componente, teste em ambos os modos (light e dark).

---

## Passo 8: Adaptar Logo (20 min)

Se a logo atual é SVG, atualize para usar variáveis CSS:

```svg
<!-- src/assets/logo.svg -->
<svg viewBox="0 0 100 100">
  <!-- Elementos gráficos mantêm verde -->
  <circle cx="50" cy="50" r="40" fill="#22c55e" />
  
  <!-- Texto usa variável CSS -->
  <text x="50" y="55" class="logo-text">SAL</text>
</svg>
```

```css
/* src/index.css */
.logo-text {
  fill: var(--text-primary);
  font-size: 20px;
  font-weight: bold;
}
```

Se a logo é PNG/JPG, crie duas versões:
- `logo-light.png` - Para modo claro
- `logo-dark.png` - Para modo escuro

```typescript
// src/components/Logo.tsx
import { useTheme } from '../hooks/useTheme';
import logoLight from '../assets/logo-light.png';
import logoDark from '../assets/logo-dark.png';

export function Logo() {
  const { theme } = useTheme();
  return <img src={theme === 'light' ? logoLight : logoDark} alt="Sal Distribuição" />;
}
```

**✅ Checkpoint**: Verifique que a logo é legível em ambos os modos.

---

## Passo 9: Testes Básicos (20 min)

Crie testes para garantir funcionamento correto:

```typescript
// src/hooks/useTheme.test.ts

import { renderHook, act } from '@testing-library/react';
import { ThemeProvider } from '../contexts/ThemeContext';
import { useTheme } from './useTheme';

describe('useTheme', () => {
  it('should toggle theme', () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <ThemeProvider>{children}</ThemeProvider>
    );

    const { result } = renderHook(() => useTheme(), { wrapper });

    expect(result.current.theme).toBe('light');

    act(() => {
      result.current.toggleTheme();
    });

    expect(result.current.theme).toBe('dark');
  });

  it('should persist theme to localStorage', () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <ThemeProvider>{children}</ThemeProvider>
    );

    const { result } = renderHook(() => useTheme(), { wrapper });

    act(() => {
      result.current.setTheme('dark');
    });

    const stored = localStorage.getItem('theme-preference');
    expect(stored).toBeTruthy();
    expect(JSON.parse(stored!).theme).toBe('dark');
  });
});
```

Execute os testes:
```bash
npm run test
```

**✅ Checkpoint**: Todos os testes devem passar.

---

## Passo 10: Validação de Contraste (15 min)

Instale ferramenta de teste de contraste:

```bash
npm install --save-dev axe-core @axe-core/react
```

Adicione teste de contraste:

```typescript
// src/tests/contrast.test.ts

import { axe, toHaveNoViolations } from 'jest-axe';
expect.extend(toHaveNoViolations);

describe('Contrast', () => {
  it('should meet WCAG AAA in dark mode', async () => {
    document.documentElement.setAttribute('data-theme', 'dark');
    const results = await axe(document.body);
    expect(results).toHaveNoViolations();
  });

  it('should meet WCAG AAA in light mode', async () => {
    document.documentElement.setAttribute('data-theme', 'light');
    const results = await axe(document.body);
    expect(results).toHaveNoViolations();
  });
});
```

**✅ Checkpoint**: Testes de contraste devem passar (sem violações).

---

## Verificação Final

Antes de considerar completo, verifique:

- [ ] Toggle de tema funciona e é visível
- [ ] Preferência persiste após reload
- [ ] Todos os componentes são legíveis em ambos os modos
- [ ] Logo é visível em ambos os modos
- [ ] Contraste atende WCAG AAA (7:1)
- [ ] Transição é suave (sem flashes)
- [ ] Botões têm mínimo 44x44px
- [ ] Testes passam
- [ ] Funciona em dispositivos móveis

---

## Troubleshooting

### Problema: Tema não persiste após reload

**Solução**: Verifique que `storePreference` está sendo chamado:
```typescript
console.log('Storing preference:', preference);
storePreference(preference);
```

### Problema: Cores não mudam ao alternar tema

**Solução**: Verifique que `data-theme` está sendo aplicado ao HTML:
```typescript
console.log('Current theme attribute:', document.documentElement.getAttribute('data-theme'));
```

### Problema: Contraste insuficiente

**Solução**: Use ferramenta online para verificar contraste:
- https://webaim.org/resources/contrastchecker/
- Ajuste cores em `index.css` até atingir 7:1

### Problema: Transição muito lenta ou rápida

**Solução**: Ajuste duração em `index.css`:
```css
* {
  transition: background-color 200ms ease-in-out; /* Ajuste aqui */
}
```

---

## Próximos Passos

Após implementação básica:

1. **Testes E2E**: Adicionar testes Playwright para fluxo completo
2. **Acessibilidade**: Validar com leitores de tela
3. **Performance**: Medir impacto no bundle size
4. **Documentação**: Atualizar README com instruções de uso
5. **Feedback**: Coletar feedback de usuários reais em campo

---

## Recursos Adicionais

- [WCAG Contrast Guidelines](https://www.w3.org/WAI/WCAG21/Understanding/contrast-enhanced.html)
- [CSS Custom Properties MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/--*)
- [prefers-color-scheme MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-color-scheme)
- [React Context Best Practices](https://react.dev/learn/passing-data-deeply-with-context)

---

**Tempo Total Estimado**: 2-3 horas  
**Dificuldade**: Intermediária  
**Impacto**: Alto (melhora significativa de usabilidade em campo)
