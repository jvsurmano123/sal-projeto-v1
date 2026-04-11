<!--
Relatório de Impacto de Sincronização:
Versão: 1.0.0 → 1.1.0
Princípios modificados: 
  - Princípio I expandido: Design Centrado no Usuário → UX e Usabilidade Primeiro
  - Novo Princípio VIII adicionado: Foco no Problema de Negócio
Seções adicionadas: Princípio VIII (Foco no Problema de Negócio)
Seções removidas: Nenhuma
Templates que requerem atualização:
  ✅ plan-template.md - alinhado com novos princípios de UX e negócio
  ✅ spec-template.md - alinhado com requisitos de usabilidade e valor de negócio
  ✅ tasks-template.md - alinhado com validação de UX e métricas de negócio
TODOs de acompanhamento: Nenhum
-->

# Constituição Sal Distribuição

## Princípios Fundamentais

### I. UX e Usabilidade Primeiro
Toda funcionalidade DEVE ser fácil de usar, intuitiva e resolver problemas reais dos usuários. Interface DEVE ser otimizada para uso em campo (sol forte, luvas, movimento), com fluxos simplificados e feedback visual claro. Cada tela DEVE ter no máximo 3 ações principais. Validação de usabilidade com usuários reais é obrigatória antes de considerar funcionalidade completa.

**Justificativa**: Trabalhadores de campo operam em condições adversas (sol, chuva, movimento de veículos). Interface complexa resulta em erros operacionais, dados incorretos e rejeição do sistema. Simplicidade e clareza são requisitos de negócio, não apenas preferências de design.

**Como aplicar**:
- Botões grandes (mínimo 44x44px) para uso com luvas
- Alto contraste para visibilidade sob sol forte
- Fluxos com máximo 3 passos
- Confirmações visuais imediatas de ações
- Testes de usabilidade em campo antes de release

### II. Foco no Problema de Negócio
Toda funcionalidade DEVE resolver problemas específicos de controladoria de estoque e distribuição de suplementos minerais. Decisões técnicas são validadas contra impacto em: (1) precisão de estoque, (2) eficiência de distribuição, (3) rastreabilidade de entregas, (4) redução de desperdício. Funcionalidades que não impactam diretamente esses objetivos DEVEM ser justificadas ou descartadas.

**Justificativa**: O sistema existe para resolver problemas reais da fazenda: controle de estoque impreciso causa falta ou excesso de suplementos, distribuição ineficiente desperdiça combustível e tempo, falta de rastreabilidade impede auditoria e melhoria contínua.

**Problemas de Negócio Prioritários**:
1. **Controle de Estoque**: Saber exatamente quanto sal há em cada reservatório e cocho
2. **Planejamento de Distribuição**: Otimizar rotas e quantidades para reduzir viagens
3. **Rastreabilidade**: Registrar quem entregou, quando, onde e quanto
4. **Prevenção de Desperdício**: Alertas de sobrecarga ou falta de suplemento
5. **Auditoria**: Histórico completo para análise e conformidade

### III. Progressive Web App Primeiro
A aplicação DEVE funcionar offline, fornecer experiência instalável e otimizar para uso mobile-first. Service workers, estratégias de cache e design responsivo são requisitos não-negociáveis para todas as funcionalidades.

**Justificativa**: Operações de distribuição de sal frequentemente ocorrem em áreas com conectividade não confiável. Arquitetura offline-first garante que trabalhadores de campo possam continuar operações independentemente das condições de rede.

### IV. Desenvolvimento Orientado a Testes (NÃO-NEGOCIÁVEL)
Testes DEVEM ser escritos antes da implementação. O ciclo é: escrever teste → verificar que teste falha → implementar → verificar que teste passa → refatorar. Nenhuma funcionalidade está completa sem testes que passam e cobrem cenários de aceitação.

**Justificativa**: TDD garante correção do código, previne regressões e serve como documentação viva. O ciclo vermelho-verde-refatorar impõe desenvolvimento disciplinado.

### V. Independência de Componentes
Componentes React DEVEM ser autocontidos, reutilizáveis e independentemente testáveis. Cada componente tem uma única responsabilidade e interface clara de props. Estado compartilhado é gerenciado explicitamente através de contexto ou gerenciamento de estado, nunca através de acoplamento implícito.

**Justificativa**: Componentes independentes permitem desenvolvimento paralelo, testes mais fáceis e melhor manutenibilidade. Limites claros reduzem carga cognitiva e previnem mudanças em cascata.

### VI. Segurança de Tipos
TypeScript DEVE ser usado em toda a base de código. Todas as funções, componentes e estruturas de dados requerem definições de tipo explícitas. O tipo `any` é proibido exceto em casos extremos documentados com justificativa.

**Justificativa**: Segurança de tipos captura erros em tempo de compilação, melhora suporte da IDE e serve como documentação inline. Tipos explícitos tornam refatoração mais segura e intenção do código mais clara.

### VII. Performance e Acessibilidade
Todos os componentes de UI DEVEM atender aos padrões WCAG 2.1 AA e manter interações a 60fps. Orçamentos de performance: carregamento inicial <3s em 3G, time-to-interactive <5s. Acessibilidade é validada através de ferramentas automatizadas e testes manuais.

**Justificativa**: Trabalhadores de campo usam diversos dispositivos e condições de rede. Acessibilidade garante que todos os usuários possam operar o sistema efetivamente. Performance impacta diretamente a produtividade do usuário.

### VIII. Integridade de Dados
Todas as operações de dados DEVEM incluir validação, tratamento de erros e resolução de conflitos de sincronização offline. Persistência de dados usa IndexedDB para armazenamento offline com sincronização Supabase quando online. Nenhuma perda de dados é aceitável.

**Justificativa**: Operações de distribuição envolvem dados críticos de negócio (estoque, entregas, localizações). Falhas de integridade de dados impactam diretamente operações de negócio e confiança do usuário.

## Fluxo de Desenvolvimento

### Processo de Desenvolvimento de Funcionalidades
1. **Especificação**: Criar spec.md com histórias de usuário, critérios de aceitação e métricas de sucesso
   - DEVE incluir validação de usabilidade e impacto no problema de negócio
2. **Planejamento**: Gerar plan.md com abordagem técnica, decisões de arquitetura e verificação de conformidade com constituição
   - DEVE incluir análise de UX e métricas de negócio
3. **Quebra de Tarefas**: Criar tasks.md organizado por prioridade de história de usuário (P1, P2, P3)
4. **Implementação**: Seguir ciclo TDD para cada tarefa, commit atômico
5. **Validação**: Verificar cada história de usuário independentemente antes de mover para próxima prioridade
   - DEVE incluir teste de usabilidade em campo quando possível
6. **Integração**: Garantir que novas funcionalidades não quebram funcionalidade existente

### Requisitos de Revisão de Código
- Todos os PRs DEVEM passar compilação TypeScript sem erros
- Todos os testes DEVEM passar (unitários, integração, e2e quando aplicável)
- Conformidade com constituição DEVE ser verificada
- Padrões de acessibilidade DEVEM ser validados
- Orçamentos de performance DEVEM ser atendidos
- Funcionalidade offline DEVE ser testada
- **Usabilidade DEVE ser validada** (botões grandes, alto contraste, fluxo simplificado)
- **Impacto no problema de negócio DEVE ser documentado**

### Portões de Qualidade
- **Pré-commit**: Linting, verificação de tipos, testes unitários
- **Pré-PR**: Testes de integração, auditoria de acessibilidade, verificação de performance, validação de UX
- **Pré-merge**: Aprovação de revisão de código, verificação de conformidade com constituição
- **Pré-deploy**: Testes E2E, validação de sincronização offline, verificação de build de produção, teste de usabilidade em campo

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

### Padrões de UX
- **Botões e Controles**: Mínimo 44x44px para uso com luvas
- **Contraste**: Mínimo 4.5:1 para texto, 3:1 para elementos gráficos
- **Fluxos**: Máximo 3 passos por tarefa principal
- **Feedback**: Confirmação visual imediata (<100ms) para todas as ações
- **Erros**: Mensagens claras em português, com ação corretiva sugerida
- **Carregamento**: Skeleton screens ou spinners para operações >300ms

## Governança

### Processo de Emenda
1. Propor emenda com justificativa e análise de impacto
2. Atualizar constitution.md com bump de versão (MAJOR/MINOR/PATCH)
3. Propagar mudanças para templates afetados (plan, spec, tasks)
4. Documentar no Relatório de Impacto de Sincronização
5. Commit com mensagem: `docs: emendar constituição para vX.Y.Z (descrição)`

### Semântica de Versão
- **MAJOR**: Mudanças de princípio incompatíveis com versão anterior (ex: remover requisito de TDD)
- **MINOR**: Novos princípios ou expansões materiais (ex: adicionar princípio de UX)
- **PATCH**: Esclarecimentos, melhorias de redação, mudanças não-semânticas

### Revisão de Conformidade
- Conformidade com constituição DEVE ser verificada durante fase de planejamento
- Violações DEVEM ser justificadas na seção de Rastreamento de Complexidade do plan.md
- Violações não justificadas bloqueiam implementação
- Auditorias regulares garantem conformidade contínua

### Documento Vivo
Esta constituição evolui com o projeto. Quando princípios se provam impraticáveis ou novas necessidades emergem, emendar ao invés de ignorar. Documentar o "porquê" por trás de cada mudança para preservar conhecimento institucional.

**Versão**: 1.1.0 | **Ratificada**: 2026-04-10 | **Última Emenda**: 2026-04-11
