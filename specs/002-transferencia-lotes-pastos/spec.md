# Feature Specification: Transferência de Lotes entre Pastos

**Feature Branch**: `002-transferencia-lotes-pastos`  
**Created**: 2026-04-12  
**Status**: Draft  
**Input**: User description: "Precisamos melhorar a logica e a interface para poder fazer transferencia de lotes entre pastos mais facilmente. Devemos ter uma pagina somente de mudanca de pastos para os capatezes conseguirem fazer os lancamentos de mudanca de maneira simples e facilita. Ele seleciona o lote de origem (pasto) e ele consegue selecionar o destino, mais de um destino e setar a quantidade para cada destino ou mudar o lote todo."

## Clarifications

### Session 2026-04-12

- Q: Como o sistema deve se comportar quando múltiplos capatazes tentam transferir do mesmo pasto ao mesmo tempo? → A: Bloquear o pasto durante a transferência e exibir mensagem informativa aos outros usuários
- Q: Como o sistema deve se comportar se a conexão cair durante uma transferência? → A: Capataz deve poder mover lotes offline, alterações são salvas localmente e sincronizadas com Supabase quando conexão retornar. Múltiplas transferências podem ser enfileiradas offline.
- Q: Como o sistema deve resolver conflitos quando dois capatazes transferem do mesmo pasto offline e ambos sincronizam depois? → A: Validar quantidade disponível no momento da sincronização e rejeitar operações que excedam o disponível, notificando o usuário
- Q: Como o sistema deve se comportar se um pasto de destino for desativado após ser selecionado mas antes da confirmação? → A: Validar status do pasto no momento da confirmação e rejeitar se inativo, solicitando nova seleção
- Q: Como o sistema deve se comportar se o usuário selecionar o mesmo pasto como origem e destino? → A: Bloquear a seleção do pasto de origem na lista de destinos disponíveis
- Q: Qual deve ser o layout principal da página de transferência? → A: Layout em etapas sequenciais (wizard/stepper): Passo 1: Selecionar origem → Passo 2: Definir destino(s) e quantidades → Passo 3: Revisar e confirmar
- Q: Como deve ser a interface de seleção do pasto de origem? → A: Lista/grid de cards com informações resumidas (nome do pasto, quantidade de animais, última atualização) e busca/filtro
- Q: Como o usuário deve indicar se quer transferência total ou parcial? → A: Botões de opção (radio buttons) visíveis: "Transferir todo o lote (X animais)" e "Transferir quantidade específica"
- Q: Como o usuário deve adicionar múltiplos pastos de destino? → A: Botão "+ Adicionar destino" que abre seletor de pasto, após selecionar aparece linha com pasto + campo de quantidade + botão remover
- Q: Quais informações devem ser exibidas na etapa de revisão final? → A: Resumo completo estruturado: Pasto de origem (nome + quantidade), Lista de destinos (nome + quantidade para cada), Total de animais sendo transferidos, Indicador de status de conexão (online/offline)
- Q: Como o sistema deve comunicar o sucesso ou falha da transferência ao usuário? → A: Mensagem de sucesso/erro com detalhes + opção de fazer nova transferência ou voltar para lista de pastos
- Q: Quando o sistema deve validar as quantidades inseridas pelo usuário? → A: Validação em tempo real ao digitar + validação final ao tentar avançar de etapa
- Q: Como o sistema deve exibir o status de sincronização de transferências pendentes? → A: Ícone de status persistente no header + badge com número de operações pendentes, clicável para ver detalhes
- Q: Como o usuário deve acessar a página de transferência de lotes? → A: Item dedicado no menu principal de navegação + botão de ação rápida (FAB) nas páginas de pastos
- Q: O que deve acontecer quando o usuário clica em "Voltar" durante o wizard? → A: Voltar para etapa anterior mantendo dados preenchidos, permitindo edição

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Transferência Total de Lote (Priority: P1)

O capataz precisa mover um lote completo de animais de um pasto para outro pasto. Ele acessa a página de transferência, seleciona o pasto de origem, visualiza o lote completo, seleciona um único pasto de destino e confirma a transferência de todos os animais.

**Why this priority**: Esta é a operação mais comum e fundamental. Representa o caso de uso mais simples e direto, permitindo que o MVP entregue valor imediato para as operações diárias de manejo.

**Independent Test**: Pode ser testado completamente criando um lote em um pasto, executando a transferência total para outro pasto, e verificando que todos os animais foram movidos e os registros atualizados corretamente.

**Acceptance Scenarios**:

1. **Given** um lote com 50 animais no Pasto A, **When** o capataz seleciona o Pasto A como origem, seleciona o Pasto B como destino e confirma a transferência total, **Then** todos os 50 animais são movidos para o Pasto B e o sistema registra a movimentação com data/hora e usuário responsável
2. **Given** um lote no Pasto A, **When** o capataz tenta transferir para um pasto que não existe ou está inativo, **Then** o sistema exibe mensagem de erro e não permite a transferência
3. **Given** um lote no Pasto A, **When** o capataz confirma a transferência total, **Then** o sistema atualiza imediatamente a contagem de animais em ambos os pastos (origem e destino)

---

### User Story 2 - Transferência Parcial para Único Destino (Priority: P2)

O capataz precisa mover apenas parte de um lote para outro pasto (por exemplo, separar animais para venda ou tratamento). Ele seleciona o pasto de origem, visualiza a quantidade total do lote, define a quantidade específica a ser transferida, seleciona um único pasto de destino e confirma.

**Why this priority**: Operação frequente no manejo de gado, especialmente para separação de animais para diferentes finalidades. Adiciona flexibilidade essencial ao sistema sem complexidade excessiva.

**Independent Test**: Pode ser testado criando um lote com quantidade conhecida, transferindo uma quantidade parcial para outro pasto, e verificando que as quantidades foram divididas corretamente entre origem e destino.

**Acceptance Scenarios**:

1. **Given** um lote com 100 animais no Pasto A, **When** o capataz define quantidade de 30 animais e seleciona o Pasto B como destino, **Then** 30 animais são movidos para o Pasto B e 70 permanecem no Pasto A
2. **Given** um lote com 50 animais, **When** o capataz tenta transferir 60 animais, **Then** o sistema exibe erro informando que a quantidade excede o disponível
3. **Given** um lote com 100 animais, **When** o capataz define quantidade zero ou negativa, **Then** o sistema exibe erro e não permite a transferência

---

### User Story 3 - Transferência Parcial para Múltiplos Destinos (Priority: P3)

O capataz precisa dividir um lote entre vários pastos simultaneamente (por exemplo, distribuir animais por diferentes áreas de pastagem). Ele seleciona o pasto de origem, visualiza a quantidade total, adiciona múltiplos pastos de destino, define a quantidade específica para cada destino, e confirma a transferência múltipla em uma única operação.

**Why this priority**: Operação menos frequente mas importante para otimização do trabalho. Evita múltiplas operações separadas quando é necessário distribuir um lote entre vários pastos.

**Independent Test**: Pode ser testado criando um lote, definindo múltiplos destinos com quantidades específicas, executando a transferência, e verificando que cada destino recebeu a quantidade correta e a origem foi atualizada adequadamente.

**Acceptance Scenarios**:

1. **Given** um lote com 150 animais no Pasto A, **When** o capataz define 50 animais para o Pasto B, 40 para o Pasto C e 60 para o Pasto D, **Then** cada pasto de destino recebe a quantidade especificada e o sistema registra todas as movimentações com timestamp único
2. **Given** um lote com 100 animais, **When** o capataz define destinos cuja soma de quantidades excede 100, **Then** o sistema exibe erro informando que a soma das quantidades excede o disponível
3. **Given** um lote com 100 animais, **When** o capataz adiciona o mesmo pasto como destino múltiplas vezes, **Then** o sistema exibe erro informando que não é possível adicionar o mesmo destino mais de uma vez

---

### Edge Cases

- O que acontece quando o capataz tenta transferir de um pasto vazio (sem lote ativo)?
- **Resolvido**: Sistema bloqueia o pasto durante transferência ativa e exibe mensagem informativa a outros usuários tentando acessar
- **Resolvido**: Sistema valida status do pasto de destino no momento da confirmação e rejeita se inativo, solicitando nova seleção
- **Resolvido**: Sistema suporta modo offline - transferências são salvas localmente e sincronizadas quando conexão retornar. Múltiplas transferências podem ser enfileiradas.
- **Resolvido**: Sistema remove o pasto de origem da lista de destinos disponíveis, prevenindo seleção do mesmo pasto
- Como o sistema lida com arredondamentos se houver frações de animais (caso aplicável)?

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Sistema DEVE exibir uma página dedicada exclusivamente para transferências de lotes entre pastos
- **FR-002**: Sistema DEVE permitir ao capataz selecionar um pasto de origem a partir de uma lista de pastos ativos com lotes
- **FR-003**: Sistema DEVE exibir a quantidade total de animais no lote do pasto de origem selecionado
- **FR-004**: Sistema DEVE permitir ao capataz escolher entre transferência total (todo o lote) ou parcial (quantidade específica)
- **FR-005**: Sistema DEVE validar que a quantidade a ser transferida não excede a quantidade disponível no pasto de origem
- **FR-006**: Sistema DEVE permitir ao capataz selecionar um ou múltiplos pastos de destino
- **FR-007**: Sistema DEVE permitir ao capataz definir a quantidade específica de animais para cada pasto de destino (em transferências parciais)
- **FR-008**: Sistema DEVE validar que a soma das quantidades para múltiplos destinos não excede a quantidade disponível no pasto de origem
- **FR-009**: Sistema DEVE impedir a seleção do mesmo pasto como origem e destino
- **FR-010**: Sistema DEVE impedir a adição do mesmo pasto de destino múltiplas vezes na mesma operação
- **FR-011**: Sistema DEVE registrar cada transferência com data/hora, usuário responsável, pasto origem, pasto(s) destino e quantidades
- **FR-012**: Sistema DEVE atualizar imediatamente as contagens de animais nos pastos envolvidos após confirmação da transferência
- **FR-013**: Sistema DEVE exibir mensagens de erro claras quando validações falharem (quantidade inválida, pasto inválido, etc.)
- **FR-014**: Sistema DEVE exibir mensagem de sucesso após conclusão da transferência
- **FR-016**: Sistema DEVE bloquear um pasto durante uma transferência ativa, impedindo que outros usuários iniciem transferências do mesmo pasto simultaneamente
- **FR-018**: Sistema DEVE permitir que transferências sejam realizadas offline, salvando as operações localmente
- **FR-019**: Sistema DEVE sincronizar automaticamente todas as transferências pendentes com o Supabase quando a conexão for restabelecida
- **FR-020**: Sistema DEVE exibir indicador visual claro do status de sincronização (online/offline, pendências)
- **FR-021**: Sistema DEVE permitir múltiplas transferências offline enfileiradas antes da sincronização
- **FR-022**: Sistema DEVE validar a quantidade disponível no pasto de origem no momento da sincronização
- **FR-023**: Sistema DEVE rejeitar transferências offline que excedam a quantidade disponível durante a sincronização
- **FR-024**: Sistema DEVE notificar o usuário quando uma transferência offline for rejeitada por conflito de quantidade, permitindo ajuste e reenvio
- **FR-025**: Sistema DEVE validar o status (ativo/inativo) de todos os pastos de destino no momento da confirmação da transferência
- **FR-026**: Sistema DEVE rejeitar transferências para pastos inativos e solicitar que o usuário selecione um pasto de destino válido
- **FR-027**: Sistema DEVE remover o pasto de origem da lista de pastos de destino disponíveis para seleção
- **FR-028**: Sistema DEVE apresentar a interface de transferência em formato de wizard com 3 etapas sequenciais
- **FR-029**: Sistema DEVE exibir indicador visual de progresso mostrando a etapa atual (1/3, 2/3, 3/3)
- **FR-030**: Sistema DEVE permitir navegação entre etapas (voltar para etapa anterior, avançar para próxima)
- **FR-031**: Sistema DEVE exibir resumo completo da transferência na etapa final antes da confirmação
- **FR-032**: Sistema DEVE exibir pastos de origem em formato de lista/grid de cards na Etapa 1
- **FR-033**: Cada card de pasto DEVE mostrar: nome do pasto, quantidade de animais no lote, e data/hora da última atualização
- **FR-034**: Sistema DEVE fornecer campo de busca/filtro para localizar pastos rapidamente na Etapa 1
- **FR-035**: Sistema DEVE exibir apenas pastos ativos com lotes disponíveis na lista de origem
- **FR-036**: Sistema DEVE exibir opções de tipo de transferência usando botões de opção (radio buttons) na Etapa 2
- **FR-037**: Opção "Transferir todo o lote" DEVE exibir a quantidade total de animais disponíveis entre parênteses
- **FR-038**: Opção "Transferir quantidade específica" DEVE habilitar campos de entrada numérica quando selecionada
- **FR-039**: Sistema DEVE desabilitar campos de quantidade quando "Transferir todo o lote" estiver selecionado
- **FR-040**: Sistema DEVE fornecer botão "+ Adicionar destino" para adicionar pastos de destino na Etapa 2
- **FR-041**: Ao clicar "+ Adicionar destino", sistema DEVE abrir seletor de pastos disponíveis (excluindo origem e destinos já adicionados)
- **FR-042**: Após selecionar um pasto de destino, sistema DEVE adicionar linha com: nome do pasto, campo de quantidade, e botão remover
- **FR-043**: Sistema DEVE permitir remover qualquer destino adicionado através do botão remover na linha correspondente
- **FR-044**: Sistema DEVE exibir contador visual mostrando quantidade total alocada vs. quantidade disponível no lote de origem
- **FR-045**: Sistema DEVE exibir resumo completo estruturado na Etapa 3 (revisão) antes da confirmação
- **FR-046**: Resumo DEVE incluir: seção "Origem" com nome do pasto e quantidade total do lote
- **FR-047**: Resumo DEVE incluir: seção "Destinos" listando cada pasto de destino com sua quantidade alocada
- **FR-048**: Resumo DEVE exibir: total de animais sendo transferidos (soma de todas as quantidades)
- **FR-049**: Resumo DEVE exibir: indicador visual claro do status de conexão (online/offline)
- **FR-050**: Sistema DEVE fornecer botões "Voltar" e "Confirmar Transferência" na Etapa 3
- **FR-051**: Após confirmação bem-sucedida, sistema DEVE exibir mensagem de sucesso com detalhes da operação realizada
- **FR-052**: Mensagem de sucesso DEVE incluir: quantidade transferida, pasto(s) de destino, e timestamp da operação
- **FR-053**: Após confirmação, sistema DEVE fornecer botão "Nova Transferência" para iniciar outra operação
- **FR-054**: Após confirmação, sistema DEVE fornecer botão "Voltar para Pastos" para retornar à visualização principal
- **FR-055**: Em caso de erro, sistema DEVE exibir mensagem clara descrevendo o problema e ações sugeridas
- **FR-056**: Para transferências offline, mensagem de sucesso DEVE indicar que a operação será sincronizada quando houver conexão
- **FR-057**: Sistema DEVE validar quantidades em tempo real enquanto o usuário digita nos campos numéricos
- **FR-058**: Sistema DEVE exibir mensagens de erro inline imediatamente quando quantidade inválida for detectada
- **FR-059**: Sistema DEVE realizar validação completa ao tentar avançar da Etapa 2 para Etapa 3
- **FR-060**: Sistema DEVE bloquear avanço de etapa se houver erros de validação não resolvidos
- **FR-061**: Mensagens de validação DEVEM ser claras e específicas (ex: "Quantidade excede o disponível: 50/100")
- **FR-062**: Sistema DEVE exibir ícone de status de sincronização persistente no header da aplicação
- **FR-063**: Ícone de status DEVE mostrar badge numérico com quantidade de transferências pendentes de sincronização
- **FR-064**: Ao clicar no ícone de status, sistema DEVE exibir lista detalhada de transferências pendentes
- **FR-065**: Lista de pendências DEVE mostrar para cada transferência: origem, destino(s), quantidade, e timestamp
- **FR-066**: Sistema DEVE atualizar automaticamente o badge quando transferências forem sincronizadas com sucesso
- **FR-067**: Sistema DEVE fornecer item "Transferir Lotes" no menu principal de navegação
- **FR-068**: Sistema DEVE exibir botão de ação flutuante (FAB) nas páginas de visualização de pastos para acesso rápido à transferência
- **FR-069**: Ambos os pontos de acesso (menu e FAB) DEVEM levar à mesma página de transferência em wizard
- **FR-070**: Botão "Voltar" em cada etapa DEVE retornar à etapa anterior mantendo todos os dados já preenchidos
- **FR-071**: Sistema DEVE permitir edição de dados ao voltar para etapas anteriores
- **FR-072**: Sistema DEVE preservar o estado do formulário durante toda a navegação entre etapas

### Key Entities

- **Lote**: Representa um grupo de animais em um pasto específico, com quantidade total de animais e identificação única
- **Pasto**: Representa uma área de pastagem onde lotes são mantidos, com status (ativo/inativo) e capacidade
- **Transferência**: Representa uma movimentação de animais entre pastos, incluindo origem, destino(s), quantidades, data/hora e usuário responsável
- **Capataz**: Usuário com permissão para realizar operações de transferência de lotes

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Capataz consegue completar uma transferência total de lote em menos de 30 segundos (desde seleção de origem até confirmação)
- **SC-002**: Capataz consegue completar uma transferência parcial para múltiplos destinos em menos de 2 minutos
- **SC-003**: 95% das transferências são concluídas sem erros de validação na primeira tentativa
- **SC-004**: Sistema processa e atualiza contagens de pastos em menos de 3 segundos após confirmação
- **SC-005**: Redução de 70% no tempo gasto para realizar transferências múltiplas comparado ao processo atual
- **SC-006**: 100% das transferências são registradas com rastreabilidade completa (quem, quando, de onde, para onde, quanto)

## Assumptions

- Capataz tem acesso a dispositivo com navegador web (desktop, tablet ou smartphone)
- Capataz possui credenciais válidas e permissões adequadas para realizar transferências
- Sistema já possui cadastro de pastos e lotes existentes
- **Sistema suporta operação offline**: Transferências podem ser realizadas sem conexão e sincronizadas posteriormente (mesma lógica offline do sistema SAL existente)
- Transferências são operações atômicas quando online (ou completa totalmente ou falha totalmente, sem estados parciais)
- Não há necessidade de aprovação de supervisor para transferências (autorização direta do capataz é suficiente)
- Sistema utiliza números inteiros para contagem de animais (não há frações)
- Interface será responsiva para suportar uso em dispositivos móveis (tablets/smartphones usados no campo)
- Histórico de transferências será mantido indefinidamente para auditoria
