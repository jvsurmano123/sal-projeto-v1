# Central Máxima · Diário dos protótipos

> Dono: @jvsurmano123 · Início: 30/11/2026
> Uso: registro de cada sessão de protótipo no paper.design: o que foi desenhado, onde está, conflitos e dúvidas para o dono. As dúvidas aprovadas viram decisões D-xxx no [registro de decisões](decisoes-de-produto.md).
> Arquivo do Paper: **Central Máxima** (`https://app.paper.design/file/01M8P3HZYJBMDDT4JM5XRG7KFN`).

---

## Onda 1 · Design system (30/11/2026)

**Página do Paper:** `01 · Design system`
**Status:** **aprovado pelo dono em 30/11/2026** (D-850 a D-858). As ondas 2 a 4 estão liberadas.
**Documento gerado:** [`DESIGN.md`](../../../DESIGN.md) reescrito para a marca Máxima (v0.1).

### Pranchetas desenhadas

| Prancheta | Conteúdo | Códigos / decisões |
|---|---|---|
| 00 · Capa e decisões | **Logo original** (`src/assets/logo.svg`) no topo, princípios do sistema e a **decisão de raio** (0 px; badge 3 px; círculo em avatar, switch e voz) com o conflito do `index.css` | D-043, D-140, D-743, D-745 |
| 01 · Cores (claro × escuro) | Todos os tokens de `src/index.css` lado a lado, com valor, papel e contraste; pares marcados como **proposta** | D-400, D-402 |
| 02 · Tipografia, espaço, raio, borda, sombra, ícones | Escala tipográfica (Newsreader 48/32/24 + Inter 18/16/14/12), espaçamento de 4 px, raios, 4 tipos de borda, 3 níveis de sombra, 10 ícones lucide do domínio | — |
| 03 · Semântica de status | 8 estados (na meta, atenção, crítico, informativo, **estimado**, **offline**, **conflito**, sincronizando) nos dois temas, com contraste medido (todos ≥ 5:1) | D-043, D-140, D-206, D-733 |
| 04 · Paleta de gráficos | 5 séries acessíveis (≥ 3:1) nos dois temas; exemplos **oferta × demanda** (claro) e **real × alvo** (escuro) | D-101, D-086 |
| 05 · Densidade escritório × campo | Tabela de medidas e o mesmo item de instrução de cocho nas duas densidades | D-842, D-745 |
| 06 · Componentes · Base | Botões (primário, secundário, perigo, texto, ícone) × 5 estados; campo de texto, número com unidade, data (dia da fazenda), mês/época × padrão/foco/erro/desabilitado; chip/badge, chip de filtro; abas; skeleton; toasts; modal; gaveta | D-710, D-730, D-841 |
| 07 · Componentes · Dados | Cartão de indicador (5 variantes, inclusive estimado e sem pesagem); tabela densa com busca, filtro e exportar; **grade editável categoria × mês** (PAN) com estados de célula; nota de saúde; gráfico de chuva | D-151, D-156, D-164, D-210, D-643, D-843 |
| 08 · Componentes · Campo | Faixa de sincronização (6 estados, inclusive aviso forte); tile da grade de módulos; botão grande de campo (6 estados); botão de voz com gravação → rascunho → confirmar; captura de foto com localização e fila | T-500, T-501, T-590, D-209, D-655, D-656, D-729 |
| 09 · Componentes · Paridade (D-844) | Assistente em etapas, contador de pendências, seletor de retiro/lote, barra de progresso da rota, painel retroativo, cartão de lote com marca, painel de exportação, gráfico de rosca e gráfico cruzado | T-210, T-236, T-265, T-411, T-510, T-512, T-513, T-543 |
| 10 · Marca | Logo principal nos temas claro e escuro; selo circular e símbolo "M"; área de proteção; tamanhos mínimos; 3 usos corretos e 5 incorretos; favicon e ícones do app (PWA 192, PWA 512 maskable, Apple) com o estado atual e a proposta | D-859 |

Tokens criados no arquivo do Paper: cores do tema claro, as principais do escuro (`--dark-*`), `--status-*` (+ `-soft`), `--chart-1…5` (nova paleta), fontes, espaçamento e raio.

### Paridade com o app atual (D-844, inventário seção 11.4)

Componentes atuais lidos antes de desenhar, com as informações e ações preservadas:

| Componente atual | Arquivo | Coberto em |
|---|---|---|
| `TransferStepper` | `src/features/transfers/components/TransferStepper.tsx` | 09 · Assistente em etapas |
| `ContadorPendencias` | `src/features/pendencias/components/ContadorPendencias.tsx` | 09 · Contador de pendências (+ faixa T-501 em 08) |
| `CacheStatus` | `src/features/field/components/CacheStatus.tsx` | 08 · Faixa de sincronização (absorvido) |
| `RetiroSelector` (campo) | `src/features/field/components/RetiroSelector.tsx` | 09 · Seletor de retiro / lote |
| `LotSelector` | `src/features/field/components/LotSelector.tsx` | 09 · Seletor de retiro / lote |
| `RouteProgress` | `src/features/field/components/RouteProgress.tsx` | 09 · Barra de progresso da rota |
| `RetroactivePanel` | `src/features/field/components/RetroactivePanel.tsx` | 09 · Painel de lançamento retroativo |
| `LotCard` + `MarcaDoLote` | `src/features/herd/components/` | 09 · Cartão de lote com marca |
| `ExportPanel` | `src/features/reports/components/ExportPanel.tsx` | 09 · Painel de exportação |
| `AreaEfficiencyDonut` | `src/features/pastures/components/AreaEfficiencyDonut.tsx` | 09 · Gráfico de rosca |
| `WeedInfestationCrossChart` | `src/features/pastures/components/WeedInfestationCrossChart.tsx` | 09 · Gráfico cruzado |
| `components/ui/*` (button, input, badge, tabs, dialog, sheet, drawer, sonner, skeleton, table, calendar, switch) | `src/components/ui/` | 06 e 07 (mesmas peças, com o visual novo) |

Não coberto nesta onda (são telas, não componentes base, e ficam com as ondas seguintes): `TransferRetiroSelector` (`transfers/RetiroSelector`, entra no T-543), `BulkLotForm`, históricos e filtros de lote.

### Conflitos encontrados

1. **Raio de borda.** O `AGENTS.md` manda `rounded-none` (badge 3 px, avatar e switch circulares), mas o `src/index.css` define `--radius: 4px` e `--radius-sm…3xl` de 4 a 24 px. **Decisão desta onda:** seguir o `AGENTS.md`. A onda de implementação deve trocar `--radius` para 0 e revisar `rounded-md/lg` nos componentes shadcn. O código não foi alterado.
2. **Contraste reprovado nos tokens atuais** (WCAG 2.1 AA):
   - `--accent-foreground` claro `#ffffff` sobre o dourado `#c4943a`: **2.75:1**. Proposta: `#2b1f14` (5.8:1).
   - `--destructive-foreground` escuro `#fafaf5` sobre `#d4654f`: **3.47:1**. Proposta: `#1a1814` (4.9:1).
   - `--input` = `--border` (`#d4cec2` / `#3a3630`): **1.5:1**, reprova o 1.4.11 para borda de controle. Proposta: `#857c6d` (3.9:1) e `#7a7264` (3.7:1).
   - `--chart-5` (`#d4cec2` / `#3a3630`): 1.5:1 como série de gráfico. E `--chart-3` é o mesmo vermelho de perigo, o que confunde série com alerta. Proposta: nova paleta de 5 séries (prancheta 04).
3. **Faltam tokens de status** no `index.css` (só existem `success` e `destructive`). Proposta: `--status-{ok, warning, danger, info, estimated, offline, conflict}` + `-soft`, nos dois temas.
4. **Título de página.** O `.page-title` atual usa Inter 700; a regra da marca é Newsreader 600 nos títulos. Mudança de código para a onda de implementação.
5. **Dourado como "aguardando envio".** O `LotSelector` atual usa `accent` (dourado) para "Salvo · aguardando envio" e texto dourado sobre creme (2.6:1). No design system, aguardar envio é **offline** (neutro) e o dourado não vira cor de texto.
6. **Retroativo como "perigo".** O `RetroactivePanel` atual usa vermelho para o modo correção. Proposta: atenção (âmbar), porque não é erro; o vermelho fica para falha.
7. **Manual de marca ainda não recebido** (pendência D-400 em `decisoes-de-produto.md`). As cores e as fontes vieram de `src/index.css`. Se o manual oficial trouxer outros valores, esta onda precisa de revisão.
8. **Ferramenta:** o arquivo do Paper se chama "Central máxima" (com "m" minúsculo). É o arquivo certo; só o nome diverge do combinado.

### Dúvidas para o dono

1. **Aprova o raio 0 px** (seguindo o `AGENTS.md`) no lugar dos 4 px de hoje?
2. **Aprova as quatro correções de contraste** (`accent-foreground`, `destructive-foreground` no escuro, `--input`, nova paleta de gráficos)?
3. **Aprova os tokens de status novos**, em especial o **conflito em ameixa** (`#7a3b69`) e o **offline neutro** (cinza-terra), separados de erro?
4. **Títulos em Newsreader** em todas as telas (hoje o código usa Inter 700)? Ou só em capa, relatório e PDF?
5. **Cartão de lote:** "Excluir" vira **"Encerrar lote"** com motivo (T-213, lotes encerrados)?
6. **Modo correção (retroativo) em âmbar** em vez de vermelho?
7. **Escuro no campo:** o padrão ao sol fica o claro, com o escuro como opção do usuário. Está bom?
8. Quando chega o **manual de marca** (cores oficiais, fontes, regras de proteção)? Os logos originais já estão no repositório e no Paper (D-859); o manual confirmaria as medidas de proteção e os mínimos propostos na prancheta 10.

### Complemento · Marca (D-859, 30/11/2026)

Regra do dono: logos, favicon e ícones são **sempre os originais da Máxima**. Feito:
- Prancheta **10 · Marca** na página `01 · Design system`, com os arquivos originais:
  - `src/assets/logo.svg` (logo principal, vetor) inserido como SVG, nos temas claro e escuro (só as cores dos tokens mudam);
  - `public/SUBLOGO PNG 2.png` (selo circular) e `src/assets/logo-m.png` (símbolo "M"), enviados ao Paper a partir dos arquivos originais, apenas reduzidos (o "M" também foi recortado na margem transparente);
  - área de proteção, tamanhos mínimos, usos corretos e incorretos, favicon e ícones do app.
- Prancheta **00 · Capa e decisões**: o logo original entrou no topo, no lugar do nome em texto.
- `DESIGN.md`: nova seção **16 · Marca e logos**.

Achados sobre os arquivos de marca (para a onda de implementação):
1. **`public/favicon.svg` é o ícone padrão do Vite**, não da Máxima, e ainda está no `includeAssets` do PWA (`vite.config.ts`). Trocar.
2. O favicon do `index.html` aponta para o **logo horizontal** (`src/assets/logo.svg`), ilegível em 16 px. Proposta: símbolo "M" recortado sobre quadrado `--foreground`.
3. `pwa-192x192.png`, `pwa-512x512.png`, `apple-touch-icon.png` e `SUBLOGO PNG 2.png` são **o mesmo arquivo** (1086 × 1087 px). Gerar os tamanhos reais.
4. O 512 está declarado como **maskable**, mas o selo vai até a borda: a máscara corta o nome do anel. Usar o selo com 80% do quadro sobre `--foreground`.
5. O ícone da Apple tem fundo transparente (o iOS pinta de preto) e o `index.html` usa `pwa-192x192.png` como `apple-touch-icon`. Usar `apple-touch-icon.png` com fundo `--foreground`.
6. O "M" do selo e do símbolo é **creme sobre transparente**: em fundo claro fica com contraste baixo. Em espaço pequeno, usar sobre `--foreground` ou `--primary`. O `logo-m.png` também tem ~70% de margem transparente.
7. No logo, as letras de "AGRO" ficam sobre a barra dourada: no tema escuro (creme sobre dourado), o contraste cai. É o desenho original; só registro.

### O que não foi feito
- Nenhum código, migration ou outro documento foi alterado (só `DESIGN.md` e este diário).
- Menu lateral, barra inferior, tooltip, lista de cartões, componentes de domínio (composição do lote, linha do tempo, diferença entre versões…), documento versionado, mapa e layout de PDF ficam para as ondas das cascas e das telas, que vão usar esta base.
