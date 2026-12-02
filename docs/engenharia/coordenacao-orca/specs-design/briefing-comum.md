# Briefing comum · ondas de protótipo da Central Máxima

Responda e escreva tudo em **português do Brasil**.

## Leia antes de desenhar
1. `docs/produto/central-maxima/inventario-de-telas.md`: seções 0 (regras), 1 (navegação), 7 (componentes), **11 (paridade com o app atual)** e as telas do seu grupo.
2. `docs/produto/central-maxima/decisoes-de-produto.md`: as decisões citadas nas suas telas e a **seção 33** (design system aprovado: D-850 a D-858).
3. `DESIGN.md` (design system Máxima aprovado) e `GLOSSARY.md` (vocabulário obrigatório: Distribuição = cocho, Entrega = produto de consultoria).
4. `docs/produto/central-maxima/prototipos.md`: o diário da onda 1 (o que já existe no Paper).

## Regras do Paper
- Use o MCP do paper.design. Chame primeiro `get_guide`, como as instruções do servidor mandam.
- O arquivo é **"Central máxima"** (já aberto). Se não estiver aberto ou o MCP não estiver disponível, **pare e pergunte ao coordenador** (`ask`).
- **Trabalhe só na(s) página(s) da sua onda**. Não edite a página `01 · Design system` nem as páginas de outras ondas: outros agentes podem estar desenhando ao mesmo tempo.
- **Reutilize** os componentes e tokens da página `01 · Design system`. Se precisar de um componente novo, desenhe-o na sua página, numa prancheta "Componentes novos", e registre no seu diário.

## Marca: use SEMPRE os originais da Máxima (regra do dono, D-859)
| Arquivo (nesta worktree) | O que é | Onde usar |
|---|---|---|
| `src/assets/logo.svg` (mesmo desenho de `src/components/Logo.tsx`) | **Logo principal horizontal** "MÁXIMA AGRONEGÓCIOS", vetor; cores por token (`--foreground`, `--accent`, `--signal`), funciona nos temas claro e escuro | Menu lateral, cabeçalhos, login, capas, PDFs |
| `public/SUBLOGO PNG 2.png` (igual a `public/pwa-192x192.png` e `pwa-512x512.png`) | **Selo circular** (anel marrom com o nome, "M" creme e folha verde) | Ícone do app, tela de carregamento, menu recolhido, avatar da organização, PDFs |
| `src/assets/logo-m.png` | **Símbolo "M" com folha**, fundo transparente, 2000 px | Favicon, espaços pequenos, marca d'água discreta |

- **Nunca** redesenhe, recolora fora dos tokens, distorça ou substitua o logo por texto. Insira o arquivo original (SVG inline para o `logo.svg`; PNG para os outros).
- **Não use** `public/favicon.svg`: é o ícone roxo padrão do Vite, não é da Máxima.

## Navegação já decidida (use sem perguntar)
- Página `02 · Cascas e navegação` no Paper: menus, barras e cabeçalhos **prontos**. Use-os como moldura das suas telas, sem redesenhá-los.
- D-860 a D-867 (seção 34 do registro): grupo "Operação" no menu do dono; "As duas juntas" (consolidado) só para olhar; botão "Como fazer" no campo; busca do dono restrita à fazenda; Confinamento e Compras e vendas dentro de Rebanho; barra inferior do dono; IA no cabeçalho do celular; seletor de regiões da diretoria.

## Regras de conteúdo
- **Paridade (D-844), obrigatório:** tudo o que está ativo hoje precisa aparecer. Para cada tela sua que substitui uma tela atual (seção 11.1), leia o componente atual em `src/features/**/components` e preserve **todas** as informações e ações. O visual pode mudar; a funcionalidade não.
- Desenhe **PC e celular** (os editores pesados também no celular, D-843) e os **estados**: carregando, vazio, offline, erro e sem permissão (inventário, seção 0).
- **Dados realistas**: fazenda de 2 a 10 mil cabeças, nomes de pastos e lotes plausíveis, g/cab/dia, UA/ha, sacos. Nunca "lorem ipsum". Nenhum dado real de cliente.
- Nomeie cada prancheta com o código da tela (ex.: `T-510 · Distribuição · lista de cochos · celular`).
- Respeite o **perfil**: o que cada papel vê (R$, notas privadas, matriz D-058).

## Regras de repositório
- **Não faça commit, push nem qualquer operação git**: outros agentes compartilham esta worktree, e o coordenador faz os commits.
- **Não altere** código, `DESIGN.md`, o inventário nem o registro de decisões.
- Escreva **só o seu diário**, no arquivo indicado na sua tarefa. Ele deve ter: página do Paper; tabela "prancheta → código T-xxx → decisões"; tabela de paridade "tela/componente atual → onde foi coberto"; componentes novos; conflitos; dúvidas para o dono.

## Dúvidas
Escreva as dúvidas no diário em **linguagem simples**: descreva a situação concreta e as opções, sem códigos nem jargão de design. O dono não é desenvolvedor.
Se uma decisão de produto faltar e travar o desenho, faça uma escolha razoável, marque a prancheta com "⚠ a confirmar" e liste no diário. Pergunte ao coordenador (`ask`) só quando não houver como seguir.

## Evidência no `worker_done`
Páginas e pranchetas criadas (com os códigos T-xxx), o caminho do seu diário, as telas que ficaram de fora e o motivo, e as dúvidas para o dono.
