# Plan: Corrigir CSS quebrado no card de Confiabilidade Máxima

Corrigir a cor do texto do card "Confiabilidade Máxima" que fica ilegível no tema claro devido ao fundo escuro fixo (`bg-[#080706]`) do card e ao uso de classes de cor baseadas no tema atual (`text-foreground`).

## Proposta de Alterações

### Componente: [OperationalInsights.tsx](file:///Users/jvsurmano/dyad-apps/sal-distribuicao/src/features/dashboard/components/OperationalInsights.tsx)

- Alterar as classes de texto de:
  - Título: de `text-foreground` para `text-[#fafafa]` (token de texto principal claro do DESIGN.md).
  - Descrição: de `text-muted-foreground` para `text-[#9a9994]` (token de texto muted claro do DESIGN.md).

Isso garante legibilidade e contraste corretos sobre o fundo escuro fixo em ambos os temas (claro e escuro).

## Plano de Verificação

### Verificação Manual
- Validar se o texto do card de Confiabilidade Máxima fica visível e perfeitamente legível tanto no tema claro quanto no tema escuro.
