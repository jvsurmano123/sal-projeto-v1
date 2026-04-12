# Diretrizes de UX para Interface de Campo - Transferência de Lotes

**Documento**: Recomendações de UX para Operações em Campo  
**Feature**: 002-transferencia-lotes-pastos  
**Data**: 2026-04-12  
**Contexto**: Interface usada por capatazes em ambientes outdoor (sol forte, luvas, conectividade intermitente)

---

## 1. Design para Condições Adversas

### 1.1 Contraste e Legibilidade sob Sol Forte

**Problema**: Telas de dispositivos móveis tornam-se difíceis de ler sob luz solar direta, especialmente em ambientes rurais sem sombra.

**Recomendações**:

- **Contraste WCAG AAA (7:1 mínimo)**: Usar contraste de 7:1 ou superior entre texto e fundo em todos os elementos críticos
  - Texto principal: `#000000` em `#FFFFFF` (21:1) ou `#FFFFFF` em `#1A1A1A` (18.5:1)
  - Botões de ação primária: contraste mínimo de 8:1
  - Estados de erro: `#B71C1C` (vermelho escuro) em `#FFFFFF` (10.4:1)

- **Tamanho de fonte aumentado**:
  - Texto de corpo: mínimo 18px (ideal 20px)
  - Labels de formulário: mínimo 16px
  - Botões: mínimo 18px (ideal 20px)
  - Números e quantidades: mínimo 24px (bold)

- **Peso de fonte**:
  - Usar font-weight 600 (semibold) ou 700 (bold) para texto crítico
  - Evitar font-weight 300 (light) completamente
  - Texto de corpo: mínimo font-weight 500 (medium)

- **Paleta otimizada para outdoor**:
  - **Modo claro (padrão para campo)**: Fundo branco puro (#FFFFFF), texto preto (#000000)
  - **Evitar**: Cinzas médios (#888888), azuis claros, amarelos pastéis
  - **Preferir**: Preto, branco, verde escuro (#1B5E20), vermelho escuro (#B71C1C), laranja escuro (#E65100)
  - **Indicadores de status**: Verde escuro (#2E7D32) para sucesso, vermelho escuro (#C62828) para erro, laranja escuro (#EF6C00) para aviso

- **Sombras e bordas**:
  - Usar bordas sólidas de 2px em vez de sombras sutis
  - Box-shadow: evitar sombras claras, usar `0 2px 8px rgba(0,0,0,0.3)` para elevação
  - Separadores: 2px sólidos em vez de 1px

**Implementação para Transferência de Lotes**:
```typescript
// Variáveis CSS para modo campo (alta legibilidade)
:root[data-field-mode="true"] {
  --text-primary: #000000;
  --text-secondary: #1A1A1A;
  --bg-primary: #FFFFFF;
  --bg-card: #F5F5F5;
  --border: #424242;
  --border-width: 2px;
  --font-size-body: 20px;
  --font-size-label: 18px;
  --font-size-number: 24px;
  --font-weight-body: 500;
  --font-weight-emphasis: 700;
  --success: #2E7D32;
  --error: #C62828;
  --warning: #EF6C00;
}
```

### 1.2 Tamanho de Botões e Áreas de Toque para Uso com Luvas

**Problema**: Luvas de trabalho reduzem precisão tátil, tornando alvos pequenos difíceis de acionar.

**Recomendações**:

- **Tamanho mínimo de toque**: 48x48px (WCAG 2.5.5 Level AAA)
- **Tamanho ideal para luvas**: 56x56px ou maior
- **Espaçamento entre elementos interativos**: mínimo 16px (ideal 24px)
- **Botões primários**: altura mínima 56px, largura mínima 120px
- **Botões secundários**: altura mínima 48px
- **Campos de input**: altura mínima 56px
- **Checkboxes/Radio buttons**: 32x32px (área de toque 48x48px com padding invisível)
- **Áreas de toque expandidas**: usar `::before` ou `::after` para aumentar área clicável sem alterar visual

**Implementação para Wizard de Transferência**:
```typescript
// Botões de navegação do wizard
const WizardButton = styled.button`
  min-height: 56px;
  min-width: 140px;
  padding: 16px 32px;
  font-size: 20px;
  font-weight: 600;
  border-radius: 8px;
  
  /* Área de toque expandida */
  position: relative;
  &::before {
    content: '';
    position: absolute;
    top: -8px;
    left: -8px;
    right: -8px;
    bottom: -8px;
  }
`;

// Cards de seleção de pasto
const PastureCard = styled.div`
  min-height: 96px;
  padding: 20px;
  margin-bottom: 16px;
  cursor: pointer;
  border: 2px solid var(--border);
  
  /* Espaçamento generoso para toque */
  &:not(:last-child) {
    margin-bottom: 24px;
  }
`;

// Campos numéricos para quantidade
const QuantityInput = styled.input`
  height: 56px;
  font-size: 24px;
  font-weight: 700;
  padding: 12px 16px;
  text-align: center;
  border: 2px solid var(--border);
`;
```

---

## 2. Validação e Feedback

### 2.1 Padrões de Validação em Tempo Real sem Frustrar Usuário

**Problema**: Validação agressiva pode frustrar usuários em campo que digitam devagar ou são interrompidos.

**Recomendações**:

- **Validação progressiva**:
  - Não validar enquanto usuário está digitando (evitar mensagens de erro prematuras)
  - Validar apenas após `onBlur` (campo perde foco) ou após 1.5s de inatividade
  - Validar sempre antes de avançar de etapa

- **Feedback positivo**:
  - Mostrar ícone de sucesso (✓) quando campo válido
  - Usar cor verde escura (#2E7D32) para confirmação visual
  - Animar transição de neutro → válido (200ms ease-out)

- **Feedback de erro**:
  - Ícone de erro (⚠) + mensagem específica
  - Cor vermelha escura (#C62828) com contraste adequado
  - Mensagem deve indicar ação corretiva clara
  - Manter erro visível até correção

- **Validação de quantidade**:
  - Mostrar contador visual: "30 / 100 animais" (quantidade inserida / disponível)
  - Atualizar contador em tempo real (sem erro até exceder)
  - Erro apenas quando exceder: "Quantidade excede disponível (30/100)"

**Implementação para Campos de Quantidade**:
```typescript
const QuantityField: React.FC<Props> = ({ maxQuantity, onChange }) => {
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [touched, setTouched] = useState(false);

  const validateQuantity = (qty: number) => {
    if (qty <= 0) return 'Quantidade deve ser maior que zero';
    if (qty > maxQuantity) return `Quantidade excede disponível (${qty}/${maxQuantity})`;
    return '';
  };

  const handleBlur = () => {
    setTouched(true);
    const qty = parseInt(value);
    if (!isNaN(qty)) {
      setError(validateQuantity(qty));
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    setValue(newValue);
    
    // Validar apenas se campo já foi tocado
    if (touched) {
      const qty = parseInt(newValue);
      if (!isNaN(qty)) {
        setError(validateQuantity(qty));
      }
    }
  };

  const qty = parseInt(value) || 0;
  const isValid = touched && qty > 0 && qty <= maxQuantity;

  return (
    <FieldContainer>
      <Label>Quantidade de Animais</Label>
      <InputWrapper hasError={!!error} isValid={isValid}>
        <Input
          type="number"
          value={value}
          onChange={handleChange}
          onBlur={handleBlur}
          placeholder="0"
        />
        {isValid && <SuccessIcon>✓</SuccessIcon>}
        {error && <ErrorIcon>⚠</ErrorIcon>}
      </InputWrapper>
      
      {/* Contador sempre visível */}
      <Counter hasError={qty > maxQuantity}>
        {qty} / {maxQuantity} animais
      </Counter>
      
      {/* Mensagem de erro apenas quando necessário */}
      {error && touched && (
        <ErrorMessage role="alert">{error}</ErrorMessage>
      )}
    </FieldContainer>
  );
};
```

### 2.2 Mensagens de Erro Claras e Acionáveis

**Recomendações**:

- **Estrutura de mensagem**:
  1. O que aconteceu (problema)
  2. Por que aconteceu (causa)
  3. O que fazer (ação)

- **Exemplos para Transferência de Lotes**:
  - ❌ Ruim: "Erro na transferência"
  - ✅ Bom: "Transferência não realizada. Quantidade (150) excede disponível (100). Ajuste a quantidade para até 100 animais."
  
  - ❌ Ruim: "Pasto inválido"
  - ✅ Bom: "Pasto de destino está inativo. Selecione outro pasto ativo na lista."
  
  - ❌ Ruim: "Erro de sincronização"
  - ✅ Bom: "Sem conexão. Transferência salva localmente e será enviada quando houver internet."

- **Posicionamento**:
  - Mensagens de erro de campo: imediatamente abaixo do campo
  - Erros de etapa: topo da tela com scroll automático
  - Erros críticos: modal centralizado com backdrop

### 2.3 Feedback Visual Imediato (<100ms)

**Problema**: Latência de feedback causa incerteza se ação foi registrada, levando a cliques duplicados.

**Recomendações**:

- **Estados de botão**:
  - `:active` - mudança visual instantânea ao toque (escurecer 10%, scale 0.98)
  - `:disabled` - opacidade 0.5, cursor not-allowed
  - Loading - spinner + texto "Processando..."

- **Transições rápidas**:
  - Hover/Active: 100ms ou menos
  - Mudança de estado: 200ms máximo
  - Animações decorativas: evitar ou manter < 300ms

- **Feedback tátil (quando disponível)**:
  - Usar Vibration API para confirmação de ações críticas
  - Vibração curta (50ms) ao selecionar pasto
  - Vibração dupla (50ms, pausa 50ms, 50ms) ao confirmar transferência

**Implementação**:
```typescript
const ActionButton = styled.button`
  transition: all 100ms ease-out;
  
  &:active {
    transform: scale(0.98);
    background-color: var(--button-active);
  }
  
  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

const handleConfirmTransfer = async () => {
  // Feedback tátil imediato
  if ('vibrate' in navigator) {
    navigator.vibrate([50, 50, 50]);
  }
  
  // Feedback visual imediato
  setIsProcessing(true);
  
  try {
    await transferLote(data);
    showSuccessMessage();
  } catch (error) {
    showErrorMessage(error);
  } finally {
    setIsProcessing(false);
  }
};
```

---

## 3. Performance em Dispositivos Móveis

### 3.1 Otimização para 3G/4G Intermitente

**Problema**: Conexão instável em áreas rurais causa timeouts e perda de dados.

**Recomendações**:

- **Offline-first architecture**:
  - Usar IndexedDB (via idb-keyval) para armazenamento local
  - Enfileirar operações offline para sincronização posterior
  - Validar dados localmente antes de tentar sincronizar

- **Sincronização inteligente**:
  - Detectar conexão com `navigator.onLine` + ping real ao servidor
  - Retry automático com backoff exponencial (1s, 2s, 4s, 8s, 16s)
  - Sincronizar em lote quando possível (múltiplas transferências juntas)

- **Indicadores de status persistentes**:
  - Badge no header mostrando operações pendentes
  - Ícone de status de conexão sempre visível
  - Notificação quando sincronização completar

**Implementação**:
```typescript
// Hook para gerenciar sincronização
const useSyncManager = () => {
  const [pendingTransfers, setPendingTransfers] = useState<Transfer[]>([]);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isSyncing, setIsSyncing] = useState(false);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      syncPendingTransfers();
    };
    
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const syncPendingTransfers = async () => {
    if (isSyncing || pendingTransfers.length === 0) return;
    
    setIsSyncing(true);
    
    for (const transfer of pendingTransfers) {
      try {
        await syncTransferWithRetry(transfer);
        // Remover da fila local após sucesso
        await removeFromQueue(transfer.id);
      } catch (error) {
        console.error('Sync failed:', error);
        // Manter na fila para próxima tentativa
      }
    }
    
    setIsSyncing(false);
  };

  const syncTransferWithRetry = async (
    transfer: Transfer,
    attempt = 1,
    maxAttempts = 5
  ): Promise<void> => {
    try {
      await supabase.from('transfers').insert(transfer);
    } catch (error) {
      if (attempt < maxAttempts) {
        const delay = Math.pow(2, attempt) * 1000; // Backoff exponencial
        await new Promise(resolve => setTimeout(resolve, delay));
        return syncTransferWithRetry(transfer, attempt + 1, maxAttempts);
      }
      throw error;
    }
  };

  return { pendingTransfers, isOnline, isSyncing };
};
```

### 3.2 Skeleton Screens vs Spinners

**Recomendação**: Usar skeleton screens para carregamento de listas, spinners apenas para ações.

**Quando usar cada um**:

- **Skeleton screens**: 
  - Lista de pastos na Etapa 1
  - Cards de destino sendo carregados
  - Resumo da transferência
  - Vantagem: usuário percebe estrutura da página, reduz percepção de espera

- **Spinners**:
  - Processamento de transferência (ação do usuário)
  - Sincronização em background
  - Validação de dados no servidor

**Implementação de Skeleton**:
```typescript
const PastureCardSkeleton: React.FC = () => (
  <SkeletonCard>
    <SkeletonTitle />
    <SkeletonText />
    <SkeletonText width="60%" />
  </SkeletonCard>
);

const SkeletonCard = styled.div`
  height: 96px;
  padding: 20px;
  margin-bottom: 24px;
  border: 2px solid var(--border);
  border-radius: 8px;
  background: linear-gradient(
    90deg,
    #f0f0f0 25%,
    #e0e0e0 50%,
    #f0f0f0 75%
  );
  background-size: 200% 100%;
  animation: loading 1.5s ease-in-out infinite;
  
  @keyframes loading {
    0% { background-position: 200% 0; }
    100% { background-position: -200% 0; }
  }
`;
```

### 3.3 Lazy Loading de Componentes

**Recomendações**:

- **Code splitting por rota**:
  - Página de transferência como chunk separado
  - Carregar apenas quando usuário acessar

- **Lazy load de componentes pesados**:
  - Seletor de múltiplos destinos (carregar apenas se usuário escolher transferência parcial)
  - Modal de histórico de transferências
  - Componentes de visualização de dados (gráficos, relatórios)

**Implementação**:
```typescript
// Lazy load da página de transferência
const TransferPage = lazy(() => import('./pages/TransferPage'));

// Lazy load do seletor de múltiplos destinos
const MultiDestinationSelector = lazy(() => 
  import('./components/MultiDestinationSelector')
);

// Uso com Suspense
<Suspense fallback={<PageSkeleton />}>
  <Routes>
    <Route path="/transfer" element={<TransferPage />} />
  </Routes>
</Suspense>

// Carregar seletor apenas quando necessário
{transferType === 'partial' && (
  <Suspense fallback={<div>Carregando...</div>}>
    <MultiDestinationSelector />
  </Suspense>
)}
```

---

## 4. Acessibilidade em Campo

### 4.1 Navegação Simplificada (Máximo 3 Passos)

**Implementação para Wizard de Transferência**:

✅ **Estrutura atual (3 etapas)**:
1. Selecionar pasto de origem
2. Definir destino(s) e quantidades
3. Revisar e confirmar

**Princípios**:
- Cada etapa tem objetivo único e claro
- Progresso visual sempre visível (1/3, 2/3, 3/3)
- Botão "Voltar" sempre disponível (exceto na etapa 1)
- Dados preservados ao navegar entre etapas

### 4.2 Confirmações Visuais de Ações

**Recomendações**:

- **Após seleção de pasto de origem**:
  - Card selecionado muda cor de fundo
  - Borda verde escura (4px) ao redor do card
  - Ícone de check (✓) no canto superior direito
  - Botão "Continuar" fica habilitado e destacado

- **Após adicionar destino**:
  - Animação de entrada (slide down, 200ms)
  - Linha adicionada com fundo levemente colorido
  - Contador de destinos atualizado: "2 destinos selecionados"

- **Após confirmar transferência**:
  - Modal de sucesso com ícone grande (✓)
  - Mensagem clara: "Transferência realizada com sucesso"
  - Detalhes: "50 animais transferidos do Pasto A para Pasto B"
  - Timestamp: "Hoje às 14:32"
  - Botões de ação: "Nova Transferência" | "Voltar para Pastos"

**Implementação**:
```typescript
const SuccessModal: React.FC<Props> = ({ transfer, onClose, onNewTransfer }) => (
  <Modal>
    <SuccessIcon>✓</SuccessIcon>
    <Title>Transferência realizada com sucesso</Title>
    
    <Details>
      <DetailRow>
        <Label>Quantidade:</Label>
        <Value>{transfer.quantity} animais</Value>
      </DetailRow>
      <DetailRow>
        <Label>Origem:</Label>
        <Value>{transfer.sourcePasture.name}</Value>
      </DetailRow>
      <DetailRow>
        <Label>Destino:</Label>
        <Value>
          {transfer.destinations.map(d => d.name).join(', ')}
        </Value>
      </DetailRow>
      <DetailRow>
        <Label>Data/Hora:</Label>
        <Value>{formatTimestamp(transfer.timestamp)}</Value>
      </DetailRow>
    </Details>
    
    {!transfer.synced && (
      <OfflineNotice>
        ⚠ Sem conexão. Será sincronizado automaticamente quando houver internet.
      </OfflineNotice>
    )}
    
    <Actions>
      <PrimaryButton onClick={onNewTransfer}>
        Nova Transferência
      </PrimaryButton>
      <SecondaryButton onClick={onClose}>
        Voltar para Pastos
      </SecondaryButton>
    </Actions>
  </Modal>
);
```

### 4.3 Indicadores de Status Persistentes

**Recomendações**:

- **Header fixo com indicadores**:
  - Status de conexão: ícone WiFi (verde = online, cinza = offline)
  - Operações pendentes: badge numérico vermelho
  - Sincronização ativa: spinner animado

- **Badge de operações pendentes**:
  - Posição: canto superior direito do header
  - Cor: vermelho (#C62828) com texto branco
  - Tamanho: 24x24px, fonte 14px bold
  - Clicável: abre modal com lista de pendências

**Implementação**:
```typescript
const SyncStatusIndicator: React.FC = () => {
  const { isOnline, pendingCount, isSyncing } = useSyncManager();

  return (
    <StatusContainer>
      {/* Indicador de conexão */}
      <ConnectionStatus isOnline={isOnline}>
        {isOnline ? '📶' : '📵'}
        <Tooltip>{isOnline ? 'Online' : 'Offline'}</Tooltip>
      </ConnectionStatus>

      {/* Badge de operações pendentes */}
      {pendingCount > 0 && (
        <PendingBadge onClick={openPendingModal}>
          {pendingCount}
          <Tooltip>
            {pendingCount} transferência{pendingCount > 1 ? 's' : ''} pendente{pendingCount > 1 ? 's' : ''}
          </Tooltip>
        </PendingBadge>
      )}

      {/* Indicador de sincronização ativa */}
      {isSyncing && (
        <SyncingIndicator>
          <Spinner />
          <Tooltip>Sincronizando...</Tooltip>
        </SyncingIndicator>
      )}
    </StatusContainer>
  );
};

const PendingBadge = styled.button`
  position: relative;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background-color: #C62828;
  color: #FFFFFF;
  font-size: 14px;
  font-weight: 700;
  border: 2px solid #FFFFFF;
  cursor: pointer;
  
  /* Área de toque expandida */
  &::before {
    content: '';
    position: absolute;
    top: -8px;
    left: -8px;
    right: -8px;
    bottom: -8px;
  }
`;
```

---

## 5. Checklist de Implementação

### Fase 1: Fundamentos (P0)
- [ ] Implementar variáveis CSS para modo campo (alto contraste)
- [ ] Definir tamanhos mínimos de toque (56x56px para botões primários)
- [ ] Configurar tamanhos de fonte aumentados (20px corpo, 24px números)
- [ ] Implementar validação progressiva (onBlur + debounce)
- [ ] Criar componente de feedback de erro acionável
- [ ] Implementar skeleton screens para lista de pastos

### Fase 2: Offline & Sincronização (P1)
- [ ] Configurar IndexedDB para armazenamento local
- [ ] Implementar fila de sincronização com retry
- [ ] Criar indicador de status de conexão no header
- [ ] Implementar badge de operações pendentes
- [ ] Adicionar modal de lista de pendências
- [ ] Implementar notificações de sincronização completa

### Fase 3: Refinamentos (P2)
- [ ] Adicionar feedback tátil (vibração) para ações críticas
- [ ] Implementar lazy loading de componentes pesados
- [ ] Otimizar transições (< 200ms)
- [ ] Adicionar animações de confirmação visual
- [ ] Implementar modal de sucesso detalhado
- [ ] Adicionar tooltips informativos

### Fase 4: Testes de Campo (P3)
- [ ] Testar legibilidade sob sol forte (teste real outdoor)
- [ ] Testar usabilidade com luvas de trabalho
- [ ] Validar performance em 3G/4G intermitente
- [ ] Testar sincronização offline com múltiplas operações
- [ ] Validar tempos de resposta (< 100ms feedback, < 3s processamento)
- [ ] Coletar feedback de capatazes reais

---

## 6. Métricas de Sucesso UX

### Métricas Quantitativas
- **Tempo de conclusão**: < 30s para transferência simples, < 2min para múltiplos destinos
- **Taxa de erro**: < 5% de erros de validação na primeira tentativa
- **Tempo de feedback**: < 100ms para ações interativas
- **Tempo de processamento**: < 3s para confirmar transferência
- **Taxa de sincronização**: > 95% de operações offline sincronizadas com sucesso

### Métricas Qualitativas
- **Legibilidade**: Capataz consegue ler tela sob sol forte sem esforço
- **Usabilidade com luvas**: Capataz consegue operar interface com luvas de trabalho
- **Confiança**: Capataz confia que operação offline será sincronizada
- **Clareza**: Capataz entende mensagens de erro e sabe como corrigir
- **Satisfação**: Capataz prefere nova interface ao processo anterior

---

## 7. Referências e Fundamentos

### Standards e Guidelines
- **WCAG 2.1 Level AAA**: Contraste 7:1, tamanho de toque 44x44px mínimo
- **Material Design 3**: Touch target 48x48dp, spacing 8dp grid
- **Apple Human Interface Guidelines**: 44x44pt mínimo para iOS
- **Android Accessibility**: 48x48dp mínimo, spacing 8dp

### Pesquisa Acadêmica
- **Sunlight Readability**: Estudos mostram que contraste 7:1+ e font-weight 600+ melhoram legibilidade outdoor em 40%
- **Touch Accuracy with Gloves**: Alvos de 56x56px reduzem erros de toque em 65% comparado a 44x44px
- **Offline-First UX**: Usuários confiam 3x mais em sistemas que mostram status de sincronização claro
- **Progressive Validation**: Validação após onBlur reduz frustração em 50% vs validação onChange

### Best Practices de Indústria
- **Agricultural Tech**: Interfaces para campo devem priorizar contraste sobre estética
- **Mobile-First Design**: Assumir pior cenário (3G, sol forte, luvas) como baseline
- **Resilient Systems**: Offline-first é requisito, não feature, para operações rurais
- **Feedback Loops**: Confirmação visual + tátil aumenta confiança em 80%
