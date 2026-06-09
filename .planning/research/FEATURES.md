# Paisagem de Funcionalidades — Componentes shadcn/ui

**Domínio:** Refatoração visual de PWA offline-first para shadcn/ui
**Pesquisado:** 2026-06-09
**Confiança:** ALTA (catálogo oficial verificado via GitHub source)

## Resumo

O SAL Distribuição é uma PWA de gestão pecuária com 16 páginas, ~30 componentes customizados e 3146 linhas de CSS. A refatoração para shadcn/ui visa substituir o CSS manual por componentes acessíveis e padronizados, sem alterar funcionalidade.

---

## 1. Componentes Stock shadcn/ui (Uso Direto, Sem Customização)

Estes componentes existem no shadcn/ui e podem ser instalados via CLI e usados quase diretamente. Complexidade: **Baixa**.

### 1.1 Primitivos de Formulário

| Componente shadcn | Substitui no Projeto | Onde Usado | Notas |
|---|---|---|---|
| `Button` | `btn-primary`, `btn-secondary`, classes CSS de botão | Todo o app — Login, Dashboard, Pastures, Herd, Users, TransferWizard | Usar variantes: `default`, `secondary`, `destructive`, `outline`, `ghost` |
| `Input` | `input-field` class | Login, Dashboard (settings), Pastures (edição), Herd, Users, Supplements | Inclui suporte a `type`, `placeholder`, `disabled` |
| `Label` | `<label>` inline com estilos manuais | Todo formulário — Login, Dashboard, Pastures, Users | Substitui os `<label>` com `text-overline` |
| `Select` | `<select>` nativo com classe `input-field` | Pastures (filtro retiro, retiro vinculado), Herd (suplemento), Users (cargo), TransferWizard | shadcn Select é Radix-based, acessível por padrão |
| `Checkbox` | `<input type="checkbox">` manual | Pastures (seleção em lote) | shadcn Checkbox tem melhor acessibilidade |
| `Switch` | `theme-switch` custom class | Sidebar (toggle tema) | shadcn Switch já inclui animação e ARIA |
| `Textarea` | Não usado atualmente | — | Disponível se necessário para FieldMode (notes) |
| `RadioGroup` | Não usado explicitamente | — | Útil para TransferWizard (tipo total/parcial) |

### 1.2 Navegação & Layout

| Componente shadcn | Substitui no Projeto | Onde Usado | Notas |
|---|---|---|---|
| `Tabs` | Não implementado explicitamente | — | Útil para Pastures (mapa/lista), Users (equipe/convites) |
| `Separator` | Bordas `border-top` manuais | Sidebar footer, card headers | Substitui `<div style={{ borderTop: '1px solid...' }}>` |
| `ScrollArea` | `custom-scrollbar` class | TransferWizard, modais | shadcn usa Radix ScrollArea, mais acessível |
| `Badge` | `badge`, `badge-success`, badges inline no Sidebar/BottomNav | Dashboard (status), Sidebar (notificações), BottomNav (badges) | Variantes: `default`, `secondary`, `destructive`, `outline` |
| `Card` | `.card` class genérica | Dashboard (stats, actions), Pastures (lista), Users (tabela), Herd, Supplements | Inclui `CardHeader`, `CardContent`, `CardFooter` |
| `Skeleton` | `skeleton` class, loading states inline | Dashboard (loading), Herd (loading) | Substitui `<div className="skeleton" style={{ height: '150px' }} />` |

### 1.3 Feedback & Status

| Componente shadcn | Substitui no Projeto | Onde Usado | Notas |
|---|---|---|---|
| `Toast` (Sonner) | `Toast.tsx` custom + `useToast` hook | Todo o app — notificações de sucesso/erro | shadcn usa Sonner como provider. O hook `useToast` atual pode ser adaptado |
| `Alert` | Erros inline, estados vazios | Login (error msg), Users (error), Herd (error) | Pode substituir `<p style={{ color: '#e74c3c' }}>` |
| `Progress` | Não usado atualmente | — | Útil para sync status, upload de KML |
| `Spinner` | `RefreshCw` com `className="spin"` | Sidebar (sync), BottomNav (syncing), Users (loading) | Componente nativo do shadcn (novo, out/2025) |

### 1.4 Dados & Tabelas

| Componente shadcn | Substitui no Projeto | Onde Usado | Notas |
|---|---|---|---|
| `Table` | `<table className="responsive-table">` | Users (tabela de equipe), History pages | Inclui `TableHeader`, `TableBody`, `TableRow`, `TableCell` |
| `DataTable` | Não usado (seria útil) | — | shadcn DataTable é wrapper do TanStack Table. Útil para DistributionHistory, TransferHistory |

### 1.5 Overlay & Modais

| Componente shadcn | Substitui no Projeto | Onde Usado | Notas |
|---|---|---|---|
| `Dialog` | `.modal-overlay` + `.modal-box` manual | Dashboard (settings, report), Pastures (edição), Herd (edição), Users (manage) | shadcn Dialog usa Radix — acessível, trap de foco, ESC para fechar |
| `AlertDialog` | `confirm()` nativo do browser | Pastures (delete), Users (remove member), Herd (delete) | Melhor UX que `window.confirm()` — modal acessível |
| `Sheet` | Não usado explicitamente | — | Útil para sidebar mobile (alternativa ao Drawer) |
| `Drawer` | Não usado explicitamente | — | Mobile-friendly overlay, bom para FieldMode |
| `Popover` | Não usado explicitamente | — | Útil para filtros, date pickers |

### 1.6 Utilitários

| Componente shadcn | Substitui no Projeto | Onde Usado | Notas |
|---|---|---|---|
| `Tooltip` | `title` attributes manuais | Botões de ação, Sidebar collapsed | shadcn Tooltip é Radix-based, acessível |
| `Kbd` | Não usado | — | Útil para atalhos de teclado em FieldMode |
| `Empty` | Estados vazios inline | Pastures (empty), Users (empty) | Componente novo do shadcn (out/2025) |

---

## 2. Componentes que Precisam de Customização para Esta PWA

Estes componentes shadcn existem mas precisam de adaptação significativa para atender necessidades específicas do SAL Distribuição. Complexidade: **Média a Alta**.

### 2.1 Sidebar (shadcn `Sidebar`)

**Substitui:** `Sidebar.tsx` (417 linhas) + CSS `sidebar-*`

**O que o shadcn oferece:**
- Componente `Sidebar` com `SidebarHeader`, `SidebarContent`, `SidebarFooter`, `SidebarGroup`, `SidebarMenu`, `SidebarMenuItem`, `SidebarMenuButton`
- Suporte a colapso (`collapsible="icon"`)
- Variante `inset` para layout com header

**O que precisa de customização:**
- Menu items com roles (filtragem por permissão) — lógica existente mantém
- Badge de notificações no item "Aprovações" — precisa de badge custom no `SidebarMenuButton`
- Toggle de tema (Switch) no footer — integrar shadcn Switch
- Status de sincronização (SyncStatus) — componente existente mantido dentro do Sidebar
- Botão de logout — adaptar para variant `ghost` ou `destructive`
- User info no footer — layout custom com Avatar + nome + role

**Estrutura proposta:**
```tsx
<Sidebar collapsible="icon">
  <SidebarHeader>
    <Logo />
    <SidebarTrigger /> {/* toggle collapse */}
  </SidebarHeader>
  <SidebarContent>
    <SidebarGroup>
      <SidebarMenu>
        {menuItems.map(item => (
          <SidebarMenuItem key={item.to}>
            <SidebarMenuButton asChild isActive={isActive}>
              <NavLink to={item.to}>
                <item.icon />
                <span>{item.label}</span>
                {item.badge && <Badge>{item.badge}</Badge>}
              </NavLink>
            </SidebarMenuButton>
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
    </SidebarGroup>
    <SyncStatus />
  </SidebarContent>
  <SidebarFooter>
    <Switch checked={theme === 'dark'} onCheckedChange={toggleTheme} />
    <UserMenu profile={profile} onLogout={handleLogout} />
  </SidebarFooter>
</Sidebar>
```

### 2.2 BottomNav (Navegação Mobile)

**Substitui:** `BottomNav.tsx` (196 linhas) + CSS `bottom-nav`

**O que o shadcn NÃO oferece:**
- Componente de navegação inferior fixo (não existe no catálogo)

**Abordagem:**
- Criar componente custom `BottomNav` usando primitivos shadcn:
  - `Button` (variant `ghost`) para cada item de navegação
  - `Badge` para contadores pendentes
  - `Tooltip` para labels em telas pequenas
- Usar Tailwind CSS para layout fixo no bottom
- Manter lógica existente (roles, badges, sync status)

### 2.3 Toast/Notificações

**Substitui:** `Toast.tsx` (48 linhas) + `useToast.tsx` hook

**O que o shadcn oferece:**
- `Sonner` — componente de toast built-in (usa biblioteca Sonner)
- `Toast` — variante mais simples com Radix Toast

**O que precisa de customização:**
- O hook `useToast` existente tem API diferente do shadcn
- Precisa adaptar: `showToast(message, type)` → `toast.success(message)` / `toast.error(message)`
- Provider `Toaster` precisa ser adicionado ao root (`main.tsx` ou `App.tsx`)
- Estilo visual dos toasts precisa seguir o tema do app (verde primário, marrom accent)

### 2.4 Dialog/Modal

**Substitui:** `.modal-overlay` + `.modal-box` (usado em 6+ páginas)

**O que o shadcn oferece:**
- `Dialog` com `DialogContent`, `DialogHeader`, `DialogTitle`, `DialogDescription`, `DialogFooter`
- Acessibilidade built-in (focus trap, ESC, aria)

**O que precisa de customização:**
- Tamanhos variados (settings: `max-width: 480px`, report: `max-width: 900px`)
- Conteúdo complexo dentro dos modais (formulários, listas, tabelas)
- Alguns modais usam `onClick` no overlay para fechar — manter comportamento
- TransferWizard usa模态 como container de etapas — pode usar `Dialog` ou manter como página

### 2.5 Formulários Complexos

**Substitui:** Formulários inline em Herd, Pastures, Users, FieldMode

**O que o shadcn oferece:**
- `Form` (wrapper do React Hook Form + Zod)
- `FormField`, `FormItem`, `FormLabel`, `FormControl`, `FormMessage`

**Decisão:**
- **NÃO instalar `Form` do shadcn** — o projeto não usa React Hook Form nem Zod
- Usar primitivos soltos: `Input`, `Label`, `Select`, `Button`
- Validação existente em `utils/validation.ts` continua funcionando
- Evitar dependência desnecessária de React Hook Form

---

## 3. Anti-Features (NÃO Construir)

Funcionalidades que o shadcn não fornece e que **não devem ser forçadas** a entrar no escopo da refatoração visual.

### 3.1 Componentes Não Relevantes

| Anti-Feature | Por que Evitar | O que Fazer em Vez |
|---|---|---|
| `Calendar` / `DatePicker` | App não tem seleção de datas complexas | FieldMode usa inputs `<input type="date">` nativos — manter |
| `Carousel` | Nenhum carrossel no app atual | Não adicionar |
| `Chart` | Dashboard não tem gráficos (apenas métricas numéricas) | Se necessário no futuro, usar recharts + shadcn Chart wrapper |
| `Combobox` | Busca existente usa `<input type="search">` + filtro manual | Manter abordagem atual, é suficiente |
| `Command` | App não tem paleta de comandos (Cmd+K) | Não adicionar — PWA mobile não se beneficia |
| `Context Menu` | Nenhum menu de contexto (botão direito) no app | Não adicionar |
| `Menubar` | App não tem barra de menus tipo desktop | Não adicionar |
| `NavigationMenu` | Navegação já é Sidebar + BottomNav | Não substituir por NavigationMenu |
| `Pagination` | Listas são carregadas de uma vez (offline-first) | Não adicionar — quebra modelo offline |
| `Resizable` | App não tem painéis redimensionáveis | Não adicionar |
| `InputOTP` | App não usa OTP/2FA via código | Não adicionar |
| `HoverCard` | App é mobile-first, hover não existe em touch | Não adicionar |

### 3.2 Funcionalidades Fora de Escopo

| Anti-Feature | Por que Evitar | Status |
|---|---|---|
| React Hook Form + Zod | Projeto tem validação custom em `utils/validation.ts` | Manter validação existente |
| State management (Redux/Zustand) | App usa React hooks + Context API | Manter arquitetura atual |
| i18n/internacionalização | App é PT-BR only | Não adicionar |
| Animações complexas (Framer Motion) | PWA deve ser leve, offline-first | Usar apenas CSS transitions existentes |
| Server Components / RSC | App é SPA client-only com Vite | Não aplicável |
| New York style (shadcn dark) | App já tem tema claro/escuro custom | Adaptar tokens shadcn ao tema existente |

---

## 4. Mapeamento: Componentes Existentes → shadcn

### 4.1 Componentes Raiz (src/components/)

| Componente Atual | Substituição shadcn | Complexidade | Dependências |
|---|---|---|---|
| `Sidebar.tsx` | `Sidebar` (shadcn) + customização | Alta | Badge, Switch, NavLink, SyncStatus |
| `BottomNav.tsx` | Custom `BottomNav` com primitivos shadcn | Média | Button (ghost), Badge |
| `Toast.tsx` + `useToast.tsx` | `Sonner` (shadcn) + hook adaptado | Média | Toaster provider |
| `ThemeToggle.tsx` | `Switch` (shadcn) | Baixa | useTheme hook |
| `SyncStatus.tsx` | Custom com Spinner + Badge | Baixa | shadcn Spinner, Badge |
| `ErrorBoundary.tsx` | Manter (não é UI component) | Nenhuma | — |
| `OfflineFallback.tsx` | Custom com Alert + Button | Baixa | shadcn Alert, Button |
| `PWAUpdateToast.tsx` | Adaptar para Sonner toast | Baixa | Sonner |
| `Logo.tsx` | Manter (asset SVG) | Nenhuma | — |
| `DeliverySchedule.tsx` | Custom com Card, Table, Button | Média | shadcn Card, Table |
| `PastureMap.tsx` | Manter (Leaflet integration) | Nenhuma | leaflet |

### 4.2 Transferências (src/components/transfers/)

| Componente Atual | Substituição shadcn | Complexidade | Dependências |
|---|---|---|---|
| `TransferWizard.tsx` | Custom com Card, Button, Steps | Alta | Card, Button, Badge |
| `OriginStep.tsx` | Custom com Card, RadioGroup | Média | shadcn Card, RadioGroup |
| `DestinationStep.tsx` | Custom com Card, Input, Select | Média | shadcn Card, Input, Select |
| `ReviewStep.tsx` | Custom com Card, Table | Média | shadcn Card, Table |
| `TransferResult.tsx` | Custom com Alert, Button | Baixa | shadcn Alert, Button |
| `TransferApprovals.tsx` | Custom com Card, Badge, Button | Média | shadcn Card, Badge |
| `AllocationModal.tsx` | `Dialog` (shadcn) + form | Média | shadcn Dialog, Input, Button |
| `PendingSyncModal.tsx` | `Dialog` (shadcn) + lista | Média | shadcn Dialog, Badge |
| `PastoSelector.tsx` | Custom com Popover + Command | Média | shadcn Popover, Command (ou Input + filtro) |
| `PastoCard.tsx` | `Card` (shadcn) | Baixa | shadcn Card |
| `QuantityInput.tsx` | `Input` (shadcn) + validação | Baixa | shadcn Input |
| `RetiroSelector.tsx` | `Select` (shadcn) | Baixa | shadcn Select |
| `DestinationRow.tsx` | Custom com Input, Button | Baixa | shadcn Input, Button |
| `PastoListSkeleton.tsx` | `Skeleton` (shadcn) | Baixa | shadcn Skeleton |
| `OfflineIndicator.tsx` | Custom com Badge + Icon | Baixa | shadcn Badge |
| `SyncStatusIndicator.tsx` | Custom com Spinner + Badge | Baixa | shadcn Spinner |
| `TransferSummary.tsx` | Custom com Card | Baixa | shadcn Card |

### 4.3 Páginas (src/pages/)

| Página | Componentes shadcn Necessários | Complexidade |
|---|---|---|
| `Login.tsx` | Card, Input, Label, Button | Baixa |
| `Signup.tsx` | Card, Input, Label, Button | Baixa |
| `Dashboard.tsx` | Card, Button, Badge, Dialog, Alert, Skeleton | Média |
| `Pastures.tsx` | Card, Input, Select, Button, Dialog, AlertDialog, Checkbox, Badge | Alta |
| `PastureCadastroPage.tsx` | Card, Input, Select, Button | Média |
| `PastureImportacaoPage.tsx` | Card, Button, Alert, Progress | Média |
| `PastureRetirosPage.tsx` | Card, Table, Button | Média |
| `PasturesLayout.tsx` | Tabs (alternativa ao layout atual) | Baixa |
| `Herd.tsx` | Card, Input, Select, Button, Dialog, AlertDialog, Badge, Table | Alta |
| `FieldMode.tsx` | Card, Button, Input, Select, Badge, Alert | Alta |
| `TransferPage.tsx` | Card, Button, Badge | Média |
| `TransferHistory.tsx` | Table, Card, Badge, Button | Média |
| `DistributionHistory.tsx` | Table, Card, Badge, Button | Média |
| `ApprovalsPage.tsx` | Card, Button, Badge, Dialog | Média |
| `Supplements.tsx` | Card, Input, Button, AlertDialog | Média |
| `Users.tsx` | Table, Card, Input, Select, Button, Badge, Avatar, AlertDialog | Alta |

---

## 5. Dependências Entre Componentes

```
ThemeToggle → useTheme (Context)
Toast → useToast (Context) → Sonner provider
Sidebar → NavLink, Badge, Switch, SyncStatus, Logo, useTheme
BottomNav → NavLink, Badge, useTheme
Dialog → pode ser usado por: Dashboard, Pastures, Herd, Users, TransferApprovals
AlertDialog → pode ser usado por: Pastures (delete), Herd (delete), Users (remove)
Table → pode ser usado por: Users, TransferHistory, DistributionHistory
Card → pode ser usado por: Todas as páginas
Skeleton → pode ser usado por: Dashboard, Herd, Pastures (loading states)
Badge → pode ser usado por: Sidebar, BottomNav, Dashboard, TransferApprovals
Select → pode ser usado por: Pastures, Herd, Users, TransferWizard
Input → pode ser usado por: Login, Dashboard, Pastures, Herd, Users, Supplements
Button → pode ser usado por: Todas as páginas
Spinner → pode ser usado por: SyncStatus, loading states globais
```

---

## 6. Recomendação MVP — Ordem de Instalação

### Fase 1: Fundação (Primitivos Core)
1. `button` — usado em todo lugar
2. `input` — usado em todo formulário
3. `label` — usado em todo formulário
4. `card` — container de todas as páginas
5. `badge` — status, contadores, notificações
6. `separator` — divisores visuais
7. `skeleton` — loading states

### Fase 2: Formulários & Dados
8. `select` — dropdowns (retiro, cargo, suplemento)
9. `checkbox` — seleção em lote (pastures)
10. `switch` — toggle tema
11. `table` — Users, histories
12. `scroll-area` — listas longas, modais

### Fase 3: Overlays & Feedback
13. `dialog` — modais (settings, edição, relatório)
14. `alert-dialog` — confirmações de delete
15. `sonner` (toast) — notificações globais
16. `spinner` — loading indicator
17. `alert` — erros, estados vazios
18. `tooltip` — botões com title

### Fase 4: Componentes Customizados
19. `sidebar` (shadcn) — adaptar Sidebar existente
20. Custom `BottomNav` — com primitivos shadcn
21. Custom `SyncStatus` — com Spinner + Badge
22. Custom `TransferWizard` — com Card + steps

---

## 7. Tokens de Tema (Mapeamento para CSS Variables shadcn)

O shadcn usa CSS variables (`--background`, `--foreground`, `--primary`, etc.). Mapeamento:

| Token shadcn | Token Atual | Valor Claro | Valor Escuro |
|---|---|---|---|
| `--background` | `--main-bg` | `#f4f6f3` | `#1a2620` |
| `--foreground` | `--text-primary` | `#283b2f` | `#ffffff` |
| `--card` | `--card-bg` | `#ffffff` | `#243028` |
| `--card-foreground` | `--text-primary` | `#283b2f` | `#ffffff` |
| `--primary` | `--primary-neon` | `#76ab3d` | `#76ab3d` |
| `--primary-foreground` | — | `#ffffff` | `#ffffff` |
| `--secondary` | `--accent-brown` | `#b38053` | `#b38053` |
| `--secondary-foreground` | — | `#ffffff` | `#ffffff` |
| `--muted` | `--bg-beige-light` | `#fdfbf7` | `#1e2a22` |
| `--muted-foreground` | `--text-secondary` | `#5e7b68` | `#c5d4ca` |
| `--destructive` | `--error` | `#c62828` | `#ff4d4f` |
| `--border` | `--glass-border` | `rgba(40,59,47,0.08)` | `rgba(118,171,61,0.15)` |
| `--ring` | `--primary-neon` | `#76ab3d` | `#76ab3d` |
| `--radius` | `--radius-md` | `12px` | `12px` |

---

## 8. Anti-Patterns a Evitar

| Anti-Pattern | Por que É Ruim | O que Fazer |
|---|---|---|
| Manter CSS customizado junto com shadcn | Conflitos de especificidade, manutenção dupla | Remover todo o CSS do `index.css` e `App.css` gradualmente |
| Usar `style={{}}` inline | Shadcn funciona com Tailwind classes | Migrar inline styles → classes Tailwind |
| Pular etapa de validação visual | Regressões visuais passam despercebidas | Testar cada página após substituição |
| Instalar `Form` do shadcn | Adiciona React Hook Form + Zod desnecessariamente | Usar primitivos soltos (`Input`, `Label`, `Select`) |
| Substituir toda a navegação por um componente shadcn | BottomNav não existe no shadcn | Criar custom com primitivos |

---

## Fontes

- Catálogo oficial: `github.com/shadcn-ui/ui/blob/main/apps/v4/lib/components.ts` (HIGH)
- Documentação: `ui.shadcn.com/docs/components` (HIGH)
- Release notes: `releases.sh/shadcn/shadcn-ui` — novos componentes: Spinner, Kbd, Button Group, Input Group, Field, Item, Empty (out/2025) (HIGH)
- Análise do codebase: `src/components/`, `src/pages/`, `src/index.css` (HIGH)
