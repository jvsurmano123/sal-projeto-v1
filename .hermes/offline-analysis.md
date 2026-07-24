# Análise de Suporte Offline — Máxima Agronegócios

> **Data:** 23/07/2026
> **Propósito:** Mapear todas as features CRUD sem suporte offline explícito, identificar riscos de inconsistência e perda de dados.

---

## Arquitetura Offline Atual (O Que JÁ Funciona)

### Infraestrutura

| Componente | Estratégia | Detalhes |
|---|---|---|
| **Service Worker** (`src/sw.ts`) | `injectManifest` + Workbox | PWA com precaching de assets |
| **Cache de API** | `NetworkFirst` | Toda rota `*.supabase.co` cacheada por 24h (100 entradas, timeout de rede 3s) |
| **Cache de Páginas** | `NetworkFirst` | Navegação SPA cacheada por 7 dias |
| **Tile Leaflet** | `CacheFirst` | Map tiles OpenStreetMap cacheados por 30 dias |
| **Background Sync** | `sync` event listener | Registrado para `sync-distributions`, mas depende do SW estar ativo |

### Dados Offline (IndexedDB via `idb-keyval`)

| Mecanismo | Uso | TTL |
|---|---|---|
| `useOfflineData` hook | Hook genérico usado por Dashboard, Herd, Pastures (leitura), Users | 24h (padrão) |
| `offlineCache` lib | Cache estruturado usado pelo Field Mode (`farm`, `retiros`, `pastures`, `supplements`, `lots`) | 48h (field mode) |
| `offlineSync` lib | Fila de distribuições offline (`distributions`) | Retry exponencial até 5 tentativas |
| `mortalitySync` lib | Fila de mortalidade offline (registro de mortes) | Retry exponencial até 5 tentativas |
| `SyncService` lib | Fila de transferências offline | Retry exponencial até falha |

---

## 1. PASTURES (Pastagens)

### Listar Pastos ✅ Cache offline funcional
- Usa `usePastures` hook que internamente chama `useOfflineData` — faz cache em IndexedDB com TTL 24h.
- **Fallback funcional:** Se offline, dados cacheados são usados. Flag `isStale` indica dados desatualizados.

### Criar Pasto ❌ **SEM SUPORTE OFFLINE**
- `supabase.from('pastures').insert(...)` direto no `handleUpdatePasture` (PasturesPage.tsx:225-243).
- **Sem fila offline.** Se o usuário criar um pasto offline, a operação falha silenciosamente ou joga erro.
- **Risco:** Perda total da criação. Dados não são enfileirados.

### Editar Pasto ❌ **SEM SUPORTE OFFLINE**
- `supabase.from('pastures').update(...)` direto (PasturesPage.tsx:226-243).
- **Risco:** Perda da edição. Usuário pode passar minutos ajustando dados e perder tudo.

### Importar KML ❌ **SEM SUPORTE OFFLINE**
- Processamento do KML é local (DOMParser), mas o salvamento é `supabase.from('pastures').insert(toInsert)` direto (PastureImportacaoPage.tsx:295).
- **Risco:** O usuário pode importar dezenas de polígonos offline, configurar retiros, nomes, etc. — e perder tudo ao salvar.

### Deletar em Massa ❌ **SEM SUPORTE OFFLINE**
- Três chamadas Supabase encadeadas: `lots.update`, `reservoirs.delete`, `pastures.delete` (PasturesPage.tsx:191-223).
- **Risco:** Inconsistência grave. Se a rede cair no meio:
  - Lot pode ficar orfanado (pasture_id removido mas pasto não deletado)
  - Reservoir pode ser deletado sem o pasto
  - Estado intermediário corrompido

### Criar Reservatório (Cocho) ❌ **SEM SUPORTE OFFLINE**
- `supabase.from('reservoirs').insert(...)` direto (PasturesPage.tsx:298-302).
- **Risco:** Perda total.

---

## 2. HERD (Lotes)

### Ler Lotes ✅ Cache offline funcional
- `useHerd` hook com `useOfflineData`. Dados cacheados por 24h.
- **Fallback funcional:** Display de dados offline.

### Criar Lote (individual) ❌ **SEM SUPORTE OFFLINE**
- `supabase.from('lots').insert(...)` via `herdService.create()` (herdService.ts:15-24).
- **Risco:** Perda total do lote criado.

### Editar Lote ❌ **SEM SUPORTE OFFLINE**
- `supabase.from('lots').update(...)` via `herdService.update()` (herdService.ts:27-36).
- **Risco:** Perda da edição.

### Bulk Create ❌ **SEM SUPORTE OFFLINE**
- `supabase.from('lots').insert(lotsToInsert)` via `herdService.createBulk()` (herdService.ts:44-62).
- Bulk cria múltiplos lotes em uma transação.
- **Risco:** Perda de TODOS os lotes criados em massa se estiver offline. Dados de formulário preenchidos (potencialmente dezenas de linhas) perdidos completamente.

### Deletar Lote ❌ **SEM SUPORTE OFFLINE**
- `supabase.from('lots').delete()` via `herdService.delete()` (herdService.ts:39-42).
- **Risco:** Perda da operação. Nenhuma fila.

### Registrar Morte ParcialMENTE com suporte offline
- `mortalitySync` cria fila offline (`pending_deaths_queue`) e sincroniza via `supabase.rpc('registrar_morte')`.
- **✅ Suporta operação offline** com retry exponencial (5 tentativas).
- **⚠️** A reversão de morte (`revertDeath`) NÃO tem fila offline — é chamada direta.

---

## 3. DASHBOARD (Gráficos & Analytics)

### Cards de Resumo ✅ Cache offline funcional
- `useDashboard` usa `useOfflineData` para lots, retiros, pastures, farms, supplements.
- **Fallback funcional:** Cards mostram dados cacheados (até 24h de idade).

### Gráficos (ConsumptionChart, HeadcountChart, PlanVsActualChart) ⚠️ PARCIALMENTE com cache
- `useDistributionCharts` faz queries Supabase diretas **sem** `useOfflineData`.
- Os dados de `distributions` e `transferencias` são buscados direto — **sem cache offline**.
- **Risco:** Gráficos ficam vazios/quebrados offline. Usuário vê telas em branco.
- **TTL de refresh:** 5 minutos em background (`setInterval(fetchData, 5 * 60 * 1000)`).

### Retiro Distribution Chart ❌ **SEM SUPORTE OFFLINE**
- Mesma dependência de `useDistributionCharts` — dados de distribuição por retiro não são cacheados.
- **Risco:** Gráfico vazio offline.

### Onboarding / Criar Fazenda ❌ **SEM SUPORTE OFFLINE**
- `supabase.from('farms').insert(...)` e `supabase.from('profiles').update(...)` direto (DashboardPage.tsx:92-114).
- **Risco:** Usuário offline não consegue criar fazenda.

### Auto-link de Convite ❌ **SEM SUPORTE OFFLINE**
- Leitura de `localStorage` + Supabase direto. Se offline, falha silenciosamente.

---

## 4. SUPPLEMENTS (Estoque & Fabricação)

### Ler Estoque ✅ Cache offline funcional
- Não usa `useOfflineData` mas o SW faz cache NetworkFirst das APIs Supabase por 24h.
- **Fallback parcial:** Dados podem vir do cache HTTP do SW se já visitados.

### Criar/Editar Insumo (Ingrediente) ❌ **SEM SUPORTE OFFLINE**
- `supabase.from('supplement_ingredients').insert/update` direto (EstoquePage.tsx:241-246).
- **Risco:** Perda total.

### Deletar Insumo ❌ **SEM SUPORTE OFFLINE**
- `supabase.from('supplement_ingredients').delete()` direto (EstoquePage.tsx:274).
- **Risco:** Perda da operação.

### Fabricar Batida ❌ **SEM SUPORTE OFFLINE — RISCO CRÍTICO**
- Operação de 3 passos atômicos (Estoque + FabricacaoPage.tsx:228-269):
  1. Insert em `supplement_batches`
  2. Insert em `supplement_batch_ingredients`
  3. Update em `supplement_ingredients` (current_stock)
- **Risco altíssimo de inconsistência:** Se a rede cair após passo 1 ou 2:
  - Batida registrada mas ingredientes não debitados do estoque
  - Ou batida registrada, ingredientes debitados, mas update de estoque falhou
  - Estoque fica permanentemente inconsistente
  - **Sem transação, sem fila offline, sem rollback**

### Gerar PDF ✅ Funciona offline
- `jsPDF` é client-side puro. Funciona sem rede.

---

## 5. USERS (Equipe, Perfis, Roles)

### Listar Equipe ✅ Cache offline funcional
- `useTeam` hook usa `useOfflineData` para `profiles` e `retiros`.
- **Fallback funcional:** Exibe equipe cacheadas com indicador `isOffline` e `isStale`.
- **UI:** Badge "Offline" aparece. Botão "Sincronizar" destacado quando stale.

### Alterar Cargo ❌ **SEM SUPORTE OFFLINE**
- `supabase.rpc('atualizar_cargo_membro')` via `usersService.updateRole()`.
- **Risco:** Perda da operação. Nenhuma fila.

### Remover Membro ❌ **SEM SUPORTE OFFLINE**
- `supabase.rpc('remover_membro_equipe')` via `usersService.removeMember()`.
- **Risco:** Perda da operação.

### Vincular/Desvincular Retiro (Capataz) ❌ **SEM SUPORTE OFFLINE**
- `supabase.from('retiro_capatazes').insert/delete` via `usersService`.
- **Risco:** Perda da operação.

### Convidar Membro ✅ Funciona offline (parcial)
- Geração do link de convite é puramente client-side (concatena `${origin}/signup?invite=...`).
- **Funciona offline** — o link é copiado para clipboard.
- Mas o convite só é processado quando o convidado acessa online.

---

## 6. FIELD MODE (Modo Campo) — A Única Feature COM Offline Real

### Leitura de Dados ✅ Cache offline proativo
- `useFieldMode` carrega dados fresh sempre que online e faz cache explícito das 5 entidades (`farm`, `retiros`, `pastures`, `supplements`, `lots`) com TTL de **48h**.
- Quando offline, usa `getCachedOfflineData`.
- **Indicadores visuais:** `CacheStatus` mostra status online/offline, idade do cache, botão "Forçar Sincronia".

### Registro de Distribuição ✅ Suporta operação offline
- `addPendingDistribution` → fila IndexedDB (`pending_distributions_queue`).
- `finalizeSaving` salva na fila e dispara `syncPendingData` quando online.
- **Características:**
  - Anti-duplicação (10s window)
  - Validação local
  - Max 200 itens na fila
  - Retry exponencial (30s base, max 1h, 5 tentativas)
  - Chave de idempotência (UUID local como PK)
  - Eventos `sync-queued` / `sync-completed` para UI
- **Background Sync:** Registra `sync-distributions` via SW (pode não funcionar em todos os browsers).

### Fallback GPS ✅
- Se GPS falha, salva sem coordenadas (não bloqueia).

### Modo Retroativo ✅
- Suporta datas passadas offline. Data é incluída no payload da fila.

### **⚠️ Limitação:** Sem cache de `distributions` para consulta offline
- `loadCompletions` verifica DISTRIBUIÇÕES já feitas no dia — quando offline, só vê as que estão na fila pendente.
- Distribuições já sincronizadas por OUTRO usuário não aparecem como concluídas para quem está offline.
- Risco de **dupla distribuição** (dois vaqueiros distribuindo para o mesmo lote sem saber).

---

## 7. TRANSFERS (Transferências de Animais)

### Criação de Transferência ⚠️ PARCIAL
- `SyncService` (transferOffline) tem fila offline via `useTransferOffline`.
- **✅ Suporta operação offline** com fila e retry.
- **⚠️ Dados de referência** (pastos disponíveis) têm cache específico via `offlineCache.ts` TTL 5min.

### Aprovação (Foreman) ❌ SEM SUPORTE OFFLINE
- Realtime subscription via Supabase. Sem fallback offline.

### Exclusão/Desfazer Transferência ❌ SEM SUPORTE OFFLINE
- Chamadas Supabase RPC diretas.

### Histórico de Transferências ❌ SEM SUPORTE OFFLINE
- `useTransferHistory` faz query Supabase direta — sem `useOfflineData`.

---

## 8. MORTALIDADE

### Registrar Morte ✅ Suporta offline
- `mortalitySync.addPendingDeath()` → fila IndexedDB.
- Sincroniza via RPC `registrar_morte` com retry exponencial.

### Reverter Morte ❌ SEM SUPORTE OFFLINE
- `useMortality` hook chama `supabase.rpc('reverter_morte')` direto.

---

## Riscos de Perda de Dados (Resumo Executivo)

### Risco Crítico 🚨
| Risco | Feature | Impacto |
|---|---|---|
| **Inconsistência estoque** | Fabricação de Batida | Batida registrada mas estoque não debitado — dados financeiros/operacionais corrompidos |
| **Deleção em massa parcial** | Pastures > Deletar em Massa | Lots orfanados, reservoirs sem pasto pai, estado intermediário inconsistente |
| **Dupla distribuição offline** | Field Mode | Dois vaqueiros distribuem para mesmo lote porque não veem conclusões alheias |

### Risco Alto 🔴
| Risco | Feature | Impacto |
|---|---|---|
| Perda de lotes em massa | Herd > Bulk Create | Dezenas de lotes perdidos após preenchimento offline |
| Perda de polígonos KML | Pastures > Import KML | Dezenas de pastos configurados e perdidos |
| Perda de edições | Pastures > Editar, Herd > Editar | Minutos de trabalho perdidos |
| Perda de batida | Supplements > Fabricar | Operação de produção não registrada |
| Perda de config usuário | Users > Role/Retiro | Permissões e vínculos não aplicados |

### Risco Médio 🟡
| Risco | Feature | Impacto |
|---|---|---|
| Gráficos vazios | Dashboard | Usuário sem visão analítica offline |
| Distribuições não visíveis | Field Mode > Completions | Repetição de trabalho |
| Cache HTTP expirado | Todas as leituras | Dados velhos (24h+ sem atualização) |

---

## Recomendações

### Prioridade 1 — Fabricação (Supplements)
Refatorar `FabricacaoPage.handleSubmit` para usar transação atômica com fila offline. O estoque não pode ser debitado sem a batida ou vice-versa.

### Prioridade 2 — Pastures & Herd CRUD
Estender `offlineSync` ou criar filas dedicadas para:
- Criação/edição de pastos
- Criação/edição/bulk de lotes
- Deleção de pastos (com cascade tracking)

### Prioridade 3 — Dashboard Analytics
Cachear `distributions` e `transferencias` para gráficos offline. Usar `useOfflineData` nos hooks de chart.

### Prioridade 4 — Prevenção de dupla distribuição
Distribuições concluídas deveriam ser cacheadas offline (resumo: `{lot_id, delivery_date}`) para evitar que o field mode sugira distribuição já feita.

### Prioridade 5 — Users & Config
Adicionar fila offline mínima para alterações de cargo/retiro. São operações infrequentes mas críticas.
