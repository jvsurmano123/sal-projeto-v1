<!--
SYNC IMPACT REPORT
==================
Version change: TEMPLATE (não versionado) → 1.0.0
Bump rationale: Ratificação inicial — preenchimento de todos os placeholders
com princípios concretos (PWA, qualidade, modularidade, TDD). Primeira
versão governante do projeto, portanto MAJOR = 1.

Principles (definidos nesta ratificação):
  - I.   PWA-First Architecture (offline-first, installable, performante)
  - II.  Modularidade e Arquitetura em Camadas
  - III. Test-Driven Development (NÃO-NEGOCIÁVEL)
  - IV.  Quality Gates Rígidos (pré-deploy)
  - V.   Integridade de Dados e Sync Offline/Online

Added sections:
  - Core Principles (5 princípios)
  - Technical Constraints & PWA Standards
  - Development Workflow & Quality Gates
  - Governance

Removed sections: nenhuma (ratificação inicial).

Templates status:
  ✅ .specify/memory/constitution.md                 (este arquivo)
  ⚠  .specify/templates/plan-template.md             (revisar "Constitution Check" para referenciar princípios I–V)
  ⚠  .specify/templates/spec-template.md             (nota: cenários de offline/PWA e critérios de sucesso mensuráveis alinhados a PWA)
  ⚠  .specify/templates/tasks-template.md            (nota: testes passam a ser OBRIGATÓRIOS — remover "Tests are OPTIONAL")
  ✅ CLAUDE.MD / AGENTS.md                           (guia de runtime; conteúdo permanece compatível)

Follow-up TODOs: nenhum. Todas as datas e valores estão definidos.
-->

# Sal Distribuição Constitution

## Core Principles

### I. PWA-First Architecture

Toda funcionalidade do produto MUST ser projetada como uma Progressive Web App
de primeira classe. Isto significa:

- **Offline-first**: telas e fluxos de uso rotineiro MUST funcionar sem rede,
  usando IndexedDB (via `idb-keyval`) como fonte local autoritativa e Supabase
  como fonte remota de sincronização.
- **Instalável**: o app MUST manter `manifest.webmanifest` válido (ícones,
  `display: standalone`, `theme_color`, `background_color`, `scope`, `start_url`).
- **Service Worker**: o SW é gerenciado exclusivamente via `vite-plugin-pwa` +
  Workbox. Estratégias de cache MUST ser explícitas por rota/recurso
  (`CacheFirst` para estáticos imutáveis, `StaleWhileRevalidate` para assets
  dinâmicos, `NetworkFirst` com fallback offline para APIs).
- **Performance budget**: LCP ≤ 2.5s em 4G simulado, TTI ≤ 3.5s, bundle inicial
  JS ≤ 250KB gzipped por rota. Regressões MUST bloquear o deploy.
- **Resiliência**: o app MUST detectar estado online/offline e comunicar o
  usuário via UI consistente; nenhuma interação crítica MUST falhar
  silenciosamente por ausência de rede.

**Rationale**: o produto é usado em campo (fazendas, áreas rurais) onde a
conectividade é intermitente. PWA não é um "plus", é um requisito operacional
do domínio.

### II. Modularidade e Arquitetura em Camadas

O código MUST seguir separação rígida de responsabilidades:

- **Camadas**: `ui` (componentes React puros) → `hooks`/`state` (lógica de
  orquestração) → `services` (regras de negócio, sync, cache) → `data`
  (IndexedDB + Supabase). Dependências MUST fluir em uma única direção (UI
  depende de serviços; serviços NUNCA importam componentes).
- **Feature folders**: cada feature MUST viver em `src/features/<nome>/` com
  seus próprios `components/`, `hooks/`, `services/`, `types/`, `tests/`.
  Código compartilhado vive em `src/shared/`.
- **Contratos explícitos**: toda comunicação entre camadas/features MUST usar
  tipos TypeScript nomeados e exportados; `any` é PROIBIDO exceto em limites
  de integração comprovadamente inevitáveis (e justificados em comentário).
- **Componentes ≤ 200 linhas**: arquivos de componente acima desse limite
  MUST ser decompostos. Funções ≤ 50 linhas; profundidade de aninhamento ≤ 3.
- **Sem acoplamento a infraestrutura na UI**: componentes NUNCA chamam
  Supabase, IndexedDB ou `fetch` diretamente; sempre via hook/service.

**Rationale**: modularidade previne que "uma mudança no mapa quebre o cadastro
de lote". Limites arquiteturais tornam regressões localizáveis e o código
sustentável conforme o projeto cresce.

### III. Test-Driven Development (NÃO-NEGOCIÁVEL)

TDD é OBRIGATÓRIO para todo código novo e para correção de bugs:

- **Ciclo Red → Green → Refactor**: o teste MUST ser escrito e MUST falhar
  antes da implementação. Commits que introduzem código de produção sem teste
  correspondente MUST ser rejeitados em revisão.
- **Bug fix**: todo bug MUST começar por um teste de regressão que falha,
  seguido pela correção que o faz passar.
- **Pirâmide de testes**:
  - Unitários (Vitest + Testing Library) — maioria. Cobrem lógica pura,
    hooks, services, utilitários.
  - Integração (Vitest + `jsdom` + mocks de Supabase/IndexedDB) — fluxos
    entre camadas (ex.: sync offline→online).
  - E2E (Playwright) — jornadas críticas (login, cadastro de lote,
    transferência, modo offline/online).
- **Cobertura mínima**: 80% global em linhas e branches; 100% para código em
  `src/features/*/services/` e `src/shared/`. Coverage regressivo bloqueia PR.
- **Determinismo**: testes MUST ser determinísticos (sem `sleep`, sem ordem
  implícita). Flakes tratados como bug bloqueante.
- **Dados de teste**: uso de factories tipadas; nunca fixtures compartilhadas
  mutáveis entre testes.

**Rationale**: o produto manipula dados de negócio do cliente (lotes, pastos,
distribuição). Regressão silenciosa é inaceitável. TDD é o único mecanismo
provado para manter a taxa de defeitos baixa à medida que a base cresce.

### IV. Quality Gates Rígidos (Pré-Deploy)

Nenhum commit chega a `main`/deploy sem atravessar, em ordem, TODOS os gates:

1. **Type check estrito**: `tsc --noEmit` com `strict: true`,
   `noUncheckedIndexedAccess: true`, `noImplicitOverride: true`. Zero erros.
2. **Lint**: `eslint .` com regras `typescript-eslint`, `react-hooks`,
   `react-refresh`. Zero warnings em código novo; warnings herdados documentados.
3. **Formatação**: projeto MUST usar um formatter determinístico (Prettier ou
   equivalente) rodado em pre-commit.
4. **Testes**: `vitest run` + `playwright test` verdes. Zero testes pulados
   (`.skip`) sem issue rastreada.
5. **Coverage**: meta do Princípio III atingida.
6. **Build de produção**: `vite build` sem warnings de bundle; verificação
   automatizada do performance budget do Princípio I.
7. **Auditoria de dependências**: `npm audit` sem vulnerabilidades high/critical;
   lockfile commitado e verificado.
8. **Revisão humana**: ao menos 1 aprovação em PR; complexidade adicionada
   MUST ser justificada na descrição.

Gates são executados em CI e MUST ser espelháveis localmente via `npm run`
scripts (`lint`, `test:run`, `test:coverage`, `build`).

**Rationale**: qualidade só é real quando é automatizada e bloqueante. Gates
manuais são ignorados sob pressão de prazo; gates de CI não são.

### V. Integridade de Dados e Sync Offline/Online

Os dados do cliente são o ativo mais crítico. Regras inegociáveis:

- **Sem perda de dados offline**: operações de escrita feitas offline MUST ser
  persistidas em IndexedDB com ID local e enfileiradas para sync. A fila MUST
  sobreviver a recarga de página e fechamento do app.
- **Sync idempotente**: o mecanismo de sincronização com Supabase MUST ser
  idempotente (reprocessar a mesma operação não gera duplicatas) e resolver
  conflitos com política explícita documentada por entidade (ex.:
  last-write-wins com timestamp server, ou merge manual sinalizado na UI).
- **Validação em duas camadas**: dados MUST ser validados no cliente (antes
  de persistir local) e no servidor (RLS + checks no Supabase/Postgres).
  Nunca confiar apenas no cliente.
- **Migrations versionadas**: alterações de schema no Supabase MUST passar
  por migrations versionadas e revisadas; o MCP do Supabase é o canal
  obrigatório para entender/aplicar mudanças de banco.
- **Observabilidade mínima**: erros de sync, falhas de rede e conflitos MUST
  ser logados de forma estruturada (console em dev; sink configurável em prod)
  com informação suficiente para diagnóstico sem vazar PII.

**Rationale**: sem garantias fortes de integridade no par offline/online, o
modelo de negócio do app colapsa. Este princípio protege o dado do cliente
acima de qualquer otimização.

## Technical Constraints & PWA Standards

Stack obrigatória (alterações requerem emenda desta constituição):

- **Linguagem**: TypeScript 6.x com `strict` habilitado.
- **Framework**: React 19.x + Vite 8.x.
- **PWA**: `vite-plugin-pwa` + família `workbox-*`.
- **Persistência local**: `idb-keyval` sobre IndexedDB.
- **Backend/BaaS**: Supabase (PostgreSQL + Auth + Storage + RLS).
- **Roteamento**: React Router 7.x.
- **Testes**: Vitest + Testing Library + jsdom + Playwright.
- **Lint/format**: ESLint 9.x (flat config) + Prettier (ou equivalente
  documentado).
- **Documentação**: toda documentação funcional do projeto MUST ser em
  português do Brasil (pt-BR), alinhada ao guia de runtime `CLAUDE.MD`.

Padrões de UI/UX:

- Contraste WCAG AA mínimo (AAA quando viável), suporte a dark mode já
  ratificado, componentes acessíveis via teclado.
- Nenhum uso de `any`, `as unknown as` ou `@ts-ignore` sem justificativa
  inline e issue rastreada.

Segurança:

- Variáveis sensíveis NUNCA em código/commits; uso de `.env` local e
  secrets do provedor em CI/Deploy.
- Supabase RLS ativo em TODAS as tabelas acessadas pelo cliente.

## Development Workflow & Quality Gates

Fluxo padrão:

1. **Specify** (`/speckit.specify`): escrever/atualizar a spec em pt-BR.
2. **Plan** (`/speckit.plan`): ao final, executar Constitution Check contra
   os 5 princípios. Violações vão para "Complexity Tracking" com justificativa.
3. **Tasks** (`/speckit.tasks`): tarefas de teste MUST preceder tarefas de
   implementação correspondentes (reflexo direto do Princípio III).
4. **Implement** (`/speckit.implement`): TDD real, commits pequenos,
   mensagens convencionais (`feat:`, `fix:`, `test:`, `refactor:`, `docs:`,
   `chore:`).
5. **PR**: descrição MUST enumerar qual(is) princípio(s) a mudança impacta e
   evidenciar passagem dos Quality Gates.
6. **Deploy**: apenas a partir de `main` com CI verde e build de produção
   validado contra o performance budget.

Revisão de código:

- Revisor MUST validar Princípios I–V na leitura do diff.
- Complexidade "porque pode ser útil depois" é rejeitada (YAGNI).
- Refatorações MUST ter teste que prove equivalência comportamental.

## Governance

Autoridade:

- Esta constituição SUPERA quaisquer práticas informais, preferências
  individuais ou padrões implícitos. Em caso de conflito entre esta
  constituição e um guia de runtime (`CLAUDE.MD`, `AGENTS.md`, READMEs de
  features), a constituição prevalece.

Emendas:

- Toda emenda MUST (1) ser proposta em PR dedicado alterando este arquivo,
  (2) documentar a motivação, (3) atualizar o Sync Impact Report no topo,
  (4) bumpar `Version` conforme SemVer, (5) propagar consistência para os
  templates dependentes listados no Sync Impact Report.

Versionamento:

- **MAJOR**: remoção/redefinição incompatível de princípio ou regra de
  governança.
- **MINOR**: novo princípio ou expansão material de orientação existente.
- **PATCH**: clarificações, correções de redação, refinamentos não-semânticos.

Conformidade:

- Todo PR MUST responder implicitamente à pergunta: "este diff respeita os
  5 princípios?". Revisores MUST rejeitar PRs que violem princípios sem
  justificativa registrada em "Complexity Tracking" do plano correspondente.
- Auditoria trimestral: revisar se a constituição ainda reflete a realidade
  operacional; emendar se não refletir.
- Guia de runtime (`CLAUDE.MD`) MUST ser mantido consistente com esta
  constituição; divergências tratadas como bug de documentação.

**Version**: 1.0.0 | **Ratified**: 2026-04-22 | **Last Amended**: 2026-04-22
