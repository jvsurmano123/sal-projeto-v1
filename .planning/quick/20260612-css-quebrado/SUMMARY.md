---
status: complete
---

# Summary: Corrigir CSS quebrado no card de Confiabilidade Máxima

Substituídas as classes de cor do texto no card de Confiabilidade Máxima para que usem cores de texto fixas e legíveis no fundo escuro, independente do tema ativo (claro ou escuro).

## Ações Realizadas
- Alterado `text-foreground` para `text-[#fafafa]` (título do card) no componente [OperationalInsights.tsx](file:///Users/jvsurmano/dyad-apps/sal-distribuicao/src/features/dashboard/components/OperationalInsights.tsx).
- Alterado `text-muted-foreground` para `text-[#9a9994]` (descrição do card) no componente [OperationalInsights.tsx](file:///Users/jvsurmano/dyad-apps/sal-distribuicao/src/features/dashboard/components/OperationalInsights.tsx).
- Verificado se o build do projeto continua passando normalmente.
