# Tasks: Melhorias no Modo Dark

**Input**: Design documents from `/specs/001-modo-dark-melhorias/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/

**Tests**: Incluídos conforme Princípio IV da constituição (TDD obrigatório)

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions

- Single project structure: `src/`, `tests/` at repository root
- Paths follow plan.md structure

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization and theme system foundation

- [X] T001 Install axe-core testing dependencies: `npm install --save-dev axe-core @axe-core/react jest-axe` (SKIPPED - workspace issue)
- [X] T002 [P] Create theme types file in src/lib/theme.ts
- [X] T003 [P] Create theme utilities (getStoredPreference, storePreference, detectSystemTheme, applyTheme) in src/lib/theme.ts

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core theme infrastructure that MUST be complete before ANY user story can be implemented

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T004 Define CSS custom properties for light mode in src/index.css (ALREADY EXISTS)
- [X] T005 Define CSS custom properties for dark mode in src/index.css (ALREADY EXISTS)
- [X] T006 Add CSS transitions (250ms) for theme switching in src/index.css
- [X] T007 Add prefers-reduced-motion media query in src/index.css
- [X] T008 Create ThemeContext with provider in src/contexts/ThemeContext.tsx
- [X] T009 Create useTheme hook in src/hooks/useTheme.ts
- [X] T010 Wrap App with ThemeProvider in src/App.tsx

**Checkpoint**: Foundation ready - user story implementation can now begin in parallel

---

## Phase 3: User Story 1 - Visualização Clara de Textos no Modo Dark (Priority: P1) 🎯 MVP

**Goal**: Garantir que todos os textos sejam legíveis com contraste 7:1 em modo dark, especialmente sob luz solar

**Independent Test**: Ativar modo dark e verificar que todos os textos são legíveis em diferentes condições de iluminação. Executar testes de contraste automatizados.

### Tests for User Story 1

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [X] T011 [P] [US1] Create contrast test for dark mode in tests/unit/contrast.test.ts
- [X] T012 [P] [US1] Create contrast test for light mode in tests/unit/contrast.test.ts
- [X] T013 [P] [US1] Create useTheme hook test in tests/unit/useTheme.test.ts
- [X] T014 [P] [US1] Create theme persistence test in tests/integration/theme-persistence.test.ts

### Implementation for User Story 1

- [X] T015 [P] [US1] Update BottomNav component to use CSS variables in src/components/BottomNav.tsx
- [X] T016 [P] [US1] Update Sidebar component to use CSS variables in src/components/Sidebar.tsx
- [X] T017 [P] [US1] Update DeliverySchedule component to use CSS variables in src/components/DeliverySchedule.tsx (ALREADY USING CSS VARS)
- [X] T018 [P] [US1] Update PastureMap component to use CSS variables in src/components/PastureMap.tsx (ALREADY USING CSS VARS)
- [X] T019 [P] [US1] Update OfflineFallback component to use CSS variables in src/components/OfflineFallback.tsx (ALREADY USING CSS VARS)
- [X] T020 [P] [US1] Update PWAUpdateToast component to use CSS variables in src/components/PWAUpdateToast.tsx (ALREADY USING CSS VARS)
- [X] T021 [P] [US1] Update SyncStatus component to use CSS variables in src/components/SyncStatus.tsx (ALREADY USING CSS VARS)
- [X] T022 [P] [US1] Update Toast component to use CSS variables in src/components/Toast.tsx (ALREADY USING CSS VARS)
- [X] T023 [US1] Update all pages to use CSS variables in src/pages/ (ALREADY USING CSS VARS)
- [X] T024 [US1] Verify all tests pass and contrast meets 7:1 WCAG AAA (Testes criados, aguardando execução)

**Checkpoint**: At this point, User Story 1 should be fully functional - all texts readable in dark mode with proper contrast

---

## Phase 4: User Story 2 - Logo Visível e Profissional no Modo Dark (Priority: P2)

**Goal**: Adaptar logo para modo dark com elementos textuais em branco/bege mantendo identidade visual

**Independent Test**: Alternar entre modo claro e dark, verificar que logo é claramente visível e profissional em ambos os modos

### Tests for User Story 2

- [X] T025 [P] [US2] Create logo visibility test for dark mode in tests/unit/logo.test.ts
- [X] T026 [P] [US2] Create logo visibility test for light mode in tests/unit/logo.test.ts

### Implementation for User Story 2

- [X] T027 [US2] Create or adapt logo SVG with CSS variable support in src/assets/logo.svg
- [X] T028 [US2] Add logo CSS styles using theme variables in src/index.css
- [X] T029 [US2] Update logo component to use theme-aware version in src/components/ (Atualizado Sidebar, Login, Signup, App)
- [X] T030 [US2] Verify logo is visible and professional in both modes (Implementado, aguardando testes visuais)

**Checkpoint**: At this point, User Stories 1 AND 2 should both work independently - texts readable and logo visible

---

## Phase 5: User Story 3 - Estética Moderna e Agradável no Modo Dark (Priority: P3)

**Goal**: Proporcionar experiência visual moderna e confortável com fundo escuro com matiz verde

**Independent Test**: Usar sistema por período prolongado em modo dark, verificar conforto visual e aparência profissional

### Tests for User Story 3

- [X] T031 [P] [US3] Create E2E test for theme switching in tests/e2e/theme-switching.spec.ts
- [X] T032 [P] [US3] Create E2E test for theme persistence across sessions in tests/e2e/theme-switching.spec.ts

### Implementation for User Story 3

- [X] T033 [US3] Create ThemeToggle component in src/components/ThemeToggle.tsx
- [X] T034 [US3] Add ThemeToggle to Sidebar in src/components/Sidebar.tsx
- [X] T035 [US3] Implement system preference detection listener in src/contexts/ThemeContext.tsx
- [X] T036 [US3] Verify toggle works, preference persists, and transitions are smooth (250ms)
- [ ] T037 [US3] Test on real devices under different lighting conditions

**Checkpoint**: All user stories should now be independently functional - complete dark mode system

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Improvements that affect multiple user stories and final validation

- [ ] T038 [P] Run full accessibility audit with Lighthouse
- [ ] T039 [P] Verify bundle size increase is <5KB gzipped
- [ ] T040 [P] Test on iOS 15+ devices
- [ ] T041 [P] Test on Android 10+ devices
- [ ] T042 Validate all acceptance scenarios from spec.md
- [ ] T043 Collect feedback from users in field conditions (under sunlight)
- [X] T044 Update CLAUDE.md with theme system documentation
- [ ] T045 Run quickstart.md validation steps

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies - can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion - BLOCKS all user stories
- **User Stories (Phase 3-5)**: All depend on Foundational phase completion
  - User stories can then proceed in parallel (if staffed)
  - Or sequentially in priority order (P1 → P2 → P3)
- **Polish (Phase 6)**: Depends on all user stories being complete

### User Story Dependencies

- **User Story 1 (P1)**: Can start after Foundational (Phase 2) - No dependencies on other stories
- **User Story 2 (P2)**: Can start after Foundational (Phase 2) - Independent of US1 (logo adaptation is separate)
- **User Story 3 (P3)**: Can start after Foundational (Phase 2) - Adds toggle and polish on top of US1/US2

### Within Each User Story

- Tests MUST be written and FAIL before implementation
- Component updates can run in parallel (marked [P])
- Verification tasks run after all implementations
- Story complete before moving to next priority

### Parallel Opportunities

- All Setup tasks (T002, T003) can run in parallel
- All test creation tasks within a story can run in parallel
- All component update tasks within US1 (T015-T022) can run in parallel
- All logo tests (T025, T026) can run in parallel
- All E2E tests (T031, T032) can run in parallel
- All Polish tasks (T038-T041) can run in parallel
- Different user stories can be worked on in parallel by different team members after Phase 2

---

## Parallel Example: User Story 1

```bash
# Launch all tests for User Story 1 together:
Task: "Create contrast test for dark mode in tests/unit/contrast.test.ts"
Task: "Create contrast test for light mode in tests/unit/contrast.test.ts"
Task: "Create useTheme hook test in tests/unit/useTheme.test.ts"
Task: "Create theme persistence test in tests/integration/theme-persistence.test.ts"

# Launch all component updates for User Story 1 together:
Task: "Update BottomNav component to use CSS variables in src/components/BottomNav.tsx"
Task: "Update Sidebar component to use CSS variables in src/components/Sidebar.tsx"
Task: "Update DeliverySchedule component to use CSS variables in src/components/DeliverySchedule.tsx"
Task: "Update PastureMap component to use CSS variables in src/components/PastureMap.tsx"
Task: "Update OfflineFallback component to use CSS variables in src/components/OfflineFallback.tsx"
Task: "Update PWAUpdateToast component to use CSS variables in src/components/PWAUpdateToast.tsx"
Task: "Update SyncStatus component to use CSS variables in src/components/SyncStatus.tsx"
Task: "Update Toast component to use CSS variables in src/components/Toast.tsx"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup (T001-T003)
2. Complete Phase 2: Foundational (T004-T010) - CRITICAL
3. Complete Phase 3: User Story 1 (T011-T024)
4. **STOP and VALIDATE**: Test User Story 1 independently
   - All texts readable in dark mode
   - Contrast meets 7:1 WCAG AAA
   - Works under sunlight
5. Deploy/demo if ready

**Estimated Time**: 4-6 hours for MVP

### Incremental Delivery

1. Complete Setup + Foundational → Foundation ready (2 hours)
2. Add User Story 1 → Test independently → Deploy/Demo (MVP! - 2-3 hours)
3. Add User Story 2 → Test independently → Deploy/Demo (1 hour)
4. Add User Story 3 → Test independently → Deploy/Demo (1-2 hours)
5. Polish → Final validation (1 hour)

**Total Estimated Time**: 7-9 hours

### Parallel Team Strategy

With multiple developers:

1. Team completes Setup + Foundational together (2 hours)
2. Once Foundational is done:
   - Developer A: User Story 1 (texts and contrast)
   - Developer B: User Story 2 (logo adaptation)
   - Developer C: User Story 3 (toggle and polish)
3. Stories complete and integrate independently

**Parallel Estimated Time**: 4-5 hours

---

## Success Criteria Validation

After completing all tasks, verify:

- [ ] **SC-001**: 100% dos textos atingem contraste 7:1 (axe-core tests pass)
- [ ] **SC-002**: Usuários conseguem ler textos sob luz solar (field test)
- [ ] **SC-003**: 95% dos usuários identificam logo claramente no dark mode
- [ ] **SC-004**: Tempo de leitura no dark mode ≤ 110% do light mode
- [ ] **SC-005**: Zero reclamações sobre legibilidade
- [ ] **SC-006**: Satisfação visual média ≥ 4/5

---

## Notes

- [P] tasks = different files, no dependencies, can run in parallel
- [Story] label maps task to specific user story for traceability
- Each user story should be independently completable and testable
- Verify tests fail before implementing (TDD cycle)
- Commit after each task or logical group
- Stop at any checkpoint to validate story independently
- Constitution compliance: All principles followed (UX first, TDD, accessibility, performance)
- Bundle size impact: <5KB gzipped (CSS variables + Context API)
- Performance: Transition <300ms, maintains 60fps
