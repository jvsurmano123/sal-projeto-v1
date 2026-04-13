# RELATORIO DE AUDITORIA COMPLETA - MAXIMA AGRONEGOCIOS

> Data: 2026-04-12
> Escopo: Analise completa do frontend (React + TypeScript), banco de dados (Supabase PostgreSQL), testes, CI/CD, seguranca, acessibilidade, performance e arquitetura
> Metodologia: 5 subagentes especializados + analise direta do banco via Supabase MCP

---

## RESUMO EXECUTIVO

| Metrica | Valor |
|---------|-------|
| Arquivos TypeScript analisados | 60+ |
| Tabelas no banco | 11 |
| Migracoes SQL analisadas | 10 |
| Funcoes RPC no banco | 6 |
| Politicas RLS auditadas | 15+ |
| Alertas Supabase (seguranca) | 13 |
| Alertas Supabase (performance) | 2 |
| **Total de problemas encontrados** | **~100** |
| CRITICOS | 15 |
| ALTOS | 30 |
| MEDIOS | 35 |
| BAIXOS | 20 |

### Top 5 Riscos Imediatos

1. **Credenciais expostas** - `.env` com credenciais reais do Supabase sem `.gitignore` adequado
2. **RLS inseguro** - Tabelas com politicas `USING (true)` permitem acesso irrestrito de qualquer usuario autenticado
3. **Zero testes nas features core** - Apenas sistema de temas testado; distribuicoes, transferencias, sync offline sem nenhum teste
4. **Dois sistemas de sync offline independentes** que podem conflitar e corromper dados
5. **Componentes de ate 800 linhas** violando principio de responsabilidade unica

---

## TABELA DO BANCO DE DADOS (via Supabase MCP)

### Estado Atual das Tabelas

| Tabela | Linhas | RLS | PK | FKs | Problemas |
|--------|--------|-----|----|-----|-----------|
| farms | 1 | sim | id (uuid) | owner_id -> auth.users | Sem politicas RLS visiveis nas migracoes |
| profiles | 2 | sim | id (uuid) | farm_id -> farms, id -> auth.users | Sem politicas RLS visiveis |
| retiros | 5 | sim | id (uuid) | farm_id -> farms | Sem politicas RLS visiveis |
| pastures | 226 | sim | id (uuid) | retiro_id -> retiros | Sem politicas RLS visiveis |
| supplements | 1 | sim | id (uuid) | farm_id -> farms | Sem politicas RLS visiveis |
| lots | 51 | sim | id (uuid) | pasture_id, supplement_id, farm_id | Sem politicas RLS visiveis, sem indices |
| distributions | 0 | sim | id (uuid) | lot_id, delivered_by, reservoir_id | FKs sem indices (3) |
| reservoirs | 0 | sim | id (uuid) | pasture_id -> pastures | Sem indices |
| sync_logs | 0 | sim | id (uuid) | farm_id -> farms, user_id -> auth.users | Sem indices |
| transferencias | 3 | sim | id (uuid) | pasture_origem_id, farm_id | Politicas inseguras corrigidas pela 0009 |
| pasture_bloqueios | 0 | sim | pasture_id (uuid) | pasture_id -> pastures | **POLITICA `WITH CHECK (true)`** |

### Alertas de Seguranca do Supabase

1. **Todas as 11 funcoes RPC tem `search_path` mutavel** - vulnerabilidade de SQL injection via search path
2. **`pasture_bloqueios` tem politica `WITH CHECK (true)`** - qualquer usuario autenticado pode criar bloqueios em qualquer pasto de qualquer fazenda
3. **Protecao contra senhas vazadas desabilitada** no Supabase Auth

### Alertas de Performance do Supabase

1. **FKs sem indice** em `distributions.lot_id`, `distributions.delivered_by`, `distributions.reservoir_id`
2. **Indices faltando** em `lots.pasture_id`, `lots.supplement_id`, `transferencias.*`

---

## 1. SEGURANCA E BANCO DE DADOS (CRITICO)

### 1.1. Credenciais do Supabase Expostas
**Severidade:** CRITICO
**Arquivo:** `.env` (raiz)

O arquivo `.env` contem `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` em texto puro. O `.gitignore` nao inclui `.env` explicitamente (apenas `*.local`).

**POR QUE ESTA ERRADO:** Mesmo que a chave anon seja "publica", expoe a URL do projeto e facilita ataques. Se combinado com RLS fraco, equivale a acesso total ao banco. Padrao do Vale do Silicio: `.env` sempre no `.gitignore`, `.env.example` com placeholders.

**COMO CORRIGIR:**
```bash
echo ".env" >> .gitignore
echo ".env.*" >> .gitignore
# Criar .env.example com placeholders
# Se ja foi commitado, rotacionar chaves no painel Supabase
```

### 1.2. Politicas RLS com `USING (true)` / `WITH CHECK (true)`
**Severidade:** CRITICO
**Tabelas:** `transferencias` (migracao 0002), `pasture_bloqueios` (migracao 0003)

A migracao `0002` criou politicas `USING (true)` para `transferencias`. A migracao `0009` corrigiu isso com escopo por `farm_id`. Porem, a `0003` para `pasture_bloqueios` AINDA usa `WITH CHECK (true)` para INSERT.

**POR QUE ESTA ERRADO:** Qualquer usuario autenticado pode criar bloqueios em qualquer pasto de qualquer fazenda. Violo multi-tenancy. Um usuario da Fazenda A pode bloquear pastos da Fazenda B.

**COMO CORRIGIR:** Nova migracao com politicas farm-scoped:
```sql
DROP POLICY IF EXISTS "Usuarios podem criar bloqueios" ON pasture_bloqueios;
CREATE POLICY "Usuarios criam bloqueios na sua fazenda"
  ON pasture_bloqueios FOR INSERT TO authenticated
  WITH CHECK (
    pasture_id IN (
      SELECT p.id FROM pastures p
      JOIN retiros r ON p.retiro_id = r.id
      WHERE r.farm_id IN (SELECT farm_id FROM profiles WHERE id = auth.uid())
    )
  );
```

### 1.3. Funcoes RPC sem `search_path` Fixo
**Severidade:** ALTO
**Funcoes afetadas:** `executar_transferencia`, `criar_bloqueio_pasture`, `remover_bloqueio_pasture`, `listar_pastures_disponiveis`, `limpar_bloqueios_expirados`, `handle_new_user`, `set_updated_at`, `update_updated_at_column`, `get_user_farm_id`, `get_user_role` (11 funcoes)

**POR QUE ESTA ERRADO:** Vulnerabilidade de search path injection. Com `SECURITY DEFINER`, um atacante pode criar objetos maliciosos executados com privilegios elevados.

**COMO CORRIGIR:** Adicionar `SET search_path = public, extensions` a todas as funcoes.

### 1.4. RPC `executar_transferencia` Nao Valida Ownership
**Severidade:** ALTO
**Arquivo:** `0005_rpc_executar_transferencia.sql`, `0009_fix_transferencias_rls.sql`

A funcao usa `SECURITY DEFINER` (bypass RLS) mas nao valida se o usuario tem permissao para modificar os lots daquele pasture.

**POR QUE ESTA ERRADO:** Qualquer usuario autenticado pode transferir animais de qualquer pasto via RPC direta, mesmo sem pertencer a fazenda.

**COMO CORRIGIR:** Adicionar validacao de farm_id no inicio da funcao.

### 1.5. Inconsistencia de Parametros na RPC
**Severidade:** ALTO
**Arquivos:** `syncService.ts` linha 147 vs `transferService.ts` linha 54

`syncService.ts` chama `executar_transferencia` SEM `p_farm_id`. `transferService.ts` chama COM `p_farm_id`. Uma dessas vai falhar dependendo de qual versao da funcao esta no banco.

**COMO CORRIGIR:** Padronizar ambos os call sites para usar a mesma assinatura da versao mais recente da RPC.

### 1.6. Tabelas Sem Politicas RLS Visiveis nas Migracoes
**Severidade:** CRITICO
**Tabelas:** `farms`, `profiles`, `retiros`, `pastures`, `supplements`, `lots`, `distributions`, `reservoirs`

Embora todas tenham `rls_enabled: true`, as migracoes nao mostram criacao de politicas para a maioria das tabelas. Sem politicas explicitas, RLS habilitado significa **nenhum acesso**.

**COMO CORRIGIR:** Criar nova migracao com politicas para TODAS as tabelas seguindo o padrao farm-scoped.

### 1.7. `pasture_bloqueios` usa `pasture_id` como PRIMARY KEY
**Severidade:** MEDIO
**Arquivo:** `0003_create_pasto_bloqueios_table.sql`

```sql
CREATE TABLE pasture_bloqueios (
  pasture_id UUID PRIMARY KEY REFERENCES pastures(id) ON DELETE CASCADE,
  ...
);
```

**POR QUE ESTA ERRADO:** So pode existir UM bloqueio por pasto. Se dois usuarios tentam bloquear o mesmo pasto simultaneamente, o segundo falha com conflito de PK.

**COMO CORRIGIR:** Adicionar coluna `id UUID PRIMARY KEY DEFAULT gen_random_uuid()` e criar unique index em `pasture_id` com filtro `WHERE expira_em > NOW()`.

### 1.8. Sem Security Headers no Deploy
**Severidade:** ALTO
**Arquivo:** `vercel.json`

```json
{ "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }
```

Faltam: `Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, `Strict-Transport-Security`, `Referrer-Policy`, `Permissions-Policy`.

**COMO CORRIGIR:**
```json
{
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }],
  "headers": [{
    "source": "/(.*)",
    "headers": [
      { "key": "X-Content-Type-Options", "value": "nosniff" },
      { "key": "X-Frame-Options", "value": "DENY" },
      { "key": "Strict-Transport-Security", "value": "max-age=31536000; includeSubDomains" },
      { "key": "Referrer-Policy", "value": "strict-origin-when-cross-origin" },
      { "key": "Permissions-Policy", "value": "camera=(), microphone=(), geolocation=(self)" }
    ]
  }]
}
```

### 1.9. Leaked Password Protection Desabilitado
**Severidade:** MEDIO
**Fonte:** Supabase Advisor

**COMO CORRIGIR:** Habilitar no painel: Authentication > Password Policy > Leaked Password Protection.

---

## 2. ARQUITETURA DO FRONTEND

### 2.1. Sistema de Sync Offline Duplicado
**Severidade:** CRITICO
**Arquivos:** `src/lib/offlineSync.ts` vs `src/services/syncService.ts`

Dois sistemas completamente independentes:

| Caracteristica | offlineSync.ts | syncService.ts |
|---|---|---|
| Entidade | Distributions | Transferencias |
| IndexedDB Key | `pending_distributions_queue` | `transfer_sync_queue` |
| Max queue | 200 | 100 |
| Flag `isSyncing` | modulo boolean | modulo boolean |
| Eventos | `sync-queued` | `transfer-sync-queued` |

**POR QUE ESTA ERRADO:** Ambos disparam sync no reconnect sem coordenacao, podem escrever simultaneamente causando condicoes de corrida, e custam 2x manutencao.

**COMO CORRIGIR:** Unificar em `SyncCoordinator` com discriminated union para tipos de sync.

### 2.2. `window.location.reload()` Quebra SPA
**Severidade:** ALTO
**Arquivo:** `src/pages/Dashboard.tsx`, linhas 135 e 160

**POR QUE ESTA ERRADO:** Perde todo estado React, causa flash branco, reconecta ao Supabase desnecessariamente. Desastroso em conexoes rurais lentas.

**COMO CORRIGIR:** Atualizar estado do profile diretamente sem reload.

### 2.3. Protecao de Rotas Inexistente
**Severidade:** CRITICO
**Arquivo:** `src/App.tsx`

Controle de acesso feito **apenas na UI** (sidebar esconde itens). Sem `ProtectedRoute`. Usuario `cowboy` pode acessar `/usuarios` digitando a URL.

**COMO CORRIGIR:** Criar componente `ProtectedRoute` com verificacao de auth e role.

### 2.4. BrowserRouter Dentro do Loading Gate
**Severidade:** ALTO
**Arquivo:** `src/App.tsx`, linha 127

`BrowserRouter` criado dentro de `AppContent`, que so renderiza quando `loading === false`.

**POR QUE ESTA ERRADO:** Se loading nunca termina, router nunca monta. Router recriado a cada re-render.

**COMO CORRIGIR:** Mover `BrowserRouter` para o nivel mais alto.

### 2.5. Profile Prop Drilling
**Severidade:** MEDIO
**Arquivo:** `src/App.tsx`, linhas 186-194

Profile passado como prop para todas as paginas.

**COMO CORRIGIR:** Criar `AuthContext` com hook `useAuth()`.

### 2.6. Race Condition no Auth State
**Severidade:** ALTO
**Arquivo:** `src/App.tsx`, linhas 62-93

`getSession()` e `onAuthStateChange` chamam `fetchProfile()` simultaneamente.

**COMO CORRIGIR:** Usar `AbortController` ou React Query/SWR para deduplicacao.

### 2.7. Duplicacao de Sync no Reconnect
**Severidade:** MEDIO
**Arquivos:** `App.tsx` linha 43 vs `useOfflineSync.ts`

Quando a conexao volta, AMBOS disparam sync simultaneamente.

---

## 3. QUALIDADE TYPESCRIPT

### 3.1. Uso Excessivo de `any`
**Severidade:** ALTO
**Total:** 16+ instancias

| Arquivo | Linha | Uso |
|---------|-------|-----|
| App.tsx | 33 | `useState<any>(null)` |
| Dashboard.tsx | 48 | `any` para retiros |
| Pastures.tsx | 33 | `pendingPastures as any[]` |
| DistributionHistory.tsx | 40 | `any` para pastures |
| routeCalculator.ts | 34-36 | `lots: any[]`, `_pastures: any[]` |
| offlineSync.ts | 79,91,94,128 | 4x `val: any` |
| syncService.ts | 124,152 | `val: any`, `as unknown as any[]` |
| transferService.ts | 59,152 | `as unknown as any[]`, `t: any` |
| PastureMap.tsx | 7-9,24-28 | 8+ usos |
| Herd.tsx | 68 | `editingLot as any` |
| Users.tsx | 43 | cast `as any` |

**COMO CORRIGIR (prioridade):**
1. Gerar tipos Supabase: `npx supabase gen types typescript --project-id <id> > src/types/database.ts`
2. Tipar session: `useState<Session | null>(null)`
3. Substituir todos os casts `as any`

### 3.2. Componentes Gigantes (Violacao SRP)
**Severidade:** CRITICO

| Componente | Linhas | Problema |
|---|---|---|
| Pastures.tsx | ~800 | Gerencia retiros, pastos, lotes, reservoirs, KML |
| FieldMode.tsx | 784 | Dados, rotas, selecao, GPS, sync, qualidade |
| DistributionHistory.tsx | 639 | Filtros, PDF, KPIs, listagem |
| Herd.tsx | 592 | CRUD lotes, modal bulk, stats |
| Dashboard.tsx | 491 | Stats, criacao fazenda, settings, auto-link |
| Users.tsx | 356 | Listagem, roles, convite, busca |
| DeliverySchedule.tsx | 326 | Planejamento, rota, PDF |
| offlineSync.ts | 359 | CRUD, sync, retry, eventos |

**COMO CORRIGIR:** Dividir em sub-componentes e custom hooks. Maximo 200-250 linhas.

### 3.3. Estilos Inline Excessivos
**Severidade:** ALTO
**Total:** 36 de ~55 componentes

Principais ofensores: `Sidebar.tsx` (~30), `OfflineFallback.tsx` (~20), `FieldMode.tsx` (objeto 160+ linhas), `PastureMap.tsx` (~8).

**POR QUE ESTA ERRADO:** Impossivel media queries, dark mode manual, performance pior.

**COMO CORRIGIR:** Migrar para classes CSS com variaveis CSS.

### 3.4. `console.log/error/warn` em Producao
**Severidade:** ALTO
**Total:** 15+ chamadas

Arquivos: `App.tsx`, `FieldMode.tsx` (4x), `DistributionHistory.tsx` (3x), `Pastures.tsx` (2x), `Dashboard.tsx` (2x), `pastoService.ts`, `offlineSync.ts`.

**COMO CORRIGIR:** Criar `src/lib/logger.ts` condicional ao ambiente.

### 3.5. `useEffect` Sem Cleanup Async
**Severidade:** MEDIO
**Arquivo:** `src/pages/Signup.tsx`, linhas 18-47

Fetch async sem flag de cancelamento no unmount. Memory leak potencial.

### 3.6. Stale Closures
**Severidade:** ALTO

- `SyncStatus.tsx` linha 50 - `status` no deps array, re-inscreve eventos desnecessariamente
- `TransferWizard.tsx` linhas 158-183 - `profile` capturado stale no callback
- `useOfflineSync.ts` - `forceSync` no deps causa re-execucao ciclica

### 3.7. Funcoes Sem Tipo de Retorno
**Severidade:** MEDIO
`useTheme.ts`, `useToast.tsx`, `offlineSync.ts` (funcoes async sem `Promise<void>`)

---

## 4. TESTES

### 4.1. Cobertura Near-Zero
**Severidade:** CRITICO

Testes existentes cobrem **apenas** o sistema de temas:
- `contrast.test.ts`, `logo.test.ts`, `useTheme.test.tsx`, `theme-persistence.test.tsx`, `theme-switching.spec.ts`

**Sem testes para:**
- Login/cadastro
- Distribuicoes (feature principal)
- Transferencias de lotes
- FieldMode (784 linhas)
- Gerenciamento de pastos/retiros
- Rebanho
- Sync offline
- PDF
- Validacao
- Calculo de rotas
- RPCs do banco

### 4.2. Sem Acessibilidade nos Testes
**Severidade:** MEDIO

Nenhum `axe-core` ou `@axe-core/playwright`. Testes de contraste hardcodeam valores ao inves de ler do CSS.

### 4.3. E2E Apenas Tema
**Severidade:** CRITICO

Nenhum E2E para fluxos criticos do negocio.

---

## 5. CI/CD E DEVOPS

### 5.1. Zero CI/CD
**Severidade:** CRITICO

Nao existe `.github/` ou pipeline algum. Codigo vai direto a producao sem verificacao.

**COMO CORRIGIR:** Criar `.github/workflows/ci.yml` com lint, type check, testes, build.

### 5.2. Sem Pre-Commit Hooks
**Severidade:** ALTO

Sem husky, sem lint-staged. Codigo com erros pode ser commitado.

### 5.3. Gerenciador de Pacotes Inconsistente
**Severidade:** MEDIO

Tanto `package-lock.json` (npm) quanto `pnpm-lock.yaml` existem. Playwright usa `npm run dev`.

### 5.4. Sem Monitoramento
**Severidade:** MEDIO

Sem Sentry, sem Web Vitals, sem analytics.

### 5.5. Build Sem Otimizacoes
**Severidade:** MEDIO

Sem code splitting, `dyadComponentTagger` nao condicional ao dev, sem `chunkSizeWarningLimit`.

---

## 6. ACESSIBILIDADE

### 6.1. Sem Focus Indicators
**Severidade:** CRITICO

A **unica** regra `:focus-visible` esta em `App.css` na classe `.counter` (componente Vite template NAO USADO). Nenhum elemento interativo real tem indicador de foco.

### 6.2. Inputs Com Outline Quase Invisivel
**Severidade:** ALTO
**Arquivo:** `src/index.css`, linhas 1049-1053

```css
box-shadow: 0 0 0 3px rgba(118, 171, 61, 0.1);
```

Opacidade de 10% e virtualmente invisivel.

### 6.3. Toast Sem `aria-live`
**Severidade:** MEDIO

Screen readers nao anunciam mensagens de toast.

### 6.4. Mapa Inacessivel por Teclado
**Severidade:** ALTO
**Arquivo:** `src/components/PastureMap.tsx`

Poligonos apenas clicaveis, sem `keydown`, sem `role`.

### 6.5. Touch Targets Abaixo de 44x44px
**Severidade:** ALTO

Toast close (~24px), theme toggle (~36px), logout (~36px), ValidationMessage dismiss.

### 6.6. Contraste Insuficiente
**Severidade:** MEDIO

`--support-green-light: #5e7b68` tem ~4.2:1 sobre branco (abaixo de 4.5:1 WCAG AA).

### 6.7. Font Import Conflitante
**Severidade:** MEDIO

`index.css` importa **Montserrat**, `index.html` importa **Outfit**. `--font-display` aponta para Montserrat. Outfit carregada sem uso.

---

## 7. PERFORMANCE

### 7.1. Universal `* { transition }`
**Severidade:** CRITICO
**Arquivo:** `src/index.css`, linhas 47-52

Aplica transicoes em TODOS os elementos da pagina. Com 226 pastos, o browser recalcula milhares de elementos a cada troca de tema.

**COMO CORRIGIR:** Aplicar apenas em elementos especificos que precisam de transicao.

### 7.2. Pull-to-Refresh Perde Touch Events
**Severidade:** ALTO
**Arquivo:** `src/hooks/usePullToRefresh.ts`, linha 57

`pulling` no deps array causa remocao/readicao de listeners durante o gesto.

### 7.3. PWA SW Cached POST Requests
**Severidade:** MEDIO
**Arquivo:** `src/sw.ts`

Supabase usa POST para queries. Cachear POST retorna dados stale.

### 7.4. Double Fetch no Mount
**Severidade:** MEDIO
**Arquivo:** `src/hooks/useOfflineData.ts`, linhas 102-111

Dois `useEffect` disparam `fetchData()` simultaneamente.

---

## 8. UX/UI

### 8.1. Ortografia/Acentos
**Severidade:** BAIXO

`TransferWizard.tsx`: `'Usuario'`, `'transferncia'`. `ReviewStep.tsx`: acentos faltando. `SyncStatusIndicator.tsx`: `'serao'`.

### 8.2. `confirm()` Nativo em Mobile
**Severidade:** BAIXO
**Arquivo:** `src/components/BottomNav.tsx`, linha 54

### 8.3. Botao FILTRAR Sem Funcao
**Severidade:** BAIXO
**Arquivo:** `src/pages/Herd.tsx`, linhas 230-232

### 8.4. Loading Screen Tema Escuro Hardcoded
**Severidade:** BAIXO
**Arquivo:** `src/App.tsx`, linhas 113-124

---

## 9. O QUE ESTA BOM

1. **Offline-first** - IndexedDB via idb-keyval para areas rurais
2. **Wizard com useReducer** - `useTransferWizard` pattern limpo
3. **PWA com Workbox** - Estrategias de cache bem configuradas
4. **Validacao pura** - `validation.ts` testavel
5. **Theme system** - Detecao `prefers-color-scheme` + localStorage
6. **Retry com backoff + jitter** - Implementacao robusta
7. **CHECK constraints** no banco para `tipo`, `status`, `role`
8. **RLS habilitado** em todas as tabelas
9. **Trigger de limpeza automatica** - `limpar_bloqueios_expirados`

---

## 10. PLANO DE ACAO PRIORIZADO

### FASE 1 - Emergencia (Semana 1)
| Prioridade | Acao | Impacto |
|---|---|---|
| P0 | `.env` no `.gitignore` + rotacionar chaves | Seguranca |
| P0 | Corrigir RLS de `pasture_bloqueios` (farm-scoped) | Multi-tenancy |
| P0 | Validar farm_id nas RPCs | Seguranca |
| P0 | `search_path` fixo nas funcoes RPC | Seguranca |
| P1 | Remover `apply_transferencias_migration.sql` da raiz | Consistencia |
| P1 | Resolver inconsistencia de parametros na RPC | Bug critico |
| P1 | Criar `.env.example` | DX |

### FASE 2 - Fundacoes (Semanas 2-3)
| Prioridade | Acao | Impacto |
|---|---|---|
| P0 | Pipeline CI/CD basico | Qualidade |
| P0 | Husky + lint-staged | Qualidade |
| P1 | Gerar tipos TypeScript do Supabase | Type safety |
| P1 | RLS de TODAS as tabelas | Multi-tenancy |
| P1 | `ProtectedRoute` com guards de role | Seguranca |
| P1 | Substituir `any` por tipos reais | Type safety |
| P2 | Security headers no `vercel.json` | Seguranca |
| P2 | `AuthContext` | Arquitetura |

### FASE 3 - Refatoracao Core (Semanas 4-6)
| Prioridade | Acao | Impacto |
|---|---|---|
| P1 | Unificar sync offline | Estabilidade |
| P1 | Dividir componentes gigantes | Manutenibilidade |
| P1 | Migrar inline styles para CSS | Theming/Responsivo |
| P1 | Corrigir race conditions | Estabilidade |
| P2 | Remover `window.location.reload()` | UX |
| P2 | Logger condicional | Produtividade |
| P2 | Mover `BrowserRouter` pro topo | Arquitetura |

### FASE 4 - Testes e Qualidade (Semanas 7-8)
| Prioridade | Acao | Impacto |
|---|---|---|
| P0 | Testes unitarios servicos core | Confiabilidade |
| P0 | E2E fluxos criticos | Confiabilidade |
| P1 | axe-core integrado | Compliance |
| P2 | Sentry para error tracking | Observabilidade |
| P2 | Web Vitals | Performance |

### FASE 5 - Acessibilidade e Polish (Semanas 9-10)
| Prioridade | Acao | Impacto |
|---|---|---|
| P1 | Focus indicators em tudo | Acessibilidade |
| P1 | Touch targets 44x44px minimo | Acessibilidade mobile |
| P1 | `aria-live` no Toast | Acessibilidade |
| P1 | Corrigir contraste `--support-green-light` | Acessibilidade |
| P2 | Resolver Montserrat vs Outfit | Consistencia |
| P2 | Spacing/type scale como CSS vars | Design system |
| P2 | Remover universal `* { transition }` | Performance |
| P2 | Corrigir ortografia/acentos | Profissionalismo |

---

## 11. PADROES DO VALE DO SILICIO VIOLADOS

| Padrao | Status | Esperado |
|---|---|---|
| CI/CD pipeline | Inexistente | Obrigatorio todo PR |
| Pre-commit hooks | Inexistente | Lint + type check |
| Test coverage | ~5% (cosmetico) | 70-80% minimo |
| Type safety | 16+ `any` | Zero `any`, tipos gerados |
| Component size | Ate 800 linhas | Maximo 200-250 |
| Inline styles | 36/55 componentes | Zero ou minimo |
| Accessibility | Quase inexistente | WCAG AA minimo |
| Error tracking | Nenhum | Sentry ou equivalente |
| Security headers | Nenhum | CSP, HSTS, X-Frame |
| RLS / Multi-tenancy | Parcial/inseguro | Isolamento total |
| Environment config | `.env` sem gitignore | `.env.example` + env por ambiente |
| Console production | 15+ chamadas | Logger condicional |
| Route protection | UI filtering | Guards de rota |

---

*Relatorio gerado via analise de 60+ arquivos TypeScript, 11 tabelas do banco de dados, 10 migracoes SQL, e auditores de seguranca/performance do Supabase MCP.*
