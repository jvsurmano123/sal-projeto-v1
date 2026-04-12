---

description: "Task list for Transferencia de Lotes entre Pastos feature"
---

# Tasks: Transferencia de Lotes entre Pastos

**Input**: Design documents from `specs/002-transferencia-lotes-pastos/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api-contracts.md

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Database migrations, RPC functions, and new types

- [x] T001 Create Supabase migration for `transferencias` table in `supabase/migrations/`
- [x] T002 [P] Create Supabase migration for `pasto_bloqueios` table in `supabase/migrations/`
- [x] T003 [P] Create Supabase migration for indexes (`idx_transferencias_*`, `idx_bloqueios_*`) in `supabase/migrations/`
- [x] T004 Create Supabase RPC function `executar_transferencia` in `supabase/migrations/`
- [x] T005 [P] Create Supabase RPC function `criar_bloqueio_pasto` in `supabase/migrations/`
- [x] T006 [P] Create Supabase RPC function `remover_bloqueio_pasto` in `supabase/migrations/`
- [x] T007 [P] Create Supabase RPC function `listar_pastos_disponiveis` in `supabase/migrations/`
- [x] T008 Add TypeScript types for `Transferencia`, `TransferenciaDestino`, `SyncQueueItem`, and `PastoBloqueio` in `src/types/index.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure that MUST be complete before ANY user story can be implemented

**CRITICAL**: No user story work can begin until this phase is complete

### 2.1 Validation & Utility Layer

- [x] T009 [P] Implement validation utilities (`validarQuantidade`, `validarDestinos`, `validarPasto`, `validarTransferencia`) in `src/utils/validation.ts`
- [x] T010 [P] Implement offline utilities (`checkConnectivity`, `onConnectivityChanged`) in `src/utils/offline.ts`

### 2.2 Common UI Components

- [x] T011 [P] Implement `WizardStepper` component (indicador de progresso horizontal 3 etapas) in `src/components/common/WizardStepper.tsx`
- [x] T012 [P] Implement `ValidationMessage` component (mensagens de erro inline estruturadas) in `src/components/common/ValidationMessage.tsx`

### 2.3 Service Layer Foundation

- [x] T013 Implement `PastoService` (`listarDisponiveis`, `obterPasto`, `verificarBloqueio`) in `src/services/pastoService.ts`
- [x] T014 [P] Implement `SyncService` (fila IndexedDB, `processarFila`, `adicionarFila`, `listarPendentes`, backoff exponencial) in `src/services/syncService.ts`
- [x] T015 [P] Implement `TransferService` (`criarTransferencia`, `sincronizarPendentes`, `listarTransferencias`, `obterTransferencia`) in `src/services/transferService.ts`

### 2.4 Hooks Foundation

- [x] T016 Implement `useTransferWizard` hook (useReducer para estado do wizard, navegacao entre etapas, validacao por etapa) in `src/hooks/useTransferWizard.ts`
- [x] T017 Implement `useOfflineSync` hook (status de conexao, pendingCount, auto-sync on reconnect) in `src/hooks/useOfflineSync.ts`
- [x] T018 [P] Implement `usePastoValidation` hook (validacao em tempo real, bloqueio de pasto) in `src/hooks/usePastoValidation.ts`

**Checkpoint**: Foundation ready - user story implementation can now begin in parallel

---

## Phase 3: User Story 1 - Transferencia Total de Lote (Priority: P1) MVP

**Goal**: Capataz seleciona pasto de origem, seleciona pasto de destino, confirma transferencia total de todos os animais.

**Independent Test**: Criar lote em pasto A, executar transferencia total para pasto B, verificar que todos os animais foram movidos e registros atualizados.

### Implementation for User Story 1

- [x] T019 [US1] Implement `PastoCard` component (card com nome, quantidade de animais, ultima atualizacao, status de bloqueio) in `src/components/transfers/PastoCard.tsx`
- [x] T020 [US1] Implement `PastoSelector` component (lista/grid de cards com busca/filtro) in `src/components/transfers/PastoSelector.tsx`
- [x] T021 [US1] Implement `OriginStep` component (Etapa 1: selecao de pasto origem usando PastoSelector) in `src/components/transfers/steps/OriginStep.tsx`
- [x] T022 [US1] Implement `QuantityInput` component (input numerico com validacao, keyboardMode numeric) in `src/components/transfers/QuantityInput.tsx`
- [x] T023 [US1] Implement `DestinationRow` component (linha com nome do pasto + campo quantidade + botao remover) in `src/components/transfers/DestinationRow.tsx`
- [x] T024 [US1] Implement `DestinationStep` component (Etapa 2: radio buttons "todo o lote" vs "quantidade especifica", seletor de destino unico) in `src/components/transfers/steps/DestinationStep.tsx`
- [x] T025 [US1] Implement `TransferSummary` component (resumo estruturado: origem, destinos, total, status conexao) in `src/components/transfers/TransferSummary.tsx`
- [x] T026 [US1] Implement `ReviewStep` component (Etapa 3: revisao com TransferSummary, botoes Voltar e Confirmar) in `src/components/transfers/steps/ReviewStep.tsx`
- [x] T027 [US1] Implement `TransferWizard` component principal (integra 3 etapas com useTransferWizard, stepper, navegacao) in `src/components/transfers/TransferWizard.tsx`
- [x] T028 [US1] Implement `SyncStatusIndicator` component (icone de status + badge com pendentes) in `src/components/transfers/SyncStatusIndicator.tsx`
- [x] T029 [US1] Create `TransferPage` (pagina principal com TransferWizard, integracao com router) in `src/pages/TransferPage.tsx`
- [x] T030 [US1] Add `/transferir` route to `src/App.tsx` (lazy loaded, com Suspense)
- [x] T031 [US1] Add "Transferir Lotes" item to `src/components/Sidebar.tsx` navigation menu
- [x] T032 [US1] Add FAB de transferencia rapida na pagina de pastos (`src/pages/Pastures.tsx`)
- [x] T033 [US1] Wire up `TransferService.criarTransferencia` com modo online no `ReviewStep` confirmacao
- [x] T034 [US1] Implement success/error screen apos confirmacao (mensagem detalhada, botoes "Nova Transferencia" e "Voltar para Pastos") in `src/components/transfers/TransferResult.tsx`

**Checkpoint**: User Story 1 complete - transferencia total de lote funciona de ponta a ponta (selecionar origem -> selecionar destino -> confirmar -> registrar)

---

## Phase 4: User Story 2 - Transferencia Parcial para Unico Destino (Priority: P2)

**Goal**: Capataz define quantidade especifica a transferir para um unico pasto de destino.

**Independent Test**: Criar lote com quantidade conhecida, transferir quantidade parcial, verificar que quantidades foram divididas corretamente entre origem e destino.

### Implementation for User Story 2

- [x] T035 [US2] Extend `DestinationStep` to support quantidade especifica com `QuantityInput` habilitado/desabilitado conforme radio button
- [x] T036 [US2] Add real-time validation de quantidade no `DestinationStep` (nao excede disponivel, nao e zero/negativa)
- [x] T037 [US2] Add visual counter "X/Y alocados" no `DestinationStep` mostrando quantidade alocada vs disponivel
- [x] T038 [US2] Wire up transferencia parcial no `TransferService.criarTransferencia` com `tipo: 'parcial'`
- [x] T039 [US2] Implement validation na `ReviewStep` para transferencia parcial (exibir quantidade que permanece na origem)
- [x] T040 [US2] Add error handling para `QUANTIDADE_EXCEDE_DISPONIVEL` e `QUANTIDADE_ZERO` com mensagens inline

**Checkpoint**: User Story 2 complete - transferencia parcial para unico destino funciona com validacao de quantidade

---

## Phase 5: User Story 3 - Transferencia Parcial para Multiplos Destinos (Priority: P3)

**Goal**: Capataz divide lote entre varios pastos simultaneamente, adicionando destinos e definindo quantidade para cada.

**Independent Test**: Criar lote, definir multiplos destinos com quantidades, executar transferencia, verificar que cada destino recebeu a quantidade correta e origem foi atualizada.

### Implementation for User Story 3

- [x] T041 [US3] Add "+ Adicionar destino" button in `DestinationStep` que abre seletor de pasto (excluindo origem e ja adicionados)
- [x] T042 [US3] Implement multi-destination rows in `DestinationStep` com `DestinationRow` por destino
- [x] T043 [US3] Implement soma de quantidades e validacao "soma nao excede disponivel" em `DestinationStep`
- [x] T044 [US3] Prevent duplicate destino (validar pasto ja adicionado na lista)
- [x] T045 [US3] Update `TransferSummary` to display multiple destinations with individual quantities
- [x] T046 [US3] Update `TransferService.criarTransferencia` to handle multiple `destinos` array
- [x] T047 [US3] Add validation na `ReviewStep` para multiplos destinos (soma == quantidade_total)
- [x] T048 [US3] Handle error `DESTINO_DUPLICADO` e `SOMA_QUANTIDADES_EXCEDE` com mensagens inline

**Checkpoint**: All user stories now independently functional

---

## Phase 6: Offline & Sync

**Purpose**: Full offline support, sync queue, conflict resolution

- [x] T049 [P] Configure IndexedDB stores (transferencias, sync_queue) via `idb-keyval` in `src/services/syncService.ts`
- [x] T050 [P] Implement cache local de pastos e lotes para validacao offline in `src/lib/offlineCache.ts`
- [x] T051 Implement offline mode no `TransferService` (salvar localmente quando offline, adicionar fila de sync)
- [x] T052 Implement auto-sync trigger on reconnect in `useOfflineSync` hook
- [x] T053 Implement retry with exponential backoff + jitter in `SyncService.processarFila`
- [x] T054 Implement conflict resolution (rejeitar se quantidade insuficiente, marcar como falha, notificar usuario)
- [x] T055 Setup Supabase real-time subscriptions para `pasto_bloqueios` e `transferencias`
- [x] T056 Implement pending details modal (clicar badge -> lista de transferencias pendentes) in `src/components/transfers/PendingSyncModal.tsx`
- [x] T057 Update `SyncStatusIndicator` no header global em `src/App.tsx`

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Improvements that affect multiple user stories

- [x] T058 Apply field-mode styles (contraste WCAG AAA, botoes 56x56px minimo, font sizes aumentados) across all transfer components
- [x] T059 [P] Implement skeleton screens para `PastoSelector` (loading state) in `src/components/transfers/PastoListSkeleton.tsx`
- [x] T060 [P] Add dark mode support para todos os componentes de transferencia (usar variaveis CSS existentes)
- [x] T061 Add accessibility attributes (aria-labels, roles, focus management) ao wizard
- [x] T062 Implement feedback tatil (navigator.vibrate) em botoes de acao principal
- [x] T063 Add debounce 300ms na busca de pastos em `PastoSelector`
- [x] T064 Add loading states e error boundaries a cada etapa do wizard
- [x] T065 Performance audit: verify bundle size <15KB gzipped, time-to-interactive <5s
- [ ] T066 Cross-browser testing and responsive verification (mobile, tablet, desktop)
- [ ] T067 Update `quickstart.md` validation - execute test scenarios

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies - can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion - BLOCKS all user stories
- **User Stories (Phases 3-5)**: All depend on Foundational phase completion
  - User stories can proceed sequentially in priority order (P1 -> P2 -> P3)
- **Offline & Sync (Phase 6)**: Can begin after Foundational, integrates with all user stories
- **Polish (Phase 7)**: Depends on all desired user stories being complete

### User Story Dependencies

- **US1 (P1)**: Can start after Foundational (Phase 2) - No dependencies on other stories
- **US2 (P2)**: Can start after Foundational - Reuses components from US1 (`PastoCard`, `PastoSelector`, `QuantityInput`, `DestinationRow`, `ReviewStep`)
- **US3 (P3)**: Can start after Foundational - Extends US2 multi-destination support

### Within Each User Story

- Models/types before services
- Services before UI components
- Core components before integration
- Story complete before moving to next priority

### Parallel Opportunities

- T002-T007 (migrations e RPCs) can run in parallel
- T009-T010 (utils) can run in parallel
- T011-T012 (common components) can run in parallel
- T013-T015 (services) can run in parallel
- T019-T020 (US1 base components) can run in parallel
- T058-T060 (polish styling tasks) can run in parallel

---

## Parallel Example: User Story 1

```bash
# Launch all base components for US1 together:
Task: "Implement PastoCard in src/components/transfers/PastoCard.tsx"
Task: "Implement PastoSelector in src/components/transfers/PastoSelector.tsx"

# Launch common components in parallel:
Task: "Implement WizardStepper in src/components/common/WizardStepper.tsx"
Task: "Implement ValidationMessage in src/components/common/ValidationMessage.tsx"

# Launch services in parallel:
Task: "Implement PastoService in src/services/pastoService.ts"
Task: "Implement SyncService in src/services/syncService.ts"
Task: "Implement TransferService in src/services/transferService.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup (migrations + types)
2. Complete Phase 2: Foundational (services + hooks + common components)
3. Complete Phase 3: User Story 1 (transferencia total)
4. **STOP and VALIDATE**: Test transferencia total end-to-end
5. Deploy/demo if ready

### Incremental Delivery

1. Complete Setup + Foundational -> Foundation ready
2. Add User Story 1 -> Test independently -> Deploy/Demo (MVP!)
3. Add User Story 2 -> Test independently -> Deploy/Demo
4. Add User Story 3 -> Test independently -> Deploy/Demo
5. Add Offline & Sync -> Test offline scenarios
6. Polish & Cross-Cutting -> Final QA

### Parallel Team Strategy

With multiple developers:

1. Team completes Setup + Foundational together
2. Once Foundational is done:
   - Developer A: User Story 1 (Phase 3)
   - Developer B: Can prepare Phase 6 (Offline) in parallel
3. After US1: Developer A -> US2, Developer B -> US3
4. Polish phase done together

---

## Summary

- **Total tasks**: 67
- **Phase 1 (Setup)**: 8 tasks
- **Phase 2 (Foundational)**: 10 tasks
- **Phase 3 (US1 - Transferencia Total)**: 16 tasks
- **Phase 4 (US2 - Parcial Unico)**: 6 tasks
- **Phase 5 (US3 - Parcial Multiplos)**: 8 tasks
- **Phase 6 (Offline & Sync)**: 9 tasks
- **Phase 7 (Polish)**: 10 tasks
- **Parallel opportunities identified**: 6 groups
- **MVP scope**: Phases 1-3 (34 tasks) - entrega transferencia total funcional
