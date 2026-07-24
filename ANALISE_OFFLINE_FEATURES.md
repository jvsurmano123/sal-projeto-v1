# Análise de Integridade Offline: Mortalidade, Reposição e Confinamento

## Resumo Executivo

O sistema tem **3 estratégias radicalmente diferentes** de tratamento offline:

| Feature | Leitura Offline | Escrita Offline | Sync Queue | Validação RPC |
|---------|----------------|----------------|------------|---------------|
| **Mortalidade** | ❌ (só RPC, sem cache) | ✅ mortalitySync (idb-keyval) | ✅ Fila dedicada com retry | ✅ `registrar_morte` (PL/pgSQL) |
| **Reposição** | ✅ useOfflineData (idb-keyval) | ❌ Só online | ❌ | ❌ `upsert` direto na tabela |
| **Confinamento** | ✅ useOfflineData (idb-keyval) | ❌ Só online | ❌ | ❌ `upsert` direto na tabela |

---

## 1. Fluxos de Criação de Registros Offline

### Mortalidade (parcial — implementado)

- **`mortalityService.registerDeath()`** (linha 12-14): detecta `!navigator.onLine` → chama `mortalitySync.addPendingDeath()`
- **`mortalityService.registerDeath()`** (linha 32-33): catch de erro RPC → fallback para fila offline
- **`mortalitySync`**: usa `idb-keyval` (IndexedDB) com chave `pending_deaths_queue`
  - Máx. 100 itens na fila
  - Retry exponencial (base 30s, dobra até ~1h, max 5 tentativas)
  - Jitter de 20% para evitar thundering herd
  - Tolerância a `QuotaExceededError`
- **`mortalityService.syncPendingDeaths()`**: chamado externamente (não automático)
  - Itera fila, chama `registrar_morte` RPC para cada item
  - Remove da fila só se `data.success === true`
  - Atualiza `retryCount` e `lastAttempt` em caso de falha
  - Pula itens que não devem retentar (`shouldRetry()`)
- **UX do usuário**: recebe toast `"Morte salva localmente. Sera sincronizada quando houver conexao."` — mensagem clara.

### Reposição (inexistente)

- **`useReplacement.submitEntry()`** (linha 66-83): faz `supabase.from('replacement_data').upsert()` direto
- Se estiver offline → exceção lançada → catch no `ReplacementPage.handleFormSubmit()` → `toast.error('Erro ao salvar')`
- **Zero persistência local** para escritas offline. O dado é perdido.

### Confinamento (inexistente)

- **`useConfinement.submitEntry()`** (linha 72-88): faz `supabase.from('confinement_data').upsert()` direto
- Mesmo padrão: se offline → exceção → `toast.error('Erro ao salvar')`
- **Zero persistência local** para escritas offline. O dado é perdido.

### Mortality — Sync automático parcial (descoberto em App.tsx)

O `mortalityService.syncPendingDeaths()` é chamado em **3 lugares** no App.tsx:
1. **Evento `online`** (linha 72): dispara quando o navegador reconecta
2. **Mensagem do Service Worker** (linha 86): `BACKGROUND_SYNC_TRIGGER`
3. **Após carregar profile** (linha 186): se online, tenta sync

Porém, a fila de mortes pendentes **não está conectada** ao `useOfflineSync` hook nem ao `SyncStatus` component — que só rastreiam `TransferService`. O usuário não vê badge de mortes pendentes no SyncStatus, e não há retry automático agendado (setInterval) — o sync só ocorre em eventos específicos, não periodicamente.

### 🐛 Bug Crítico: Perda Silenciosa de Dados Offline

Usuários em áreas rurais (sem internet estável) que tentarem criar lançamentos de **Reposição ou Confinamento** perderão todos os dados. O toast de erro não deixa claro que o dado não foi salvo — apenas diz "Erro ao salvar", o que pode fazer o usuário acreditar que pode tentar de novo depois.

---

## 2. Validações: RPC vs Client-Side

### Mortalidade

**Client-side (DeathFormModal)**:
- `quantity > 0` e `quantity <= selectedLot.animal_count`
- `deathDate` não pode ser futura
- `cause === 'outros'` exige `causeDetails`
- Todas no botão `disabled` — **não impedem submit via teclado/API**

**RPC (`registrar_morte` — PL/pgSQL)**:
- **`LOTE_NAO_ENCONTRADO`**: valida existência do lote + farm_id
- **`QUANTIDADE_INSUFICIENTE`**: `v_lot.animal_count < p_quantity` — verifica saldo do lote
- Operação atômica dentro de uma função: UPDATE lots + INSERT mortes → consistência garantida a nível DB
- `SECURITY DEFINER`: contorna RLS deliberadamente

**GAP**: A validação client-side (`quantity <= animal_count`) está no frontend mas não é reavaliada no momento do sync offline. Se entre o registro offline e o sync outro usuário registrar mortes do mesmo lote, o sync tentará subtrair **mais animais do que existem**. O RPC retornará `QUANTIDADE_INSUFICIENTE` e o item ficará na fila com `retryCount` incrementado — nunca será removido, criando **registros órfãos na fila offline para sempre**.

### Reposição

**Client-side (ReplacementEntryForm)**:
- Nenhuma validação de integridade referencial
- `num_animals`, `avg_price_arroba`, `avg_weight_kg`, `price_per_kg` são `parseFloat` (aceitam NaN → 0)
- Nenhum campo `required` real no form

**Server-side**: `upsert` direto na tabela `replacement_data` — **sem RPC, sem trigger, sem validação**.
- Nenhuma RLS restritiva (confirmação visual nas migrations: não há migração para replacement_data)
- Dados inconsistentes passam direto

### Confinamento

**Client-side (ConfinementEntryForm)**:
- Campos calculados são preenchidos **automaticamente via useEffect reativo** (linhas 89-167)
- **Nenhum campo tem validação de entrada**: peso negativo, dias negativos, etc. passam
- `parseInt` e `Number()` para todos os campos — NaN vira 0 silenciosamente
- `handleSubmit` converte `''` para `null`: campo vazio → `null` no banco

**Server-side**: `upsert` direto na tabela `confinement_data` — **sem RPC, sem trigger, sem validação**.

### 🐛 Bug: Validação Ausente em Confinamento

O formulário de confinamento aceita **qualquer valor** sem validação de sanity check. Exemplos:
- `num_animals = 0` → divisão por zero nos cálculos (GMD, GDC, profit)
- `avg_entry_weight_kg = 0` → GMD calculado incorretamente (divisão funciona mas valores são nonsense)
- `avg_consumption_days = 0` → GMD = Infinity (divisão por zero → Number.isFinite falha → retorna 0)
- Dados negativos passam sem barreira

---

## 3. Campos Calculados que Podem Ficar Inconsistentes

### Confinamento — Cálculos no Client-side (ConfinementEntryForm.tsx, useEffect)

| Campo | Fórmula | Risco |
|-------|---------|-------|
| `avg_entry_weight_arroba` | `kgEntry / 30` | Se `kgEntry=0`, fica 0 — correto, mas downstream pode causar divisão |
| `acquisition_cost` | `entryAt * priceArrobaEntry` | Se `priceArrobaEntry=0`, custo = 0 |
| `gmd` | `(kgExit - kgEntry) / days` | **days=0 → Infinity** → `Number.isFinite` no merge replace por 0 |
| `carcass_yield_percentage` | `(kgCarcass / kgExit) * 100` | `kgExit=0` → Infinity |
| `gdc` | `(kgCarcass - (kgEntry * 0.5)) / days` | **Hardcoded 0.5** — pode não refletir rendimento de carcaça inicial real |
| `total_avg_cost` | `dCost * days` | `days=0` → 0 (custo nulo mesmo com despesas) |
| `avg_sale_price_head` | `carcassAt * priceArrobaSale` | Relaciona campo calculado com preço |
| `profit` | `saleHead - (acqCost + prodCost)` | Se `saleHead=0` → prejuízo total, mesmo com venda real |
| `cost_arroba_produced` | `prodTotal / arrobasProduced` | Se `arrobasProduced ≤ 0` → Infinity |

### Bug: Cálculo GDC com Hardcoded `0.5` (linha 126)

```typescript
const initialCarcassKg = kgEntry * 0.5;  // 50% de rendimento fixo
updates.gdc = ((kgCarcass - initialCarcassKg) / days).toFixed(3);
```

Isso assume que o peso de entrada tem **sempre 50% de rendimento de carcaça**. Se o animal entrou mais pesado/magro, o GDC calculado será sistematicamente incorreto. O campo `carcass_yield_percentage` é o rendimento real (saída), mas o GDC usa o `0.5` hardcoded para o inicial — inconsistência entre o rendimento estimado na entrada vs. real na saída.

### Bug: Cálculo de `carcass_weight_kg` no aggregation (linha 81)

```typescript
carcass_weight_kg: cw * 15,  // arrobas * 15kg/@
```

Isso é uma duplicata de `carcass_weight_kg` que o usuário já pode ter preenchido diretamente. Se o usuário preencheu `carcass_weight_kg` manualmente (tipo da ConfinementData), o merge sobrescreve com `wavg(carcass_weight) * 15`, podendo causar divergência.

### Reposição — Cálculos no aggregation (mergeReplacementRowsByPeriod)

| Campo | Fórmula | Risco |
|-------|---------|-------|
| `totalPrice` | `totalAnimals * avgWeight * priceKg + freight + commission` | Usa **totalAnimals do grupo merged**, não o agregado correto — se houver múltiplas rows no mesmo período com `avgWeight` diferentes, a média ponderada é correta mas o `totalPrice` usa `totalAnimals * avgWeight * priceKg` onde `avgWeight` já é média ponderada. Matematicamente inconsistente. |
| `pricePerHead` | `totalPrice / totalAnimals` | Correto, mas derivado do cálculo acima |

### Bug: Inconsistência no cálculo de `totalPrice` (linha 142)

```typescript
const totalPrice = totalAnimals > 0 ? totalAnimals * avgWeight * priceKg + freight + commission : 0;
```

Se o período tem 2 retiros diferentes com pesos e preços diferentes:
- Retiro A: 100 animais, peso 200kg, R$ 10/kg, frete 0, comissão 0
- Retiro B: 50 animais, peso 250kg, R$ 12/kg, frete 0, comissão 0

O merge correto deveria ser:
- `200*10*100 + 250*12*50 = 200.000 + 150.000 = R$ 350.000`

Mas como `avgWeight` e `priceKg` já são médias ponderadas dos dois retiros:
- `avgWeight = (200*100 + 250*50)/150 = 216,67 kg`
- `priceKg = (10*100 + 12*50)/150 = R$ 10,67/kg`
- `totalPrice = 150 * 216,67 * 10,67 = R$ 346.667` ❌ (deveria ser R$ 350.000)

### 🐛 Bug: GMD/GDC calculado apenas no client-side — nunca persistido

No Confinamento, GMD, GDC, e rendimento são calculados **exclusivamente no useEffect** do formulário (`ConfinementEntryForm.tsx` linhas 89-167) e enviados como campos **gravados no banco**. Se um registro já existir (edit), os campos calculados são recalculados a partir dos inputs primários e sobrescritos.

**Problemas**:
1. Se o formulário carregar dados existentes e o useEffect recalcular automagicamente, valores que o usuário editou manualmente (ex: GMD) são sobrescritos
2. Não há distinção entre "campo calculado automático" e "campo editado pelo usuário" — o usuário pode digitar GMD manualmente, mas ele será sobrescrito na próxima renderização se os inputs fonte mudarem
3. O banco armazena tanto campos primários quanto calculados, duplicando a fonte de verdade e criando risco de divergência

---

## 4. Sync de Dados Históricos

### Mortalidade

- **Sync explícito e manual**: `mortalitySync.syncPendingDeaths()` é exposto via `mortalityService.syncPendingDeaths`, mas **nunca é chamado automaticamente** no código analisado
- Não há `useEffect` com listener de `online` para disparar sync automático
- Não há `setInterval` ou worker para sync periódico
- **Depende de chamada externa** (provavelmente de um hook/componente não analisado)

### Reposição e Confinamento

- Usam `useOfflineData` para **leitura offline** com cache IndexedDB
- Cache: chave `offline_data_{key}`, staleTime de 24h
- Toda leitura online bem-sucedida atualiza o cache
- **Escrita**: sem fila offline, sem sync — só funciona online

### useOfflineData — Bugs de Cache

1. **Cache version = 1 fixo** (linha 86): qualquer mudança de schema invalida manualmente?
2. **StaleTime global de 24h** (linha 16): dados de confinamento podem ficar desatualizados por até um dia
3. **AbortController com 15s timeout** (linha 75): se a requisição falhar por timeout, o erro é silenciosamente ignorado (`err?.name === 'AbortError'` → `return`). O usuário vê dados em stale sem saber.
4. **`setIsStale(true)` em qualquer offline** (linha 42): o estado `isStale` é setado true assim que o navegador fica offline, mesmo se o cache foi atualizado 5 minutos atrás. O `isStale` é um booleano binário — não indica **quão** stale.
5. **Cache nunca é limpo**: se o usuário trocar de fazenda/retiro, o cache antigo persiste no IndexedDB para sempre

### 🐛 Bug: Dados Históricos com Filtro de Ano

Em `useReplacement` e `useConfinement`, o filtro no `useOfflineData` usa:

```typescript
q.gte('year', Number(startDate.split('-')[0]))
```

Se `startDate = '2024-06-01'` → `year >= 2024`. Mas o cache é indexado por `key` que inclui `startDate`. Se o usuário mudar o filtro de data, uma **nova requisição será feita** mas o cache anterior nunca é invalidado — dados desnecessários persistem.

---

## 5. Falta de Rollback

### Mortalidade

- `registrar_morte` RPC faz **UPDATE + INSERT em transação única** — se o INSERT falhar, o UPDATE já foi commitado (não há BEGIN/EXCEPTION explícito no PL/pgSQL).
- `reverter_morte` cria uma **nova transação separada**: faz `UPDATE lots SET animal_count = animal_count + quantity`, depois `DELETE FROM mortes`.
- Se o DELETE falhar (ex: RLS, trigger), os animais foram devolvidos ao lote mas o registro de morte persiste → **inconsistência**.

### 🐛 Bug Crítico: rollback ausente no sync offline

Quando `mortalitySync.syncPendingDeaths()` chama `registrar_morte` RPC e o RPC retorna `success: true` (UPDATE lots + INSERT mortes completaram), mas o `this.removeFromQueue(item.id)` falha (exceção no idb-keyval), o item permanece na fila e será re-processado no próximo sync. O RPC tentará subtrair `quantity` novamente do mesmo lote, e a RPC **não tem idempotência** — não verifica se esta morte já foi registrada. Resultado: **duplicata de morte no banco** e **animal_count reduzido duas vezes**.

### Reposição e Confinamento

- `submitEntry()` em Replacement/Confinement usa `upsert` direto na tabela
- Se `upsert` falha depois que algum efeito colateral já ocorreu (trigger, cascade), não há rollback visível
- `deleteEntry()` é `DELETE FROM table WHERE id = id` — sem verificação de dependências
- **Nenhum dos dois tem RPC**: a integridade referencial depende de constraints no banco, que podem rejeitar o DELETE sem mensagem amigável

---

## 6. Problemas de UX para Dados Offline

| Problema | Gravidade | Feature(s) | Detalhe |
|----------|-----------|------------|---------|
| **Perda silenciosa de dados offline** | 🔴 Crítica | Replacement, Confinement | Usuário preenche formulário completo, clica Salvar, aparece "Erro ao salvar". Dado perdido. |
| **Sem indicador de fila offline** | 🟠 Média | Mortality | O usuário vê toast "salva localmente" mas `SyncStatus` só rastreia `TransferService`, não mortality |
| **Sem conexão ao SyncStatus global** | 🟠 Média | Mortality | `useOfflineSync` e `SyncStatus` ignoram `mortalityService.getPendingDeathsCount()`. Pendências de morte não aparecem no sidebar sync badge |
| **Gatilho automático existe mas é parcial** | 🟡 Baixa | Mortality | Sync automático em `online` e `BACKGROUND_SYNC_TRIGGER` (App.tsx), mas sem retry periódico (setInterval) e sem integração com `useOfflineSync` |
| **isStale sem indicação visual clara** | 🟡 Baixa | Replacement, Confinement | `isStale` existe no hook mas os dashboards não mostram indicador visual de dados desatualizados |
| **Cache de 24h sem feedback** | 🟡 Baixa | Replacement, Confinement | Dados de confinamento de ontem aparecem como frescos |
| **Formulário sem estado offline** | 🟠 Média | Todas | Nenhum formulário mostra "Você está offline — seus dados serão salvos localmente" |
| **Toast de erro genérico** | 🟠 Média | Replacement, Confinement | "Erro ao salvar" não diferencia erro de rede vs validação vs permissão |

---

## 7. Recomendações Prioritárias

### 🔴 Imediatas (bugs de integridade)

1. **Adicionar idempotência ao `registrar_morte` RPC**: usar `id` do `PendingDeath` como `idempotency_key` para evitar duplicação no sync
2. **Adicionar BEGIN/EXCEPTION no RPC `registrar_morte`**: garantir que INSERT e UPDATE sejam atômicos
3. **Criar RPCs para Replacement e Confinement** com validação de integridade referencial (farm_id, retiro_id existem) e transação atômica
4. **Implementar fila offline para Replacement e Confinement** seguindo o mesmo padrão de `mortalitySync`

### 🟠 Altas

5. **Adicionar gatilho automático de sync**: `useEffect` com listener de `online` que chama `syncPendingDeaths()`
6. **Adicionar badge de "N pendentes"** no UI de mortalidade
7. **Corrigir cálculo de `totalPrice` no mergeReplacementRowsByPeriod**: somar preço por retiro em vez de médias globais
8. **Substituir hardcoded `0.5` no GDC** por campo configurável (`carcass_yield_at_entry` ou similar)

### 🟡 Médias

9. **Separar campos calculados dos campos primários no BD**: calcular GMD/GDC no frontend para exibição, mas só persistir inputs primários
10. **Adicionar validações client-side em ConfinementEntryForm**: sanity checks (peso > 0, animais > 0, dias > 0)
11. **Adicionar estado offline visual** nos forms: "Você está off-line. Os dados serão sincronizados quando houver conexão."
12. **Invalidar cache do `useOfflineData`** ao mudar de fazenda
13. **Adicionar versionamento de cache** para invalidar após mudanças de schema
