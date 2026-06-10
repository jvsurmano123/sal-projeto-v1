# Phase 7: Features Complexas - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-06-10
**Phase:** 07-features-complexas
**Areas discussed:** Dashboard + componentes, Transferências (wizard), Pastos + Leaflet, DeliverySchedule + páginas restantes

---

## Dashboard + componentes

| Option | Description | Selected |
|--------|-------------|----------|
| Decomposição granular | StatCards, QuickActions, OperationalInsights, FarmOnboarding, DeliveryReportModal | ✓ |
| Decomposição moderada | 2-3 componentes grandes: StatsSection, ContentSection, ModalsSection | |
| Você decide | O agente decide a melhor decomposição | |

**User's choice:** Decomposição granular
**Notes:** Todos os componentes separados em features/dashboard/components/

| Option | Description | Selected |
|--------|-------------|----------|
| Skeleton shadcn completo | Estrutura espelhada ao layout real (cards, seções, texto animado) | ✓ |
| Manter loading atual | Activity icon com pulse que já existe | |
| Você decide | O agente decide | |

**User's choice:** Skeleton shadcn completo

| Option | Description | Selected |
|--------|-------------|----------|
| Dialog shadcn | Overlay, close button, scroll interno | ✓ |
| Sheet lateral | Painel deslizante lateral | |
| Manter modal atual | Modal customizado com overlay e div modal-box | |

**User's choice:** Dialog shadcn

| Option | Description | Selected |
|--------|-------------|----------|
| Feature separada | features/transfer-history/ — página de listagem/histórico | ✓ |
| Dentro de transfers/ | features/transfers/ — relacionado ao domínio | |
| Você decide | O agente decide | |

**User's choice:** Feature separada em features/transfer-history/

---

## Transferências (wizard)

| Option | Description | Selected |
|--------|-------------|----------|
| Custom com Tailwind | Manter design visual atual (nós, conectores, ícones) com Tailwind | ✓ |
| Componente Stepper shadcn | Instalar Stepper do shadcn e adaptar | |
| Você decide | O agente decide | |

**User's choice:** Custom com Tailwind
**Notes:** Manter o design visual dos steps (MapPin, ClipboardCheck, conectores, labels)

| Option | Description | Selected |
|--------|-------------|----------|
| Feature-first completo | components/, hooks/, services/ | ✓ |
| Manter estrutura atual | src/components/transfers/ apenas convertendo CSS | |
| Você decide | O agente decide | |

**User's choice:** Feature-first completo

| Option | Description | Selected |
|--------|-------------|----------|
| Dentro de transfers/ | features/transfers/components/ | ✓ |
| Manter localização atual | src/components/transfers/ separado | |
| Você decide | O agente decide | |

**User's choice:** Dentro de features/transfers/components/

| Option | Description | Selected |
|--------|-------------|----------|
| Tailwind puro + lógica intacta | Converter inline styles para Tailwind, manter lógica | ✓ |
| Reaproveitar padrões shadcn | Combobox para seleção, DataTable para listas | |
| Você decide | O agente decide | |

**User's choice:** Tailwind puro + lógica intacta

---

## Pastos + Leaflet

| Option | Description | Selected |
|--------|-------------|----------|
| Feature-first completo | features/pastures/components/ (PasturesPage, PastureMap, PastureCard, etc.) | ✓ |
| PastureMap como shared | src/components/PastureMap.tsx reutilizável | |
| Você decide | O agente decide | |

**User's choice:** Feature-first completo

| Option | Description | Selected |
|--------|-------------|----------|
| Tudo dentro de pastures/ | Cadastro, Retiros, Importação dentro de features/pastures/ | ✓ |
| Features separadas | Cada sub-página como feature independente | |
| Você decide | O agente decide | |

**User's choice:** Tudo dentro de features/pastures/

| Option | Description | Selected |
|--------|-------------|----------|
| Card + Badge + Dialog | Card shadcn com header, Badge para status, Dialog para detalhes | ✓ |
| Mapa full-screen + overlays | Controles shadcn flutuando sobre o mapa | |
| Você decide | O agente decide | |

**User's choice:** Card + Badge + Dialog

| Option | Description | Selected |
|--------|-------------|----------|
| Tabs shadcn | Tabs shadcn para sub-navegação | ✓ |
| SubNav custom + Tailwind | Manter PasturesSubNav customizado com Tailwind | |
| Você decide | O agente decide | |

**User's choice:** Tabs shadcn

---

## DeliverySchedule + páginas restantes

| Option | Description | Selected |
|--------|-------------|----------|
| Dentro de dashboard/ | features/dashboard/components/ — usado pelo modal do Dashboard | ✓ |
| Feature separada | features/delivery-schedule/ | |
| Você decide | O agente decide | |

**User's choice:** Dentro de features/dashboard/components/

| Option | Description | Selected |
|--------|-------------|----------|
| Ignorar DevComponents | Página de desenvolvimento — zero prioridade | ✓ |
| Migrar DevComponents | Converter para Tailwind | |

**User's choice:** Ignorar DevComponents

| Option | Description | Selected |
|--------|-------------|----------|
| Dashboard → Transfers → Pastos | Ordem do ROADMAP | ✓ |
| Pastos → Transfers → Dashboard | Começar pelo mais complexo | |
| Você decide | O agente decide a ordem no planning | |

**User's choice:** Dashboard → Transfers → Pastos

| Option | Description | Selected |
|--------|-------------|----------|
| Concordo | Agente decide: decomposição, DataTables, arbitrary values | ✓ |
| Quero opinar | Especificar detalhes | |

**User's choice:** Concordo

---

## the agent's Discretion

- Decomposição exata dos sub-componentes dentro de cada feature
- Estrutura de colunas das DataTables (quais colunas, ordenação padrão)
- Implementação específica da responsividade DataTable desktop / cards mobile
- Arbitrary values exatos para cores dinâmicas
- Layout exato das Tabs de sub-navegação dos pastos

## Deferred Ideas

- DevComponents.tsx (página /dev/components) — não migrar, página de validação visual de desenvolvimento
