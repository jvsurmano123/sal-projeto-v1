# Plan: Corrigir CSS quebrado na Gestão de Lotes (Tema Claro)

Corrigir a exibição da tela "Gestão de Lotes" no tema claro. Atualmente, os cards e elementos da tela usam cores escuras fixas (como `#13110e`), enquanto o cabeçalho e os botões transparentes com texto claro ficam invisíveis no fundo claro do tema. Faremos com que toda a página e seus componentes utilizem classes semânticas do tema do Tailwind, adaptando-se perfeitamente aos modos claro e escuro.

## Proposta de Alterações

### 1. Componente: [DatePicker.tsx](file:///Users/jvsurmano/dyad-apps/sal-distribuicao/src/components/ui/date-picker.tsx)
- Mapear cores fixas para classes do tema:
  - De `border-[#ffffff29]` para `border-border`
  - De `text-[#fafafa]` para `text-foreground`
  - De `hover:bg-[#1c1a16] hover:text-[#fafafa]` para `hover:bg-accent hover:text-accent-foreground`
  - De `text-[#9a9994]` para `text-muted-foreground`
  - De `bg-[#13110e] border-[#ffffff29]` no Popover para `bg-popover border-border`

### 2. Componente: [HerdPage.tsx](file:///Users/jvsurmano/dyad-apps/sal-distribuicao/src/features/herd/components/HerdPage.tsx)
- Corrigir o botão "MASSA":
  - De `border-[#ffffff29] text-[#fafafa] bg-transparent hover:bg-[#1c1a16] hover:text-[#fafafa]` para `border-border text-foreground bg-transparent hover:bg-accent hover:text-accent-foreground`
- Corrigir o container principal do grid de lotes:
  - De `bg-[#13110e] border-[#ffffff29]` para `bg-card border-border`
  - De `border-b border-[#ffffff29]` para `border-b border-border`
  - De `text-[#c8c7c2]` para `text-card-foreground` (ou similar)
  - De `text-[#9a9994]` para `text-muted-foreground`

### 3. Componente: [LotFilters.tsx](file:///Users/jvsurmano/dyad-apps/sal-distribuicao/src/features/herd/components/LotFilters.tsx)
- Corrigir o botão "FILTRAR":
  - De `border-[#ffffff29] text-[#fafafa] bg-transparent hover:bg-[#1c1a16] hover:text-[#fafafa]` para `border-border text-foreground bg-transparent hover:bg-accent hover:text-accent-foreground`
  - De `border-[#c9e265] text-[#c9e265]` para `border-signal text-signal`
- Corrigir o dropdown de Retiro:
  - De `border-[#ffffff29] text-[#fafafa]` no SelectTrigger para `border-border text-foreground`
  - De `bg-[#13110e] border-[#ffffff29]` no SelectContent para `bg-popover border-border`
  - De `text-[#fafafa] focus:bg-[#1c1a16] focus:text-[#c9e265]` no SelectItem para `text-popover-foreground focus:bg-accent focus:text-accent-foreground`

### 4. Componente: [StatCards.tsx](file:///Users/jvsurmano/dyad-apps/sal-distribuicao/src/features/herd/components/StatCards.tsx)
- Tornar os cards adaptáveis ao tema (assim como no Dashboard):
  - Mudar `bg-[#13110e] border-[#ffffff29]` do Card para `bg-card border-border`
  - Mudar `text-[#fafafa]` para `text-foreground`
  - Mudar `text-[#9a9994]` para `text-muted-foreground`
  - Mudar `text-[#c8c7c2]` para `text-card-foreground` (ou `text-foreground`)

### 5. Componente: [LotCard.tsx](file:///Users/jvsurmano/dyad-apps/sal-distribuicao/src/features/herd/components/LotCard.tsx)
- Deixar os cards dos lotes dinâmicos:
  - De `bg-[#13110e] border-[#ffffff29]` no Card para `bg-card border-border`
  - De `text-[#fafafa]` e classes de cor fixas para classes de texto semânticas (`text-foreground`, `text-muted-foreground`)
  - Ajustar o modal de confirmação de exclusão (`AlertDialogContent` e `AlertDialogCancel`): usar `bg-background border-border text-foreground` em vez de cores fixas.

### 6. Componentes: [LotForm.tsx](file:///Users/jvsurmano/dyad-apps/sal-distribuicao/src/features/herd/components/LotForm.tsx) e [BulkLotForm.tsx](file:///Users/jvsurmano/dyad-apps/sal-distribuicao/src/features/herd/components/BulkLotForm.tsx)
- Corrigir os modais para usar as cores de tema do Dialog (usar `bg-background border-border text-foreground` e `bg-popover` para seletores de retiro/pastos dentro deles).

## Plano de Verificação

### Verificação Manual
- Entrar na tela "Gestão de Lotes" nos dois modos de tema (claro e escuro) e validar a visibilidade, contraste e estética de todos os botões, filtros, inputs de data, cards e modais.
