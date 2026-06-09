# Armadilhas de Migração: shadcn/ui + Tailwind CSS v4

**Domínio:** PWA offline-first com React 19 + Vite 8 + Leaflet maps
**Pesquisado:** 2026-06-09
**Confiança:** ALTA (baseada em documentação oficial + issues abertas + problemas reportados)

---

## Resumo Executivo

A migração de um CSS customizado de 3146 linhas para shadcn/ui + Tailwind v4 em uma PWA offline-first apresenta armadilhas que vão muito além da troca de classes CSS. Os problemas mais críticos são: (1) o sistema de tema `data-theme` colide com o padrão do Tailwind v4, (2) o Service Worker do Workbox pode entrar em loop infinito com a detecção automática do Tailwind, (3) o Leaflet maps quebra silenciosamente com o Preflight do Tailwind, e (4) a substituição de CSS inline em componentes de transferência requer cuidado para não quebrar a sincronização offline.

---

## Armadilhas Críticas

### 1. Dark Mode quebra silenciosamente com `@theme inline`

**O que acontece:** Usar `@theme inline` (recomendado em muitos tutoriais) resolve variáveis CSS no build time, substituindo-as por valores hex literais. No runtime, quando o tema muda para dark, as variáveis atualizam corretamente no DOM, mas as classes do Tailwind já estão usando os valores hardcoded do light mode. Resultado: o dark mode simplesmente não funciona, sem erro nenhum no console.

**Por que acontece:** `@theme inline` faz resolução estática — ele "imprime" os valores CSS diretamente nas regras do Tailwind. As variáveis CSS no `:root` e `[data-theme="dark"]` ainda mudam, mas as utility classes já não referenciam mais essas variáveis.

**Consequências:** Toda a página fica presa no tema claro. A troca de tema existe mas não afeta nenhum componente renderizado pelo Tailwind.

**Prevenção:**
- Usar `@theme` (sem `inline`) para variáveis que precisam mudar com o tema
- Usar `@theme inline` apenas para variáveis que NÃO mudam entre temas (ex: border-radius base)
- Verificar que `--color-*` e `--radius-*` estão em `@theme` normal, não inline

**Detecção precoce:** Trocar o tema no navegador e inspecionar se as utility classes do Tailwind referenciam variáveis CSS ou valores hardcoded.

**Impacto PWA:** Alto — usuários offline não conseguem forçar reload; ficam presos no tema errado.

**Fase recomendada:** Fase 1 (Configuração base) — resolver antes de qualquer componente.

---

### 2. Seletor `data-theme` vs `.dark` — incompatibilidade total

**O que acontece:** O Tailwind v4 usa `prefers-color-scheme` (media query do SO) como padrão para dark mode, ou a classe `.dark` no `<html>`. O sistema atual usa `data-theme="dark"` no `<html>`. Sem configuração explícita, o dark mode do Tailwind ignora completamente o `data-theme`.

**Por que acontece:** O v4 mudou a configuração de dark mode de JavaScript (`darkMode: 'class'`) para CSS (`@custom-variant dark`). O padrão é `prefers-color-scheme`, e para usar classe é preciso declarar explicitamente.

**Consequências:** Todos os componentes shadcn/ui ficam no tema claro independente do toggle do usuário. O toggle do tema (que já funciona) perde efeito nos novos componentes.

**Prevenção:**
```css
/* No globals.css — DEVE estar ANTES de qualquer @theme */
@custom-variant dark (&:where([data-theme="dark"], [data-theme="dark"] *));
```
Isso diz ao Tailwind para ativar dark mode quando `data-theme="dark"` está presente.

**Detecção precoce:** Após instalar shadcn/ui, verificar se componentes como Dialog ou Card respondem ao toggle de tema.

**Impacto PWA:** Crítico — o tema é uma funcionalidade core que já funciona; regression aqui é inaceitável.

**Fase recomendada:** Fase 1 (Configuração base) — resolver ANTES de adicionar qualquer componente shadcn.

---

### 3. Service Worker entra em loop infinito de compilação

**O que acontece:** O Tailwind v4 escaneia automaticamente o projeto para detectar classes CSS. O `vite-plugin-pwa` gera arquivos JS na pasta `public/` durante cada compilação. Como `public/` não está no `.gitignore`, o Tailwind detecta esses novos arquivos como "mudanças", recompila, que gera mais arquivos em `public/`, que o Tailwind detecta novamente — loop infinito.

**Por que acontece:** A detecção automática do v4 (que substituiu o `content` do v3) usa o grafo de dependências do projeto. Arquivos gerados em `public/` estão fora do `.gitignore` e são escaneados.

**Consequências:** Build nunca completa, terminal trava, CPU a 100%.

**Prevenção:**
```css
/* No globals.css — limitar escaneamento ao diretório src */
@import "tailwindcss" source("../src");
```
Ou adicionar `public/*.js` ao `.gitignore` (se os arquivos gerados são sempre rebuildados).

**Detecção precoce:** Rodar `npm run build` e observar se o build completa ou fica em loop.

**Impacto PWA:** Bloqueante — impossível fazer deploy sem resolver.

**Fase recomendada:** Fase 1 (Configuração base) — primeira coisa a testar após setup.

---

### 4. PostCSS plugin errado — build quebra silenciosamente

**O que acontece:** O v4 extraiu o plugin PostCSS para um pacote separado (`@tailwindcss/postcss`). Usar `tailwindcss` como plugin PostCSS (como no v3) causa erro de build ou comportamento inesperado. Além disso, o `autoprefixer` não é mais necessário (o Lightning CSS do v4 faz vendor prefixing).

**Por que acontece:** O pacote `tailwindcss` v4 não exporta mais uma função de plugin PostCSS — ele exporta o engine.

**Consequências:** Erro `Failed to load PostCSS config` ou builds que funcionam mas geram CSS incompleto.

**Prevenção:**
```js
// postcss.config.mjs (v4)
export default {
  plugins: {
    '@tailwindcss/postcss': {},
    // autoprefixer removido — Lightning CSS cuida disso
  },
}
```

**Detecção precoce:** Verificar se `npm run dev` inicia sem erros de PostCSS.

**Impacto PWA:** Bloqueante — build não funciona.

**Fase recomendada:** Fase 1 (Configuração base).

---

### 5. Leaflet maps quebram com Preflight do Tailwind

**O que acontece:** O Preflight do Tailwind v4 reseta estilos padrão do navegador. Isso afeta diretamente o Leaflet:
- `img` genérico ganha `max-width: 100%` — quebra os tiles do mapa
- `*` ganha `border-color: currentColor` — quebra bordas dos controles
- `h1-h6` perdem tamanhos padrão — afeta popups do Leaflet
- Containers sem height explícito colapsam

**Por que acontece:** O Leaflet depende de estilos CSS do navegador que o Preflight remove.

**Consequências:** Tiles do mapa aparecem como círculos, controles somem, popups ficam sem estilo, mapa não renderiza.

**Prevenção:**
1. Manter o import `import 'leaflet/dist/leaflet.css'` no componente do mapa
2. Adicionar CSS específico para proteger estilos do Leaflet:
```css
/* Proteger estilos do Leaflet do Preflight */
.leaflet-container img {
  max-width: none !important;
  border-radius: 0 !important;
}
```
3. Verificar que `.leaflet-container` tem height explícito (já existe no CSS atual)
4. Os overrides dark mode do Leaflet (linhas 326-366 do index.css) precisam ser migrados para Tailwind ou mantidos como CSS custom

**Detecção precoce:** Após instalar Tailwind, navegar até a página de Pastos e verificar se o mapa renderiza corretamente.

**Impacto PWA:** Funcionalidade core quebrada — mapas são essenciais para gestão de pastos.

**Fase recomendada:** Fase 2 (Componentes de UI) — testar imediatamente após configurar Tailwind.

---

### 6. CSS `* { transition }` conflita com utility classes

**O que acontece:** O index.css atual tem uma regra global `* { transition: background-color 250ms, color 250ms, border-color 250ms }`. Isso aplica transição a TODOS os elementos, incluindo componentes shadcn/ui que usam suas próprias transições (Hover, Focus, Animate).

**Por que acontece:** A regra `*` tem especificidade baixa mas afeta tudo. Componentes shadcn usam `transition-all` ou `transition-colors` que conflitam com essa regra global.

**Consequências:** Animações ficam erradas, transições duram o dobro, efeitos de hover parecem "laggy".

**Prevenção:** Mover a regra de transição para uma classe específica (ex: `.theme-transition`) e aplicar apenas nos containers que precisam de transição de tema, não globalmente.

**Detecção precoce:** Após migrar Sidebar ou BottomNav, verificar se hover/active states funcionam suavemente.

**Impacto PWA:** Baixo — afeta UX mas não funcionalidade.

**Fase recomendada:** Fase 1 (Configuração base) — limpar antes de migrar componentes.

---

### 7. Variáveis CSS do tema precisam mapeamento `@theme`

**O que acontece:** As variáveis CSS atuais (`--primary-dark`, `--primary-neon`, `--accent-brown`, etc.) não são automaticamente reconhecidas pelo Tailwind v4. Sem o mapeamento correto, classes como `bg-primary-neon` simplesmente não existem no CSS gerado.

**Por que acontece:** O Tailwind v4 precisa que variáveis CSS sejam declaradas no bloco `@theme` para gerar utility classes correspondentes.

**Consequências:** Componentes shadcn aparecem sem cores, botões invisíveis, cards sem fundo.

**Prevenção:**
```css
@theme {
  --color-primary-dark: var(--primary-dark);
  --color-primary-neon: var(--primary-neon);
  --color-accent-brown: var(--accent-brown);
  /* ... mapear todas as variáveis de marca */
}
```
Ou melhor: converter as variáveis para o formato OKLCH do shadcn e mapear para `--primary`, `--secondary`, `--accent`, etc.

**Detecção precoce:** Após `npx shadcn@latest init`, verificar se `bg-primary` gera CSS válido no DevTools.

**Impacto PWA:** Visual — a app funciona mas fica sem estilo.

**Fase recomendada:** Fase 1 (Configuração base) — mapear tokens antes de componentes.

---

### 8. Border default muda silenciosamente

**O que acontece:** No v3, `border` usava `gray-200` como cor padrão. No v4, usa `currentColor`. Qualquer componente que usava `border` sem cor explícita agora herda a cor do texto.

**Por que acontece:** Mudança de default no Tailwind v4 para ser mais consistente com CSS nativo.

**Consequências:** Bordas em cards, inputs e tabelas ficam com cor de texto (verde-escuro no tema claro), parecendo quebradas visualmente.

**Prevenção:** Adicionar uma regra base no CSS:
```css
@layer base {
  * {
    @apply border-border;
  }
}
```
Ou adicionar `border-border` explicitamente em componentes shadcn (já é padrão nos componentes gerados).

**Detecção precoce:** Verificar bordas de cards e inputs após migração.

**Impacto PWA:** Visual — afeta aparência mas não funcionalidade.

**Fase recomendada:** Fase 1 (Configuração base).

---

### 9. Shadow scale renomeado — sombras ficam erradas

**O que acontece:** No v4, `shadow-sm` agora é o que era `shadow` no v3, e `shadow-xs` é o que era `shadow-sm`. Sem atualizar, componentes com `shadow-sm` ficam com sombra maior que o esperado.

**Por que acontece:** Tailwind v4 renomeou a escala de sombras para ter um valor base nomeado.

**Consequências:** Cards ficam com sombra mais pesada, efeitos de elevação ficam desproporcionais.

**Prevenção:** Buscar e substituir no código:
- `shadow-sm` → `shadow-xs`
- `shadow` → `shadow-sm`
- Verificar se há `shadow-md` ou `shadow-lg` que também precisam de ajuste

**Detecção precoce:** Comparar visualmente cards do Dashboard antes e depois.

**Impacto PWA:** Baixo — afeta estética.

**Fase recomendada:** Fase 2 (Componentes de UI).

---

### 10. Ring width muda de 3px para 1px

**O que acontece:** O `ring` no v4 tem 1px de espessura (era 3px no v3). Focus states em inputs e botões ficam com anel muito fino.

**Por que acontece:** Consistência com `border` e `outline` no v4.

**Consequências:** Indicadores de foco ficam quase invisíveis, prejudicando acessibilidade.

**Prevenção:** Usar `ring-3` explicitamente onde 3px era o comportamento esperado, ou atualizar o CSS base:
```css
@layer base {
  * {
    @apply outline-ring/50;
  }
}
```

**Detecção precoce:** Testar navegação por Tab em formulários.

**Impacto PWA:** Acessibilidade — afeta usuários com deficiência visual.

**Fase recomendada:** Fase 2 (Componentes de UI).

---

### 11. `dangerouslySetInnerHTML` em componentes de transferência

**O que acontece:** 6 componentes de transferência usam `dangerouslySetInnerHTML` para injetar `<style>` tags dinâmicas (PastoSelector, TransferApprovals, PastoCard, QuantityInput, AllocationModal, ApprovalsPage). Ao migrar para shadcn, esses estilos inline podem conflitar ou ser perdidos.

**Por que acontece:** CSS inline injetado via JS não passa pelo pipeline do Tailwind e pode ser sobrescrito pelo Preflight ou pelo cascade order do v4.

**Consequências:** Estilos de componentes de transferência somem ou ficam errados, mas a lógica offline continua funcionando.

**Prevenção:** Migrar esses estilos para classes Tailwind ou CSS modules. NÃO remover `dangerouslySetInnerHTML` sem substituir os estilos. Testar cada componente de transferência individualmente.

**Detecção precoce:** Verificar visualmente PastoSelector, QuantityInput e AllocationModal após migração.

**Impacto PWA:** Funcionalidade visual quebrada em fluxo de transferências — core do app.

**Fase recomendada:** Fase 3 (Componentes de transferência) — componente por componente.

---

### 12. CSS inline em componentes não é substituído automaticamente

**O que acontece:** O CONCERNS.md documenta que "nearly all components use inline `style={{...}}` objects". O shadcn/ui espera classes CSS, não styles inline. Substituir um `<Card style={{padding: '20px'}}>` por `<Card className="p-5">` requer refatoração manual de CADA componente.

**Por que acontece:** shadcn é baseado em Tailwind — ele funciona com classes, não com objetos de estilo.

**Consequências:** Componentes ficam visivelmente quebrados se os estilos inline forem removidos sem adicionar classes equivalentes.

**Prevenção:** Migrar componente por componente, verificando que cada `style={{...}}` é substituído por classes Tailwind equivalentes. Usar o plugin `prettier-plugin-tailwindcss` para manter classes organizadas.

**Detecção precoce:** Contar quantos `style={{` existem no codebase e estimar esforço.

**Impacto PWA:** Alto — afeta todos os componentes, mas não a lógica offline.

**Fase recomendada:** Fase 2-4 (migração incremental por página).

---

### 13. Variant stacking order invertida

**O que acontece:** No v3, variantes empilhadas eram aplicadas da direita para a esquerda. No v4, são aplicadas da esquerda para a direita. Classes como `hover:dark:bg-primary` funcionam differently.

**Por que acontece:** Mudança de consistência com sintaxe CSS.

**Consequências:** Estados hover/focus em dark mode podem não funcionar como esperado.

**Prevenção:** Verificar todas as variantes empilhadas no código e testar em ambos os temas.

**Detecção precoce:** Testar hover em dark mode em Sidebar e BottomNav.

**Impacto PWA:** Baixo — afeta microinterações.

**Fase recomendada:** Fase 2 (Componentes de UI).

---

### 14. `hover` variant não funciona em touch devices

**O que acontece:** No v4, `hover` só aplica quando o dispositivo suporta hover (`@media (hover: hover)`). Em mobile, estados hover simplesmente não existem mais.

**Por que acontece:** Comportamento correto do v4 — touch devices não têm hover.

**Consequências:** Cards que tinham efeito hover no mobile (que já era suprimido no CSS atual via `@media (max-width: 1024px)`) agora são tratados pelo Tailwind naturalmente. Mas se alguém dependia de hover para efeitos visuais, eles desaparecem.

**Prevenção:** Usar `active` states para feedback em mobile. Já existe `button:active` no CSS atual.

**Detecção precoce:** Testar em dispositivo real ou DevTools mobile.

**Impacto PWA:** Baixo — o CSS atual já suprime hover em mobile.

**Fase recomendada:** Fase 2 (Componentes de UI).

---

### 15. `@source` paths são relativos ao CSS, não ao projeto

**O que acontece:** Se o `globals.css` está em `src/index.css` e se adiciona `@source "../components/**/*.tsx"`, o caminho é relativo a `src/`, não à raiz do projeto. Paths errados geram CSS vazio sem erro.

**Por que acontece:** Mudança de comportamento do v4 — o `content` do v3 era relativo ao projeto.

**Consequências:** Build funciona, mas utility classes não são geradas. Componentes aparecem sem estilo.

**Prevenção:** Verificar que `@source` aponta para o diretório correto. Se `globals.css` está em `src/`, usar `@source "./components/**/*.tsx"`.

**Detecção precoce:** Rodar build e verificar tamanho do CSS gerado. Se for muito pequeno, algo está errado.

**Impacto PWA:** Bloqueante — app fica sem estilo.

**Fase recomendada:** Fase 1 (Configuração base).

---

## Armadilhas Moderadas

### 16. `tailwindcss-animate` deprecado → `tw-animate-css`

**O que acontece:** shadcn/ui v2.3+ usa `tw-animate-css` em vez de `tailwindcss-animate`. Se o projeto já usa o antigo, classes como `animate-in` param de funcionar.

**Prevenção:** Instalar `tw-animate-css` e remover `tailwindcss-animate`.

**Fase recomendada:** Fase 1 (Configuração base).

---

### 17. React 19 compatibilidade com dependências shadcn

**O que acontece:** Algumas dependências shadcn (especialmente Radix UI) podem ter issues com React 19. O shadcn/ui 2.3+ resolve isso para a maioria dos casos, mas components.json precisa apontar para a versão correta.

**Prevenção:** Usar `npx shadcn@latest init` que detecta a versão do React automaticamente.

**Fase recomendada:** Fase 1 (Configuração base).

---

### 18. `forwardRef` deprecated no React 19

**O que acontece:** shadcn/ui v2.3+ já migrou de `forwardRef` para `React.ComponentProps`, mas se houver componentes customizados usando `forwardRef`, eles precisam de atualização.

**Prevenção:** Usar o codemod `remove-forward-ref` do shadcn ou atualizar manualmente.

**Fase recomendada:** Fase 2 (Componentes de UI).

---

### 19. OKLCH vs HSL — mistura causa cores inconsistentes

**O que acontece:** O shadcn/ui v4 usa OKLCH para cores. Se o projeto tem variáveis HSL, misturar os dois formatos causa transições e hovers com cores "estranhas" porque os espaços de cor interpolam differently.

**Prevenção:** Converter TODA a paleta para OKLCH de uma vez. Não misturar formatos.

**Fase recomendada:** Fase 1 (Configuração base).

---

### 20. `@apply` em arquivos externos não funciona no v4

**O que acontece:** No v4, `@apply` só funciona no arquivo CSS principal (onde `@import "tailwindcss"` está). CSS modules, Svelte blocks, e outros arquivos bundlados separadamente não têm acesso a utility classes via `@apply`.

**Por que acontece:** Mudança de escopo do v4 — themes e utilities são scoped ao CSS entry point.

**Consequências:** Se o projeto usa `@apply` em CSS modules, essas regras param de funcionar.

**Prevenção:** Usar `@reference` para referenciar o CSS principal em arquivos externos, ou mover `@apply` para o arquivo principal.

**Detecção precoce:** Buscar por `@apply` em arquivos fora de `src/index.css`.

**Impacto PWA:** Baixo — o projeto atual não usa CSS modules.

**Fase recomendada:** Fase 2 (Componentes de UI).

---

## Armadilhas Menores

### 21. Border color default afeta tabelas

**O que acontece:** Tabelas do Dashboard e DistributionHistory usam bordas que dependem do default `gray-200`. Com `currentColor`, bordas ficam com cor de texto.

**Prevenção:** Adicionar `border-border` explicitamente nas tabelas ou definir cor de borda padrão.

**Fase recomendada:** Fase 2 (Componentes de UI).

---

### 22. Container config removida no v4

**O que acontece:** A configuração `container: { center: true, padding: '2rem' }` do v3 não existe mais no v4. Se o projeto usava, precisa migrar para utility classes.

**Prevenção:** Usar `mx-auto max-w-7xl px-4` em vez de `container`.

**Fase recomendada:** Fase 2 (Componentes de UI).

---

### 23. `important` modifier muda de posição

**O que acontece:** No v3, `!` ia antes do nome (`!text-red-500`). No v4, vai no final (`text-red-500!`).

**Prevenção:** Buscar e substituir todas as ocorrências de `!` antes do nome de utility.

**Fase recomendada:** Fase 1 (Configuração base).

---

### 24. Leaflet tile cache pode servir tiles obsoletos

**O que acontece:** O Workbox configura `CacheFirst` para tiles do OpenStreetMap com 30 dias de expiração. Se o app migra e os tiles precisam de invalidação, usuários offline veem tiles antigos.

**Prevenção:** Adicionar versão ao cache name do Leaflet tiles (ex: `leaflet-tiles-cache-v2`) para forçar invalidação no deploy.

**Fase recomendada:** Fora do escopo da refatoração visual, mas considerar para futuros deploys.

---

## Mapa de Impacto por Fase

| Fase | Armadilhas Críticas | Armadilhas Moderadas | Risco |
|------|---------------------|----------------------|-------|
| **Fase 1: Setup** | #1, #2, #3, #4, #15, #16, #17, #19, #23 | #10, #20 | **ALTO** — erro aqui bloqueia tudo |
| **Fase 2: UI Base** | #5, #6, #8, #9, #11, #12, #13, #14 | #18, #21, #22 | **MÉDIO** — visual quebra, funcionalidade ok |
| **Fase 3: Transferências** | #11 | — | **ALTO** — fluxo core afetado |
| **Fase 4: Páginas** | #12 | — | **MÉDIO** — trabalho manual intensivo |
| **Fase 5: Limpeza** | — | #7, #24 | **BAIXO** — otimizações |

---

## Checklist de Validação

Antes de avançar de cada fase, verificar:

### Fase 1 (Setup)
- [ ] `npm run build` completa sem erros
- [ ] `npm run dev` inicia sem loop infinito
- [ ] Dark mode toggle funciona em todos os componentes shadcn
- [ ] `@theme` (não `@theme inline`) usado para variáveis de tema
- [ ] `@custom-variant dark` configurado com `data-theme`
- [ ] `@source` aponta para diretório correto
- [ ] PostCSS usa `@tailwindcss/postcss`, não `tailwindcss`
- [ ] `autoprefixer` removido

### Fase 2 (UI Base)
- [ ] Leaflet mapa renderiza corretamente
- [ ] Bordas de cards e inputs usam cor correta
- [ ] Sombras estão proporcionais
- [ ] Focus ring tem espessura adequada
- [ ] Hover funciona em desktop, não em mobile
- [ ] Sidebar e BottomNav respondem a hover/active corretamente
- [ ] Tema claro/escuro muda visualmente em TODOS os componentes

### Fase 3 (Transferências)
- [ ] PastoSelector renderiza com estilos corretos
- [ ] QuantityInput funciona visualmente
- [ ] AllocationModal aparece corretamente
- [ ] TransferWizard multi-step funciona
- [ ] Offline mode funciona (criar transferência offline)
- [ ] Sincronização não é afetada

### Fase 4 (Páginas)
- [ ] Dashboard renderiza com métricas
- [ ] DistributionHistory renderiza tabela
- [ ] FieldMode renderiza formulário
- [ ] Pastures renderiza mapa + lista
- [ ] Herd renderiza cards de lotes
- [ ] Todas as páginas respondem a tema

### Geral
- [ ] PWA instalável (manifest funciona)
- [ ] Service Worker registra sem erros
- [ ] Offline: app carrega e funciona sem rede
- [ ] Sync: dados pendentes sincronizam ao voltar online
- [ ] Responsividade: BottomNav aparece em mobile
- [ ] Acessibilidade: navegação por Tab funciona

---

## Fontes

- Documentação oficial Tailwind CSS v4: https://tailwindcss.com/docs/upgrade-guide
- shadcn/ui + Tailwind v4: https://ui.shadcn.com/docs/tailwind-v4
- shadcn/ui migration guide: https://github.com/shadcn-ui/ui/discussions/9562
- Troubleshooting shadcn/ui: https://eastondev.com/blog/en/posts/dev/20260402-shadcn-ui-troubleshooting/
- Tailwind v4 migration what actually broke: https://blog.7onic.design/tailwind-v4-migration-what-actually-changed/
- Service Worker infinite compile loop: https://github.com/tailwindlabs/tailwindcss/discussions/16776
- Leaflet CSS conflicts: https://bnolan.org/2022/02/14/css-breaking-leaflet-map-rendering/
- PWA cache behavior: https://iinteractive.com/resources/blog/taming-pwa-cache-behavior
- shadcn/ui 2.3.0 + Tailwind v4: https://crea.mba/en/blog/shadcn-2-3-0-tailwind-v4-support
