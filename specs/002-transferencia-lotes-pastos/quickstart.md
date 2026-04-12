# Quickstart: Transferência de Lotes entre Pastos

**Feature**: 002-transferencia-lotes-pastos  
**Audience**: Desenvolvedores implementando a funcionalidade  
**Time to Complete**: ~5 minutos de leitura

## Overview

Este guia fornece uma visão rápida de como implementar e usar a funcionalidade de transferência de lotes entre pastos. Para detalhes completos, consulte:
- [spec.md](./spec.md) - Especificação completa com user stories
- [plan.md](./plan.md) - Plano de implementação técnico
- [data-model.md](./data-model.md) - Modelo de dados detalhado
- [contracts/api-contracts.md](./contracts/api-contracts.md) - Contratos de API

---

## Quick Start para Desenvolvedores

### 1. Arquitetura em 30 Segundos

```
┌─────────────────────────────────────────────────────────────┐
│                    TransferWizard (3 etapas)                │
├─────────────────────────────────────────────────────────────┤
│  Etapa 1: Selecionar Pasto Origem                          │
│  Etapa 2: Definir Destinos + Quantidades                   │
│  Etapa 3: Revisar + Confirmar                              │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│                    TransferService                          │
│  - Validação de dados                                       │
│  - Detecção online/offline                                  │
│  - Execução ou enfileiramento                               │
└─────────────────────────────────────────────────────────────┘
                            ↓
              ┌─────────────┴─────────────┐
              ↓                           ↓
    ┌──────────────────┐        ┌──────────────────┐
    │  Online          │        │  Offline         │
    │  Supabase RPC    │        │  IndexedDB       │
    │  executar_       │        │  SyncQueue       │
    │  transferencia() │        │  (pendente)      │
    └──────────────────┘        └──────────────────┘
                                         ↓
                                ┌──────────────────┐
                                │  Quando online   │
                                │  SyncService     │
                                │  processa fila   │
                                └──────────────────┘
```

---

### 2. Estrutura de Arquivos

```
src/
├── components/transfers/
│   ├── TransferWizard.tsx              # ⭐ Componente principal
│   ├── steps/
│   │   ├── OriginStep.tsx              # Etapa 1
│   │   ├── DestinationStep.tsx         # Etapa 2
│   │   └── ReviewStep.tsx              # Etapa 3
│   └── [outros componentes...]
├── hooks/
│   ├── useTransferWizard.ts            # ⭐ Estado do wizard
│   └── useOfflineSync.ts               # ⭐ Sincronização
├── services/
│   ├── transferService.ts              # ⭐ Lógica de negócio
│   ├── syncService.ts                  # ⭐ Fila offline
│   └── pastoService.ts
└── models/
    ├── Transfer.ts                     # Tipos TypeScript
    └── [outros modelos...]
```

**Arquivos marcados com ⭐ são os mais importantes para começar.**

---

### 3. Fluxo de Dados Simplificado

#### Cenário 1: Transferência Online

```typescript
// 1. Usuário preenche wizard
const wizardData = {
  pasto_origem_id: 'p1',
  tipo: 'total',
  quantidade_total: 100,
  destinos: [
    { pasto_destino_id: 'p2', pasto_destino_nome: 'Pasto B', quantidade: 100 }
  ]
};

// 2. Submit chama TransferService
const result = await transferService.criarTransferencia(wizardData);
// result.status === 'concluida'
// result.synced_at === '2026-04-12T10:00:00Z'

// 3. Supabase RPC executa transação
// - Valida quantidade disponível
// - Atualiza lotes
// - Registra transferência
// - Retorna sucesso

// 4. UI exibe mensagem de sucesso
```

#### Cenário 2: Transferência Offline

```typescript
// 1. Usuário preenche wizard (sem conexão)
const wizardData = { /* mesmo formato */ };

// 2. Submit detecta offline
const result = await transferService.criarTransferencia(wizardData);
// result.status === 'pendente'
// result.synced_at === undefined

// 3. Transferência salva em IndexedDB
await syncService.adicionarFila({
  id: 'q1',
  tipo: 'transferencia',
  payload: transferencia,
  tentativas: 0,
  max_tentativas: 5
});

// 4. UI exibe mensagem: "Será sincronizado quando houver conexão"

// 5. Quando conexão retornar (automático)
syncService.onConectividadeMudou((online) => {
  if (online) {
    syncService.processarFila();
  }
});

// 6. Fila processa item
// - Valida quantidade disponível no momento da sync
// - Se OK: executa transferência, marca como 'concluida'
// - Se falha: marca como 'falha', notifica usuário
```

---

### 4. Implementação Mínima (MVP)

#### Passo 1: Criar Componente Wizard

```typescript
// src/components/transfers/TransferWizard.tsx
import { useTransferWizard } from '../../hooks/useTransferWizard';

export function TransferWizard() {
  const wizard = useTransferWizard();
  
  return (
    <div className="wizard-container">
      <WizardStepper currentStep={wizard.currentStep} />
      
      {wizard.currentStep === 0 && (
        <OriginStep 
          data={wizard.data.step1}
          onChange={(data) => wizard.updateStep(0, data)}
        />
      )}
      
      {wizard.currentStep === 1 && (
        <DestinationStep 
          data={wizard.data.step2}
          onChange={(data) => wizard.updateStep(1, data)}
        />
      )}
      
      {wizard.currentStep === 2 && (
        <ReviewStep data={wizard.data} />
      )}
      
      <WizardNavigation
        canGoNext={wizard.canAdvance}
        canGoPrev={wizard.currentStep > 0}
        onNext={wizard.nextStep}
        onPrev={wizard.prevStep}
        onSubmit={wizard.submit}
      />
    </div>
  );
}
```

#### Passo 2: Criar Hook de Estado

```typescript
// src/hooks/useTransferWizard.ts
import { useReducer } from 'react';
import { transferService } from '../services/transferService';

export function useTransferWizard() {
  const [state, dispatch] = useReducer(wizardReducer, initialState);
  
  return {
    currentStep: state.currentStep,
    data: state.data,
    canAdvance: state.validation[`step${state.currentStep}`],
    
    updateStep: (step: number, data: any) => 
      dispatch({ type: 'UPDATE_STEP', step, data }),
    
    nextStep: () => dispatch({ type: 'NEXT_STEP' }),
    prevStep: () => dispatch({ type: 'PREV_STEP' }),
    
    submit: async () => {
      const result = await transferService.criarTransferencia(state.data);
      dispatch({ type: 'SUBMIT_SUCCESS', result });
    }
  };
}
```

#### Passo 3: Criar Service de Transferência

```typescript
// src/services/transferService.ts
import { supabase } from '../lib/supabase';
import { syncService } from './syncService';

export const transferService = {
  async criarTransferencia(input: CriarTransferenciaInput) {
    const isOnline = await syncService.verificarConectividade();
    
    if (isOnline) {
      // Executar imediatamente via Supabase RPC
      const { data, error } = await supabase.rpc('executar_transferencia', {
        p_transferencia_id: crypto.randomUUID(),
        p_pasto_origem_id: input.pasto_origem_id,
        p_tipo: input.tipo,
        p_quantidade_total: input.quantidade_total,
        p_destinos: input.destinos,
        p_usuario_id: getCurrentUserId(),
        p_usuario_nome: getCurrentUserName()
      });
      
      if (error) throw error;
      
      return {
        transferencia_id: data.transferencia_id,
        status: 'concluida' as const,
        synced_at: data.timestamp
      };
    } else {
      // Adicionar à fila offline
      const transferencia = {
        id: crypto.randomUUID(),
        ...input,
        usuario_id: getCurrentUserId(),
        usuario_nome: getCurrentUserName(),
        status: 'pendente' as const,
        created_at: new Date().toISOString()
      };
      
      await syncService.adicionarFila({
        id: crypto.randomUUID(),
        tipo: 'transferencia',
        payload: transferencia,
        tentativas: 0,
        max_tentativas: 5,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      });
      
      return {
        transferencia_id: transferencia.id,
        status: 'pendente' as const
      };
    }
  }
};
```

---

### 5. Validações Essenciais

```typescript
// src/utils/validation.ts

export function validarQuantidade(
  quantidade: number,
  disponivel: number,
  tipo: 'total' | 'parcial'
): ValidationResult {
  if (quantidade <= 0) {
    return {
      valido: false,
      erros: [{ 
        campo: 'quantidade',
        codigo: 'QUANTIDADE_ZERO',
        mensagem: 'Quantidade deve ser maior que zero'
      }]
    };
  }
  
  if (quantidade > disponivel) {
    return {
      valido: false,
      erros: [{
        campo: 'quantidade',
        codigo: 'QUANTIDADE_EXCEDE_DISPONIVEL',
        mensagem: `Quantidade excede o disponível: ${quantidade}/${disponivel}`
      }]
    };
  }
  
  return { valido: true, erros: [] };
}

export function validarDestinos(
  destinos: TransferenciaDestino[],
  pastoOrigemId: string,
  quantidadeTotal: number
): ValidationResult {
  const erros: ValidationError[] = [];
  
  // Validar que há pelo menos um destino
  if (destinos.length === 0) {
    erros.push({
      campo: 'destinos',
      codigo: 'DESTINO_VAZIO',
      mensagem: 'Selecione pelo menos um pasto de destino'
    });
  }
  
  // Validar que origem não está nos destinos
  if (destinos.some(d => d.pasto_destino_id === pastoOrigemId)) {
    erros.push({
      campo: 'destinos',
      codigo: 'ORIGEM_IGUAL_DESTINO',
      mensagem: 'Pasto de origem não pode ser destino'
    });
  }
  
  // Validar que não há destinos duplicados
  const ids = destinos.map(d => d.pasto_destino_id);
  if (new Set(ids).size !== ids.length) {
    erros.push({
      campo: 'destinos',
      codigo: 'DESTINO_DUPLICADO',
      mensagem: 'Mesmo pasto não pode aparecer múltiplas vezes'
    });
  }
  
  // Validar soma de quantidades
  const soma = destinos.reduce((acc, d) => acc + d.quantidade, 0);
  if (soma !== quantidadeTotal) {
    erros.push({
      campo: 'destinos',
      codigo: 'SOMA_QUANTIDADES_EXCEDE',
      mensagem: `Soma das quantidades (${soma}) deve ser igual ao total (${quantidadeTotal})`
    });
  }
  
  return { valido: erros.length === 0, erros };
}
```

---

### 6. Testes Essenciais

```typescript
// tests/integration/transfer-flow.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import { transferService } from '../../src/services/transferService';

describe('Transfer Flow', () => {
  beforeEach(async () => {
    // Setup: criar pastos e lotes de teste
    await setupTestData();
  });

  it('deve executar transferência total online', async () => {
    const input = {
      pasto_origem_id: 'p1',
      tipo: 'total' as const,
      quantidade_total: 100,
      destinos: [
        { pasto_destino_id: 'p2', pasto_destino_nome: 'Pasto B', quantidade: 100 }
      ]
    };

    const result = await transferService.criarTransferencia(input);

    expect(result.status).toBe('concluida');
    expect(result.synced_at).toBeDefined();
    
    // Verificar que lotes foram atualizados
    const loteOrigem = await getLote('p1');
    const loteDestino = await getLote('p2');
    expect(loteOrigem.quantidade).toBe(0);
    expect(loteDestino.quantidade).toBe(100);
  });

  it('deve enfileirar transferência quando offline', async () => {
    // Mock offline
    vi.spyOn(syncService, 'verificarConectividade').mockResolvedValue(false);

    const result = await transferService.criarTransferencia(input);

    expect(result.status).toBe('pendente');
    expect(result.synced_at).toBeUndefined();
    
    // Verificar que foi adicionado à fila
    const fila = await syncService.listarPendentes();
    expect(fila).toHaveLength(1);
    expect(fila[0].payload.quantidade_total).toBe(100);
  });
});
```

---

## Quick Start para Usuários (Capatazes)

### Como Fazer uma Transferência

**1. Acessar a Página de Transferência**
- Clique em "Transferir Lotes" no menu principal, OU
- Clique no botão flutuante (FAB) na página de pastos

**2. Etapa 1: Selecionar Pasto de Origem**
- Visualize a lista de pastos com lotes disponíveis
- Use a busca para encontrar rapidamente
- Clique no card do pasto desejado
- Clique em "Avançar"

**3. Etapa 2: Definir Destinos e Quantidades**
- Escolha o tipo de transferência:
  - "Transferir todo o lote (X animais)" - move todos os animais
  - "Transferir quantidade específica" - define quantidade manualmente
- Para adicionar destinos:
  - Clique em "+ Adicionar destino"
  - Selecione o pasto de destino
  - Digite a quantidade (se transferência parcial)
  - Repita para adicionar mais destinos
- Verifique o contador: "X / Y animais alocados"
- Clique em "Avançar"

**4. Etapa 3: Revisar e Confirmar**
- Revise o resumo completo:
  - Pasto de origem e quantidade
  - Lista de destinos com quantidades
  - Total de animais sendo transferidos
  - Status de conexão (online/offline)
- Clique em "Confirmar Transferência"

**5. Resultado**
- **Se online**: Transferência executada imediatamente, mensagem de sucesso
- **Se offline**: Transferência salva localmente, será sincronizada quando houver conexão
- Opções: "Nova Transferência" ou "Voltar para Pastos"

### Operação Offline

**Como funciona:**
- Você pode fazer transferências mesmo sem conexão
- As operações ficam salvas no dispositivo
- Quando a conexão retornar, são sincronizadas automaticamente
- Você vê um badge no header mostrando quantas operações estão pendentes

**Atenção:**
- Se dois capatazes transferirem do mesmo pasto offline, a primeira transferência sincronizada será executada
- A segunda pode falhar se não houver quantidade suficiente
- Nesse caso, você receberá uma notificação para ajustar e reenviar

---

## Troubleshooting Rápido

### Erro: "Quantidade insuficiente"
**Causa**: Outro usuário transferiu do mesmo pasto enquanto você estava offline  
**Solução**: Ajuste a quantidade e tente novamente

### Erro: "Pasto está bloqueado"
**Causa**: Outro usuário está fazendo transferência do mesmo pasto agora  
**Solução**: Aguarde alguns minutos ou selecione outro pasto

### Erro: "Pasto de destino inativo"
**Causa**: Pasto foi desativado após você selecioná-lo  
**Solução**: Remova o pasto inativo e selecione outro

### Transferência não sincroniza
**Causa**: Problema de conectividade persistente  
**Solução**: 
1. Verifique sua conexão de internet
2. Clique no badge de pendências no header
3. Veja detalhes do erro
4. Ajuste dados se necessário

---

## Próximos Passos

1. **Leia a spec completa**: [spec.md](./spec.md) para entender todos os requisitos
2. **Estude o modelo de dados**: [data-model.md](./data-model.md) para estruturas detalhadas
3. **Revise os contratos**: [contracts/api-contracts.md](./contracts/api-contracts.md) para APIs
4. **Implemente TDD**: Escreva testes antes do código (Princípio IV da constituição)
5. **Valide UX**: Teste em campo com usuários reais antes de release

---

## Recursos Adicionais

- **Constituição**: `.specify/memory/constitution.md` - Princípios do projeto
- **Guidelines UX**: `specs/002-transferencia-lotes-pastos/ux-field-guidelines.md` - UX para campo
- **Supabase Docs**: https://supabase.com/docs - Documentação oficial
- **React 19 Docs**: https://react.dev - Features como useActionState

---

**Dúvidas?** Consulte a spec completa ou entre em contato com a equipe de desenvolvimento.
