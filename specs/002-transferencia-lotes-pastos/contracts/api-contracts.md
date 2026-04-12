# API Contracts: Transferência de Lotes entre Pastos

**Feature**: 002-transferencia-lotes-pastos  
**Created**: 2026-04-12  
**Status**: Draft

## Overview

Este documento define os contratos de API para a funcionalidade de transferência de lotes entre pastos. Como esta é uma aplicação web PWA com backend Supabase, os contratos incluem:

1. **Supabase RPC Functions**: Funções remotas para operações transacionais
2. **Supabase Real-time Subscriptions**: Eventos em tempo real para bloqueios
3. **Client-side Service Interfaces**: Contratos TypeScript para serviços locais

---

## Supabase RPC Functions

### 1. `executar_transferencia`

Executa uma transferência de lote entre pastos de forma transacional.

**Signature:**
```sql
CREATE OR REPLACE FUNCTION executar_transferencia(
  p_transferencia_id UUID,
  p_pasto_origem_id UUID,
  p_tipo VARCHAR(20),
  p_quantidade_total INTEGER,
  p_destinos JSONB,
  p_usuario_id UUID,
  p_usuario_nome VARCHAR(100)
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
-- Implementation details in migration
$$;
```

**Input:**
```typescript
interface ExecutarTransferenciaInput {
  p_transferencia_id: string;      // UUID da transferência
  p_pasto_origem_id: string;       // UUID do pasto de origem
  p_tipo: 'total' | 'parcial';     // Tipo de transferência
  p_quantidade_total: number;      // Quantidade total a transferir
  p_destinos: Array<{              // Lista de destinos
    pasto_destino_id: string;
    pasto_destino_nome: string;
    quantidade: number;
  }>;
  p_usuario_id: string;            // UUID do usuário
  p_usuario_nome: string;          // Nome do usuário
}
```

**Output (Success):**
```typescript
interface ExecutarTransferenciaOutput {
  success: true;
  transferencia_id: string;
  lotes_atualizados: Array<{
    pasto_id: string;
    quantidade_anterior: number;
    quantidade_nova: number;
  }>;
  timestamp: string;  // ISO 8601
}
```

**Output (Error):**
```typescript
interface ExecutarTransferenciaError {
  success: false;
  error_code: 
    | 'QUANTIDADE_INSUFICIENTE'
    | 'PASTO_ORIGEM_INATIVO'
    | 'PASTO_DESTINO_INATIVO'
    | 'PASTO_BLOQUEADO'
    | 'LOTE_NAO_ENCONTRADO'
    | 'VALIDACAO_FALHOU';
  error_message: string;
  details?: {
    quantidade_disponivel?: number;
    quantidade_solicitada?: number;
    pasto_bloqueado_por?: string;
  };
}
```

**Business Logic:**
1. Validar que pasto de origem existe e está ativo
2. Validar que todos os pastos de destino existem e estão ativos
3. Validar que lote de origem existe e tem quantidade suficiente
4. Verificar se pasto de origem está bloqueado por outro usuário
5. Criar bloqueio temporário no pasto de origem
6. Atualizar quantidade do lote de origem (ou remover se quantidade = 0)
7. Criar/atualizar lotes nos pastos de destino
8. Registrar transferência na tabela `transferencias`
9. Remover bloqueio
10. Retornar resultado

**Error Handling:**
- Rollback completo em caso de erro
- Retornar código de erro específico para tratamento no cliente

---

### 2. `criar_bloqueio_pasto`

Cria um bloqueio temporário em um pasto durante transferência ativa.

**Signature:**
```sql
CREATE OR REPLACE FUNCTION criar_bloqueio_pasto(
  p_pasto_id UUID,
  p_usuario_id UUID,
  p_usuario_nome VARCHAR(100)
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
-- Implementation details in migration
$$;
```

**Input:**
```typescript
interface CriarBloqueioInput {
  p_pasto_id: string;
  p_usuario_id: string;
  p_usuario_nome: string;
}
```

**Output (Success):**
```typescript
interface CriarBloqueioOutput {
  success: true;
  bloqueio: {
    pasto_id: string;
    usuario_id: string;
    usuario_nome: string;
    bloqueado_em: string;  // ISO 8601
    expira_em: string;     // ISO 8601 (bloqueado_em + 5 minutos)
  };
}
```

**Output (Error):**
```typescript
interface CriarBloqueioError {
  success: false;
  error_code: 'PASTO_JA_BLOQUEADO' | 'PASTO_NAO_ENCONTRADO';
  error_message: string;
  bloqueio_existente?: {
    usuario_id: string;
    usuario_nome: string;
    expira_em: string;
  };
}
```

**Business Logic:**
1. Verificar se pasto existe
2. Limpar bloqueios expirados
3. Verificar se já existe bloqueio ativo
4. Se bloqueio pertence ao mesmo usuário, renovar expiração
5. Se bloqueio pertence a outro usuário, retornar erro
6. Criar novo bloqueio com expiração em 5 minutos

---

### 3. `remover_bloqueio_pasto`

Remove um bloqueio de pasto (ao concluir ou cancelar transferência).

**Signature:**
```sql
CREATE OR REPLACE FUNCTION remover_bloqueio_pasto(
  p_pasto_id UUID,
  p_usuario_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
-- Implementation details in migration
$$;
```

**Input:**
```typescript
interface RemoverBloqueioInput {
  p_pasto_id: string;
  p_usuario_id: string;
}
```

**Output:**
```typescript
interface RemoverBloqueioOutput {
  success: true;
  message: string;
}
```

**Business Logic:**
1. Remover bloqueio se existir e pertencer ao usuário
2. Ignorar silenciosamente se bloqueio não existir (idempotente)

---

### 4. `listar_pastos_disponiveis`

Lista pastos ativos com lotes disponíveis para transferência.

**Signature:**
```sql
CREATE OR REPLACE FUNCTION listar_pastos_disponiveis(
  p_excluir_pasto_id UUID DEFAULT NULL
)
RETURNS TABLE (
  pasto_id UUID,
  pasto_nome VARCHAR(100),
  lote_id UUID,
  quantidade INTEGER,
  tipo_animal VARCHAR(50),
  ultima_atualizacao TIMESTAMPTZ,
  esta_bloqueado BOOLEAN,
  bloqueado_por VARCHAR(100)
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
-- Implementation details in migration
$$;
```

**Input:**
```typescript
interface ListarPastosDisponiveisInput {
  p_excluir_pasto_id?: string;  // Opcional: excluir pasto específico (ex: origem)
}
```

**Output:**
```typescript
interface PastoDisponivel {
  pasto_id: string;
  pasto_nome: string;
  lote_id: string;
  quantidade: number;
  tipo_animal?: string;
  ultima_atualizacao: string;  // ISO 8601
  esta_bloqueado: boolean;
  bloqueado_por?: string;
}

type ListarPastosDisponiveisOutput = PastoDisponivel[];
```

**Business Logic:**
1. Buscar pastos com status 'ativo'
2. Fazer JOIN com lotes para obter quantidade
3. Fazer LEFT JOIN com bloqueios para verificar se está bloqueado
4. Excluir pasto especificado em `p_excluir_pasto_id` (se fornecido)
5. Ordenar por nome do pasto

---

## Supabase Real-time Subscriptions

### 1. Subscription: `pasto_bloqueios`

Monitora mudanças na tabela de bloqueios para atualizar UI em tempo real.

**Channel:**
```typescript
const channel = supabase
  .channel('pasto-bloqueios')
  .on(
    'postgres_changes',
    {
      event: '*',  // INSERT, UPDATE, DELETE
      schema: 'public',
      table: 'pasto_bloqueios'
    },
    (payload) => {
      // Handle bloqueio change
    }
  )
  .subscribe();
```

**Payload:**
```typescript
interface BloqueioChangePayload {
  eventType: 'INSERT' | 'UPDATE' | 'DELETE';
  new?: PastoBloqueio;  // Presente em INSERT e UPDATE
  old?: PastoBloqueio;  // Presente em UPDATE e DELETE
}
```

**Use Cases:**
- Atualizar lista de pastos disponíveis quando bloqueio é criado/removido
- Exibir mensagem informativa quando pasto selecionado é bloqueado por outro usuário
- Remover indicador de bloqueio quando expirar

---

### 2. Subscription: `transferencias`

Monitora transferências para sincronização de histórico.

**Channel:**
```typescript
const channel = supabase
  .channel('transferencias-usuario')
  .on(
    'postgres_changes',
    {
      event: 'INSERT',
      schema: 'public',
      table: 'transferencias',
      filter: `usuario_id=eq.${userId}`
    },
    (payload) => {
      // Handle nova transferência
    }
  )
  .subscribe();
```

**Use Cases:**
- Atualizar histórico de transferências do usuário
- Exibir notificação de sucesso quando transferência offline é sincronizada

---

## Client-side Service Interfaces

### 1. TransferService

Serviço para gerenciar operações de transferência.

```typescript
interface TransferService {
  /**
   * Cria uma transferência (online ou offline)
   */
  criarTransferencia(
    input: CriarTransferenciaInput
  ): Promise<CriarTransferenciaOutput>;

  /**
   * Sincroniza transferências pendentes da fila offline
   */
  sincronizarPendentes(): Promise<SincronizarPendentesOutput>;

  /**
   * Lista transferências do usuário (histórico)
   */
  listarTransferencias(
    filtros?: ListarTransferenciasInput
  ): Promise<Transferencia[]>;

  /**
   * Obtém detalhes de uma transferência específica
   */
  obterTransferencia(id: string): Promise<Transferencia | null>;
}

interface CriarTransferenciaInput {
  pasto_origem_id: string;
  tipo: 'total' | 'parcial';
  quantidade_total: number;
  destinos: Array<{
    pasto_destino_id: string;
    pasto_destino_nome: string;
    quantidade: number;
  }>;
}

interface CriarTransferenciaOutput {
  transferencia_id: string;
  status: 'concluida' | 'pendente';  // 'concluida' se online, 'pendente' se offline
  synced_at?: string;  // Presente se online
}

interface SincronizarPendentesOutput {
  total: number;
  sincronizadas: number;
  falhadas: number;
  erros: Array<{
    transferencia_id: string;
    error_code: string;
    error_message: string;
  }>;
}

interface ListarTransferenciasInput {
  limit?: number;
  offset?: number;
  status?: 'pendente' | 'concluida' | 'falha';
  data_inicio?: string;
  data_fim?: string;
}
```

---

### 2. PastoService

Serviço para gerenciar operações de pastos.

```typescript
interface PastoService {
  /**
   * Lista pastos disponíveis para transferência
   */
  listarDisponiveis(
    excluirPastoId?: string
  ): Promise<PastoDisponivel[]>;

  /**
   * Obtém detalhes de um pasto específico
   */
  obterPasto(id: string): Promise<Pasto | null>;

  /**
   * Verifica se pasto está bloqueado
   */
  verificarBloqueio(id: string): Promise<BloqueioStatus>;

  /**
   * Cria bloqueio em pasto (online)
   */
  criarBloqueio(pastoId: string): Promise<void>;

  /**
   * Remove bloqueio de pasto (online)
   */
  removerBloqueio(pastoId: string): Promise<void>;
}

interface BloqueioStatus {
  esta_bloqueado: boolean;
  bloqueado_por?: string;
  expira_em?: string;
}
```

---

### 3. SyncService

Serviço para gerenciar sincronização offline.

```typescript
interface SyncService {
  /**
   * Adiciona item à fila de sincronização
   */
  adicionarFila(item: SyncQueueItem): Promise<void>;

  /**
   * Remove item da fila
   */
  removerFila(id: string): Promise<void>;

  /**
   * Lista itens pendentes na fila
   */
  listarPendentes(): Promise<SyncQueueItem[]>;

  /**
   * Processa fila de sincronização
   */
  processarFila(): Promise<ProcessarFilaOutput>;

  /**
   * Verifica status de conectividade
   */
  verificarConectividade(): Promise<boolean>;

  /**
   * Registra listener para mudanças de conectividade
   */
  onConectividadeMudou(callback: (online: boolean) => void): () => void;
}

interface ProcessarFilaOutput {
  processados: number;
  sucesso: number;
  falha: number;
  erros: Array<{
    item_id: string;
    error: string;
  }>;
}
```

---

### 4. ValidationService

Serviço para validações de transferência.

```typescript
interface ValidationService {
  /**
   * Valida quantidade para transferência
   */
  validarQuantidade(
    quantidade: number,
    disponivel: number,
    tipo: 'total' | 'parcial'
  ): ValidationResult;

  /**
   * Valida destinos de transferência
   */
  validarDestinos(
    destinos: TransferenciaDestino[],
    pastoOrigemId: string,
    quantidadeTotal: number
  ): ValidationResult;

  /**
   * Valida pasto (status, existência)
   */
  validarPasto(pasto: Pasto): ValidationResult;

  /**
   * Valida transferência completa antes de submit
   */
  validarTransferencia(
    transferencia: CriarTransferenciaInput,
    loteOrigem: Lote
  ): ValidationResult;
}

interface ValidationResult {
  valido: boolean;
  erros: ValidationError[];
}

interface ValidationError {
  campo: string;
  codigo: string;
  mensagem: string;
}
```

---

## Error Codes Reference

### Códigos de Erro do Backend (Supabase RPC)

| Código | Descrição | Ação Sugerida |
|--------|-----------|---------------|
| `QUANTIDADE_INSUFICIENTE` | Quantidade solicitada excede disponível | Ajustar quantidade ou dividir em múltiplas transferências |
| `PASTO_ORIGEM_INATIVO` | Pasto de origem está inativo | Selecionar outro pasto de origem |
| `PASTO_DESTINO_INATIVO` | Um ou mais pastos de destino estão inativos | Remover pastos inativos da lista de destinos |
| `PASTO_BLOQUEADO` | Pasto está bloqueado por outro usuário | Aguardar ou selecionar outro pasto |
| `LOTE_NAO_ENCONTRADO` | Lote não existe no pasto de origem | Recarregar lista de pastos |
| `VALIDACAO_FALHOU` | Validação genérica falhou | Ver detalhes no campo `error_message` |

### Códigos de Erro do Cliente (Validação)

| Código | Descrição | Campo |
|--------|-----------|-------|
| `QUANTIDADE_ZERO` | Quantidade não pode ser zero | `quantidade` |
| `QUANTIDADE_NEGATIVA` | Quantidade não pode ser negativa | `quantidade` |
| `QUANTIDADE_EXCEDE_DISPONIVEL` | Quantidade excede disponível no lote | `quantidade` |
| `SOMA_QUANTIDADES_EXCEDE` | Soma de quantidades para destinos excede total | `destinos` |
| `DESTINO_VAZIO` | Nenhum destino selecionado | `destinos` |
| `DESTINO_DUPLICADO` | Mesmo pasto aparece múltiplas vezes como destino | `destinos` |
| `ORIGEM_IGUAL_DESTINO` | Pasto de origem não pode ser destino | `destinos` |
| `PASTO_INVALIDO` | Pasto não existe ou está inativo | `pasto_id` |

---

## Rate Limiting & Quotas

### Supabase RPC Functions

- **executar_transferencia**: Máximo 10 chamadas/minuto por usuário
- **criar_bloqueio_pasto**: Máximo 20 chamadas/minuto por usuário
- **listar_pastos_disponiveis**: Máximo 60 chamadas/minuto por usuário

### Real-time Subscriptions

- Máximo 2 canais simultâneos por cliente
- Reconexão automática com backoff exponencial

---

## Versioning

**Current Version**: v1.0.0

**Breaking Changes Policy**:
- Mudanças incompatíveis requerem nova versão major
- Campos novos são adicionados como opcionais
- Campos deprecated são mantidos por 2 versões antes de remoção

**Deprecation Notice**:
- Nenhuma deprecação planejada para v1.0.0

---

## Testing Contracts

### Contract Tests (Recomendado)

```typescript
describe('TransferService Contract', () => {
  it('deve criar transferência online com sucesso', async () => {
    const input: CriarTransferenciaInput = {
      pasto_origem_id: 'p1',
      tipo: 'total',
      quantidade_total: 100,
      destinos: [
        { pasto_destino_id: 'p2', pasto_destino_nome: 'Pasto B', quantidade: 100 }
      ]
    };

    const output = await transferService.criarTransferencia(input);

    expect(output).toMatchObject({
      transferencia_id: expect.any(String),
      status: 'concluida',
      synced_at: expect.any(String)
    });
  });

  it('deve criar transferência offline quando sem conexão', async () => {
    // Mock offline
    vi.spyOn(syncService, 'verificarConectividade').mockResolvedValue(false);

    const output = await transferService.criarTransferencia(input);

    expect(output).toMatchObject({
      transferencia_id: expect.any(String),
      status: 'pendente'
    });
    expect(output.synced_at).toBeUndefined();
  });
});
```

---

## Summary

Este documento define contratos claros para:
- ✅ 4 Supabase RPC functions para operações transacionais
- ✅ 2 Real-time subscriptions para atualizações em tempo real
- ✅ 4 Client-side service interfaces para lógica de negócio
- ✅ Códigos de erro padronizados para tratamento consistente
- ✅ Rate limiting e quotas para proteção do backend
- ✅ Versionamento e política de breaking changes
- ✅ Exemplos de contract tests
