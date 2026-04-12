# Implementation Plan: Melhorias no Modo Dark

**Branch**: `001-modo-dark-melhorias` | **Date**: 2026-04-12 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/001-modo-dark-melhorias/spec.md`

**Note**: This template is filled in by the `/speckit.plan` command. See `.specify/templates/plan-template.md` for the execution workflow.

## Summary

Implementar melhorias no modo dark do sistema de distribuição de sal para garantir alto contraste e legibilidade em ambientes externos com luz solar. A solução inclui: (1) substituição de textos verdes por branco/bege, (2) adaptação da logo para modo dark, (3) fundo escuro com matiz verde mantendo identidade da marca, (4) detecção automática de preferência do SO com toggle manual, (5) transição suave de 200-300ms. Abordagem técnica utiliza CSS custom properties para temas, prefers-color-scheme media query, e localStorage para persistência de preferência manual.

## Technical Context

**Language/Version**: TypeScript 6.0+, React 19.2+  
**Primary Dependencies**: Vite 8.0+, React Router 7.14+, Supabase 2.103+, Leaflet 1.9+  
**Storage**: IndexedDB via idb-keyval 6.2+ (offline), Supabase (sync)  
**Testing**: Vitest (unit), Playwright (e2e), React Testing Library  
**Target Platform**: Progressive Web App (PWA) - iOS 15+, Android 10+, Modern browsers  
**Project Type**: Web application (frontend PWA com backend Supabase)  
**Performance Goals**: Transição de tema <300ms, carregamento inicial <3s em 3G, 60fps  
**Constraints**: Contraste mínimo 7:1 (WCAG AAA), botões 44x44px mínimo, offline-first  
**Scale/Scope**: ~15 componentes React, ~10 páginas, sistema de temas CSS custom properties

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

### ✅ Princípio I: UX e Usabilidade Primeiro
**Status**: PASS  
**Análise**: Feature foca diretamente em melhorar usabilidade em campo (legibilidade sob sol forte, alto contraste). Requisitos incluem contraste 7:1 (WCAG AAA), validação de usabilidade com usuários reais, e otimização para condições adversas.

### ✅ Princípio II: Foco no Problema de Negócio
**Status**: PASS  
**Análise**: Resolve problema real de operação em campo - trabalhadores não conseguem ler informações sob luz solar devido a baixo contraste. Impacta diretamente eficiência operacional e precisão de dados coletados.

### ✅ Princípio III: Progressive Web App Primeiro
**Status**: PASS  
**Análise**: Implementação usa CSS custom properties e localStorage, compatível com arquitetura PWA existente. Não adiciona dependências que comprometam funcionalidade offline.

### ✅ Princípio IV: Desenvolvimento Orientado a Testes
**Status**: PASS  
**Análise**: Plano inclui testes de contraste automatizados, testes de componentes com diferentes temas, e validação de persistência de preferências. Ciclo TDD será seguido.

### ✅ Princípio V: Independência de Componentes
**Status**: PASS  
**Análise**: Sistema de temas via CSS custom properties e Context API mantém componentes independentes. Cada componente consome tema via hook customizado, sem acoplamento direto.

### ✅ Princípio VI: Segurança de Tipos
**Status**: PASS  
**Análise**: TypeScript será usado para definir tipos de tema, preferências de usuário, e props de componentes relacionados a tema. Nenhum uso de `any`.

### ✅ Princípio VII: Performance e Acessibilidade
**Status**: PASS  
**Análise**: Contraste 7:1 excede WCAG AA (4.5:1), atende AAA. Transição de 200-300ms mantém 60fps. Botões mantêm tamanho mínimo 44x44px para uso com luvas.

### ✅ Princípio VIII: Integridade de Dados
**Status**: PASS  
**Análise**: Preferência de tema persistida em localStorage com fallback para preferência do SO. Sincronização com Supabase opcional (preferência de usuário não é dado crítico de negócio).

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
│   ├── BottomNav.tsx          # Atualizar cores para tema
│   ├── DeliverySchedule.tsx   # Atualizar cores para tema
│   ├── OfflineFallback.tsx    # Atualizar cores para tema
│   ├── PWAUpdateToast.tsx     # Atualizar cores para tema
│   ├── PastureMap.tsx         # Atualizar cores para tema
│   ├── Sidebar.tsx            # Atualizar cores para tema
│   ├── SyncStatus.tsx         # Atualizar cores para tema
│   ├── Toast.tsx              # Atualizar cores para tema
│   └── ThemeToggle.tsx        # NOVO: Toggle de tema
├── hooks/
│   └── useTheme.ts            # NOVO: Hook de gerenciamento de tema
├── lib/
│   └── theme.ts               # NOVO: Configuração de temas
├── assets/
│   └── logo-dark.svg          # NOVO: Logo adaptada para modo dark
├── pages/                     # Atualizar todas as páginas para tema
├── App.tsx                    # Adicionar ThemeProvider
├── index.css                  # Definir CSS custom properties para temas
└── main.tsx                   # Sem alterações

tests/
├── unit/
│   ├── theme.test.ts          # NOVO: Testes de sistema de tema
│   └── useTheme.test.ts       # NOVO: Testes de hook
├── integration/
│   └── theme-persistence.test.ts  # NOVO: Testes de persistência
└── e2e/
    └── theme-switching.spec.ts    # NOVO: Testes E2E de alternância
```

**Structure Decision**: Projeto segue estrutura de aplicação web React com PWA. Sistema de temas será implementado usando CSS custom properties (variáveis CSS) para cores, com Context API para gerenciamento de estado de tema e localStorage para persistência. Componentes existentes serão atualizados para consumir variáveis de tema ao invés de cores hardcoded.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

**Status**: ✅ Nenhuma violação detectada

Todos os princípios da constituição foram atendidos. A implementação segue as melhores práticas estabelecidas:
- UX otimizada para uso em campo
- Resolve problema de negócio real (legibilidade sob sol)
- Compatível com arquitetura PWA offline-first
- TDD será seguido
- Componentes independentes via CSS custom properties
- TypeScript com tipos explícitos
- Contraste WCAG AAA e performance 60fps
- Persistência de dados com fallback gracioso

Nenhuma justificativa de complexidade adicional é necessária.
