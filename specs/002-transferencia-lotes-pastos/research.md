# Research: Transferência de Lotes entre Pastos

**Feature**: 002-transferencia-lotes-pastos  
**Created**: 2026-04-12  
**Status**: Complete

## Overview

Este documento consolida as pesquisas técnicas realizadas para resolver questões de implementação da funcionalidade de transferência de lotes entre pastos. As pesquisas cobrem três áreas principais:

1. **Padrões de Wizard/Stepper em React** - Como estruturar interface multi-etapas
2. **Sincronização Offline com Supabase** - Arquitetura offline-first e resolução de conflitos
3. **UX para Interfaces de Campo** - Design otimizado para uso outdoor

---

## 1. Padrões de Wizard/Stepper em React

### Decisão: Implementação Custom com React 19 Hooks

**Rationale**: Para um wizard simples de 3 etapas com validação em tempo real, uma implementação custom oferece melhor performance, menor bundle size e controle total sobre UX mobile-first, sem o overhead de bibliotecas genéricas.

**Alternativas Consideradas**:
- **react-hook-form**: Excelente para formulários complexos, mas overhead desnecessário para wizard simples (~25KB gzipped)
- **formik**: Similar ao react-hook-form, bundle size significativo (~15KB gzipped)
- **Bibliotecas de wizard dedicadas**: Poucas opções modernas, maioria desatualizada ou muito genéricas

**Abordagem Escolhida**:

```typescript
// Gerenciamento de estado com useReducer
type WizardState = {
  currentStep: number;
  data: {
    step1: OriginStepData;
    step2: DestinationStepData;
    step3: ReviewStepData;
  };
  validation: {
    step1: boolean;
    step2: boolean;
    step3: boolean;
  };
};

// Hook customizado para wizard
export function useTransferWizard() {
  const [state, dispatch] = useReducer(wizardReducer, initialState);
  const [submitError, submitAction, isPending] = useActionState(
    submitTransferencia,
    null
  );

  return {
    currentStep: state.currentStep,
    data: state.data,
    validation: state.validation,
    isPending,
    submitError,
    actions: {
      updateStepData: (step: number, data: any) => 
        dispatch({ type: 'UPDATE_STEP', step, data }),
      nextStep: () => dispatch({ type: 'NEXT_STEP' }),
      prevStep: () => dispatch({ type: 'PREV_STEP' }),
      submit: submitAction
    }
  };
}
```

**Vantagens**:
- ✅ Bundle size mínimo (~2-3KB apenas código custom)
- ✅ Aproveita React 19 `useActionState` para submit assíncrono
- ✅ Estado centralizado mas sem overhead de Context
- ✅ Validação por etapa com bloqueio de navegação
- ✅ TypeScript type-safe em todas as etapas
- ✅ Performance otimizada (re-renders mínimos)

**Navegação Entre Etapas**:
- Botão "Avançar" bloqueado até validação da etapa atual passar
- Botão "Voltar" sempre disponível (exceto na primeira etapa)
- Dados preservados ao navegar entre etapas
- Validação síncrona em tempo real (onChange com debounce 300ms)
- Validação assíncrona ao avançar (ex: verificar disponibilidade de pasto)

**Indicadores Visuais**:
- Stepper horizontal com 3 círculos numerados
- Estados: completed (✓ verde), current (número destacado), pending (cinza)
- Progresso textual: "Etapa 1 de 3"
- Transições suaves entre etapas (fade 200ms)

---

## 2. Sincronização Offline com Supabase

### Decisão: idb-keyval + Fila FIFO + Retry com Backoff Exponencial

**Rationale**: Sistema de transferências requer operação offline confiável com sincronização automática quando conexão retornar. A arquitetura escolhida garante integridade de dados, resolução de conflitos e experiência de usuário consistente.

**Alternativas Consideradas**:
- **idb-keyval**: Simples, leve (~600 bytes), suficiente para fila FIFO ✅ **ESCOLHIDO**
- **idb**: API nativa, mais controle, mas verbosa e complexa
- **Dexie.js**: Poderoso, mas bundle size grande (~20KB), overkill para nosso caso

**Arquitetura Offline-First**:

```typescript
// Schema da fila de sincronização
interface SyncQueueItem {
  id: string;                    // UUID local
  tipo: 'transferencia';
  payload: Transferencia;
  tentativas: number;
  max_tentativas: number;        // Padrão: 5
  proximo_retry_em?: string;
  created_at: string;
  updated_at: string;
}

// Service de sincronização
class SyncService {
  async adicionarFila(item: SyncQueueItem): Promise<void> {
    const fila = await get<SyncQueueItem[]>('sync_queue') || [];
    fila.push(item);
    await set('sync_queue', fila);
  }

  async processarFila(): Promise<ProcessarFilaOutput> {
    const fila = await get<SyncQueueItem[]>('sync_queue') || [];
    const resultados = { processados: 0, sucesso: 0, falha: 0, erros: [] };

    for (const item of fila) {
      if (item.tentativas >= item.max_tentativas) {
        // Falha permanente
        await this.marcarComoFalha(item);
        resultados.falha++;
        continue;
      }

      try {
        await this.sincronizarItem(item);
        await this.removerDaFila(item.id);
        resultados.sucesso++;
      } catch (error) {
        item.tentativas++;
        item.proximo_retry_em = this.calcularProximoRetry(item.tentativas);
        await this.atualizarItem(item);
        resultados.erros.push({ item_id: item.id, error: error.message });
      }

      resultados.processados++;
    }

    return resultados;
  }

  private calcularProximoRetry(tentativas: number): string {
    // Backoff exponencial: 1s, 2s, 4s, 8s, 16s (max 60s)
    const baseDelay = Math.min(Math.pow(2, tentativas - 1) * 1000, 60000);
    // Jitter de ±25% para evitar thundering herd
    const jitter = baseDelay * 0.25 * (Math.random() * 2 - 1);
    const delay = baseDelay + jitter;
    return new Date(Date.now() + delay).toISOString();
  }
}
```

**Resolução de Conflitos**:

Estratégia: **Last-Write-Wins com Validação no Momento da Sincronização**

```typescript
// Validação no servidor (Supabase RPC)
async function executar_transferencia(params) {
  // 1. Validar quantidade disponível NO MOMENTO DA SYNC
  const lote = await getLoteAtual(params.pasto_origem_id);
  
  if (lote.quantidade < params.quantidade_total) {
    throw new Error({
      code: 'QUANTIDADE_INSUFICIENTE',
      message: `Disponível: ${lote.quantidade}, Solicitado: ${params.quantidade_total}`,
      details: {
        quantidade_disponivel: lote.quantidade,
        quantidade_solicitada: params.quantidade_total
      }
    });
  }

  // 2. Executar transferência em transação
  await db.transaction(async (tx) => {
    // Atualizar lote origem
    await tx.update('lotes')
      .set({ quantidade: lote.quantidade - params.quantidade_total })
      .where({ pasto_id: params.pasto_origem_id });

    // Criar/atualizar lotes destino
    for (const destino of params.destinos) {
      await tx.upsert('lotes', {
        pasto_id: destino.pasto_destino_id,
        quantidade: destino.quantidade
      });
    }

    // Registrar transferência
    await tx.insert('transferencias', {
      ...params,
      status: 'concluida',
      synced_at: new Date().toISOString()
    });
  });

  return { success: true, transferencia_id: params.id };
}
```

**Cenário de Conflito**:
1. Capataz A (offline): Transfere 80 animais do Pasto 1 → Pasto 2
2. Capataz B (offline): Transfere 60 animais do Pasto 1 → Pasto 3
3. Lote inicial: 100 animais
4. Ambos voltam online e sincronizam:
   - Transferência A sincroniza primeiro (FIFO): 100 - 80 = 20 restantes ✅
   - Transferência B tenta sincronizar: 20 < 60 ❌
   - B recebe erro `QUANTIDADE_INSUFICIENTE`
   - B é notificado para ajustar quantidade e reenviar

**Bloqueio de Pastos (Online)**:

```sql
-- Tabela de bloqueios temporários
CREATE TABLE pasto_bloqueios (
  pasto_id UUID PRIMARY KEY REFERENCES pastos(id),
  usuario_id UUID NOT NULL,
  usuario_nome VARCHAR(100) NOT NULL,
  bloqueado_em TIMESTAMPTZ DEFAULT NOW(),
  expira_em TIMESTAMPTZ NOT NULL
);

-- Trigger para limpeza automática
CREATE OR REPLACE FUNCTION limpar_bloqueios_expirados()
RETURNS TRIGGER AS $$
BEGIN
  DELETE FROM pasto_bloqueios WHERE expira_em < NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
```

```typescript
// Supabase Real-time para notificar outros usuários
const channel = supabase
  .channel('pasto-bloqueios')
  .on('postgres_changes', {
    event: '*',
    schema: 'public',
    table: 'pasto_bloqueios'
  }, (payload) => {
    if (payload.eventType === 'INSERT') {
      // Atualizar UI: pasto bloqueado
      updatePastoStatus(payload.new.pasto_id, 'bloqueado');
    } else if (payload.eventType === 'DELETE') {
      // Atualizar UI: pasto disponível
      updatePastoStatus(payload.old.pasto_id, 'disponivel');
    }
  })
  .subscribe();
```

**Detecção de Conectividade**:

```typescript
class ConnectivityService {
  private isOnline = navigator.onLine;
  private listeners: Set<(online: boolean) => void> = new Set();

  constructor() {
    // Monitorar eventos do navegador
    window.addEventListener('online', () => this.handleOnline());
    window.addEventListener('offline', () => this.handleOffline());

    // Health check periódico (a cada 30s)
    setInterval(() => this.healthCheck(), 30000);
  }

  private async healthCheck() {
    try {
      const { error } = await supabase.from('pastos').select('id').limit(1);
      if (!error && !this.isOnline) {
        this.handleOnline();
      }
    } catch {
      if (this.isOnline) {
        this.handleOffline();
      }
    }
  }

  private handleOnline() {
    this.isOnline = true;
    this.notifyListeners(true);
    // Disparar sincronização automática
    syncService.processarFila();
  }

  private handleOffline() {
    this.isOnline = false;
    this.notifyListeners(false);
  }

  onConectividadeMudou(callback: (online: boolean) => void): () => void {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }
}
```

**Cache Local de Pastos**:

```typescript
// Sincronizar pastos para validação offline
async function syncPastosToLocal() {
  const { data: pastos } = await supabase
    .from('pastos')
    .select('*, lotes(*)')
    .eq('status', 'ativo');

  await set('pastos_cache', {
    data: pastos,
    synced_at: new Date().toISOString()
  });
}

// Validar offline usando cache
async function validarPastoOffline(pastoId: string): Promise<boolean> {
  const cache = await get<PastosCache>('pastos_cache');
  if (!cache) return false;

  const pasto = cache.data.find(p => p.id === pastoId);
  return pasto?.status === 'ativo';
}
```

---

## 3. UX para Interfaces de Campo

### Decisão: Design Otimizado para Condições Adversas

**Rationale**: Capatazes operam em ambientes outdoor com sol forte, usando luvas, com conectividade intermitente. O design deve priorizar legibilidade, facilidade de toque e feedback claro.

**Princípios de Design**:

1. **Contraste WCAG AAA (7:1 mínimo)**
   - Texto principal: `#000000` em `#FFFFFF` (21:1)
   - Botões primários: contraste mínimo 8:1
   - Estados de erro: `#B71C1C` em `#FFFFFF` (10.4:1)

2. **Tamanhos Aumentados**
   - Botões: mínimo 56x56px (ideal para luvas)
   - Texto de corpo: 20px (font-weight 500)
   - Números críticos: 24px (font-weight 700)
   - Espaçamento entre elementos: 24px

3. **Validação Progressiva**
   - Não validar durante digitação (evita frustração)
   - Validar após `onBlur` ou 1.5s de inatividade
   - Feedback positivo: ícone ✓ verde quando válido
   - Feedback de erro: mensagem estruturada (problema + causa + ação)

4. **Performance Mobile**
   - Skeleton screens para listas (não spinners)
   - Lazy loading de componentes pesados
   - Otimização para 3G (carregamento <3s)
   - Transições suaves (200ms ease-out)

**Implementação para Wizard**:

```typescript
// Variáveis CSS para modo campo
:root[data-field-mode="true"] {
  --text-primary: #000000;
  --bg-primary: #FFFFFF;
  --border: #424242;
  --border-width: 2px;
  --font-size-body: 20px;
  --font-size-number: 24px;
  --font-weight-body: 500;
  --font-weight-emphasis: 700;
  --success: #2E7D32;
  --error: #C62828;
  --warning: #EF6C00;
  --touch-target-min: 56px;
  --spacing-touch: 24px;
}

// Botão otimizado para campo
const FieldButton = styled.button`
  min-height: var(--touch-target-min);
  min-width: 140px;
  padding: 16px 32px;
  font-size: var(--font-size-body);
  font-weight: var(--font-weight-emphasis);
  border: var(--border-width) solid var(--border);
  background: var(--bg-primary);
  color: var(--text-primary);
  
  /* Área de toque expandida */
  position: relative;
  &::before {
    content: '';
    position: absolute;
    inset: -8px;
  }
  
  /* Feedback tátil */
  &:active {
    transform: scale(0.98);
    transition: transform 100ms;
  }
`;

// Input de quantidade otimizado
const QuantityInput = styled.input`
  height: var(--touch-target-min);
  font-size: var(--font-size-number);
  font-weight: var(--font-weight-emphasis);
  padding: 12px 16px;
  text-align: center;
  border: var(--border-width) solid var(--border);
  
  /* Teclado numérico no mobile */
  inputMode: 'numeric';
  pattern: '[0-9]*';
`;
```

**Mensagens de Validação**:

```typescript
// Estrutura de mensagem de erro
interface ValidationMessage {
  tipo: 'erro' | 'aviso' | 'sucesso';
  problema: string;           // O que está errado
  causa: string;              // Por que está errado
  acao: string;               // O que fazer para corrigir
}

// Exemplo
const mensagemQuantidadeExcedida: ValidationMessage = {
  tipo: 'erro',
  problema: 'Quantidade excede o disponível',
  causa: 'Você tentou transferir 150 animais, mas há apenas 100 no pasto',
  acao: 'Reduza a quantidade para no máximo 100 animais'
};

// Componente de mensagem
function ValidationMessage({ mensagem }: { mensagem: ValidationMessage }) {
  return (
    <div className={`validation-message validation-${mensagem.tipo}`}>
      <div className="validation-icon">
        {mensagem.tipo === 'erro' ? '⚠️' : mensagem.tipo === 'sucesso' ? '✓' : 'ℹ️'}
      </div>
      <div className="validation-content">
        <strong>{mensagem.problema}</strong>
        <p>{mensagem.causa}</p>
        <p className="validation-action">{mensagem.acao}</p>
      </div>
    </div>
  );
}
```

**Indicadores de Status**:

```typescript
// Indicador de sincronização persistente no header
function SyncStatusIndicator() {
  const { isOnline, pendingCount } = useSyncStatus();
  
  return (
    <div className="sync-status">
      <div className={`status-icon ${isOnline ? 'online' : 'offline'}`}>
        {isOnline ? '🟢' : '🔴'}
      </div>
      {pendingCount > 0 && (
        <Badge count={pendingCount} onClick={showPendingDetails} />
      )}
    </div>
  );
}

// Badge com número de operações pendentes
const Badge = styled.div`
  min-width: 24px;
  height: 24px;
  padding: 4px 8px;
  background: var(--error);
  color: white;
  border-radius: 12px;
  font-size: 14px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
`;
```

**Skeleton Screens**:

```typescript
// Skeleton para lista de pastos
function PastoListSkeleton() {
  return (
    <div className="pasto-list-skeleton">
      {[1, 2, 3].map(i => (
        <div key={i} className="pasto-card-skeleton">
          <div className="skeleton-line skeleton-title" />
          <div className="skeleton-line skeleton-subtitle" />
          <div className="skeleton-line skeleton-number" />
        </div>
      ))}
    </div>
  );
}

// CSS para animação de skeleton
.skeleton-line {
  height: 20px;
  background: linear-gradient(
    90deg,
    #f0f0f0 25%,
    #e0e0e0 50%,
    #f0f0f0 75%
  );
  background-size: 200% 100%;
  animation: skeleton-loading 1.5s ease-in-out infinite;
  border-radius: 4px;
}

@keyframes skeleton-loading {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}
```

---

## Implementation Checklist

### Phase 0: Setup (Pré-requisitos)
- [ ] Instalar dependências: `idb-keyval` (já instalado)
- [ ] Configurar Supabase client
- [ ] Criar migrations para tabelas novas (`transferencias`, `pasto_bloqueios`)
- [ ] Criar Supabase RPC functions (`executar_transferencia`, `criar_bloqueio_pasto`, etc.)

### Phase 1: Componentes Base
- [ ] Criar `WizardStepper` (indicador de progresso)
- [ ] Criar `WizardNavigation` (botões avançar/voltar)
- [ ] Criar `ValidationMessage` (mensagens de erro/sucesso)
- [ ] Criar `SyncStatusIndicator` (indicador de conexão)

### Phase 2: Wizard Steps
- [ ] Implementar `OriginStep` (seleção de pasto origem)
- [ ] Implementar `DestinationStep` (destinos + quantidades)
- [ ] Implementar `ReviewStep` (revisão final)
- [ ] Criar `useTransferWizard` hook

### Phase 3: Services
- [ ] Implementar `TransferService` (lógica de negócio)
- [ ] Implementar `SyncService` (fila offline)
- [ ] Implementar `PastoService` (operações de pastos)
- [ ] Implementar `ConnectivityService` (detecção de conexão)

### Phase 4: Offline & Sync
- [ ] Configurar IndexedDB stores
- [ ] Implementar fila de sincronização
- [ ] Implementar retry com backoff exponencial
- [ ] Implementar resolução de conflitos
- [ ] Configurar Supabase real-time subscriptions

### Phase 5: Validação
- [ ] Implementar validações client-side
- [ ] Implementar validações server-side (RPC)
- [ ] Testes de validação (unit tests)

### Phase 6: UX & Polish
- [ ] Aplicar estilos para modo campo (contraste, tamanhos)
- [ ] Implementar skeleton screens
- [ ] Implementar feedback tátil (vibração)
- [ ] Testes de usabilidade em campo

### Phase 7: Testing
- [ ] Testes unitários (services, validações)
- [ ] Testes de integração (fluxo completo)
- [ ] Testes E2E (Playwright - 3 user stories)
- [ ] Testes de sincronização offline
- [ ] Testes de resolução de conflitos

---

## Performance Targets

### Bundle Size
- **Wizard components**: <5KB gzipped
- **Services**: <8KB gzipped
- **Total feature**: <15KB gzipped (excluindo Supabase client)

### Runtime Performance
- **Carregamento inicial**: <3s em 3G
- **Time-to-interactive**: <5s
- **Validação em tempo real**: <100ms
- **Transições entre etapas**: 200ms (60fps)
- **Sincronização offline**: <2s por item

### Offline Capabilities
- **Máximo de operações enfileiradas**: 100
- **Tamanho máximo da fila**: 5MB
- **Tempo de retenção**: 7 dias
- **Retry máximo**: 5 tentativas
- **Backoff máximo**: 60 segundos

---

## Security Considerations

### Client-side
- Validar todos os inputs antes de enviar
- Sanitizar dados de usuário
- Não armazenar dados sensíveis em IndexedDB
- Usar HTTPS para todas as requisições

### Server-side (Supabase RPC)
- Validar permissões de usuário (RLS policies)
- Validar integridade de dados
- Usar transações para operações atômicas
- Prevenir SQL injection (usar prepared statements)
- Rate limiting: 10 transferências/minuto por usuário

### Offline Sync
- Validar timestamp de operações (rejeitar operações muito antigas)
- Verificar integridade de dados antes de aplicar
- Logar todas as operações para auditoria
- Criptografar dados sensíveis em IndexedDB (se necessário)

---

## Monitoring & Observability

### Métricas a Monitorar
- Taxa de sucesso de sincronização offline
- Tempo médio de sincronização
- Número de conflitos detectados
- Taxa de falhas permanentes
- Tempo médio para completar wizard
- Taxa de abandono por etapa

### Logs Importantes
- Todas as transferências (sucesso e falha)
- Conflitos de sincronização
- Erros de validação
- Bloqueios de pastos
- Operações offline enfileiradas

---

## References

### Documentation
- [React 19 useActionState](https://react.dev/reference/react/useActionState)
- [Supabase Real-time](https://supabase.com/docs/guides/realtime)
- [idb-keyval](https://github.com/jakearchibald/idb-keyval)
- [WCAG 2.1 AAA](https://www.w3.org/WAI/WCAG21/quickref/)

### Research Documents
- [offline-sync-architecture.md](./offline-sync-architecture.md) - Arquitetura detalhada de sincronização
- [ux-field-guidelines.md](./ux-field-guidelines.md) - Guidelines completas de UX para campo

---

## Summary

Esta pesquisa estabelece as bases técnicas para implementação da funcionalidade de transferência de lotes:

✅ **Wizard Pattern**: Implementação custom com React 19 hooks, bundle size mínimo, performance otimizada

✅ **Offline Sync**: Arquitetura offline-first com idb-keyval, fila FIFO, retry com backoff exponencial, resolução de conflitos via validação no momento da sincronização

✅ **UX para Campo**: Design otimizado para condições adversas (contraste WCAG AAA, botões grandes, validação progressiva, feedback claro)

✅ **Segurança**: Validação client-side e server-side, transações atômicas, rate limiting, auditoria completa

✅ **Performance**: Targets claros para bundle size, runtime performance e offline capabilities

Todas as decisões técnicas estão alinhadas com os princípios da constituição do projeto e resolvem os requisitos da especificação.
