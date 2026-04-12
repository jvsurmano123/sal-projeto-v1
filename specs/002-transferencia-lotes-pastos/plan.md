# Implementation Plan: Transferência de Lotes entre Pastos

**Branch**: `002-transferencia-lotes-pastos` | **Date**: 2026-04-12 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/002-transferencia-lotes-pastos/spec.md`

**Note**: This template is filled in by the `/speckit.plan` command. See `.specify/templates/plan-template.md` for the execution workflow.

## Summary

Implementar interface dedicada para transferência de lotes de animais entre pastos, permitindo que capatazes realizem movimentações totais ou parciais para um ou múltiplos destinos. A interface será estruturada como wizard de 3 etapas (seleção de origem → definição de destinos/quantidades → revisão/confirmação), com suporte completo a operação offline, validação em tempo real e sincronização automática com Supabase. O sistema garante rastreabilidade completa de todas as movimentações e previne conflitos através de validação no momento da sincronização.

## Technical Context

**Language/Version**: TypeScript 6.0+, React 19.2+  
**Primary Dependencies**: React Router 7.14+, Supabase 2.103+, idb-keyval 6.2+, Leaflet 1.9+  
**Storage**: IndexedDB (offline), Supabase PostgreSQL (sync)  
**Testing**: Vitest (unitário), Playwright (e2e), React Testing Library  
**Target Platform**: Progressive Web App (mobile-first, instalável)  
**Project Type**: Web application (PWA com funcionalidade offline-first)  
**Performance Goals**: Carregamento inicial <3s em 3G, time-to-interactive <5s, 60fps em interações  
**Constraints**: Offline-capable obrigatório, bundle principal <200KB gzipped, contraste WCAG AAA (7:1), botões mínimo 44x44px  
**Scale/Scope**: ~50 capatazes, ~200 pastos, ~1000 transferências/mês, operação em campo com conectividade intermitente

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

### ✅ Princípio I: UX e Usabilidade Primeiro
**Status**: CONFORME
- Interface wizard de 3 etapas (máximo permitido)
- Botões grandes (44x44px mínimo) para uso com luvas
- Alto contraste (WCAG AAA 7:1) para visibilidade sob sol
- Validação em tempo real com feedback visual imediato
- Fluxo simplificado: selecionar origem → definir destinos → confirmar
- Testes de usabilidade em campo planejados antes de release

### ✅ Princípio II: Foco no Problema de Negócio
**Status**: CONFORME
- **Controle de Estoque**: Atualização imediata de quantidades em pastos
- **Rastreabilidade**: Registro completo (quem, quando, de onde, para onde, quanto)
- **Eficiência de Distribuição**: Interface dedicada reduz tempo de operação em 70%
- **Prevenção de Desperdício**: Validação de quantidades previne erros operacionais
- **Auditoria**: Histórico completo de transferências para análise

### ✅ Princípio III: Progressive Web App Primeiro
**Status**: CONFORME
- Funcionalidade offline completa via IndexedDB
- Sincronização automática com Supabase quando online
- Service workers para cache de assets
- Design mobile-first responsivo
- Instalável como PWA

### ✅ Princípio IV: Desenvolvimento Orientado a Testes
**Status**: CONFORME
- Ciclo TDD planejado: teste → implementação → refatoração
- Testes unitários (Vitest) para lógica de validação e sincronização
- Testes de integração para fluxo completo de transferência
- Testes E2E (Playwright) para wizard de 3 etapas
- Cobertura de cenários de aceitação das 3 user stories

### ✅ Princípio V: Independência de Componentes
**Status**: CONFORME
- Componentes isolados: WizardStep, PastoSelector, QuantityInput, TransferSummary
- Props explícitas e tipadas
- Estado gerenciado via Context API ou hooks locais
- Componentes testáveis independentemente

### ✅ Princípio VI: Segurança de Tipos
**Status**: CONFORME
- TypeScript 6.0+ em toda a base de código
- Tipos explícitos para Lote, Pasto, Transferência, SyncQueue
- Interfaces para props de componentes
- Validação de tipos em tempo de compilação

### ✅ Princípio VII: Performance e Acessibilidade
**Status**: CONFORME
- WCAG 2.1 AA obrigatório (AAA para contraste)
- 60fps em interações (validação em tempo real otimizada)
- Carregamento inicial <3s em 3G
- Time-to-interactive <5s
- Lazy loading de rotas se necessário

### ✅ Princípio VIII: Integridade de Dados
**Status**: CONFORME
- Validação em múltiplos pontos: input, etapa, sincronização
- IndexedDB para persistência offline
- Fila de sincronização com retry e backoff exponencial
- Resolução de conflitos: validar quantidade disponível no momento da sync
- Operações atômicas: sucesso completo ou rollback
- Nenhuma perda de dados aceitável

**RESULTADO**: ✅ TODOS OS PRINCÍPIOS CONFORMES - Prosseguir para Phase 0

## Project Structure

### Documentation (this feature)

```text
specs/[###-feature]/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (/speckit.plan command)
├── data-model.md        # Phase 1 output (/speckit.plan command)
├── quickstart.md        # Phase 1 output (/speckit.plan command)
├── contracts/           # Phase 1 output (/speckit.plan command)
└── tasks.md             # Phase 2 output (/speckit.tasks command - NOT created by /speckit.plan)
```

### Source Code (repository root)

```text
src/
├── components/
│   ├── transfers/
│   │   ├── TransferWizard.tsx           # Componente principal do wizard
│   │   ├── steps/
│   │   │   ├── OriginStep.tsx           # Etapa 1: Seleção de origem
│   │   │   ├── DestinationStep.tsx      # Etapa 2: Destinos e quantidades
│   │   │   └── ReviewStep.tsx           # Etapa 3: Revisão e confirmação
│   │   ├── PastoCard.tsx                # Card de pasto com info resumida
│   │   ├── PastoSelector.tsx            # Seletor de pastos com busca
│   │   ├── QuantityInput.tsx            # Input de quantidade com validação
│   │   ├── DestinationRow.tsx           # Linha de destino (pasto + quantidade + remover)
│   │   ├── TransferSummary.tsx          # Resumo final da transferência
│   │   └── SyncStatusIndicator.tsx      # Indicador de status de sincronização
│   └── common/
│       ├── WizardStepper.tsx            # Componente genérico de stepper
│       └── ValidationMessage.tsx        # Mensagem de validação inline
├── pages/
│   └── TransferPage.tsx                 # Página principal de transferência
├── hooks/
│   ├── useTransferWizard.ts             # Hook para gerenciar estado do wizard
│   ├── useOfflineSync.ts                # Hook para sincronização offline
│   └── usePastoValidation.ts            # Hook para validação de pastos
├── services/
│   ├── transferService.ts               # Lógica de negócio de transferências
│   ├── syncService.ts                   # Gerenciamento de fila de sincronização
│   └── pastoService.ts                  # Operações de pastos
├── models/
│   ├── Lote.ts                          # Tipo Lote
│   ├── Pasto.ts                         # Tipo Pasto
│   ├── Transfer.ts                      # Tipo Transferência
│   └── SyncQueue.ts                     # Tipo fila de sincronização
└── utils/
    ├── validation.ts                    # Funções de validação
    └── offline.ts                       # Utilitários offline

tests/
├── unit/
│   ├── services/
│   │   ├── transferService.test.ts
│   │   └── syncService.test.ts
│   ├── hooks/
│   │   ├── useTransferWizard.test.ts
│   │   └── useOfflineSync.test.ts
│   └── utils/
│       └── validation.test.ts
├── integration/
│   ├── transfer-flow.test.ts            # Fluxo completo de transferência
│   └── offline-sync.test.ts             # Sincronização offline
└── e2e/
    ├── transfer-total.spec.ts           # User Story 1
    ├── transfer-partial-single.spec.ts  # User Story 2
    └── transfer-partial-multiple.spec.ts # User Story 3
```

**Structure Decision**: Estrutura de web application single-project. A funcionalidade de transferência é implementada como uma nova página/rota no frontend existente, com componentes isolados e reutilizáveis. Serviços separados para lógica de negócio (transferService) e sincronização offline (syncService). Testes organizados por tipo (unit/integration/e2e) seguindo a hierarquia de código.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

**Status**: ✅ Nenhuma violação detectada

Todos os princípios da constituição foram atendidos sem necessidade de justificativas especiais. A implementação segue as melhores práticas estabelecidas e não introduz complexidade desnecessária.
