# Data Model: Transferência de Lotes entre Pastos

**Feature**: 002-transferencia-lotes-pastos  
**Created**: 2026-04-12  
**Status**: Draft

## Overview

Este documento define o modelo de dados para a funcionalidade de transferência de lotes entre pastos, incluindo entidades principais, relacionamentos, validações e estruturas de sincronização offline.

## Core Entities

### Pasto

Representa uma área de pastagem onde lotes de animais são mantidos.

```typescript
interface Pasto {
  id: string;                    // UUID
  nome: string;                  // Nome do pasto (ex: "Pasto A", "Invernada 1")
  status: 'ativo' | 'inativo';   // Status operacional
  capacidade?: number;           // Capacidade máxima de animais (opcional)
  localizacao?: {                // Coordenadas geográficas (opcional)
    latitude: number;
    longitude: number;
  };
  created_at: string;            // ISO 8601 timestamp
  updated_at: string;            // ISO 8601 timestamp
}
```

**Validations**:
- `id`: Obrigatório, UUID válido
- `nome`: Obrigatório, 1-100 caracteres, único
- `status`: Obrigatório, enum ['ativo', 'inativo']
- `capacidade`: Opcional, inteiro positivo
- `localizacao`: Opcional, latitude [-90, 90], longitude [-180, 180]

**Business Rules**:
- Apenas pastos com `status: 'ativo'` podem ser selecionados como origem ou destino
- Pasto não pode ser origem e destino na mesma transferência
- Mesmo pasto não pode aparecer múltiplas vezes como destino

---

### Lote

Representa um grupo de animais em um pasto específico.

```typescript
interface Lote {
  id: string;                    // UUID
  pasto_id: string;              // FK para Pasto
  quantidade: number;            // Quantidade total de animais no lote
  tipo_animal?: string;          // Tipo de animal (ex: "Bovino", "Ovino")
  observacoes?: string;          // Observações adicionais
  created_at: string;            // ISO 8601 timestamp
  updated_at: string;            // ISO 8601 timestamp
}
```

**Validations**:
- `id`: Obrigatório, UUID válido
- `pasto_id`: Obrigatório, UUID válido, deve existir em Pasto
- `quantidade`: Obrigatório, inteiro positivo (>0)
- `tipo_animal`: Opcional, 1-50 caracteres
- `observacoes`: Opcional, máximo 500 caracteres

**Business Rules**:
- Cada pasto pode ter no máximo 1 lote ativo
- Quantidade nunca pode ser negativa
- Quando quantidade chega a 0, lote pode ser marcado como inativo ou removido

---

### Transferencia

Representa uma movimentação de animais entre pastos.

```typescript
interface Transferencia {
  id: string;                    // UUID
  pasto_origem_id: string;       // FK para Pasto (origem)
  tipo: 'total' | 'parcial';     // Tipo de transferência
  quantidade_total: number;      // Quantidade total sendo transferida
  destinos: TransferenciaDestino[]; // Lista de destinos
  usuario_id: string;            // FK para usuário (capataz)
  usuario_nome: string;          // Nome do usuário (desnormalizado para histórico)
  status: 'pendente' | 'concluida' | 'falha'; // Status da transferência
  erro_mensagem?: string;        // Mensagem de erro se status = 'falha'
  created_at: string;            // ISO 8601 timestamp (momento da criação)
  synced_at?: string;            // ISO 8601 timestamp (momento da sincronização)
}

interface TransferenciaDestino {
  pasto_destino_id: string;      // FK para Pasto (destino)
  pasto_destino_nome: string;    // Nome do pasto (desnormalizado)
  quantidade: number;            // Quantidade para este destino
}
```

**Validations**:
- `id`: Obrigatório, UUID válido
- `pasto_origem_id`: Obrigatório, UUID válido, deve existir em Pasto
- `tipo`: Obrigatório, enum ['total', 'parcial']
- `quantidade_total`: Obrigatório, inteiro positivo (>0)
- `destinos`: Obrigatório, array não-vazio, máximo 10 destinos
- `destinos[].pasto_destino_id`: Obrigatório, UUID válido, deve existir em Pasto
- `destinos[].quantidade`: Obrigatório, inteiro positivo (>0)
- `usuario_id`: Obrigatório, UUID válido
- `usuario_nome`: Obrigatório, 1-100 caracteres
- `status`: Obrigatório, enum ['pendente', 'concluida', 'falha']

**Business Rules**:
- Soma de `destinos[].quantidade` deve ser igual a `quantidade_total`
- `quantidade_total` não pode exceder quantidade disponível no lote de origem
- `pasto_origem_id` não pode aparecer em `destinos[].pasto_destino_id`
- Todos os `destinos[].pasto_destino_id` devem ser únicos
- Transferências com `status: 'pendente'` são operações offline aguardando sincronização
- Transferências com `status: 'concluida'` foram sincronizadas com sucesso
- Transferências com `status: 'falha'` falharam na sincronização e requerem ação do usuário

---

## Offline Sync Structures

### SyncQueueItem

Representa uma operação pendente de sincronização na fila offline.

```typescript
interface SyncQueueItem {
  id: string;                    // UUID local
  tipo: 'transferencia';         // Tipo de operação
  payload: Transferencia;        // Dados da transferência
  tentativas: number;            // Número de tentativas de sincronização
  max_tentativas: number;        // Máximo de tentativas antes de falha permanente
  proximo_retry_em?: string;     // ISO 8601 timestamp do próximo retry
  created_at: string;            // ISO 8601 timestamp
  updated_at: string;            // ISO 8601 timestamp
}
```

**Validations**:
- `id`: Obrigatório, UUID válido
- `tipo`: Obrigatório, enum ['transferencia']
- `payload`: Obrigatório, objeto Transferencia válido
- `tentativas`: Obrigatório, inteiro não-negativo
- `max_tentativas`: Obrigatório, inteiro positivo (padrão: 5)

**Business Rules**:
- Itens são processados em ordem FIFO (First In, First Out)
- Após `max_tentativas`, item é marcado como falha permanente
- Backoff exponencial: próximo retry em 2^tentativas segundos
- Itens com falha permanente requerem intervenção manual do usuário

---

### PastoBloqueio

Representa um bloqueio temporário de pasto durante transferência ativa (online).

```typescript
interface PastoBloqueio {
  pasto_id: string;              // FK para Pasto
  usuario_id: string;            // FK para usuário que iniciou a transferência
  usuario_nome: string;          // Nome do usuário
  bloqueado_em: string;          // ISO 8601 timestamp
  expira_em: string;             // ISO 8601 timestamp (auto-expiração após 5 minutos)
}
```

**Validations**:
- `pasto_id`: Obrigatório, UUID válido
- `usuario_id`: Obrigatório, UUID válido
- `bloqueado_em`: Obrigatório, ISO 8601 timestamp
- `expira_em`: Obrigatório, ISO 8601 timestamp, deve ser > bloqueado_em

**Business Rules**:
- Bloqueio é criado quando usuário seleciona pasto de origem (online)
- Bloqueio expira automaticamente após 5 minutos
- Bloqueio é removido quando transferência é concluída ou cancelada
- Outros usuários não podem iniciar transferência do mesmo pasto enquanto bloqueado
- Bloqueios não se aplicam a operações offline (validação ocorre na sincronização)

---

## State Transitions

### Transferencia Status Flow

```
[Criação Offline]
       ↓
   pendente ──────────────→ concluida (sincronização bem-sucedida)
       ↓
       └──────────────────→ falha (validação falhou na sincronização)
                                ↓
                          [Usuário ajusta e reenvia]
                                ↓
                            pendente
```

**Transitions**:
1. **pendente → concluida**: Sincronização bem-sucedida, quantidade validada, lotes atualizados
2. **pendente → falha**: Validação falhou (quantidade insuficiente, pasto inativo, etc.)
3. **falha → pendente**: Usuário ajustou dados e reenviou para sincronização

---

## Validation Rules Summary

### Input Validation (Client-side, Real-time)

1. **Quantidade não pode ser zero ou negativa**
2. **Quantidade não pode exceder disponível no lote de origem**
3. **Soma de quantidades para múltiplos destinos não pode exceder disponível**
4. **Pasto de origem não pode ser selecionado como destino**
5. **Mesmo pasto não pode ser adicionado múltiplas vezes como destino**
6. **Pelo menos um destino deve ser selecionado**

### Sync Validation (Server-side, During Sync)

1. **Pasto de origem deve existir e estar ativo**
2. **Todos os pastos de destino devem existir e estar ativos**
3. **Lote de origem deve existir e ter quantidade suficiente**
4. **Quantidade disponível no momento da sincronização deve ser >= quantidade_total**
5. **Nenhum bloqueio ativo no pasto de origem (ou bloqueio pertence ao mesmo usuário)**

---

## Indexes and Performance

### Supabase Indexes (Recommended)

```sql
-- Índice para busca rápida de pastos ativos com lotes
CREATE INDEX idx_pastos_status_ativo ON pastos(status) WHERE status = 'ativo';

-- Índice para busca de lotes por pasto
CREATE INDEX idx_lotes_pasto_id ON lotes(pasto_id);

-- Índice para histórico de transferências por usuário
CREATE INDEX idx_transferencias_usuario_id ON transferencias(usuario_id);

-- Índice para transferências por data (auditoria)
CREATE INDEX idx_transferencias_created_at ON transferencias(created_at DESC);

-- Índice para bloqueios ativos
CREATE INDEX idx_bloqueios_pasto_expira ON pasto_bloqueios(pasto_id, expira_em) 
  WHERE expira_em > NOW();
```

### IndexedDB Stores (Offline)

```typescript
// Estrutura de stores no IndexedDB
const DB_NAME = 'sal-distribuicao';
const DB_VERSION = 1;

const stores = {
  pastos: {
    keyPath: 'id',
    indexes: [
      { name: 'status', keyPath: 'status' },
      { name: 'nome', keyPath: 'nome', unique: true }
    ]
  },
  lotes: {
    keyPath: 'id',
    indexes: [
      { name: 'pasto_id', keyPath: 'pasto_id' }
    ]
  },
  transferencias: {
    keyPath: 'id',
    indexes: [
      { name: 'status', keyPath: 'status' },
      { name: 'created_at', keyPath: 'created_at' }
    ]
  },
  sync_queue: {
    keyPath: 'id',
    indexes: [
      { name: 'created_at', keyPath: 'created_at' }
    ]
  }
};
```

---

## Data Flow Examples

### Example 1: Transferência Total Online

```typescript
// Estado inicial
const pastoA: Pasto = { id: 'p1', nome: 'Pasto A', status: 'ativo', ... };
const loteA: Lote = { id: 'l1', pasto_id: 'p1', quantidade: 100, ... };
const pastoB: Pasto = { id: 'p2', nome: 'Pasto B', status: 'ativo', ... };

// Transferência
const transferencia: Transferencia = {
  id: 't1',
  pasto_origem_id: 'p1',
  tipo: 'total',
  quantidade_total: 100,
  destinos: [
    { pasto_destino_id: 'p2', pasto_destino_nome: 'Pasto B', quantidade: 100 }
  ],
  usuario_id: 'u1',
  usuario_nome: 'João Silva',
  status: 'concluida',
  created_at: '2026-04-12T10:00:00Z',
  synced_at: '2026-04-12T10:00:01Z'
};

// Estado final
// loteA.quantidade = 0 (ou lote removido)
// Novo lote criado: { id: 'l2', pasto_id: 'p2', quantidade: 100, ... }
```

### Example 2: Transferência Parcial Múltiplos Destinos Offline

```typescript
// Estado inicial
const loteA: Lote = { id: 'l1', pasto_id: 'p1', quantidade: 150, ... };

// Transferência criada offline
const transferencia: Transferencia = {
  id: 't2',
  pasto_origem_id: 'p1',
  tipo: 'parcial',
  quantidade_total: 100,
  destinos: [
    { pasto_destino_id: 'p2', pasto_destino_nome: 'Pasto B', quantidade: 50 },
    { pasto_destino_id: 'p3', pasto_destino_nome: 'Pasto C', quantidade: 30 },
    { pasto_destino_id: 'p4', pasto_destino_nome: 'Pasto D', quantidade: 20 }
  ],
  usuario_id: 'u1',
  usuario_nome: 'João Silva',
  status: 'pendente',
  created_at: '2026-04-12T10:00:00Z'
};

// Adicionado à fila de sincronização
const queueItem: SyncQueueItem = {
  id: 'q1',
  tipo: 'transferencia',
  payload: transferencia,
  tentativas: 0,
  max_tentativas: 5,
  created_at: '2026-04-12T10:00:00Z',
  updated_at: '2026-04-12T10:00:00Z'
};

// Quando conexão retornar:
// 1. Validar quantidade disponível (150 >= 100) ✓
// 2. Validar pastos ativos ✓
// 3. Atualizar loteA.quantidade = 50
// 4. Criar lotes nos destinos
// 5. Marcar transferencia.status = 'concluida'
// 6. Remover queueItem
```

### Example 3: Conflito de Sincronização

```typescript
// Cenário: Dois capatazes transferem do mesmo pasto offline

// Capataz 1 (offline)
const t1: Transferencia = {
  pasto_origem_id: 'p1',
  quantidade_total: 80,
  destinos: [{ pasto_destino_id: 'p2', quantidade: 80 }],
  status: 'pendente',
  created_at: '2026-04-12T10:00:00Z'
};

// Capataz 2 (offline)
const t2: Transferencia = {
  pasto_origem_id: 'p1',
  quantidade_total: 60,
  destinos: [{ pasto_destino_id: 'p3', quantidade: 60 }],
  status: 'pendente',
  created_at: '2026-04-12T10:05:00Z'
};

// Lote inicial: quantidade = 100

// Sincronização:
// 1. t1 sincroniza primeiro (FIFO): 100 - 80 = 20 restantes ✓
// 2. t2 tenta sincronizar: 20 < 60 ✗
// 3. t2.status = 'falha'
// 4. t2.erro_mensagem = 'Quantidade insuficiente: disponível 20, solicitado 60'
// 5. Notificar Capataz 2 para ajustar e reenviar
```

---

## Migration Considerations

### Supabase Schema

```sql
-- Tabela de pastos (assumindo já existe)
CREATE TABLE IF NOT EXISTS pastos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome VARCHAR(100) UNIQUE NOT NULL,
  status VARCHAR(20) NOT NULL CHECK (status IN ('ativo', 'inativo')),
  capacidade INTEGER CHECK (capacidade > 0),
  localizacao JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Tabela de lotes (assumindo já existe)
CREATE TABLE IF NOT EXISTS lotes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pasto_id UUID NOT NULL REFERENCES pastos(id) ON DELETE CASCADE,
  quantidade INTEGER NOT NULL CHECK (quantidade > 0),
  tipo_animal VARCHAR(50),
  observacoes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Tabela de transferências (NOVA)
CREATE TABLE transferencias (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pasto_origem_id UUID NOT NULL REFERENCES pastos(id),
  tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('total', 'parcial')),
  quantidade_total INTEGER NOT NULL CHECK (quantidade_total > 0),
  destinos JSONB NOT NULL,
  usuario_id UUID NOT NULL,
  usuario_nome VARCHAR(100) NOT NULL,
  status VARCHAR(20) NOT NULL CHECK (status IN ('pendente', 'concluida', 'falha')),
  erro_mensagem TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  synced_at TIMESTAMPTZ
);

-- Tabela de bloqueios (NOVA)
CREATE TABLE pasto_bloqueios (
  pasto_id UUID PRIMARY KEY REFERENCES pastos(id) ON DELETE CASCADE,
  usuario_id UUID NOT NULL,
  usuario_nome VARCHAR(100) NOT NULL,
  bloqueado_em TIMESTAMPTZ DEFAULT NOW(),
  expira_em TIMESTAMPTZ NOT NULL
);

-- Trigger para auto-expiração de bloqueios
CREATE OR REPLACE FUNCTION limpar_bloqueios_expirados()
RETURNS TRIGGER AS $$
BEGIN
  DELETE FROM pasto_bloqueios WHERE expira_em < NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_limpar_bloqueios
  BEFORE INSERT OR UPDATE ON pasto_bloqueios
  FOR EACH STATEMENT
  EXECUTE FUNCTION limpar_bloqueios_expirados();
```

---

## Summary

Este modelo de dados suporta:
- ✅ Transferências totais e parciais
- ✅ Múltiplos destinos em uma única operação
- ✅ Operação offline com sincronização automática
- ✅ Validação em tempo real e no momento da sincronização
- ✅ Resolução de conflitos de quantidade
- ✅ Bloqueio de pastos durante transferências online
- ✅ Rastreabilidade completa (quem, quando, de onde, para onde, quanto)
- ✅ Histórico de transferências para auditoria
- ✅ Retry automático com backoff exponencial
- ✅ Tratamento de erros e notificação ao usuário
