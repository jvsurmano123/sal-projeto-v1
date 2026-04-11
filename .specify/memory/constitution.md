<!--
Relatório de Impacto de Sincronização:
Versão: 1.0.0 (constituição inicial)
Princípios modificados: N/A (versão inicial)
Seções adicionadas: Todos os princípios fundamentais, governança
Seções removidas: Nenhuma
Templates que requerem atualização:
  ✅ plan-template.md - revisado, alinhado com princípios da constituição
  ✅ spec-template.md - revisado, alinhado com requisitos de histórias de usuário
  ✅ tasks-template.md - revisado, alinhado com implementação em fases
TODOs de acompanhamento: Nenhum
-->

# Constituição Sal Distribuição

## Princípios Fundamentais

### I. Design Centrado no Usuário
Toda funcionalidade DEVE começar com cenários de usuário e critérios de aceitação. Decisões de implementação são validadas contra fluxos de trabalho reais dos usuários, não preferências técnicas. Funcionalidades são priorizadas por valor ao usuário (P1, P2, P3) e cada nível de prioridade DEVE ser independentemente testável e entregável como um incremento MVP.

**Justificativa**: Isso garante que construímos o que os usuários precisam, não o que achamos que eles precisam. Testabilidade independente permite entrega incremental e ciclos de feedback mais rápidos.

### II. Progressive Web App Primeiro
A aplicação DEVE funcionar offline, fornecer experiência instalável e otimizar para uso mobile-first. Service workers, estratégias de cache e design responsivo são requisitos não-negociáveis para todas as funcionalidades.

**Justificativa**: Operações de distribuição de sal frequentemente ocorrem em áreas com conectividade não confiável. Arquitetura offline-first garante que trabalhadores de campo possam continuar operações independentemente das condições de rede.

### III. Desenvolvimento Orientado a Testes (NÃO-NEGOCIÁVEL)
Testes DEVEM ser escritos antes da implementação. O ciclo é: escrever teste → verificar que teste falha → implementar → verificar que teste passa → refatorar. Nenhuma funcionalidade está completa sem testes que passam e cobrem cenários de aceitação.

**Justificativa**: TDD garante correção do código, previne regressões e serve como documentação viva. O ciclo vermelho-verde-refatorar impõe desenvolvimento disciplinado.

### IV. Independência de Componentes
Componentes React DEVEM ser autocontidos, reutilizáveis e independentemente testáveis. Cada componente tem uma única responsabilidade e interface clara de props. Estado compartilhado é gerenciado explicitamente através de contexto ou gerenciamento de estado, nunca através de acoplamento implícito.

**Justificativa**: Componentes independentes permitem desenvolvimento paralelo, testes mais fáceis e melhor manutenibilidade. Limites claros reduzem carga cognitiva e previnem mudanças em cascata.

### V. Segurança de Tipos
TypeScript DEVE ser usado em toda a base de código. Todas as funções, componentes e estruturas de dados requerem definições de tipo explícitas. O tipo `any` é proibido exceto em casos extremos documentados com justificativa.

**Justificativa**: Segurança de tipos captura erros em tempo de compilação, melhora suporte da IDE e serve como documentação inline. Tipos explícitos tornam refatoração mais segura e intenção do código mais clara.

### VI. Performance e Acessibilidade
Todos os componentes de UI DEVEM atender aos padrões WCAG 2.1 AA e manter interações a 60fps. Orçamentos de performance: carregamento inicial <3s em 3G, time-to-interactive <5s. Acessibilidade é validada através de ferramentas automatizadas e testes manuais.

**Justificativa**: Trabalhadores de campo usam diversos dispositivos e condições de rede. Acessibilidade garante que todos os usuários possam operar o sistema efetivamente. Performance impacta diretamente a produtividade do usuário.

### VII. Integridade de Dados
Todas as operações de dados DEVEM incluir validação, tratamento de erros e resolução de conflitos de sincronização offline. Persistência de dados usa IndexedDB para armazenamento offline com sincronização Supabase quando online. Nenhuma perda de dados é aceitável.

**Justificativa**: Operações de distribuição envolvem dados críticos de negócio (estoque, entregas, localizações). Falhas de integridade de dados impactam diretamente operações de negócio e confiança do usuário.

## Fluxo de Desenvolvimento

### Processo de Desenvolvimento de Funcionalidades
1. **Especificação**: Criar spec.md com histórias de usuário, critérios de aceitação e métricas de sucesso
2. **Planejamento**: Gerar plan.md com abordagem técnica, decisões de arquitetura e verificação de conformidade com constituição
3. **Quebra de Tarefas**: Criar tasks.md organizado por prioridade de história de usuário (P1, P2, P3)
4. **Implementação**: Seguir ciclo TDD para cada tarefa, commit atômico
5. **Validação**: Verificar cada história de usuário independentemente antes de mover para próxima prioridade
6. **Integração**: Garantir que novas funcionalidades não quebram funcionalidade existente

### Requisitos de Revisão de Código
- Todos os PRs DEVEM passar compilação TypeScript sem erros
- Todos os testes DEVEM passar (unitários, integração, e2e quando aplicável)
- Conformidade com constituição DEVE ser verificada
- Padrões de acessibilidade DEVEM ser validados
- Orçamentos de performance DEVEM ser atendidos
- Funcionalidade offline DEVE ser testada

### Portões de Qualidade
- **Pré-commit**: Linting, verificação de tipos, testes unitários
- **Pré-PR**: Testes de integração, auditoria de acessibilidade, verificação de performance
- **Pré-merge**: Aprovação de revisão de código, verificação de conformidade com constituição
- **Pré-deploy**: Testes E2E, validação de sincronização offline, verificação de build de produção

## Padrões Técnicos

### Stack Tecnológico
- **Frontend**: React 19.2+, TypeScript 6.0+, Vite 8.0+
- **Gerenciamento de Estado**: React hooks, Context API (Zustand/Redux apenas se justificado)
- **Estilização**: CSS modules ou Tailwind (consistente dentro do projeto)
- **PWA**: Workbox 7.4+, service workers, IndexedDB
- **Backend**: Supabase (autenticação, banco de dados, sincronização em tempo real)
- **Mapas**: Leaflet + React Leaflet para funcionalidades geoespaciais
- **Testes**: Vitest (unitário), Playwright (e2e), React Testing Library

### Restrições de Arquitetura
- **Tamanho de Bundle**: Bundle principal <200KB gzipped, lazy load de rotas >50KB
- **Armazenamento Offline**: IndexedDB via idb-keyval, máx 50MB por usuário
- **Chamadas de API**: Operações em lote, implementar retry com backoff exponencial
- **Tratamento de Erros**: Mensagens amigáveis ao usuário, logging detalhado, degradação graciosa
- **Segurança**: Nenhum dado sensível em localStorage, sanitizar todas as entradas de usuário, apenas HTTPS

## Governança

### Processo de Emenda
1. Propor emenda com justificativa e análise de impacto
2. Atualizar constitution.md com bump de versão (MAJOR/MINOR/PATCH)
3. Propagar mudanças para templates afetados (plan, spec, tasks)
4. Documentar no Relatório de Impacto de Sincronização
5. Commit com mensagem: `docs: emendar constituição para vX.Y.Z (descrição)`

### Semântica de Versão
- **MAJOR**: Mudanças de princípio incompatíveis com versão anterior (ex: remover requisito de TDD)
- **MINOR**: Novos princípios ou expansões materiais (ex: adicionar princípio de segurança)
- **PATCH**: Esclarecimentos, melhorias de redação, mudanças não-semânticas

### Revisão de Conformidade
- Conformidade com constituição DEVE ser verificada durante fase de planejamento
- Violações DEVEM ser justificadas na seção de Rastreamento de Complexidade do plan.md
- Violações não justificadas bloqueiam implementação
- Auditorias regulares garantem conformidade contínua

### Documento Vivo
Esta constituição evolui com o projeto. Quando princípios se provam impraticáveis ou novas necessidades emergem, emendar ao invés de ignorar. Documentar o "porquê" por trás de cada mudança para preservar conhecimento institucional.

**Versão**: 1.0.0 | **Ratificada**: 2026-04-10 | **Última Emenda**: 2026-04-10
