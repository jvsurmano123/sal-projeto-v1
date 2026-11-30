# Onda 4A · Página do cliente: Pastagem (30/11/2026)

> Diário da onda 4A dos protótipos da Central Máxima.
> Arquivo do Paper: **Central máxima** (`https://app.paper.design/file/01M8P3HZYJBMDDT4JM5XRG7KFN`).
> **Página do Paper:** `06 · Cliente · Pastagem` (`p-8-0`).
> Design system: o **original** (página `01 · Design system`), com as molduras da página `02 · Cascas e navegação` (copiadas das bases da página 05). Não foram usadas a página `00 · Direção de arte` nem o arquivo "Variacoes design system".
> **Status: pronto para revisão do dono.**

---

## 1. Pranchetas

Ordem na página: cada tela tem o PC e, ao lado, o celular. Linha de cima = telas; linha de baixo = molduras-base.

| Prancheta (nome no Paper) | Código | Decisões |
|---|---|---|
| T-230 · Mapa e pastos · PC · consultor | T-230 | D-203, D-204, D-205, D-043, D-140 |
| T-230 · Mapa e pastos · celular · consultor | T-230 | D-205, D-840 |
| T-231 · Pasto · detalhe · PC · consultor | T-231 | D-204, D-605, D-097, D-854 |
| T-231 · Pasto · detalhe · celular · consultor | T-231 | D-605, D-843 |
| T-232 · Carga suporte · fechamento por época · PC | T-232 | D-097, D-099, D-310, D-724 (T-290) |
| T-232 · Carga suporte · celular · consultor | T-232 | D-099, D-310, D-655 (voz) |
| T-233 · Tratos culturais · plano · PC | T-233 | D-327, D-328, D-724 |
| T-233 · Tratos culturais · celular | T-233 | D-327, D-328 |
| T-234 · Planejamento alimentar · PC · consultor | T-234 | D-100 a D-106, D-349 a D-352, D-724 |
| T-234 · Planejamento alimentar · celular | T-234 | D-106, D-843 (meses em lista vertical) |
| T-235 · Áreas integradas (ILP) e chuva · PC | T-235 | D-104, D-096, D-829 |
| T-235 · ILP e chuva · celular | T-235 | D-096, D-104 |
| T-236 · Análise de pastagens · PC (paridade) | T-236 | D-844 (paridade), D-098 |
| T-236 · Análise de pastagens · celular | T-236 | D-844 |
| Estados e diálogos · aba Pastagem (T-230 a T-236) | T-230 a T-236 | Inventário seção 0, D-058, D-352, D-205 |
| Base · moldura PC · aba Pastagem | — | D-841 (aba Pastagem ativa + subnavegação) |
| Base · moldura celular · aba Pastagem | — | D-840, D-841 |

### O que cada tela mostra
- **Subnavegação da aba Pastagem** (todas as telas): Mapa e pastos · Carga suporte · Tratos culturais · Planejamento alimentar · Áreas integradas e chuva · Análise de pastagens. No celular, a faixa rola na horizontal com a ativa à vista.
- **T-230 Mapa**: pastos pintados por indicador ("Pintar por": lotação × suporte, condição, invasoras, descanso, lote/categoria). Cada pasto tem nome e valor escrito (cor + ícone + palavra: ✕ superlotado, ▲ atenção, ≈ estimado, vedado). Legenda com contagem. Camada **offline** (selo "Mapa offline baixado · 28/11 · 46 MB" e botão "Baixar mapa offline"). Painel do pasto selecionado sincronizado com a lista. Lista com seleção em massa e exclusão.
- **T-231 Pasto · detalhe**: lotação × suporte (com a fórmula do suporte), área **oficial × calculada do polígono** (D-204, com "usar a calculada"), ocupação e descanso, cadastro completo (todos os campos atuais), lote no pasto (trocar ou criar), cochos, linha do tempo do pasto (avaliações, entrada de lote, tratos, vedação), ações Vedar, Nova avaliação, Salvar e Excluir.
- **T-232 Carga suporte**: alternância **Vivo · mensal** × **Fechamento por época** (D-310); barra do documento versionado (Rascunho, baseado na v1, quem está editando, Salvar rascunho, Publicar v2); lotação da fazenda ÷ suporte com "≈" quando há lote sem pesagem; status por pasto (sublotado / ok / atenção / superlotado); **recomendação de manejo escrita pelo consultor** por pasto e geral (sem sugestão automática, D-099); gráfico do vivo dos últimos 12 meses.
- **T-233 Tratos culturais**: operações (produto, dose/ha, mês, pastos) com **planejado × executado** em área e quantidade; uma operação aberta mostra a execução por pasto (data no dia da fazenda, área feita, quantidade, quem lançou), inclusive parcial e uma área acima do pasto marcada "conferir".
- **T-234 Planejamento alimentar**: alternância "Balanço vivo · só consultor" × "Versão entregue v2" (D-352); premissas (tabela de forragem, aproveitamento da fazenda, ILP, projeção de rebanho, Plano Tático); gráfico oferta (pasto + ILP) × demanda em t MS com a faixa de déficit; tabela mês a mês; **déficit com equivalente informativo em silagem e hectares** (D-106, "não entra na projeção de insumos"); aviso "o balanço vivo mudou depois da entrega" com "Revisar para a época · v3" (D-349).
- **T-235 ILP e chuva**: áreas integradas com ha, tipo, meses de pastejo × meses de lavoura (pasto indisponível) e produção kg MS/ha (somam a oferta de ILP do T-234); chuva por pluviômetro (Sede, Barreiro, Mata "sem leitura há 12 dias") × média histórica × ano anterior, com o aviso "só registro e comparativo" (D-096).
- **T-236 Análise de pastagens**: tudo da página atual de analytics, reorganizado em 4 linhas (área, gramíneas, invasoras, estrutura), com as listas ao clicar.
- **Estados**: carregando, vazio (importar KML ou cadastrar), busca sem resultado, offline (o que funciona e o que não), erro (polígono com defeito), sem permissão e "dono vê só o entregue"; diálogos Excluir pasto, Excluir selecionados e Criar novo lote.

## 2. Paridade (D-844): componente atual → onde foi coberto

| Componente atual | O que tem hoje | Onde foi coberto |
|---|---|---|
| `PasturesPage` | Título "Mapa e pastagens", selo de idade dos dados, filtros, mapa + lista, editar pasto, excluir em massa (diálogo), criar lote associado, criar/remover cocho, aviso "sem dados do campo", skeleton, mapa só no PC | T-230 PC (título, "Dados de hoje, 07:12", filtros, mapa + lista, seleção e exclusão); T-231 (edição); Estados (skeleton, offline, diálogos). **Mudança:** o celular agora tem mapa (D-205) |
| `PastureFilters` | Retiro (Todos os retiros), busca "pasto, retiro ou lote", limpar busca | T-230 PC e celular; Estados (busca sem resultado + Limpar busca) |
| `PastureList` | Selecionar todos, Pasto, Retiro, AEE %, Capim, Cabeças, Cap. UA, Cochos; vazio com links de importação/cadastro; busca sem resultado | T-230 PC (mesmas colunas + Área ha, lote e situação); celular em cartões; Estados (vazio e sem resultado) |
| `PastureMap` | Polígonos, seleção, zoom, título, selo "interativo", detalhes do pasto clicado | T-230 (mapa com zoom, camada Satélite, painel do pasto selecionado) |
| `PastureDetail` | Nome, retiro, capacidade UA, área total, AEE, espécie de capim (lista agrupada), perfil de crescimento, área de cocho m², tipo de aguada, nível de infestação 1–5, perfil de invasoras, tipo de cerca, lote associado (trocar/criar com nome, cabeças, categoria, sexo, peso, suplemento), aviso do lote físico, cochos (nome, sacos, remover, adicionar), salvar, excluir com diálogo, cancelar | T-231 PC (todos os campos e ações) e celular (seções); Estados (Criar novo lote, Excluir pasto) |
| `PastureAnalyticsPage` | Cartões Pastos, Área total, AEE média, Cabeças; espécies de capim, área por retiro, perfil de crescimento, distribuição de AEE, nível de infestação 0–5, perfil de invasoras, tipo de aguada, tipo de cerca; vazio | T-236 PC e celular (todos os gráficos); vazio em Estados |
| `AreaEfficiencyDonut` | % efetiva/total, Boa/Média/Baixa, legenda efetiva e total em ha | T-236 (rosca com cor do semáforo, palavra e faixas escritas) |
| `BotanicalInsights` | Espécies de gramínea e perfil de invasoras com clique que abre a lista de pastos (retiro · ha) e "Fechar" | T-236 (barras clicáveis + lista aberta de exemplo) |
| `WeedInfestationCrossChart` | Nível médio 0–5 por perfil, nº de pastos, clique abre lista com nível e Alta/Média/Baixa | T-236 (valor escrito ao lado + lista aberta com cor, ícone e palavra) |
| `StructuralInsights` | Fontes de água e condição de cercas com clique para lista | T-236 linha 4 (fontes de água, tipo de cerca, condição de cercas) |
| `PastureEvaluationEntryForm` | Avaliação de pasto | Atalho "Nova avaliação" no T-231; o formulário é do campo (T-550, outra onda) |
| `PastureCadastroPage`, `PastureRetirosPage`, `PastureImportacaoPage` | Cadastro, retiros, importação KML | Atalhos "Novo pasto" e "Importar KML/KMZ" no T-230; as telas são T-280 e T-283 (aba Cadastro, outra onda) |

## 3. Componentes novos
Desenhados dentro das telas (não há prancheta separada; nomes de camada no Paper):
1. **Subnavegação da aba** (chips de 32 px no PC e 44 px no celular, ativa = `foreground`).
2. **Mapa de pastos pintado por indicador** com rótulos escritos, legenda com contagem, selo de mapa offline e painel do pasto selecionado.
3. **Barra de progresso planejado × executado** (T-233).
4. **Faixa de meses pastejo × lavoura** (T-235).
5. **Gráfico oferta × demanda com faixa de déficit** (T-234), seguindo o par padrão do DESIGN.md 2.2.
6. **Alternância Vivo × Fechamento / Vivo × Entregue** (T-232, T-234).
A barra do documento versionado (T-290) foi aplicada nos três estados: rascunho (T-232), publicado (T-233) e entregue (T-234).

## 4. Conflitos e escolhas
1. **Mapa no celular:** hoje o mapa só aparece no PC ("Mapa no computador"). D-205 pede mapa offline no campo, então o celular ganhou mapa. **Confirmado (D-883).**
2. **"Arquivar" lote vs. "Encerrar" (D-854):** os textos de exclusão de pasto dizem "lote sem animais é **encerrado**".
3. **Cartão "Cabeças" da análise:** hoje soma os lotes dos pastos. Mantido como "Cabeças nos pastos" (3.920), diferente do total da fazenda (4.210, que inclui curral e confinamento).
4. **Faixas de lotação × suporte** (sublotado < 70%, atenção 90–100%, superlotado > 100%) foram escolhidas para o desenho → **resolvido (D-882):** < 70% sobrando pasto, 70–100% ok, > 100% lotado demais.
5. Cor da rosca: hoje usa `--chart-3` (o vermelho antigo) para "Baixa"; trocado pelas cores de status (DESIGN.md 4.4).

## 5. Dúvidas para o dono (respondidas pelo dono em 01/12/2026, seção 35 do registro)

| # | Dúvida | Resposta | Aplicado no Paper (página 06) |
|---|---|---|---|
| 1 | Mapa no celular | **D-883**: sim, com a imagem de satélite baixada antes | Já desenhado assim; sem mudança |
| 2 | Faixas de lotação | **D-882**: < 70% sobrando pasto; 70% a 100% ok; > 100% lotado demais | Faixa "atenção 90–100%" removida em todas as pranchetas: legendas ("Sobrando pasto < 70%", "Na meta 70–100%", "Lotado demais > 100%"), contagens ("2 sobrando pasto · 6 na meta · 2 lotados demais"), selos "Superlotado" → "Lotado demais", "Atenção · 94%" → "Na meta · 94%", polígonos de Capão Alto e Cumbuca no mapa passaram a verde |
| 3 | Recomendação por pasto | Proposta aceita: só nos pastos fora da faixa e uma geral | Sem mudança |
| 4 | Silagem equivalente | Proposta aceita: padrão Máxima ajustável por cliente (D-048) | Sem mudança |
| 5 | Dono vê o mapa ao vivo? | **D-884**: sim; carga suporte e planejamento alimentar só na versão entregue (D-352) | Estado "Dono · mapa ao vivo, carga só entregue" reescrito |

## 6. O que ficou de fora
- Formulário de avaliação de pasto (T-550) e telas de Cadastro (T-280) e Importação (T-283): são de outras ondas; aqui só há os atalhos.
- Versão do **dono** em prancheta própria: descrita no estado "Sem permissão · dono vê só o entregue", sem prancheta dedicada.
- Modo escuro: não desenhado nesta onda (tokens já existem no design system).
