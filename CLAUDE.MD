SEMPRE FALE COMIGO EM PORTUGUES DO BRASIL.
SEMPRE CRIE AS DOCUMENTAÇÕES EM PT-BR
Use sempre o mcp do supabase para fazer migrações e entender o banco de dados.
Use o mcp do context 7 para achar documentações de dependencias antes de instalar e para resolver problemas de versões ou conflitos.
SEMPRE leia @DESIGN.md antes de criar ou alterar qualquer componente UI. Siga as diretrizes de cores, tipografia, elevação e componentes definidas no Terra — Organic Design.
## Active Technologies
- TypeScript 6.0+, React 19.2+ + Vite 8.0+, React Router 7.14+, Supabase 2.103+, Leaflet 1.9+ (001-modo-dark-melhorias)
- IndexedDB via idb-keyval 6.2+ (offline), Supabase (sync) (001-modo-dark-melhorias)
- TypeScript 6.0+, React 19.2+ + React Router 7.14+, Supabase 2.103+, idb-keyval 6.2+, Leaflet 1.9+ (002-transferencia-lotes-pastos)
- IndexedDB (offline), Supabase PostgreSQL (sync) (002-transferencia-lotes-pastos)

## Recent Changes
- 001-modo-dark-melhorias: Added TypeScript 6.0+, React 19.2+ + Vite 8.0+, React Router 7.14+, Supabase 2.103+, Leaflet 1.9+
- 001-modo-dark-melhorias: Implemented complete dark mode system with theme toggle, CSS custom properties, and logo adaptation

## Theme System

### Overview
O sistema de temas permite alternar entre modo claro e escuro com:
- Detecção automática de preferência do SO via `prefers-color-scheme`
- Toggle manual que sobrescreve preferência automática
- Persistência em localStorage
- Transição suave de 250ms
- Contraste WCAG AAA (7:1) garantido

### Usage

**1. Usar o hook useTheme em componentes:**
```typescript
import { useTheme } from '../hooks/useTheme';

function MyComponent() {
  const { theme, toggleTheme, setTheme } = useTheme();
  
  return (
    <button onClick={toggleTheme}>
      {theme === 'dark' ? '☀️' : '🌙'}
    </button>
  );
}
```

**2. Usar variáveis CSS para cores:**
```typescript
<div style={{
  backgroundColor: 'var(--bg-primary)',
  color: 'var(--text-primary)',
  border: '1px solid var(--border)'
}}>
  Conteúdo
</div>
```

**3. Variáveis CSS disponíveis:**
- `--bg-primary` / `--bg-secondary` - Fundos
- `--text-primary` / `--text-secondary` / `--text-muted` - Textos
- `--accent` - Cor de destaque
- `--border` - Bordas
- `--error` / `--success` / `--warning` - Estados

### Logo Adaptation
A logo adapta automaticamente ao tema usando o componente `<Logo />`:
```typescript
import Logo from '../components/Logo';

<Logo style={{ height: '40px', width: 'auto' }} />
```

Elementos textuais da logo ficam brancos no dark mode, enquanto elementos gráficos mantêm a cor verde da marca.
