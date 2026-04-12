# Sistema de Transferência Offline

## Visão Geral

O módulo de transferência de lotes agora funciona **100% offline**, permitindo que vaqueiros e capatazes façam transferências de gado diretamente no pasto, sem necessidade de conexão com a internet.

## Como Funciona

### 1. Cache Automático de Dados

Quando o usuário está online, o sistema automaticamente:
- Carrega a lista de pastos disponíveis do Supabase
- Salva os dados no IndexedDB (cache local)
- Atualiza o cache a cada 5 minutos quando online

**Arquivos envolvidos:**
- `src/services/pastoService.ts` - Gerencia cache e fallback offline
- `src/lib/offlineCache.ts` - Funções auxiliares de cache
- `src/App.tsx` - Pré-carrega cache no login

### 2. Modo Offline

Quando o usuário está offline:
- O sistema detecta automaticamente a falta de conexão
- Usa os dados salvos no cache local
- Mostra um indicador visual de "Modo Offline"
- Permite criar transferências normalmente

**Arquivos envolvidos:**
- `src/utils/offline.ts` - Detecção de conectividade
- `src/components/transfers/OfflineIndicator.tsx` - Indicador visual
- `src/components/transfers/PastoSelector.tsx` - Usa cache quando offline

### 3. Fila de Sincronização

Transferências criadas offline:
- São salvas localmente no IndexedDB
- Entram em uma fila de sincronização
- Recebem um ID único (UUID) gerado localmente
- Ficam com status "pendente"

**Arquivos envolvidos:**
- `src/services/transferService.ts` - Cria transferência e adiciona à fila
- `src/services/syncService.ts` - Gerencia fila de sincronização

### 4. Sincronização Automática

Quando a conexão volta:
- O sistema detecta automaticamente
- Processa a fila de transferências pendentes
- Envia cada transferência para o Supabase
- Remove da fila após sucesso
- Tenta novamente em caso de falha (até 5 tentativas)

**Arquivos envolvidos:**
- `src/services/syncService.ts` - Processa fila com retry exponencial
- `src/lib/offlineSync.ts` - Listeners de conectividade

## Fluxo Completo

```
┌─────────────────────────────────────────────────────────────┐
│ 1. USUÁRIO ONLINE                                           │
│    - Login no app                                           │
│    - Sistema carrega pastos do Supabase                     │
│    - Salva no cache local (IndexedDB)                       │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│ 2. USUÁRIO VAI PARA O PASTO (OFFLINE)                      │
│    - Sistema detecta falta de conexão                       │
│    - Mostra indicador "Modo Offline"                        │
│    - Carrega pastos do cache local                          │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│ 3. CRIA TRANSFERÊNCIA OFFLINE                               │
│    - Seleciona pasto origem                                 │
│    - Seleciona pasto(s) destino                             │
│    - Define quantidades                                     │
│    - Confirma transferência                                 │
│    - Sistema salva na fila local                            │
│    - Mostra "Transferência Salva!" (não "Concluída")        │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│ 4. VOLTA PARA ÁREA COM CONEXÃO                             │
│    - Sistema detecta conexão                                │
│    - Inicia sincronização automática                        │
│    - Processa fila de transferências                        │
│    - Envia para Supabase                                    │
│    - Remove da fila após sucesso                            │
└─────────────────────────────────────────────────────────────┘
```

## Componentes Principais

### PastoService
```typescript
// Busca pastos com fallback offline
async listarDisponiveis(): Promise<PastureDisponivel[]>

// Busca apenas do cache
async listarDisponiveisOffline(): Promise<PastureDisponivel[]>

// Verifica idade do cache
async getCacheAge(): Promise<number | null>

// Verifica se cache está desatualizado
async isCacheStale(): Promise<boolean>
```

### TransferService
```typescript
// Cria transferência (online ou offline)
async criarTransferencia(params): Promise<TransferenciaResult>

// Executa online (direto no Supabase)
async executarOnline(transferencia): Promise<TransferenciaResult>

// Salva offline (adiciona à fila)
async salvarOffline(transferencia): Promise<TransferenciaResult>

// Sincroniza pendentes
async sincronizarPendentes(): Promise<{...}>
```

### SyncService
```typescript
// Adiciona item à fila
async adicionarFila(item: SyncQueueItem): Promise<void>

// Lista itens pendentes
async listarPendentes(): Promise<SyncQueueItem[]>

// Processa fila completa
async processarFila(): Promise<ProcessarFilaOutput>

// Remove item da fila
async removerDaFila(id: string): Promise<void>
```

## Armazenamento Local (IndexedDB)

### Chaves Utilizadas

1. **`pastos_disponiveis_cache`**
   - Lista de pastos com lotes
   - TTL: 5 minutos
   - Estrutura: `{ pastos: PastureDisponivel[], cachedAt: string }`

2. **`transfer_sync_queue`**
   - Fila de transferências pendentes
   - Sem TTL (persiste até sincronizar)
   - Estrutura: `SyncQueueItem[]`

3. **`transfer_connectivity_state`**
   - Estado da conectividade
   - Atualizado a cada verificação
   - Estrutura: `{ isOnline: boolean, lastCheck: string }`

## Indicadores Visuais

### OfflineIndicator
Mostra banner laranja quando offline:
```
┌─────────────────────────────────────────────────────────┐
│ 🚫 Modo Offline                                         │
│ As transferências serão sincronizadas quando voltar    │
│ a conexão                                               │
└─────────────────────────────────────────────────────────┘
```

### TransferResult
Diferencia resultado online vs offline:
- **Online**: ✅ "Transferência Concluída!"
- **Offline**: 🔄 "Transferência Salva!" (ícone de sincronização)

## Tratamento de Erros

### Sem Cache e Offline
```
Mensagem: "Sem conexão e sem dados salvos"
Ação: Usuário precisa conectar pelo menos uma vez
```

### Erro na Sincronização
```
- Retry automático com backoff exponencial
- Máximo 5 tentativas
- Delay: 1s, 2s, 4s, 8s, 16s (com jitter)
- Após 5 falhas: item permanece na fila
```

### Cache Desatualizado
```
- Cache válido por 5 minutos
- Após expirar: tenta buscar online
- Se offline: usa cache antigo mesmo assim
```

## Limitações

1. **Tamanho da Fila**: Máximo 100 transferências pendentes
2. **TTL do Cache**: 5 minutos (dados podem ficar desatualizados)
3. **Tentativas de Sync**: Máximo 5 tentativas por transferência
4. **Dados Necessários**: Usuário precisa estar online pelo menos uma vez para popular o cache

## Testes Recomendados

### Cenário 1: Primeira Vez Offline
1. Abrir app sem nunca ter conectado
2. Tentar criar transferência
3. **Esperado**: Erro "Sem dados salvos"

### Cenário 2: Offline com Cache
1. Login online (popula cache)
2. Desativar conexão
3. Criar transferência
4. **Esperado**: Salva na fila, mostra "Transferência Salva!"

### Cenário 3: Sincronização
1. Criar transferência offline
2. Reativar conexão
3. **Esperado**: Sincroniza automaticamente em segundos

### Cenário 4: Cache Expirado
1. Login online
2. Esperar 6+ minutos
3. Desativar conexão
4. Abrir tela de transferência
5. **Esperado**: Usa cache antigo, mostra "Usando dados salvos (offline)"

## Melhorias Futuras

- [ ] Service Worker para sincronização em background
- [ ] Notificação quando sincronização completar
- [ ] Indicador de quantas transferências estão pendentes
- [ ] Opção manual de forçar sincronização
- [ ] Cache de imagens/logos dos pastos
- [ ] Modo offline para outras funcionalidades (suplementos, etc)
