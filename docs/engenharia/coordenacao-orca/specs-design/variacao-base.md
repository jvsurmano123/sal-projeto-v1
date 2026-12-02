# Variação de design system · Central Máxima

Escreva tudo em **português do Brasil**. Você é um **designer de produto sênior**, desenhando um software B2B **profissional** no Paper.

## Contexto do produto
A Central Máxima é o sistema dos consultores da **Máxima Agronegócios** (consultoria pecuária e venda de nutrição). O consultor acompanha 15 a 20 clientes (fazendas de 2 a 10 mil cabeças) e passa o dia no sistema: carteira, página do cliente, lotes, nutrição (g/cab/dia), pastagem (UA/ha), planos, alertas e agenda. No campo, os funcionários da fazenda lançam pelo celular (distribuição de sal no cocho, nascimentos, mortes, pesagens), muitas vezes sem sinal.

## O que o dono rejeitou (NÃO repetir)
O dono rejeitou duas rodadas por parecerem "IA slop", "site/revista, não sistema", "cores e fontes antigas/artesanais", "pouca informação e função" e "genérico". Proibido:
- números gigantes decorativos, títulos de revista, layouts de landing page;
- fundo creme com marrom e serifa como identidade;
- caixas com borda escura em tudo (aspecto de wireframe);
- ilustração, gradiente ou ornamento sem função;
- dados genéricos ou "lorem ipsum".

## Barra mínima de qualidade
No arquivo do Paper "Central máxima" (só para consulta), página **"00 · Direção de arte"**, a prancheta **"Direção D · Sistema profissional · Página do cliente"** é o **mínimo aceitável** de qualidade, densidade e conteúdo. Use `get_screenshot` e `get_jsx` nela para entender o conteúdo e a estrutura. A sua variação precisa ter **a mesma informação e as mesmas funções**, mas com **a identidade visual da sua referência**, e precisa **superar** a Direção D em acabamento.

## Sua referência
Um design system real foi extraído com o dembrandt e está no arquivo indicado na sua tarefa. **Estude-o** (cores e papéis, tipografia, escala, espaçamento, raios, bordas, sombras, botões, inputs, badges) e **traduza** para a Central:
- mantenha a **linguagem** da referência (densidade, contraste, tipografia, raios, tratamento de superfícies, como usa a cor);
- a **identidade Máxima** entra pelo **logo original** (clone o nó "Logo" de qualquer prancheta da página 00; no fundo escuro, use a versão de texto claro, como a Direção B ou C fazem) e pelo **verde da marca como cor de ação/positivo**, harmonizado com a paleta da referência (ajuste o tom se for preciso, mantendo-o reconhecível como verde Máxima e com contraste AA);
- se a fonte da referência for proprietária e não estiver disponível no Paper, use a alternativa mais próxima disponível (confira com `get_font_family_info`) e diga qual usou.

## Entregáveis no Paper
No arquivo **"Variacoes design system"**, crie a página **"V<n> · <nome da variação>"** (o nome está na sua tarefa). Nela, 3 pranchetas:
1. **"Design system"** (1440 de largura, altura livre): paleta com tokens e papéis (claro; e escuro se a referência for escura), escala tipográfica, espaçamento, raios, sombras/elevação, e os componentes em uso real: botões (primário, secundário, fantasma, perigo; estados), input e select, badges de status (ok, atenção, crítico, estimado, offline, conflito), abas, item de menu lateral, linha de tabela, cartão de indicador com mini gráfico, toast. Compacto e organizado, com cara de design system de verdade, não de pôster.
2. **"Página do cliente · PC"** (1440 × altura livre): a mesma tela da Direção D (menu lateral com busca e clientes fixados, topo com caminho e ações, cabeçalho do cliente com saúde e seletor de fazenda, abas, 4 indicadores com mini gráfico, tabela de lotes com filtros e situação, "Pede atenção" com ações, próximos 7 dias, planejamento alimentar).
3. **"Campo · Distribuição · celular"** (390 × 844, barra de status do guia `mobile-status-bar`): a tela do funcionário com a lista de cochos do retiro, o suplemento e a **quantidade em sacos** de cada cocho, a faixa de sincronização (ex.: "3 lançamentos aguardando sinal"), o botão de voz e o progresso da rota do dia. Precisa funcionar ao sol: contraste alto e alvos ≥ 44 px.

## Regras do Paper
- Chame `get_guide({topic:"paper-mcp-instructions"})` primeiro e siga o guia, inclusive os **Review Checkpoints**: `get_screenshot` após cada seção, crítica de designer sênior e correção antes de seguir.
- Escreva em partes pequenas (um grupo visual por chamada). Use `duplicate_nodes` para repetir linhas.
- Linhas repetidas com colunas de largura fixa (`flexShrink:0`), nada desalinhado, nada vazando, nenhum texto quebrando onde não deve.
- Trabalhe **só na sua página**. Outros 4 agentes estão desenhando ao mesmo tempo nas páginas deles. Ao terminar, chame `finish_working_on_nodes` **só com os seus nós**.
- Não faça nenhuma operação git nem altere arquivos do repositório.

## Evidência no `worker_done`
Nome da página, as 3 pranchetas, a fonte usada (e a substituta, se houver), as 5 a 8 decisões de linguagem tiradas da referência (ex.: "raio 6 px em tudo", "bordas 1 px em cinza 8%", "cor só em estados") e uma autocrítica honesta: o que ficou melhor que a Direção D e o que ainda está fraco.
