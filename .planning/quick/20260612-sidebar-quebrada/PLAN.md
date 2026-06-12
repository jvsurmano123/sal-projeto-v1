# Plan: Corrigir Barra Lateral (Sidebar) Sumindo e Layout Torto

Corrigir dois problemas graves relatados pelo usuário:
1. **Sidebar sumindo nas outras páginas**: O layout da barra lateral (`AppLayout`) só estava envolvendo a rota raiz (`/`). Ao navegar para qualquer outra página privada, a barra lateral sumia e o layout da página quebrava.
2. **Sidebar torta no modo colapsado (Collapsed)**: Vários elementos da barra lateral transbordavam a largura útil de 3rem (`48px`) quando colapsada (como o logotipo largo, o seletor Switch de modo escuro, o padding excessivo no footer e o tamanho do avatar).

## Proposta de Alterações

### 1. Tornar o Layout Geral (Sidebar) Compartilhado por Todas as Páginas Privadas
- **[AppLayout.tsx](file:///Users/jvsurmano/dyad-apps/sal-distribuicao/src/features/layout/components/AppLayout.tsx)**:
  - Adicionar suporte à renderização via `<Outlet />` (de `react-router-dom`) quando `children` não for fornecido.
  - Injetar o **Offline Banner** e o **PWAUpdateToast** diretamente dentro do `AppLayout`, recebendo a prop `isOffline?: boolean`.
- **[App.tsx](file:///Users/jvsurmano/dyad-apps/sal-distribuicao/src/App.tsx)**:
  - Agrupar todas as rotas privadas sob uma única rota layout `<Route element={<AppLayout profile={profile} isOffline={isGlobalOffline} />}>`.
  - Remover a lógica repetitiva e wrappers de `AppLayout` individuais das rotas filhas.

### 2. Corrigir o Cabeçalho do Menu Colapsado
- **[SidebarHeader.tsx](file:///Users/jvsurmano/dyad-apps/sal-distribuicao/src/features/layout/components/SidebarHeader.tsx)**:
  - Se `isCollapsed` for `true`, em vez do logotipo largo `<Logo />` que transborda a barra lateral, renderizar um símbolo compacto representativo (ex: a letra "M" estilizada com fundo escuro e cor da marca).

### 3. Corrigir o Seletor de Tema (Modo Escuro) Colapsado
- **[SidebarThemeToggle.tsx](file:///Users/jvsurmano/dyad-apps/sal-distribuicao/src/features/layout/components/SidebarThemeToggle.tsx)**:
  - Se `isCollapsed` for `true`, ocultar o `Label` e o `Switch` e renderizar apenas um ícone clicável de `Sun`/`Moon` para alternar o tema sem quebrar o layout.

### 4. Corrigir o Rodapé do Menu Colapsado
- **[SidebarFooter.tsx](file:///Users/jvsurmano/dyad-apps/sal-distribuicao/src/features/layout/components/SidebarFooter.tsx)**:
  - Quando `isCollapsed` for `true`, reduzir o padding da div de `p-4` para `p-2` e o tamanho do Avatar de `h-9 w-9` para `h-8 w-8`. Isso evita que os elementos vazem para fora da largura útil de `48px`.

### 5. Ajustar o SyncStatus Colapsado
- **[SyncStatus.tsx](file:///Users/jvsurmano/dyad-apps/sal-distribuicao/src/components/SyncStatus.tsx)**:
  - Quando `isCollapsed` for `true`, reduzir o padding do container de `p-3` para `p-1.5` para evitar transbordo.

## Plano de Verificação

### Verificação Manual
- Navegar por todas as páginas (Dashboard, Pastos, Rebanho, etc.) e verificar se a barra lateral é exibida corretamente em todas elas.
- Colapsar e expandir a barra lateral e verificar se nenhum elemento fica desalinhado, cortado ou fora da margem da barra lateral.
