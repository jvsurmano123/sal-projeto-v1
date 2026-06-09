# Arquitetura: Organização por Feature com shadcn/ui

**Data da Pesquisa:** 2026-06-09
**Modo:** Brownfield — migração de estrutura flat para feature-based
**Confiança:** ALTA (padrões bem documentados, ecosystem maduro)

---

## Resumo Executivo

O SAL Distribuição já possui uma组织 semi-por-feature em `src/components/transfers/` (15 arquivos), mas a maioria das features está espalhada entre `src/pages/`, `src/hooks/`, `src/services/` e componentes soltos na raiz de `src/components/`. A recomendação é adotar uma estrutura **feature-first com camadas**, inspirada no Feature-Sliced Design (FSD), adaptada para um projeto brownfield com React 19 + shadcn/ui + Tailwind v4.

A mudança principal é: **cada feature (transfers, pastures, dashboard, etc.) vira uma pasta autocontida** com seus próprios componentes, hooks, services, tipos e um `index.ts` como API pública. Componentes shadcn/ui ficam em `src/components/ui/` como primitivos compartilhados.

---

## Estrutura Recomendada

### Mapa de Camadas

```
src/
├── app/                          # Configuração global (providers, rotas, layout)
│   ├── providers/                 # ThemeProvider, ToastProvider
│   ├── layouts/                   # Layout component (sidebar + bottomnav)
│   ├── routes.tsx                 # Configuração de rotas
│   └── bootstrap.tsx              # Inicialização (main.tsx)
│
├── pages/                        # Composição de rotas (thin — só monta features)
│   ├── DashboardPage.tsx          # Monta widgets/dashboard
│   ├── PasturesPage.tsx           # Monta features/pastures
│   ├── TransferPage.tsx           # Monta features/transfers
│   ├── HerdPage.tsx               # Monta features/herd
│   ├── FieldModePage.tsx          # Monta features/field
│   ├── AuthPage.tsx               # Monta features/auth
│   └── ...
│
├── features/                     # Capacidades de negócio (cada uma autocontida)
│   ├── auth/                      # Login, Signup, sessão
│   ├── dashboard/                 # KPIs, métricas, gráficos
│   ├── pastures/                  # Gestão de pastos, mapa, bloqueio
│   ├── herd/                      # Gestão de rebanho/lotes
│   ├── transfers/                 # Transferência de lotes (wizard + histórico)
│   ├── field/                     # Modo campo (distribuição offline)
│   ├── supplements/               # Gestão de suplementos
│   ├── users/                     # Gestão de equipe (admin)
│   └── approvals/                 # Aprovações de transferências
│
├── entities/                     # Modelos de domínio (tipos, invariantes)
│   ├── farm/
│   ├── profile/
│   ├── pasture/
│   ├── lot/
│   ├── supplement/
│   ├── transfer/
│   └── distribution/
│
├── shared/                       # Código reutilizável sem lógica de negócio
│   ├── ui/                        # shadcn/ui components (Button, Card, Dialog...)
│   ├── hooks/                     # Hooks genéricos (useMediaQuery, usePullToRefresh)
│   ├── utils/                     # Funções puras (validation, formatting)
│   ├── lib/                       # Infraestrutura (supabase client, offlineSync)
│   └── types/                     # Tipos compartilhados (API response types)
│
├── lib/                          # Client de infraestrutura (manter como está)
│   ├── supabase.ts
│   ├── offlineSync.ts
│   ├── offlineCache.ts
│   └── theme.ts
│
└── styles/                       # Tailwind config + CSS variables globais
    └── globals.css                # Substitui index.css (3146 linhas → Tailwind)
```

### Estrutura Interna de uma Feature

Cada feature segue o mesmo padrão:

```
features/transfers/
├── index.ts                       # API pública — exporta o que outros precisam
├── ui/                            # Componentes UI da feature
│   ├── TransferWizard.tsx
│   ├── TransferPage.tsx
│   ├── TransferHistory.tsx
│   ├── steps/
│   │   ├── OriginStep.tsx
│   │   ├── DestinationStep.tsx
│   │   └── ReviewStep.tsx
│   ├── TransferSummary.tsx
│   ├── TransferResult.tsx
│   ├── AllocationModal.tsx
│   ├── PendingSyncModal.tsx
│   ├── PastoCard.tsx
│   ├── PastoSelector.tsx
│   ├── RetiroSelector.tsx
│   ├── QuantityInput.tsx
│   ├── DestinationRow.tsx
│   └── OfflineIndicator.tsx
├── model/                         # Lógica de negócio, tipos, schemas
│   ├── types.ts                   # Tipos específicos da feature
│   └── validation.ts              # Validações da feature
├── api/                           # Serviços e chamadas API
│   ├── transferService.ts
│   ├── syncService.ts
│   └── useTransferWizard.ts       # Hook de estado do wizard
├── hooks/                         # Hooks específicos da feature
│   ├── useTransferOffline.ts
│   └── useTransferSync.ts
└── __tests__/                     # Testes da feature
    ├── TransferWizard.test.tsx
    └── transferService.test.ts
```

---

## Regras de Dependência

### Direção Obrigatória

```
app → features → entities → shared
app → shared
features → shared
features → lib
```

### Regras de Importação

| Camada | Pode importar de | NÃO pode importar de | Por quê |
|--------|-----------------|---------------------|---------|
| `shared/` | Apenas `shared/` | `features/`, `entities/`, `app/` | Camada genérica, sem lógica de negócio |
| `entities/` | `shared/`, outros `entities/` (com cuidado) | `features/`, `app/` | Modelos puros, sem UI |
| `features/` | `shared/`, `entities/`, `lib/` | Outros `features/` (por padrão) | Isolamento entre features |
| `pages/` | `features/`, `entities/`, `shared/` | Nada acima (é o topo) | Composição — pode orquestrar tudo |
| `app/` | Tudo | Nada | Inicialização global |

### Regra de Ouro

> **Features NÃO importam de outras features diretamente.** Se um pedaço de código é compartilhado entre duas features, ele vai para `shared/` ou `entities/`.

---

## Como shadcn/ui se Encaixa

### Componentes UI (Primitivos)

shadcn/ui é instalado via CLI e os componentes ficam em `src/components/ui/` (ou `src/shared/ui/` na nova estrutura):

```
shared/ui/
├── button.tsx          # shadcn Button
├── card.tsx            # shadcn Card
├── dialog.tsx          # shadcn Dialog
├── input.tsx           # shadcn Input
├── select.tsx          # shadcn Select
├── table.tsx           # shadcn Table
├── toast.tsx           # shadcn Toast
├── badge.tsx           # shadcn Badge
├── tabs.tsx            # shadcn Tabs
├── dropdown-menu.tsx   # shadcn DropdownMenu
├── sheet.tsx           # shadcn Sheet (para mobile)
├── skeleton.tsx        # shadcn Skeleton
├── separator.tsx       # shadcn Separator
├── scroll-area.tsx     # shadcn ScrollArea
└── utils.ts            # cn() helper do shadcn
```

### Regra de Nomenclatura

- **shadcn/ui components**: nomes genéricos (`button.tsx`, `card.tsx`, `dialog.tsx`)
- **Componentes de feature**: nomes de negócio (`TransferWizard.tsx`, `PastoCard.tsx`)
- **Se um componente shadcn precisa de customização**: criar um wrapper em `shared/ui/` com nome genérico, ou estender inline na feature

### Exemplo de Uso

```tsx
// features/transfers/ui/TransferWizard.tsx
import { Button } from '@/shared/ui/button'
import { Card, CardContent, CardHeader } from '@/shared/ui/card'
import { Dialog } from '@/shared/ui/dialog'
import { Input } from '@/shared/ui/input'

export function TransferWizard({ profile }: { profile: Profile }) {
  // Lógica da feature...
  return (
    <Card>
      <CardHeader>Transferência de Lotes</CardHeader>
      <CardContent>
        <Input placeholder="Quantidade" />
        <Button>Próximo</Button>
      </CardContent>
    </Card>
  )
}
```

---

## Estrutura Atual vs Recomendada

### Mapeamento de Arquivos

| Arquivo Atual | Destino Recomendado | Notas |
|---------------|---------------------|-------|
| `components/transfers/*` (15 arquivos) | `features/transfers/ui/` | Já organizado, só mover |
| `components/transfers/steps/*` | `features/transfers/ui/steps/` | Manter subpasta |
| `components/pastures/PasturesSubNav.tsx` | `features/pastures/ui/` | Só 1 arquivo |
| `components/common/ValidationMessage.tsx` | `shared/ui/ValidationMessage.tsx` | Genérico |
| `components/Sidebar.tsx` | `app/layouts/Sidebar.tsx` | Layout global |
| `components/BottomNav.tsx` | `app/layouts/BottomNav.tsx` | Layout global |
| `components/Logo.tsx` | `shared/ui/Logo.tsx` | Genérico |
| `components/ErrorBoundary.tsx` | `app/providers/ErrorBoundary.tsx` | Provider global |
| `components/OfflineFallback.tsx` | `app/providers/OfflineFallback.tsx` | Provider global |
| `components/PWAUpdateToast.tsx` | `app/providers/PWAUpdateToast.tsx` | Provider global |
| `components/SyncStatus.tsx` | `shared/ui/SyncStatus.tsx` | Genérico |
| `components/ThemeToggle.tsx` | `shared/ui/ThemeToggle.tsx` | Genérico |
| `components/Toast.tsx` | `shared/ui/Toast.tsx` | Genérico |
| `components/PastureMap.tsx` | `features/pastures/ui/PastureMap.tsx` | Específico de pastures |
| `components/DeliverySchedule.tsx` | `features/field/ui/DeliverySchedule.tsx` | Específico de field |
| `pages/Dashboard.tsx` | `features/dashboard/ui/Dashboard.tsx` + `pages/DashboardPage.tsx` | Separar composição |
| `pages/Pastures.tsx` | `features/pastures/ui/Pastures.tsx` + `pages/PasturesPage.tsx` | Separar composição |
| `pages/TransferPage.tsx` | `features/transfers/ui/TransferPage.tsx` + `pages/TransferPage.tsx` | Separar composição |
| `pages/Herd.tsx` | `features/herd/ui/Herd.tsx` + `pages/HerdPage.tsx` | Separar composição |
| `pages/FieldMode.tsx` | `features/field/ui/FieldMode.tsx` + `pages/FieldModePage.tsx` | Separar composição |
| `pages/Login.tsx` | `features/auth/ui/Login.tsx` + `pages/AuthPage.tsx` | Separar composição |
| `pages/Signup.tsx` | `features/auth/ui/Signup.tsx` + `pages/AuthPage.tsx` | Separar composição |
| `pages/Supplements.tsx` | `features/supplements/ui/Supplements.tsx` + `pages/SupplementsPage.tsx` | Separar composição |
| `pages/Users.tsx` | `features/users/ui/Users.tsx` + `pages/UsersPage.tsx` | Separar composição |
| `pages/ApprovalsPage.tsx` | `features/approvals/ui/Approvals.tsx` + `pages/ApprovalsPage.tsx` | Separar composição |
| `pages/TransferHistory.tsx` | `features/transfers/ui/TransferHistory.tsx` + `pages/TransferHistoryPage.tsx` | Separar composição |
| `pages/DistributionHistory.tsx` | `features/field/ui/DistributionHistory.tsx` + `pages/DistributionHistoryPage.tsx` | Separar composição |
| `pages/PasturesLayout.tsx` | `features/pastures/ui/PasturesLayout.tsx` + `pages/PasturesLayoutPage.tsx` | Separar composição |
| `pages/PastureCadastroPage.tsx` | `features/pastures/ui/PastureCadastro.tsx` + `pages/PastureCadastroPage.tsx` | Separar composição |
| `pages/PastureRetirosPage.tsx` | `features/pastures/ui/PastureRetiros.tsx` + `pages/PastureRetirosPage.tsx` | Separar composição |
| `pages/PastureImportacaoPage.tsx` | `features/pastures/ui/PastureImportacao.tsx` + `pages/PastureImportacaoPage.tsx` | Separar composição |
| `services/pastoService.ts` | `features/pastures/api/pastoService.ts` | Service da feature |
| `services/transferService.ts` | `features/transfers/api/transferService.ts` | Service da feature |
| `services/syncService.ts` | `features/transfers/api/syncService.ts` | Service da feature |
| `hooks/useOfflineData.ts` | `shared/hooks/useOfflineData.ts` | Hook genérico |
| `hooks/useOfflineSync.ts` | `shared/hooks/useOfflineSync.ts` | Hook genérico |
| `hooks/useTransferWizard.ts` | `features/transfers/api/useTransferWizard.ts` | Hook da feature |
| `hooks/useTheme.ts` | `shared/hooks/useTheme.ts` | Hook genérico |
| `hooks/useToast.tsx` | `shared/hooks/useToast.tsx` | Hook genérico |
| `hooks/usePastoValidation.ts` | `features/pastures/hooks/usePastoValidation.ts` | Hook da feature |
| `hooks/usePullToRefresh.ts` | `shared/hooks/usePullToRefresh.ts` | Hook genérico |
| `hooks/useMediaQuery.ts` | `shared/hooks/useMediaQuery.ts` | Hook genérico |
| `hooks/useTransferOffline.ts` | `features/transfers/hooks/useTransferOffline.ts` | Hook da feature |
| `contexts/ThemeContext.tsx` | `app/providers/ThemeContext.tsx` | Provider global |
| `types/index.ts` | `entities/*/types.ts` + `shared/types/api.ts` | Dividir por domínio |
| `utils/validation.ts` | `shared/utils/validation.ts` | Genérico |
| `utils/offline.ts` | `shared/utils/offline.ts` | Genérico |
| `utils/routeCalculator.ts` | `features/field/utils/routeCalculator.ts` | Específico de field |
| `utils/pdfGenerator.ts` | `shared/utils/pdfGenerator.ts` | Genérico (relatórios) |
| `utils/excelExport.ts` | `shared/utils/excelExport.ts` | Genérico (relatórios) |
| `utils/pastureGeo.ts` | `features/pastures/utils/pastureGeo.ts` | Específico de pastures |
| `utils/feedback.ts` | `shared/utils/feedback.ts` | Genérico |
| `lib/supabase.ts` | `lib/supabase.ts` | Manter — infraestrutura |
| `lib/offlineSync.ts` | `lib/offlineSync.ts` | Manter — infraestrutura |
| `lib/offlineCache.ts` | `lib/offlineCache.ts` | Manter — infraestrutura |
| `lib/theme.ts` | `lib/theme.ts` | Manter — infraestrutura |

---

## API Pública de Features

Cada feature expõe um `index.ts` mínimo. Exemplo para `features/transfers/`:

```typescript
// features/transfers/index.ts
export { TransferWizard } from './ui/TransferWizard'
export { TransferPage } from './ui/TransferPage'
export { TransferHistory } from './ui/TransferHistory'
export { TransferResult } from './ui/TransferResult'
export { TransferSummary } from './ui/TransferSummary'

// Hooks que outras features podem precisar
export { useOfflineSync } from './hooks/useTransferSync'

// Types
export type { Transferencia, TransferenciaDestino, TransferenciaAprovacao } from './model/types'
```

### Regra de Importação

```typescript
// ✅ CORRETO — importar da feature
import { TransferWizard } from '@/features/transfers'
import type { Transferencia } from '@/features/transfers'

// ❌ ERRADO — importar direto do arquivo interno
import { TransferWizard } from '@/features/transfers/ui/TransferWizard'
```

---

## Diretórios Vazios (Criar na Migração)

| Diretório | Conteúdo Atual | Ação |
|-----------|---------------|------|
| `components/dashboard/` | Vazio | Criar `features/dashboard/` |
| `components/field/` | Vazio | Criar `features/field/` |
| `components/herd/` | Vazio | Criar `features/herd/` |
| `components/mapeamento/` | Vazio | Remover (não usado) |
| `components/ui/` | Vazio | Criar `shared/ui/` (shadcn components) |

---

## Ordem de Migração (Build Order)

### Fase 1: Infraestrutura Base
1. Instalar shadcn/ui + Tailwind CSS v4
2. Criar `src/shared/ui/` com componentes shadcn (Button, Card, Input, etc.)
3. Criar `src/shared/utils/` e mover `utils/validation.ts`, `utils/feedback.ts`
4. Criar `src/shared/hooks/` e mover hooks genéricos (`useMediaQuery`, `usePullToRefresh`, `useOfflineData`, `useOfflineSync`, `useTheme`, `useToast`)
5. Criar `src/shared/types/` com tipos de API compartilhados
6. Criar `src/app/providers/` e mover `ThemeContext.tsx`, `ErrorBoundary.tsx`, `PWAUpdateToast.tsx`, `OfflineFallback.tsx`

**Por quê primeiro:** Toda feature depende de `shared/` e `app/`. Sem isso, nada funciona.

### Fase 2: Entidades de Domínio
1. Criar `src/entities/` com tipos por domínio (`farm/`, `profile/`, `pasture/`, `lot/`, `supplement/`, `transfer/`, `distribution/`)
2. Dividir `types/index.ts` em arquivos por entidade

**Por quê:** Entidades são usadas por todas as features. Precisam existir antes.

### Fase 3: Features Simples (sem dependências cruzadas)
1. `features/auth/` — Login, Signup (simples, isolado)
2. `features/supplements/` — CRUD básico
3. `features/users/` — CRUD básico
4. `features/dashboard/` — KPIs e gráficos (usa shared/hooks)

**Por quê:** Features isoladas, sem dependências entre si. Valida o padrão.

### Fase 4: Features Complexas
1. `features/pastures/` — Mapa, bloqueio, cadastro, retiros, importação (maior complexidade)
2. `features/herd/` — Gestão de rebanho
3. `features/field/` — Modo campo, distribuição offline
4. `features/transfers/` — Wizard multi-etapa, sincronização offline
5. `features/approvals/` — Aprovações de transferências

**Por quê:** Features com mais dependências internas e lógica complexa. Precisam do padrão validado.

### Fase 5: Layout e Navegação
1. Criar `src/app/layouts/` e mover `Sidebar.tsx`, `BottomNav.tsx`
2. Criar `src/app/routes.tsx` e extrair rotas do `App.tsx`
3. Refatorar `App.tsx` para usar nova estrutura
4. Criar páginas thin em `src/pages/`

**Por quê:** Layout é o "cola" que conecta tudo. Precisa das features prontas.

### Fase 6: Limpeza
1. Remover CSS customizado (`index.css` → Tailwind)
2. Remover diretórios antigos (`components/transfers/`, `components/pastures/`, etc.)
3. Atualizar imports em todos os arquivos
4. Rodar testes para validar

---

## Implicações para o Roadmap

### O que facilita
- `transfers/` já tem 15 arquivos organizados — é a feature mais madura
- shadcn/ui é "copy-paste" — não precisa de configuração complexa
- A estrutura atual já tem some separação (services/, hooks/) — só precisa reorganizar

### O que complica
- `FieldMode.tsx` tem 982 linhas — precisa ser decomposto antes de mover
- `Sidebar.tsx` tem 417 linhas — é layout global, não feature
- `types/index.ts` com 223 linhas — precisa ser dividido em entidades
- `index.css` com 3146 linhas — migração para Tailwind é o trabalho mais pesado

### Riscos
- **Import cycles**: Se features importam umas das outras, cria dependências circulares. A regra de "features não importam de outras features" previne isso.
- **Shared vira dumping ground**: Se muita coisa vai para `shared/`, perde a organização. A regra é: se é específico de negócio, fica na feature.
- **Migração quebrada**: Se mover arquivos sem atualizar imports, o app quebra. Usar rename automático (VS Code / TypeScript) para seguros.

---

## Padrões a Seguir

### Pattern 1: Feature Module
**O quê:** Cada feature é uma pasta autocontida com `ui/`, `model/`, `api/`, `hooks/`, `index.ts`
**Quando:** Sempre que existe uma capacidade de negócio distinta
**Exemplo:**
```
features/transfers/
├── index.ts          # API pública
├── ui/               # Componentes
├── model/            # Tipos e validações
├── api/              # Serviços e hooks de dados
├── hooks/            # Hooks específicos
└── __tests__/        # Testes
```

### Pattern 2: Shared UI Primitives
**O quê:** shadcn/ui components ficam em `shared/ui/` com nomes genéricos
**Quando:** Componente é genérico, sem lógica de negócio
**Exemplo:**
```tsx
import { Button } from '@/shared/ui/button'
import { Card, CardContent } from '@/shared/ui/card'
```

### Pattern 3: Thin Pages
**O quê:** Páginas em `pages/` são finas — só orquestram features
**Quando:** Sempre. Páginas não devem ter lógica de negócio.
**Exemplo:**
```tsx
// pages/DashboardPage.tsx
import { Dashboard } from '@/features/dashboard'

export default function DashboardPage({ profile }: { profile: Profile }) {
  return <Dashboard profile={profile} />
}
```

### Pattern 4: Entity Types
**O quê:** Tipos de domínio ficam em `entities/` por conceito de negócio
**Quando:** Tipo é usado por múltiplas features
**Exemplo:**
```typescript
// entities/pasture/types.ts
export interface Pasture {
  id: string
  retiro_id: string
  name: string
  geometry: any
  capacity: number
}
```

---

## Anti-Patterns a Evitar

### Anti-Pattern 1: Feature Importing Feature
**O quê:** `features/transfers/` importa de `features/pastures/`
**Por quê é ruim:** Cria acoplamento oculto, dificulta refatoração, pode causar cycles
**Em vez disso:** Extrair o código compartilhado para `shared/` ou `entities/`

### Anti-Pattern 2: Shared como Lixo
**O quê:** Colocar código de negócio em `shared/` só porque é "reutilizável"
**Por quê é ruim:** `shared/` vira uma bagunça sem responsabilidade clara
**Em vez disso:** Se é lógica de negócio, fica na feature. Se é genérico (Button, formatDate), fica em `shared/`.

### Anti-Pattern 3: Deep Imports
**O quê:** `import { X } from '@/features/transfers/ui/steps/OriginStep'`
**Por qué é ruim:** Quebra encapsulamento, qualquer refatoração interna quebra imports
**Em vez disso:** `import { TransferWizard } from '@/features/transfers'`

### Anti-Pattern 4: Páginas com Lógica
**O quê:** `Dashboard.tsx` com 500 linhas de lógica de negócio
**Por quê é ruim:** Página vira um "god component", difícil de testar
**Em vez disso:** Lógica vai para `features/dashboard/api/` e `features/dashboard/hooks/`, página só compõe

---

## Escalabilidade

| Concernimento | 100 usuários | 10K usuários | 1M usuários |
|--------------|--------------|--------------|-------------|
| Bundle size | Code-split por rota (React.lazy) | Code-split por feature | Code-split por feature + componente |
| State | useState + Context | Adicionar Zustand por feature | Zustand + React Query |
| Testes | Unit + E2E básico | Unit + Integration + E2E | Full pyramid + visual regression |
| Performance | Virtual scrolling para listas longas | Memoização + lazy loading | Streaming SSR + edge caching |

---

## Fontes

- Feature-Sliced Design: https://feature-sliced.design/ (MÉDIA confiança — metodologia madura)
- "Code in React: Folder Structure That Scales" (wolf-tech.io, 2026-04) (MÉDIA confiança — blog post)
- "Feature-Based Architecture in React" (DEV Community, 2026-04) (MÉDIA confiança — blog post)
- "React Folder Structure Best Practices" (robinwieruch.de, 2025-01) (MÉDIA confiança — blog post)
- shadcn/ui documentation: https://ui.shadcn.com/ (ALTA confiança — documentação oficial)
- Context7 shadcn/ui docs (ALTA confiança — documentação atualizada)

---

*Pesquisa de arquitetura: 2026-06-09*
