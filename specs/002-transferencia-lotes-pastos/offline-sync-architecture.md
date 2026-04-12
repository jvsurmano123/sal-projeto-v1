# Arquitetura de Sincronização Offline - Transferência de Lotes

**Data**: 2026-04-12  
**Feature**: 002-transferencia-lotes-pastos  
**Objetivo**: Definir padrões técnicos para sincronização offline-first com Supabase e IndexedDB

## 1. Arquitetura Offline-First

### 1.1 Visão Geral

O sistema implementa uma arquitetura **offline-first** onde:
- Todas as operações são salvas primeiro no IndexedDB local
- Sincronização com Supabase ocorre em background quando há conectividade
- Interface permanece responsiva independente do estado da rede
- Conflitos são detectados e resolvidos no momento da sincronização

### 1.2 Fluxo de Dados

```
[UI] → [Service Layer] → [IndexedDB] → [Sync Queue] → [Supabase]
                              ↓
                        [Local State]
                              ↑
                    [Supabase Real-time]
```

## 2. Escolha de Biblioteca IndexedDB

### 2.1 Comparação

| Biblioteca | Bundle Size | Complexidade | Recomendação |
|------------|-------------|--------------|--------------|
| **idb-keyval** | ~600 bytes | Muito simples | ✅ **RECOMENDADO** |
| idb | ~1.5KB | Simples | Alternativa |
| Dexie.js | ~20KB | Complexa | Não necessário |

### 2.2 Justificativa: idb-keyval

**Vantagens**:
- Já está instalado no projeto (`idb-keyval@6.2.2`)
- Bundle size mínimo (~600 bytes)
- API simples e suficiente para fila de sincronização
- Operações atômicas com `update()` previnem race conditions
- Suporte a operações em lote com `setMany()` e `getMany()`

**Quando NÃO usar**:
- Se precisar de queries complexas (índices, ranges, cursors) → usar `idb`
- Se precisar de relacionamentos e migrations → usar `Dexie.js`

**Para este projeto**: idb-keyval é suficiente pois precisamos apenas de uma fila FIFO simples.

## 3. Estrutura da Fila de Sincronização

### 3.1 Schema da Operação

```typescript
interface SyncOperation {
  id: string;                    // UUID v4
  type: 'transfer';              // Tipo de operação
  status: 'pending' | 'syncing' | 'failed' | 'completed';
  createdAt: number;             // timestamp
  attempts: number;              // contador de tentativas
  lastAttemptAt?: number;        // timestamp da última tentativa
  nextRetryAt?: number;          // timestamp do próximo retry
  data: TransferData;            // dados da transferência
  error?: string;                // mensagem de erro se falhou
}

interface TransferData {
  sourceId: string;              // ID do pasto de origem
  sourceQuantity: number;        // quantidade no momento da operação
  destinations: Array<{
    pastoId: string;
    quantity: number;
  }>;
  userId: string;                // ID do capataz
  timestamp: number;             // momento da operação
}
```

### 3.2 Chaves IndexedDB

```typescript
// Fila de operações pendentes
const SYNC_QUEUE_KEY = 'sync-queue';

// Cache local de pastos (para validação offline)
const PASTOS_CACHE_KEY = 'pastos-cache';

// Timestamp da última sincronização
const LAST_SYNC_KEY = 'last-sync-timestamp';
```

## 4. Implementação da Fila de Sincronização

### 4.1 Adicionar Operação à Fila

```typescript
import { get, set, update } from 'idb-keyval';
import { v4 as uuidv4 } from 'uuid';

async function enqueueTransfer(transferData: TransferData): Promise<string> {
  const operation: SyncOperation = {
    id: uuidv4(),
    type: 'transfer',
    status: 'pending',
    createdAt: Date.now(),
    attempts: 0,
    data: transferData,
  };

  // Adiciona à fila de forma atômica
  await update(SYNC_QUEUE_KEY, (queue: SyncOperation[] = []) => {
    return [...queue, operation];
  });

  // Dispara sincronização em background
  triggerSync();

  return operation.id;
}
```

### 4.2 Processar Fila com Retry

```typescript
const RETRY_CONFIG = {
  maxAttempts: 5,
  baseDelay: 1000,      // 1 segundo
  maxDelay: 60000,      // 1 minuto
  backoffMultiplier: 2, // exponencial
};

function calculateBackoff(attempts: number): number {
  const delay = Math.min(
    RETRY_CONFIG.baseDelay * Math.pow(RETRY_CONFIG.backoffMultiplier, attempts),
    RETRY_CONFIG.maxDelay
  );
  
  // Adiciona jitter (±25%) para evitar thundering herd
  const jitter = delay * 0.25 * (Math.random() * 2 - 1);
  return Math.floor(delay + jitter);
}

async function processQueue() {
  const queue = await get<SyncOperation[]>(SYNC_QUEUE_KEY) || [];
  const now = Date.now();

  for (const operation of queue) {
    // Pula operações que ainda não devem ser retentadas
    if (operation.nextRetryAt && operation.nextRetryAt > now) {
      continue;
    }

    // Pula operações que excederam tentativas máximas
    if (operation.attempts >= RETRY_CONFIG.maxAttempts) {
      await markOperationAsFailed(operation.id, 'Max retry attempts exceeded');
      continue;
    }

    try {
      await syncOperation(operation);
      await removeFromQueue(operation.id);
    } catch (error) {
      await handleSyncError(operation.id, error);
    }
  }
}

async function handleSyncError(operationId: string, error: any) {
  await update(SYNC_QUEUE_KEY, (queue: SyncOperation[] = []) => {
    return queue.map(op => {
      if (op.id !== operationId) return op;

      const attempts = op.attempts + 1;
      const nextRetryAt = Date.now() + calculateBackoff(attempts);

      return {
        ...op,
        status: 'failed' as const,
        attempts,
        lastAttemptAt: Date.now(),
        nextRetryAt,
        error: error.message,
      };
    });
  });
}
```

### 4.3 Sincronizar com Supabase

```typescript
import { supabase } from './supabase';

async function syncOperation(operation: SyncOperation) {
  // Marca como "syncing"
  await updateOperationStatus(operation.id, 'syncing');

  const { data: transfer } = operation;

  // 1. Validar quantidade disponível no servidor
  const { data: sourcePasto, error: fetchError } = await supabase
    .from('pastos')
    .select('quantidade_atual')
    .eq('id', transfer.sourceId)
    .single();

  if (fetchError) throw fetchError;

  const totalToTransfer = transfer.destinations.reduce(
    (sum, dest) => sum + dest.quantity,
    0
  );

  if (sourcePasto.quantidade_atual < totalToTransfer) {
    throw new Error(
      `Quantidade insuficiente. Disponível: ${sourcePasto.quantidade_atual}, ` +
      `Solicitado: ${totalToTransfer}`
    );
  }

  // 2. Executar transferência em transação
  const { error: transferError } = await supabase.rpc('transfer_lote', {
    source_id: transfer.sourceId,
    destinations: transfer.destinations,
    user_id: transfer.userId,
    operation_timestamp: transfer.timestamp,
  });

  if (transferError) throw transferError;

  // 3. Atualizar cache local
  await updateLocalCache(transfer);
}
```

## 5. Detecção de Conectividade

### 5.1 Monitoramento de Rede

```typescript
class NetworkMonitor {
  private isOnline: boolean = navigator.onLine;
  private listeners: Set<(online: boolean) => void> = new Set();

  constructor() {
    window.addEventListener('online', () => this.setOnline(true));
    window.addEventListener('offline', () => this.setOnline(false));
    
    // Verifica conectividade real com Supabase
    this.startHealthCheck();
  }

  private setOnline(online: boolean) {
    if (this.isOnline !== online) {
      this.isOnline = online;
      this.listeners.forEach(listener => listener(online));
      
      if (online) {
        triggerSync(); // Sincroniza quando volta online
      }
    }
  }

  private async startHealthCheck() {
    setInterval(async () => {
      try {
        const { error } = await supabase
          .from('pastos')
          .select('id')
          .limit(1);
        
        this.setOnline(!error);
      } catch {
        this.setOnline(false);
      }
    }, 30000); // verifica a cada 30 segundos
  }

  subscribe(listener: (online: boolean) => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  getStatus(): boolean {
    return this.isOnline;
  }
}

export const networkMonitor = new NetworkMonitor();
```

### 5.2 Sincronização Automática

```typescript
let syncInterval: NodeJS.Timeout | null = null;

function triggerSync() {
  // Cancela sincronização anterior se existir
  if (syncInterval) {
    clearTimeout(syncInterval);
  }

  // Sincroniza imediatamente se online
  if (networkMonitor.getStatus()) {
    processQueue();
  }

  // Agenda próxima sincronização
  syncInterval = setTimeout(() => {
    if (networkMonitor.getStatus()) {
      processQueue();
    }
    triggerSync(); // Re-agenda
  }, 10000); // tenta a cada 10 segundos
}

// Inicia sincronização quando app carrega
triggerSync();

// Sincroniza quando volta online
networkMonitor.subscribe((online) => {
  if (online) {
    processQueue();
  }
});
```

## 6. Resolução de Conflitos

### 6.1 Estratégia: Last-Write-Wins com Validação

**Princípio**: A última operação válida vence, mas validações impedem inconsistências.

### 6.2 Validação no Momento da Sincronização

```typescript
async function validateTransfer(operation: SyncOperation): Promise<ValidationResult> {
  const { sourceId, destinations } = operation.data;
  
  // 1. Buscar estado atual do pasto de origem
  const { data: currentState, error } = await supabase
    .from('pastos')
    .select('quantidade_atual, ativo')
    .eq('id', sourceId)
    .single();

  if (error) {
    return { valid: false, reason: 'Pasto de origem não encontrado' };
  }

  if (!currentState.ativo) {
    return { valid: false, reason: 'Pasto de origem está inativo' };
  }

  const totalToTransfer = destinations.reduce((sum, d) => sum + d.quantity, 0);

  if (currentState.quantidade_atual < totalToTransfer) {
    return {
      valid: false,
      reason: `Quantidade insuficiente. Disponível: ${currentState.quantidade_atual}, ` +
              `Solicitado: ${totalToTransfer}`,
      availableQuantity: currentState.quantidade_atual,
    };
  }

  // 2. Validar pastos de destino
  const destIds = destinations.map(d => d.pastoId);
  const { data: destPastos } = await supabase
    .from('pastos')
    .select('id, ativo')
    .in('id', destIds);

  const inactiveDestinations = destPastos?.filter(p => !p.ativo) || [];
  if (inactiveDestinations.length > 0) {
    return {
      valid: false,
      reason: `Pastos de destino inativos: ${inactiveDestinations.map(p => p.id).join(', ')}`,
    };
  }

  return { valid: true };
}

interface ValidationResult {
  valid: boolean;
  reason?: string;
  availableQuantity?: number;
}
```

### 6.3 Notificação de Conflitos ao Usuário

```typescript
async function handleValidationFailure(
  operation: SyncOperation,
  validation: ValidationResult
) {
  // Remove da fila
  await removeFromQueue(operation.id);

  // Salva em histórico de falhas para auditoria
  await saveFailedOperation(operation, validation.reason);

  // Notifica usuário
  showNotification({
    type: 'error',
    title: 'Transferência não pôde ser sincronizada',
    message: validation.reason,
    actions: [
      {
        label: 'Ver detalhes',
        onClick: () => showOperationDetails(operation.id),
      },
      {
        label: 'Tentar novamente',
        onClick: () => retryWithCurrentData(operation),
      },
    ],
  });
}
```

## 7. Supabase Real-time para Bloqueio de Pastos

### 7.1 Estratégia de Bloqueio

**Objetivo**: Prevenir transferências simultâneas do mesmo pasto.

### 7.2 Tabela de Bloqueios

```sql
-- Migration: create_pasto_locks_table.sql
CREATE TABLE pasto_locks (
  pasto_id UUID PRIMARY KEY REFERENCES pastos(id) ON DELETE CASCADE,
  locked_by UUID NOT NULL REFERENCES auth.users(id),
  locked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  operation_type TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  
  CONSTRAINT valid_expiration CHECK (expires_at > locked_at)
);

-- Índice para limpeza de locks expirados
CREATE INDEX idx_pasto_locks_expires_at ON pasto_locks(expires_at);

-- RLS policies
ALTER TABLE pasto_locks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view all locks"
  ON pasto_locks FOR SELECT
  USING (true);

CREATE POLICY "Users can create locks"
  ON pasto_locks FOR INSERT
  WITH CHECK (auth.uid() = locked_by);

CREATE POLICY "Users can delete their own locks"
  ON pasto_locks FOR DELETE
  USING (auth.uid() = locked_by);
```

### 7.3 Adquirir Bloqueio

```typescript
async function acquirePastoLock(
  pastoId: string,
  userId: string,
  operationType: string = 'transfer'
): Promise<boolean> {
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutos

  try {
    const { error } = await supabase
      .from('pasto_locks')
      .insert({
        pasto_id: pastoId,
        locked_by: userId,
        operation_type: operationType,
        expires_at: expiresAt.toISOString(),
      });

    if (error) {
      // Verifica se já está bloqueado
      if (error.code === '23505') { // unique violation
        return false;
      }
      throw error;
    }

    return true;
  } catch (error) {
    console.error('Error acquiring lock:', error);
    return false;
  }
}
```

### 7.4 Liberar Bloqueio

```typescript
async function releasePastoLock(pastoId: string, userId: string): Promise<void> {
  await supabase
    .from('pasto_locks')
    .delete()
    .eq('pasto_id', pastoId)
    .eq('locked_by', userId);
}
```

### 7.5 Subscrição Real-time para Bloqueios

```typescript
function subscribeToLockChanges(
  pastoId: string,
  onLockChange: (locked: boolean, lockedBy?: string) => void
) {
  const channel = supabase
    .channel(`pasto-lock-${pastoId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'pasto_locks',
        filter: `pasto_id=eq.${pastoId}`,
      },
      (payload) => {
        if (payload.eventType === 'INSERT') {
          onLockChange(true, payload.new.locked_by);
        } else if (payload.eventType === 'DELETE') {
          onLockChange(false);
        }
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
```

### 7.6 Limpeza Automática de Locks Expirados

```sql
-- Function para limpar locks expirados
CREATE OR REPLACE FUNCTION cleanup_expired_locks()
RETURNS void AS $$
BEGIN
  DELETE FROM pasto_locks
  WHERE expires_at < NOW();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger para executar limpeza periodicamente
-- (Usar pg_cron ou executar via Edge Function agendada)
```

## 8. Cache Local de Pastos

### 8.1 Estrutura do Cache

```typescript
interface PastoCache {
  id: string;
  nome: string;
  quantidade_atual: number;
  ativo: boolean;
  updated_at: number; // timestamp
}

async function updatePastosCache(pastos: PastoCache[]) {
  await set(PASTOS_CACHE_KEY, pastos);
  await set(LAST_SYNC_KEY, Date.now());
}

async function getPastosFromCache(): Promise<PastoCache[]> {
  return await get<PastoCache[]>(PASTOS_CACHE_KEY) || [];
}
```

### 8.2 Sincronização do Cache

```typescript
async function syncPastosCache() {
  try {
    const { data: pastos, error } = await supabase
      .from('pastos')
      .select('id, nome, quantidade_atual, ativo, updated_at');

    if (error) throw error;

    const cache: PastoCache[] = pastos.map(p => ({
      ...p,
      updated_at: new Date(p.updated_at).getTime(),
    }));

    await updatePastosCache(cache);
  } catch (error) {
    console.error('Error syncing pastos cache:', error);
  }
}

// Sincroniza cache quando app carrega
syncPastosCache();

// Subscreve a mudanças em tempo real
supabase
  .channel('pastos-changes')
  .on(
    'postgres_changes',
    {
      event: '*',
      schema: 'public',
      table: 'pastos',
    },
    () => {
      syncPastosCache(); // Re-sincroniza quando há mudanças
    }
  )
  .subscribe();
```

## 9. Interface de Usuário

### 9.1 Indicador de Status de Sincronização

```typescript
interface SyncStatus {
  online: boolean;
  pendingOperations: number;
  syncing: boolean;
  lastSyncAt?: number;
}

function SyncStatusIndicator({ status }: { status: SyncStatus }) {
  return (
    <div className="sync-status">
      {status.online ? (
        <span className="status-online">● Online</span>
      ) : (
        <span className="status-offline">● Offline</span>
      )}
      
      {status.pendingOperations > 0 && (
        <span className="pending-badge">
          {status.pendingOperations} pendente{status.pendingOperations > 1 ? 's' : ''}
        </span>
      )}
      
      {status.syncing && (
        <span className="syncing-indicator">Sincronizando...</span>
      )}
    </div>
  );
}
```

### 9.2 Lista de Operações Pendentes

```typescript
function PendingOperationsList() {
  const [operations, setOperations] = useState<SyncOperation[]>([]);

  useEffect(() => {
    loadPendingOperations();
    
    const interval = setInterval(loadPendingOperations, 5000);
    return () => clearInterval(interval);
  }, []);

  async function loadPendingOperations() {
    const queue = await get<SyncOperation[]>(SYNC_QUEUE_KEY) || [];
    setOperations(queue.filter(op => op.status !== 'completed'));
  }

  return (
    <div className="pending-operations">
      <h3>Operações Pendentes</h3>
      {operations.length === 0 ? (
        <p>Nenhuma operação pendente</p>
      ) : (
        <ul>
          {operations.map(op => (
            <li key={op.id}>
              <div>
                <strong>Transferência</strong>
                <span>{new Date(op.createdAt).toLocaleString()}</span>
              </div>
              <div>
                Status: {op.status}
                {op.attempts > 0 && ` (${op.attempts} tentativas)`}
              </div>
              {op.error && <div className="error">{op.error}</div>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
```

## 10. Testes

### 10.1 Cenários de Teste

1. **Transferência Offline Simples**
   - Desconectar rede
   - Criar transferência
   - Verificar que foi salva no IndexedDB
   - Reconectar rede
   - Verificar sincronização automática

2. **Conflito de Quantidade**
   - Usuário A: transfere 50 animais offline
   - Usuário B: transfere 60 animais offline (mesmo pasto)
   - Ambos reconectam
   - Verificar que apenas uma operação é aceita

3. **Retry com Backoff**
   - Simular erro de rede intermitente
   - Verificar que sistema tenta novamente com delays crescentes
   - Verificar que desiste após 5 tentativas

4. **Bloqueio de Pasto**
   - Usuário A inicia transferência
   - Verificar que pasto fica bloqueado
   - Usuário B tenta transferir do mesmo pasto
   - Verificar mensagem de bloqueio
   - Usuário A completa transferência
   - Verificar que bloqueio é liberado

## 11. Métricas e Monitoramento

### 11.1 Métricas Importantes

```typescript
interface SyncMetrics {
  totalOperations: number;
  successfulSyncs: number;
  failedSyncs: number;
  averageSyncTime: number;
  queueSize: number;
  oldestPendingOperation?: number; // timestamp
}

async function collectSyncMetrics(): Promise<SyncMetrics> {
  const queue = await get<SyncOperation[]>(SYNC_QUEUE_KEY) || [];
  
  const pending = queue.filter(op => op.status === 'pending');
  const failed = queue.filter(op => op.status === 'failed');
  const completed = queue.filter(op => op.status === 'completed');

  return {
    totalOperations: queue.length,
    successfulSyncs: completed.length,
    failedSyncs: failed.length,
    averageSyncTime: 0, // calcular baseado em timestamps
    queueSize: pending.length,
    oldestPendingOperation: pending[0]?.createdAt,
  };
}
```

## 12. Checklist de Implementação

- [ ] Instalar dependências (idb-keyval já instalado)
- [ ] Criar tipos TypeScript para operações de sync
- [ ] Implementar fila de sincronização com IndexedDB
- [ ] Implementar retry com backoff exponencial
- [ ] Criar NetworkMonitor para detecção de conectividade
- [ ] Implementar sincronização automática
- [ ] Criar tabela `pasto_locks` no Supabase
- [ ] Implementar funções de bloqueio/desbloqueio
- [ ] Criar subscrições real-time para bloqueios
- [ ] Implementar cache local de pastos
- [ ] Criar componentes de UI para status de sync
- [ ] Implementar validação de conflitos
- [ ] Criar notificações de erro para usuário
- [ ] Escrever testes unitários
- [ ] Escrever testes de integração
- [ ] Documentar fluxos de erro
- [ ] Configurar monitoramento de métricas

## Referências

- [Supabase Real-time Documentation](https://github.com/supabase/supabase)
- [idb-keyval Documentation](https://github.com/jakearchibald/idb-keyval)
- Offline-First Architecture Patterns (pesquisa realizada)
- Exponential Backoff Best Practices (pesquisa realizada)
