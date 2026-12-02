# Onda 1 · Design system da Central Máxima no paper.design

Responda e escreva tudo em **português do Brasil**.

## Contexto
A Central Máxima é a evolução do app de sal para uma central dos consultores da Máxima Agronegócios. A descoberta de produto foi concluída. Leia **antes de desenhar**:
- `docs/produto/central-maxima/inventario-de-telas.md`: seções 0, 7, 8 e 9 (regras de design, componentes, design system)
- `docs/produto/central-maxima/decisoes-de-produto.md`: D-043, D-140, D-400 a D-403, D-729, D-743 a D-745, D-840 a D-843
- `GLOSSARY.md` (vocabulário obrigatório: Distribuição × Entrega etc.)
- `AGENTS.md` (regras de estilo: só tokens semânticos, sem cor fixa)
- `src/index.css` (**os estilos atuais do projeto são a base do design system**)

Você é a **onda 1 de 4**. As próximas ondas (cascas, campo, consultor, cliente, gestor) vão usar o que você produzir, e o dono vai **aprovar este design system antes** de elas começarem.

## Passo 0 · Paper (obrigatório antes de tudo)
1. Use o MCP do paper.design. Chame primeiro `get_guide` como as instruções do servidor mandam e siga o guia.
2. Confirme que o arquivo aberto no Paper se chama **"Central Máxima"**. Se não estiver aberto, ou se o MCP do Paper não estiver disponível, **pare e pergunte ao coordenador** (`ask`). Não desenhe em outro arquivo.

## Tarefa
### A. No Paper, página "01 · Design system"
Com base nos tokens de `src/index.css` (claro e escuro), que já são a paleta Máxima (verde-oliva `--primary`/`--signal`, marrom `--foreground`, dourado `--accent`, creme `--background`; fontes Newsreader para títulos e Inter para o resto):
1. **Fundamentos**: cores com nome do token e valor, nos temas claro e escuro, lado a lado; tipografia (escala com os tamanhos usados); espaçamento; raios; bordas; sombras; ícones (o projeto usa `lucide-react`).
2. **Semântica de status**: semáforo verde/amarelo/vermelho, informativo, **estimado**, **offline**, **conflito**, sincronizando. Todos com contraste AA nos dois temas.
3. **Paleta de gráficos** acessível nos dois temas (séries, oferta × demanda, real × alvo).
4. **Densidade**: o mesmo componente em densidade "escritório" (PC) e "campo" (alvos ≥ 44 px, legível ao sol).
5. **Componentes base** da seção 7 do inventário, com estados (padrão, hover, foco, desabilitado, carregando, erro):
   - grupo **Base**: botões (incluindo o botão grande de campo), campos, número com unidade, seletor de data (dia da fazenda), seletor de mês, chip/badge, abas, modal, gaveta, toast, skeleton;
   - grupo **Dados**: tabela densa, cartão de indicador (valor, unidade, variação, semáforo, "estimado"), nota de saúde, **grade editável categoria × mês** (base do PAN), um gráfico de exemplo;
   - grupo **Campo**: faixa de sincronização, botão de voz com gravação, captura de foto, tile da grade de módulos.
6. Use **dados realistas de pecuária** (lotes, g/cab/dia, UA/ha, sacos), nunca "lorem ipsum".

**Raio de borda:** há um conflito no repositório. O `AGENTS.md` manda `rounded-none` como padrão (badges 3 px, avatares e switches circulares), mas o `src/index.css` tem `--radius: 4px`. **Siga o `AGENTS.md`**, mostre a decisão na página e registre o conflito no diário.

### B. No repositório (branch desta worktree)
1. **Reescreva o `DESIGN.md`** para a marca **Máxima Agronegócios**, em pt-BR, mantendo a mesma estrutura de seções do atual (tema, cores, tipografia, componentes, layout, profundidade, faça/não faça, responsivo, acessibilidade, movimento, ícones, formulários, carregamento/vazio, modo escuro, guia para agentes). **Nenhuma** referência à Datashake. Os valores vêm de `src/index.css` e do que você desenhou. Inclua a seção de **campo × escritório** e a **semântica de status**.
2. Crie `docs/produto/central-maxima/prototipos.md` (diário dos protótipos) com: página do Paper, lista do que foi desenhado (componente, variantes, códigos T-xxx quando houver), conflitos encontrados e dúvidas para o dono.
3. **Não altere** código (`src/`, inclusive o `index.css`), migrations nem outros documentos.
4. Faça commit em português (Conventional Commits; o autor já está configurado no repositório) e **push desta branch**. Não abra PR: o coordenador abre.

## Evidência para o `worker_done`
- Nomes das páginas e frames criados no Paper e o que cada um contém.
- Hash do commit e o nome da branch enviada.
- Conflitos e dúvidas (também no diário).
- Qualquer coisa que não deu para fazer, com o motivo.
