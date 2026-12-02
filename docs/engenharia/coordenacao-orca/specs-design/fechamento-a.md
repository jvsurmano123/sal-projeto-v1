# Fechamento A · pendências das páginas 05, 03 e 04
Leia primeiro e siga `.orca-specs/briefing-comum.md` (nesta worktree). Design system ORIGINAL: página "01 · Design system" do arquivo "Central máxima", com as cascas da página 02. **Não use** a página "00 · Direção de arte" nem o arquivo "Variacoes design system". Siga os Review Checkpoints do guia do Paper.

Antes de desenhar, abra cada página citada no Paper (`get_basic_info` com o pageId, `get_screenshot`) para ver o que já existe e copiar o estilo exato. **Não refaça o que está pronto.**

1. **Página 05 · Cliente · Visão, Rebanho e Nutrição** (diário `docs/produto/central-maxima/prototipos/onda-3-cliente.md`): complete o conteúdo dos celulares **T-211, T-212, T-220 e T-221** (as molduras já existem) e crie a prancheta de **estados** (carregando, vazio, offline, erro, sem permissão).
2. **Página 03 · Campo** (diário `onda-3-campo.md`): complete os **4 estados que faltam** na prancheta "Estados do campo" (o texto está no diário) e mova essa prancheta para x 1320, y 6600.
3. **Página 04 · Consultor**: só libere os indicadores de trabalho que ficaram acesos (`finish_working_on_nodes` com os nós das pranchetas da página 04).
4. Atualize os 2 diários (05 e 03), marcando o que foi concluído. Sem git. No fim, chame `finish_working_on_nodes` só com os seus nós e encerre com `worker_done`.
