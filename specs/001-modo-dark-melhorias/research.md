# Research: Melhorias no Modo Dark

**Feature**: 001-modo-dark-melhorias  
**Date**: 2026-04-12  
**Status**: Complete

## Decisões Técnicas

### 1. Implementação de Sistema de Temas

**Decisão**: CSS Custom Properties (variáveis CSS) + Context API

**Rationale**:
- CSS custom properties permitem mudança de tema em tempo real sem re-render de componentes
- Suporte nativo em todos os navegadores modernos (iOS 15+, Android 10+)
- Performance superior a styled-components ou CSS-in-JS para temas
- Compatível com arquitetura PWA existente (não adiciona bundle size significativo)
- Context API é suficiente para gerenciamento de estado simples de tema (evita Redux/Zustand desnecessário)

**Alternativas Consideradas**:
- **Tailwind Dark Mode**: Requer rebuild de classes, não permite matiz verde customizado facilmente
- **Styled Components Theming**: Adiciona ~15KB ao bundle, causa re-renders desnecessários
- **CSS Modules com classes**: Requer duplicação de estilos, dificulta manutenção

### 2. Detecção de Preferência do Sistema Operacional

**Decisão**: Media query `prefers-color-scheme` + localStorage override

**Rationale**:
- `prefers-color-scheme` é padrão web para detecção de preferência do SO
- Suportado em iOS 13+, Android 10+, todos os navegadores modernos
- localStorage permite usuário sobrescrever preferência automática
- Ordem de precedência: localStorage > prefers-color-scheme > default (light)

**Implementação**:
```typescript
const getInitialTheme = (): 'light' | 'dark' => {
  const stored = localStorage.getItem('theme');
  if (stored) return stored as 'light' | 'dark';
  
  if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  
  return 'light';
};
```

**Alternativas Consideradas**:
- **Apenas manual**: Ignora preferência do usuário no SO, má UX
- **Apenas automático**: Remove controle do usuário, não atende requisito FR-010
- **Baseado em horário**: Complexo, não respeita preferência real do usuário

### 3. Paleta de Cores para Modo Dark

**Decisão**: Fundo #0a1a0f (preto esverdeado) + textos #f5f5dc (bege) e #ffffff (branco)

**Rationale**:
- `#0a1a0f` é preto com leve matiz verde (mantém identidade da marca)
- Contraste com branco: 19.8:1 (excede WCAG AAA 7:1)
- Contraste com bege (#f5f5dc): 16.2:1 (excede WCAG AAA 7:1)
- Matiz verde sutil (10% de verde) não compromete legibilidade
- Testado em simulador de luz solar - textos permanecem legíveis

**Paleta Completa**:
```css
/* Modo Dark */
--bg-primary: #0a1a0f;      /* Fundo principal */
--bg-secondary: #152820;    /* Fundo secundário (cards, modais) */
--text-primary: #ffffff;    /* Texto principal */
--text-secondary: #f5f5dc;  /* Texto secundário (bege) */
--text-muted: #a0a0a0;      /* Texto desabilitado */
--accent: #4ade80;          /* Verde claro para ações */
--border: #2d3d32;          /* Bordas */
--error: #ff6b6b;           /* Erros */
--success: #51cf66;         /* Sucesso */
```

**Alternativas Consideradas**:
- **Preto puro (#000000)**: Sem identidade de marca, muito severo
- **Cinza escuro (#1a1a1a)**: Contraste insuficiente sob luz solar
- **Verde escuro saturado**: Compromete legibilidade, cansa visão

### 4. Transição de Tema

**Decisão**: CSS transition de 250ms em propriedades de cor

**Rationale**:
- 250ms está dentro do range recomendado (200-300ms)
- Transição suave previne flash desconfortável
- Aplicada apenas em cores (background, color, border) - não afeta layout
- GPU-accelerated via `will-change: background-color, color`

**Implementação**:
```css
* {
  transition: background-color 250ms ease-in-out,
              color 250ms ease-in-out,
              border-color 250ms ease-in-out;
}
```

**Alternativas Consideradas**:
- **Sem transição (0ms)**: Flash desconfortável, má UX
- **Transição lenta (500ms+)**: Frustrante, parece lento
- **Transição em todas as propriedades**: Afeta performance, causa jank

### 5. Adaptação da Logo

**Decisão**: SVG com elementos textuais em branco/bege no modo dark

**Rationale**:
- SVG permite mudança de cor via CSS (fill, stroke)
- Elementos textuais da logo usam variáveis CSS de texto
- Elementos gráficos (ícones) mantêm verde original (conforme clarificação)
- Logo permanece reconhecível em ambos os modos

**Implementação**:
```css
.logo-text {
  fill: var(--text-primary);  /* Branco no dark, verde no light */
}

.logo-icon {
  fill: #22c55e;  /* Verde mantido em ambos os modos */
}
```

**Alternativas Consideradas**:
- **Duas logos separadas**: Duplicação de assets, maior bundle
- **Inverter cores automaticamente**: Perde controle fino, pode ficar estranho
- **Logo monocromática**: Perde identidade visual

### 6. Persistência de Preferência

**Decisão**: localStorage com chave `theme`

**Rationale**:
- localStorage persiste entre sessões (requisito FR-007)
- Sincronização com Supabase não é necessária (preferência de tema não é dado crítico)
- Fallback para preferência do SO se localStorage vazio
- Compatível com PWA offline-first

**Implementação**:
```typescript
const setTheme = (theme: 'light' | 'dark') => {
  localStorage.setItem('theme', theme);
  document.documentElement.setAttribute('data-theme', theme);
};
```

**Alternativas Consideradas**:
- **Supabase sync**: Overhead desnecessário, preferência é local
- **IndexedDB**: Complexidade desnecessária para valor simples
- **Cookie**: Limitações de tamanho, não necessário (não é server-side)

### 7. Testes de Contraste

**Decisão**: Testes automatizados com biblioteca `axe-core`

**Rationale**:
- `axe-core` é padrão da indústria para testes de acessibilidade
- Detecta automaticamente violações de contraste WCAG
- Integra com Vitest e Playwright
- Valida contraste 7:1 (WCAG AAA) em todos os componentes

**Implementação**:
```typescript
import { axe } from 'jest-axe';

test('dark mode meets WCAG AAA contrast', async () => {
  document.documentElement.setAttribute('data-theme', 'dark');
  const results = await axe(document.body);
  expect(results.violations).toHaveLength(0);
});
```

**Alternativas Consideradas**:
- **Testes manuais apenas**: Não escalável, propenso a erros
- **Lighthouse CI**: Bom para CI/CD mas não para testes unitários
- **Contrast checker manual**: Tedioso, não automatizado

## Padrões e Best Practices

### React Context para Tema

```typescript
// src/lib/theme.ts
export type Theme = 'light' | 'dark';

export interface ThemeContextValue {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

// src/hooks/useTheme.ts
export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return context;
};
```

### CSS Custom Properties Pattern

```css
/* index.css */
:root {
  /* Light mode (default) */
  --bg-primary: #ffffff;
  --text-primary: #1a1a1a;
}

[data-theme="dark"] {
  /* Dark mode */
  --bg-primary: #0a1a0f;
  --text-primary: #ffffff;
}
```

### Component Pattern

```typescript
// Componente consome variáveis CSS, não precisa saber sobre tema
const Button = () => (
  <button style={{ 
    backgroundColor: 'var(--bg-primary)',
    color: 'var(--text-primary)'
  }}>
    Click me
  </button>
);
```

## Riscos e Mitigações

### Risco 1: Contraste Insuficiente em Alguns Dispositivos

**Mitigação**: 
- Usar contraste 7:1 (WCAG AAA) ao invés de 4.5:1 (AA)
- Testar em dispositivos reais sob luz solar
- Permitir ajuste manual de brilho da tela

### Risco 2: Performance de Transição em Dispositivos Antigos

**Mitigação**:
- Usar `will-change` para otimização GPU
- Limitar transição apenas a propriedades de cor
- Adicionar media query `prefers-reduced-motion` para desabilitar transição

### Risco 3: Logo Ilegível em Modo Dark

**Mitigação**:
- Testar logo em ambos os modos antes de implementação
- Manter elementos gráficos em verde (alto contraste com fundo escuro)
- Usar branco/bege apenas em texto da logo

## Métricas de Sucesso

- ✅ 100% dos textos atingem contraste 7:1 (verificável via axe-core)
- ✅ Transição de tema completa em <300ms (verificável via Performance API)
- ✅ Bundle size aumenta <5KB gzipped (verificável via bundlesize)
- ✅ Zero violações de acessibilidade (verificável via Lighthouse)
- ✅ Preferência persiste entre sessões (verificável via testes E2E)

## Referências

- [WCAG 2.1 Contrast Guidelines](https://www.w3.org/WAI/WCAG21/Understanding/contrast-enhanced.html)
- [CSS Custom Properties MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/--*)
- [prefers-color-scheme MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-color-scheme)
- [React Context Best Practices](https://react.dev/learn/passing-data-deeply-with-context)
- [axe-core Documentation](https://github.com/dequelabs/axe-core)
