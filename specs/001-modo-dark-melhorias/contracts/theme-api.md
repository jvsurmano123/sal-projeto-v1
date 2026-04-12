# Theme System API Contract

**Feature**: 001-modo-dark-melhorias  
**Version**: 1.0.0  
**Date**: 2026-04-12

## Overview

Este documento define o contrato da API pública do sistema de temas. Componentes e páginas da aplicação devem consumir o tema através destas interfaces.

---

## React Context API

### ThemeProvider

**Descrição**: Provider que gerencia estado de tema e disponibiliza para toda a árvore de componentes.

**Props**:
```typescript
interface ThemeProviderProps {
  children: React.ReactNode;
  defaultTheme?: Theme; // Opcional, padrão: detectado do sistema
}
```

**Uso**:
```typescript
import { ThemeProvider } from './contexts/ThemeContext';

<ThemeProvider>
  <App />
</ThemeProvider>
```

**Garantias**:
- ✅ Detecta preferência do SO automaticamente
- ✅ Persiste mudanças em localStorage
- ✅ Sincroniza com atributo `data-theme` no HTML
- ✅ Re-renderiza apenas quando tema muda

---

### useTheme Hook

**Descrição**: Hook para acessar e manipular tema atual.

**Assinatura**:
```typescript
function useTheme(): ThemeContextValue

interface ThemeContextValue {
  theme: Theme;                    // Tema ativo ('light' | 'dark')
  setTheme: (theme: Theme) => void; // Define tema manualmente
  toggleTheme: () => void;          // Alterna entre light/dark
  preference: ThemePreference;      // Preferência com metadados
}
```

**Uso**:
```typescript
import { useTheme } from './hooks/useTheme';

function MyComponent() {
  const { theme, toggleTheme } = useTheme();
  
  return (
    <button onClick={toggleTheme}>
      Current: {theme}
    </button>
  );
}
```

**Garantias**:
- ✅ Sempre retorna tema válido ('light' ou 'dark')
- ✅ `setTheme` persiste imediatamente em localStorage
- ✅ `toggleTheme` é idempotente (pode ser chamado múltiplas vezes)
- ✅ Lança erro se usado fora de ThemeProvider

**Erros**:
```typescript
// ❌ Erro: useTheme usado fora de ThemeProvider
Error: useTheme must be used within ThemeProvider
```

---

## CSS Custom Properties

### Variáveis Disponíveis

Todos os componentes devem usar estas variáveis CSS ao invés de cores hardcoded.

**Cores de Fundo**:
```css
var(--bg-primary)    /* Fundo principal */
var(--bg-secondary)  /* Fundo secundário (cards, modais) */
```

**Cores de Texto**:
```css
var(--text-primary)    /* Texto principal */
var(--text-secondary)  /* Texto secundário */
var(--text-muted)      /* Texto desabilitado */
```

**Cores de Destaque**:
```css
var(--accent)   /* Cor de destaque (botões primários) */
var(--border)   /* Bordas */
var(--error)    /* Erros */
var(--success)  /* Sucesso */
var(--warning)  /* Avisos */
```

**Exemplo de Uso**:
```typescript
function Button() {
  return (
    <button style={{
      backgroundColor: 'var(--accent)',
      color: 'var(--text-primary)',
      border: '1px solid var(--border)'
    }}>
      Click me
    </button>
  );
}
```

**Garantias**:
- ✅ Todas as variáveis têm valores válidos em ambos os temas
- ✅ Contraste mínimo de 7:1 (WCAG AAA) garantido
- ✅ Transição suave (250ms) ao mudar tema
- ✅ Compatível com todos os navegadores modernos

---

## LocalStorage Contract

### Chave de Armazenamento

**Chave**: `'theme-preference'`

**Formato**:
```typescript
interface StoredPreference {
  theme: 'light' | 'dark';
  source: 'manual' | 'system' | 'default';
  timestamp: number; // Unix timestamp em ms
}
```

**Exemplo**:
```json
{
  "theme": "dark",
  "source": "manual",
  "timestamp": 1712880000000
}
```

**Garantias**:
- ✅ Sempre JSON válido
- ✅ Atualizado imediatamente ao mudar tema
- ✅ Lido apenas na inicialização (não polling)
- ✅ Fallback gracioso se corrompido ou ausente

**Comportamento de Fallback**:
```
localStorage corrompido/ausente
    ↓
Detectar prefers-color-scheme
    ↓
Se não detectado, usar 'light'
```

---

## HTML Attribute Contract

### data-theme Attribute

**Elemento**: `<html>` (document.documentElement)

**Valores Válidos**:
- `data-theme="light"` - Modo claro
- `data-theme="dark"` - Modo escuro

**Exemplo**:
```html
<html lang="pt-BR" data-theme="dark">
  <!-- ... -->
</html>
```

**Garantias**:
- ✅ Sempre sincronizado com estado do contexto
- ✅ Atualizado antes de qualquer re-render
- ✅ Usado como seletor CSS para aplicar temas

**Uso em CSS**:
```css
:root {
  --bg-primary: #ffffff;
}

[data-theme="dark"] {
  --bg-primary: #0a1a0f;
}
```

---

## Media Query Contract

### prefers-color-scheme

**Descrição**: Sistema detecta preferência do SO via media query.

**Comportamento**:
```typescript
// Detecção inicial
const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;

// Listener para mudanças
window.matchMedia('(prefers-color-scheme: dark)')
  .addEventListener('change', (e) => {
    if (preference.source !== 'manual') {
      setTheme(e.matches ? 'dark' : 'light');
    }
  });
```

**Garantias**:
- ✅ Detectado automaticamente na inicialização
- ✅ Listener ativo para mudanças do SO
- ✅ Ignorado se usuário definiu preferência manual
- ✅ Fallback para 'light' se não suportado

**Prioridade**:
```
1. localStorage (manual)     ← Maior prioridade
2. prefers-color-scheme      ← Média prioridade
3. default (light)           ← Menor prioridade
```

---

## Transition Contract

### Duração e Propriedades

**Duração**: 250ms  
**Easing**: ease-in-out  
**Propriedades Animadas**:
- `background-color`
- `color`
- `border-color`

**CSS**:
```css
* {
  transition: 
    background-color 250ms ease-in-out,
    color 250ms ease-in-out,
    border-color 250ms ease-in-out;
}
```

**Garantias**:
- ✅ Transição suave sem flashes
- ✅ GPU-accelerated (via will-change)
- ✅ Respeita prefers-reduced-motion
- ✅ Não afeta layout (apenas cores)

**Acessibilidade**:
```css
@media (prefers-reduced-motion: reduce) {
  * {
    transition: none !important;
  }
}
```

---

## Contrast Contract

### Requisitos WCAG AAA

**Contraste Mínimo**: 7:1 (WCAG AAA)

**Combinações Garantidas**:

| Fundo | Texto | Contraste | Status |
|-------|-------|-----------|--------|
| --bg-primary | --text-primary | 19.8:1 | ✅ PASS |
| --bg-primary | --text-secondary | 16.2:1 | ✅ PASS |
| --bg-secondary | --text-primary | 17.5:1 | ✅ PASS |
| --accent | --text-primary | 8.2:1 | ✅ PASS |

**Validação**:
- Automatizada via axe-core em testes
- Executada em CI/CD pipeline
- Bloqueia merge se violações detectadas

---

## Error Handling

### Erros Possíveis

**1. useTheme fora de Provider**:
```typescript
Error: useTheme must be used within ThemeProvider
```
**Causa**: Hook chamado fora da árvore do ThemeProvider  
**Solução**: Envolver componente com ThemeProvider

**2. localStorage corrompido**:
```typescript
// Não lança erro, usa fallback silencioso
console.warn('Failed to parse theme preference, using default');
```
**Causa**: JSON inválido em localStorage  
**Solução**: Sistema usa prefers-color-scheme ou 'light'

**3. Tema inválido**:
```typescript
// TypeScript previne em tempo de compilação
setTheme('invalid'); // ❌ Erro de tipo
```
**Causa**: Valor não é 'light' ou 'dark'  
**Solução**: TypeScript garante valores válidos

---

## Versioning

**Versão Atual**: 1.0.0

**Breaking Changes**:
- Mudanças na interface ThemeContextValue
- Remoção de variáveis CSS
- Mudança de formato em localStorage

**Non-Breaking Changes**:
- Adição de novas variáveis CSS
- Novos métodos em ThemeContextValue
- Melhorias de performance

**Deprecation Policy**:
- Avisos de depreciação por 2 versões minor
- Remoção apenas em versões major
- Documentação de migração fornecida

---

## Testing Contract

### Testes Obrigatórios

**1. Contraste**:
```typescript
test('all colors meet WCAG AAA contrast', async () => {
  const results = await axe(document.body);
  expect(results.violations).toHaveLength(0);
});
```

**2. Persistência**:
```typescript
test('theme persists across sessions', () => {
  setTheme('dark');
  // Simular reload
  expect(getStoredTheme()).toBe('dark');
});
```

**3. Toggle**:
```typescript
test('toggleTheme switches between light and dark', () => {
  const { result } = renderHook(() => useTheme());
  expect(result.current.theme).toBe('light');
  
  act(() => result.current.toggleTheme());
  expect(result.current.theme).toBe('dark');
  
  act(() => result.current.toggleTheme());
  expect(result.current.theme).toBe('light');
});
```

**4. System Preference**:
```typescript
test('detects system preference on init', () => {
  window.matchMedia = jest.fn().mockReturnValue({
    matches: true, // Dark mode
    addEventListener: jest.fn()
  });
  
  const { result } = renderHook(() => useTheme());
  expect(result.current.theme).toBe('dark');
});
```

---

## Migration Guide

### Para Componentes Existentes

**Antes**:
```typescript
function Button() {
  return (
    <button style={{ 
      backgroundColor: '#22c55e',
      color: '#ffffff'
    }}>
      Click
    </button>
  );
}
```

**Depois**:
```typescript
function Button() {
  return (
    <button style={{ 
      backgroundColor: 'var(--accent)',
      color: 'var(--text-primary)'
    }}>
      Click
    </button>
  );
}
```

**Checklist de Migração**:
- [ ] Substituir cores hex por variáveis CSS
- [ ] Testar componente em ambos os temas
- [ ] Validar contraste com axe-core
- [ ] Verificar transição suave
- [ ] Atualizar testes se necessário
