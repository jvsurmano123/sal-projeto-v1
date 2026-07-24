# Análise da Integração Supabase — `sal-distribuicao`

## 1. Instância Global (`src/lib/supabase.ts`)

**Arquivo:** `src/lib/supabase.ts` (10 linhas)

```ts
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const supabase = createClient(supabaseUrl, supabaseAnonKey);
```

- **Singleton**: instância única exportada, sem factory ou múltiplos clientes.
- **Sem opções customizadas**: sem `abortSignal`, sem custom `fetch`, sem `headers`, sem `realtime`, sem `auth` config.
- **Validação mínima**: só verifica se as env vars existem; não valida formato da URL ou se as chaves são válidas.
- **Sem refresh automático de sessão configurado** — usa defaults do `@supabase/supabase-js`.

---

## 2. Mapa Completo de Chamadas

### 2.1. Chamadas `supabase.rpc()`

| # | RPC | Arquivo | Linha | Fallback Offline? | AbortSignal? | Tratamento de Erro |
|---|-----|---------|-------|-------------------|-------------|---------------------|
| 1 | `registrar_morte` | `mortalityService.ts` | 18 | ✅ Sim — enfileira offline se `!navigator.onLine` OU se o RPC falhar | ❌ | Fallback silencioso para fila |
| 2 | `registrar_morte` | `mortalitySync.ts` | 110 | ⚠️ Parcial — fila de retry com backoff exponencial (max 5) | ❌ | Incrementa `retryCount` |
| 3 | **`listar_mortes`** | `mortalityService.ts` | 38 | ❌ **NÃO** | ❌ | `throw error` direto |
| 4 | **`reverter_morte`** | `mortalityService.ts` | 66 | ❌ **NÃO** | ❌ | `throw error` direto |
| 5 | `executar_transferencia` | `transferService.ts` | 73 | ✅ Sim — `checkConnectivity()` → offline salva na `SyncQueue` (IndexedDB) | ❌ | try/catch retorna `{success: false, error}` |
| 6 | `executar_transferencia` | `syncService.ts` | 157 | ⚠️ Parcial — fila de retry com backoff | ❌ | `throw error` no bloco de sync |
| 7 | **`reverter_transferencia`** | `transferService.ts` | 202 | ❌ **NÃO** | ❌ | `throw error` direto |
| 8 | **`responder_aprovacao_transferencia`** | `transferService.ts` | 261 | ❌ **NÃO** | ❌ | `throw error` direto |
| 9 | `listar_pastures_disponiveis` | `pastoService.ts` | 26 | ✅ Sim — cache IndexedDB com TTL 5min | ❌ | Fallback para `listarDisponiveisOffline()` |
| 10 | **`criar_bloqueio_pasture`** | `pastoService.ts` | 115 | ❌ **NÃO** | ❌ | `throw error` direto |
| 11 | **`remover_bloqueio_pasture`** | `pastoService.ts` | 128 | ❌ **NÃO** | ❌ | `throw error` direto |
| 12 | **`atualizar_cargo_membro`** | `usersService.ts` | 6 | ❌ **NÃO** | ❌ | `throw new Error(...)` |
| 13 | **`remover_membro_equipe`** | `usersService.ts` | 14 | ❌ **NÃO** | ❌ | `throw new Error(...)` |

### 2.2. Chamadas `supabase.from().insert()`

| # | Tabela | Arquivo | Linha | Fallback Offline? | AbortSignal? |
|---|--------|---------|-------|-------------------|-------------|
| 1 | `distributions` | `offlineSync.ts` | 187 | ⚠️ Parcial — fila de retry (backoff, max 5) | ❌ |
| 2 | `lots` | `Herd.tsx` | 115 | ❌ | ❌ |
| 3 | `lots` (bulk) | `Herd.tsx` | 149 | ❌ | ❌ |
| 4 | `pastures` (importação) | `PastureImportacaoPage.tsx` | 295 | ❌ | ❌ |
| 5 | `pastures` (manual) | `PastureCadastroPage.tsx` | 78 | ❌ | ❌ |
| 6 | `retiro_capatazes` | `usersService.ts` | 23 | ❌ | ❌ |
| 7 | `farms` | `authService.ts` | 19 | ❌ | ❌ |

### 2.3. Chamadas `supabase.from().update()`

| # | Tabela | Arquivo | Linha | Fallback Offline? | AbortSignal? |
|---|--------|---------|-------|-------------------|-------------|
| 1 | `lots` | `Herd.tsx` | 112 | ❌ | ❌ |

### 2.4. Chamadas `supabase.from().upsert()`

| # | Tabela | Arquivo | Linha | Fallback Offline? | AbortSignal? |
|---|--------|---------|-------|-------------------|-------------|
| 1 | `profiles` | `authService.ts` | 28 | ❌ | ❌ |

### 2.5. Chamadas `supabase.from().delete()`

| # | Tabela | Arquivo | Linha | Fallback Offline? | AbortSignal? |
|---|--------|---------|-------|-------------------|-------------|
| 1 | `lots` | `Herd.tsx` | 165 | ❌ | ❌ |
| 2 | `distributions` | `DistributionHistory.tsx` | 139 | ❌ | ❌ |
| 3 | `distributions` (bulk) | `DistributionHistory.tsx` | 163 | ❌ | ❌ |
| 4 | `distributions` | `ReportsPage.tsx` | 47 | ❌ | ❌ |
| 5 | `distributions` (bulk) | `ReportsPage.tsx` | 61 | ❌ | ❌ |
| 6 | `retiros` | `PastureRetirosPage.tsx` | 112 | ❌ | ❌ |
| 7 | `transferencias` | `transferService.ts` | 186 | ❌ | ❌ |
| 8 | `retiro_capatazes` | `usersService.ts` | 28 | ❌ | ❌ |

### 2.6. Chamadas `supabase.from().select()` com cache offline

| # | Tabela | Arquivo | Linha | Cache Offline? | AbortSignal? |
|---|--------|---------|-------|----------------|-------------|
| 1 | Dinâmico | `useOfflineData.ts` | 69 | ✅ Sim — IndexedDB + staleTime 24h | ✅ 15s timeout |
| 2 | `profiles` | `useAuth.ts` | 25 | ❌ | ❌ |
| 3 | `farms`, `retiros`, `pastures`, `supplements`, `lots` | `FieldMode.tsx` | 142-148 | ⚠️ Sim — cache próprio com staleness check | ❌ |
| 4 | `transferencias` | `transferService.ts` | 160, 175 | ❌ | ❌ |
| 5 | `transferencias_aprovacoes` | `transferService.ts` | 221, 239 | ❌ | ❌ |
| 6 | `pastures` | `pastoService.ts` | 85 | ❌ | ❌ |
| 7 | `retiros` | `pastoService.ts` | 136 | ❌ | ❌ |
| 8 | `farms` | `authService.ts` | 33 | ❌ | ❌ |

---

## 3. RPCs SEM Fallback Offline (CRÍTICAS)

### Funções que quebram completamente sem rede:

| Função RPC | Serviço | Consequência |
|------------|---------|-------------|
| **`listar_mortes`** | `mortalityService.listDeaths()` | Tela de mortalidade trava/branco |
| **`reverter_morte`** | `mortalityService.revertDeath()` | Ação de reverter falha silenciosamente |
| **`reverter_transferencia`** | `transferService.desfazerTransferencia()` | Ação de desfazer quebra |
| **`responder_aprovacao_transferencia`** | `transferService.responderAprovacao()` | Aprovação/rejeição quebra |
| **`criar_bloqueio_pasture`** | `pastoService.criarBloqueio()` | Bloquear pasto falha |
| **`remover_bloqueio_pasture`** | `pastoService.removerBloqueio()` | Desbloquear pasto falha |
| **`atualizar_cargo_membro`** | `usersService.updateRole()` | Gerenciamento de equipe quebra |
| **`remover_membro_equipe`** | `usersService.removeMember()` | Remoção de membro quebra |

### RPCs que TÊM fallback (referência):

| Função RPC | Mecanismo de Fallback |
|------------|----------------------|
| `registrar_morte` | Fila `mortalitySync` (IndexedDB) + retry backoff |
| `executar_transferencia` | Fila `SyncService` (IndexedDB) + retry backoff |
| `listar_pastures_disponiveis` | Cache IndexedDB com TTL 5min |

---

## 4. Uso de `AbortSignal`

**ENCONTRADO EM APENAS 2 LUGARES:**

1. **`src/utils/offline.ts:14`** — `checkConnectivity()`
   - `AbortController` com timeout de **3s** para `fetch HEAD /manifest.webmanifest`
   - Uso correto: aborta o health-check se o servidor não responder

2. **`src/hooks/useOfflineData.ts:74`** — `useOfflineData()`
   - `AbortController` com timeout de **15s** para `query.abortSignal(controller.signal)`
   - Uso correto: evita requisições órfãs em componentes desmontados

**OBSERVAÇÃO CRÍTICA:** Nenhuma chamada `supabase.rpc()` usa `AbortSignal`. Também não há `abortSignal` configurado no `createClient()` global.

---

## 5. Tratamento de Erros — Padrões

### 5.1. Padrão: `throw error` direto (mais comum — ~75% das chamadas)

```ts
const { data, error } = await supabase.rpc('listar_mortes', { ... });
if (error) throw error;
```
- Usado em: `listar_mortes`, `reverter_morte`, `reverter_transferencia`, `responder_aprovacao`, `criar_bloqueio`, `remover_bloqueio`, `atualizar_cargo`, `remover_membro`, e todos os inserts/updates/deletes em páginas.
- **Problema**: sem fallback, sem tentativa de cache, sem notificação amigável ao usuário.

### 5.2. Padrão: try/catch com retorno default

```ts
try {
  const queue = await get(SYNC_QUEUE_KEY);
  return Array.isArray(queue) ? queue : [];
} catch {
  return [];
}
```
- Usado em: `syncService.listarPendentes()`, `transferService.contarAprovacoesPendentes()`
- **Seguro**: funções de leitura internas que não devem quebrar o fluxo.

### 5.3. Padrão: try/catch com fallback offline

```ts
try {
  const { data } = await supabase.rpc('...');
  // sucesso → salva cache
} catch (err) {
  // fallback: busca do cache
  return this.listarDisponiveisOffline(farmId);
}
```
- Usado em: `mortalityService.registerDeath()`, `transferService.executarOnline()`, `pastoService.listarDisponiveis()`
- **Robusto**: garantia de que a operação não falha totalmente sem rede.

### 5.4. Fila de Retry com Backoff (IndexedDB)

Três sistemas independentes de fila offline:

| Fila | Chave IDB | Retry | Backoff | Stale |
|------|-----------|-------|---------|-------|
| `offlineSync.ts` | `pending_distributions_queue` | Max 5 | 30s → ~1h (exponencial + jitter) | ✅ |
| `syncService.ts` | `transfer_sync_queue` | Max 5 (via `max_tentativas`) | 30s → 60s (exponencial + jitter) | ✅ |
| `mortalitySync.ts` | `pending_deaths_queue` | Max 5 | 30s → ~1h (exponencial + jitter) | ✅ |

Todos escutam `window.addEventListener('online', ...)` para tentar sync automático.

---

## 6. Resumo dos Riscos

### Risco Alto — Quebram sem rede:
1. **Listar mortes** — sem cache, sem fallback → tela de mortalidade vazia/com erro
2. **Reverter morte** — sem fallback → ação falha
3. **Reverter transferência** — sem fallback → ação falha
4. **Responder aprovação** — sem fallback → bloqueia workflow de aprovação
5. **Criar/remover bloqueio de pasto** — sem fallback → bloqueia seleção de pasto
6. **Gerenciamento de equipe** (2 RPCs) — sem fallback → admin não consegue gerenciar
7. **Todos insert/update/delete em páginas** (lots, pastures, retiros, etc.) — sem fallback

### Risco Médio:
1. RPCs que têm fallback offline mas o sync pode perder dados se exceder `MAX_RETRIES` (5 tentativas)
2. Três filas de sync separadas — sem coordenação entre elas (podem sync concorrentemente)
3. Nenhuma RPC usa `AbortSignal` — requisições podem ficar órfãs se o usuário navegar

### Risco Baixo:
1. `checkConnectivity()` com 3s de timeout — pode dar falso negativo em rede lenta
2. `useOfflineData` com 24h de stale time — dados podem ficar muito desatualizados

---

## 7. Recomendações

1. **Adicionar cache offline para `listar_mortes`** — similar ao padrão de `pastoService.listarDisponiveis()` com IndexedDB
2. **Adicionar fila offline para** `reverter_morte`, `reverter_transferencia`, `responder_aprovacao`, `criar_bloqueio_pasture`, `remover_bloqueio_pasture` — ou ao menos verificar conectividade antes
3. **Centralizar as 3 filas de sync** em um único `SyncManager` para evitar concorrência
4. **Adicionar `abortSignal`** via `createClient({ ... })` global ou por chamada nas RPCs críticas
5. **Unificar tratamento de erros** — criar helper `handleSupabaseError(error, context)` que decida fallback vs. throw
