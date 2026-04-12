# Data Model: Melhorias no Modo Dark

**Feature**: 001-modo-dark-melhorias  
**Date**: 2026-04-12  
**Status**: Complete

## Entidades

### Theme (Tipo)

Representa o tema visual ativo no sistema.

**Tipo TypeScript**:
```typescript
type Theme = 'light' | 'dark';
```

**Valores**:
- `'light'`: Modo claro (padrão)
- `'dark'`: Modo escuro

**Validação**:
- Deve ser exatamente 'light' ou 'dark'
- Nenhum outro valor é permitido

**Uso**:
- Estado do ThemeContext
- Valor persistido em localStorage
- Atributo `data-theme` no elemento HTML

---

### ThemePreference (Interface)

Representa a preferência de tema do usuário, incluindo fonte da preferência.

**Tipo TypeScript**:
```typescript
interface ThemePreference {
  theme: Theme;
  source: 'manual' | 'system' | 'default';
  timestamp: number;
}
```

**Campos**:

| Campo | Tipo | Obrigatório | Descrição |
|-------|------|-------------|-----------|
| theme | Theme | Sim | Tema ativo ('light' ou 'dark') |
| source | 'manual' \| 'system' \| 'default' | Sim | Origem da preferência |
| timestamp | number | Sim | Unix timestamp da última mudança |

**Valores de `source`**:
- `'manual'`: Usuário escolheu explicitamente via toggle
- `'system'`: Detectado via `prefers-color-scheme`
- `'default'`: Valor padrão (light) quando nenhuma preferência existe

**Validação**:
- `theme` deve ser 'light' ou 'dark'
- `source` deve ser 'manual', 'system', ou 'default'
- `timestamp` deve ser número positivo (Unix timestamp em ms)

**Persistência**:
- Armazenado em localStorage com chave `'theme-preference'`
- Formato JSON: `{"theme":"dark","source":"manual","timestamp":1712880000000}`

---

### ThemeContextValue (Interface)

Interface do contexto React que gerencia estado de tema.

**Tipo TypeScript**:
```typescript
interface ThemeContextValue {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  preference: ThemePreference;
}
```

**Campos**:

| Campo | Tipo | Descrição |
|-------|------|-----------|
| theme | Theme | Tema ativo atual |
| setTheme | (theme: Theme) => void | Função para definir tema manualmente |
| toggleTheme | () => void | Função para alternar entre light/dark |
| preference | ThemePreference | Preferência completa com metadados |

**Comportamento**:
- `setTheme`: Define tema e persiste em localStorage com source='manual'
- `toggleTheme`: Alterna entre 'light' e 'dark', persiste com source='manual'
- `theme`: Sempre reflete o tema ativo no documento HTML

---

### ColorPalette (Interface)

Define a paleta de cores para um tema específico.

**Tipo TypeScript**:
```typescript
interface ColorPalette {
  bgPrimary: string;
  bgSecondary: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  border: string;
  error: string;
  success: string;
  warning: string;
}
```

**Campos**:

| Campo | Tipo | Descrição | Light | Dark |
|-------|------|-----------|-------|------|
| bgPrimary | string | Fundo principal | #ffffff | #0a1a0f |
| bgSecondary | string | Fundo secundário (cards) | #f5f5f5 | #152820 |
| textPrimary | string | Texto principal | #1a1a1a | #ffffff |
| textSecondary | string | Texto secundário | #4a5568 | #f5f5dc |
| textMuted | string | Texto desabilitado | #a0aec0 | #a0a0a0 |
| accent | string | Cor de destaque | #22c55e | #4ade80 |
| border | string | Bordas | #e2e8f0 | #2d3d32 |
| error | string | Erros | #ef4444 | #ff6b6b |
| success | string | Sucesso | #22c55e | #51cf66 |
| warning | string | Avisos | #f59e0b | #fbbf24 |

**Validação**:
- Todos os campos devem ser strings hexadecimais válidas (#RRGGBB)
- Contraste entre bgPrimary e textPrimary deve ser ≥7:1 (WCAG AAA)
- Contraste entre bgPrimary e textSecondary deve ser ≥7:1

**Uso**:
- Mapeado para CSS custom properties em `index.css`
- Não exposto diretamente a componentes (componentes usam variáveis CSS)

---

## Relacionamentos

```
ThemeContext
    ↓ provides
ThemeContextValue
    ↓ contains
Theme + ThemePreference
    ↓ maps to
ColorPalette
    ↓ applied as
CSS Custom Properties
    ↓ consumed by
React Components
```

**Fluxo de Dados**:

1. **Inicialização**:
   - ThemeProvider lê localStorage
   - Se vazio, detecta `prefers-color-scheme`
   - Se não detectado, usa 'light' como padrão
   - Aplica tema ao `document.documentElement`

2. **Mudança Manual**:
   - Usuário clica em ThemeToggle
   - `toggleTheme()` ou `setTheme()` é chamado
   - Novo tema é persistido em localStorage
   - `data-theme` atributo é atualizado no HTML
   - CSS custom properties mudam automaticamente
   - Componentes re-renderizam com novas cores

3. **Mudança do Sistema**:
   - `prefers-color-scheme` media query detecta mudança
   - Se não há preferência manual (source !== 'manual'), aplica tema do sistema
   - Atualiza estado e persiste com source='system'

---

## Transições de Estado

### Theme State Machine

```
        ┌─────────┐
        │ Initial │
        └────┬────┘
             │
             ▼
    ┌────────────────┐
    │ Check Storage  │
    └────┬───────────┘
         │
    ┌────▼────┐
    │ Found?  │
    └─┬────┬──┘
      │    │
   Yes│    │No
      │    │
      ▼    ▼
   ┌────┐ ┌──────────────┐
   │Use │ │Check prefers-│
   │    │ │color-scheme  │
   └─┬──┘ └──────┬───────┘
     │           │
     │      ┌────▼────┐
     │      │ Matches?│
     │      └─┬────┬──┘
     │        │    │
     │     Yes│    │No
     │        │    │
     │        ▼    ▼
     │     ┌────┐ ┌─────┐
     │     │dark│ │light│
     │     └─┬──┘ └──┬──┘
     │       │       │
     └───────┴───────┘
             │
             ▼
      ┌──────────────┐
      │ Apply Theme  │
      └──────────────┘
```

### Preference Source Priority

```
1. localStorage (manual)     ← Highest priority
2. prefers-color-scheme      ← Medium priority
3. default (light)           ← Lowest priority
```

---

## Validação e Regras de Negócio

### VR-001: Contraste Mínimo
**Regra**: Todas as combinações de cor de texto e fundo devem ter contraste ≥7:1  
**Validação**: Automatizada via axe-core em testes  
**Consequência**: Testes falham se contraste insuficiente

### VR-002: Persistência de Preferência Manual
**Regra**: Preferência manual (source='manual') sempre sobrescreve preferência do sistema  
**Validação**: Testes E2E verificam que mudança do SO não afeta preferência manual  
**Consequência**: Usuário mantém controle total sobre tema escolhido

### VR-003: Valores de Tema Válidos
**Regra**: Apenas 'light' e 'dark' são permitidos  
**Validação**: TypeScript garante em tempo de compilação  
**Consequência**: Código não compila com valores inválidos

### VR-004: Sincronização HTML-Estado
**Regra**: Atributo `data-theme` no HTML deve sempre refletir estado do contexto  
**Validação**: Testes unitários verificam sincronização  
**Consequência**: CSS custom properties sempre correspondem ao tema ativo

---

## Exemplos de Uso

### Exemplo 1: Inicialização do Tema

```typescript
// src/App.tsx
import { ThemeProvider } from './contexts/ThemeContext';

function App() {
  return (
    <ThemeProvider>
      <YourApp />
    </ThemeProvider>
  );
}
```

### Exemplo 2: Consumir Tema em Componente

```typescript
// src/components/ThemeToggle.tsx
import { useTheme } from '../hooks/useTheme';

function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  
  return (
    <button onClick={toggleTheme}>
      {theme === 'light' ? '🌙' : '☀️'}
    </button>
  );
}
```

### Exemplo 3: Aplicar Cores em Componente

```typescript
// src/components/Button.tsx
function Button({ children }: { children: React.ReactNode }) {
  return (
    <button style={{
      backgroundColor: 'var(--bg-primary)',
      color: 'var(--text-primary)',
      border: '1px solid var(--border)'
    }}>
      {children}
    </button>
  );
}
```

### Exemplo 4: Ler Preferência Persistida

```typescript
// src/lib/theme.ts
export function getStoredPreference(): ThemePreference | null {
  const stored = localStorage.getItem('theme-preference');
  if (!stored) return null;
  
  try {
    const parsed = JSON.parse(stored);
    // Validar estrutura
    if (
      typeof parsed.theme === 'string' &&
      ['light', 'dark'].includes(parsed.theme) &&
      typeof parsed.source === 'string' &&
      typeof parsed.timestamp === 'number'
    ) {
      return parsed as ThemePreference;
    }
  } catch {
    return null;
  }
  
  return null;
}
```

---

## Migração e Compatibilidade

### Dados Existentes

**Cenário**: Sistema atual pode ter cores hardcoded em componentes

**Estratégia de Migração**:
1. Identificar todos os usos de cores hardcoded (grep por hex colors)
2. Substituir por variáveis CSS correspondentes
3. Testar cada componente em ambos os modos
4. Validar contraste com axe-core

**Compatibilidade com Código Legado**:
- Componentes que não usam variáveis CSS continuam funcionando
- Migração pode ser gradual (componente por componente)
- Nenhuma breaking change em APIs públicas

### Versionamento

**Versão Inicial**: 1.0.0
- Suporte a light/dark mode
- Persistência em localStorage
- Detecção de preferência do SO

**Futuras Extensões Possíveis**:
- Temas customizados (além de light/dark)
- Sincronização de preferência com Supabase
- Modo de alto contraste adicional
- Temas por horário (automático)
