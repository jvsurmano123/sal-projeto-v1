# Núcleo · issue #325: PAN com cabeças planejadas, kg, sacos e custo (01/12/2026)

> Diário do ajuste das telas T-220 (grade do PAN) e T-291 (Publicar) para a regra da [spec 0006](../../../specs/0006-planejamento-alimentar/regra.md), dentro do **Núcleo · 15 dias** (D-910).
> Arquivo do Paper: **Central máxima** (`https://app.paper.design/file/01M8P3HZYJBMDDT4JM5XRG7KFN`).
> **Página do Paper:** `05 · Cliente · Visão, Rebanho e Nutrição` (`p-5-0`), linha de cima, à direita das pranchetas aprovadas.
> Design system: o **original** (página `01 · Design system`), com a moldura do cliente já usada na página 05.
> **Status: pronto para revisão do dono.** As pranchetas aprovadas em 01/12 (D-909) **não foram alteradas**: as versões novas ficam ao lado, para comparar. Com o OK do dono, as novas substituem as antigas na fonte da verdade.

---

## 1. Pranchetas

| Prancheta (nome no Paper) | Código | Decisões e regras |
|---|---|---|
| T-220 + T-290 · PAN · editor · PC · Núcleo (spec 0006) | T-220, T-290 | D-080, D-081, D-301, D-304, D-901, D-905 · R-01 a R-10, P-01, P-03 a P-08 |
| T-220 · PAN · primeiro PAN da fazenda (P-02) · PC · ⚠ a confirmar | T-220, T-290 | D-300 (exceção proposta), D-304, D-844 · P-01, P-02 |
| T-291 · Publicar PAN · kg, sacos e custo · PC · Núcleo (spec 0006) | T-291 | D-302, D-303, D-722 · R-07, R-08, R-09, R-11, R-12, P-05, P-07, P-09 |

Pranchetas anteriores que continuam lá, sem mudança: `T-220 + T-290 · PAN · editor · PC` e `T-291 a T-294 · Documento versionado aplicado ao PAN · PC`.

## 2. O que mudou em cada tela

### T-220 · PAN · editor (PC)
- **Cabeças planejadas por categoria × mês (P-01):** cada categoria ganhou uma linha de cabeças, editável, preenchida com o rebanho de hoje (lotes ativos em 01/12) e igual nos 12 meses até o consultor mudar. A coluna da categoria mostra "hoje N cab"; a coluna **Ano** mostra a média de cabeças e o kg da categoria no ano. Cabeças alteradas no rascunho usam o mesmo destaque das células alteradas ("•" e fundo de atenção).
- **A linha "✓ Projeção de rebanho publicada" saiu** e a barra do documento diz "cab do rebanho 01/12" em vez de "projeção v2": a D-319 fica suspensa no núcleo (P-01).
- **Épocas:** águas de novembro a março e seca de abril a outubro (F-01, padrão novembro com 150 dias).
- **Célula (R-01, P-08):** suplemento + g/cab/dia inteiro; "sem supl. · explícito" como estado próprio (nunca 0); "— 0 cab" quando a categoria não tem cabeça no mês (não exige plano, R-09); "sem plano" tracejado quando falta preencher; estado **inválido** para 0, 5.001 e número quebrado (12,5), cada um com a mensagem de como resolver. Uma faixa "Estados da célula do PAN" mostra todos lado a lado.
- **Rodapé da grade (R-03 a R-07):** "Consumo planejado por suplemento" com kg, sacos e R$ por suplemento × mês e o total do ano. Sacos arredondados para cima por suplemento × mês (P-03). Falta de dado aparece escrita: **"sem peso do saco"** (kg aparece, sacos não, P-07) e **"sem preço"** (kg e sacos aparecem, R$ não, P-05). Linha "Total do mês" com kg e R$; os meses com célula pendente aparecem como "parcial" e o R$ sem o suplemento sem preço leva "*".
- **Painéis abaixo da grade** (antes ficavam à direita; a grade precisou da largura toda para caber a coluna Ano):
  - Pendências para publicar (bloqueiam) separadas dos **avisos** que não bloqueiam (sem peso do saco, sem preço).
  - Célula selecionada com **cabeças planejadas**, suplemento (com "Sem suplementação" na lista), consumo-alvo com a referência da fórmula (R-10) e a conta do mês (kg, R$/kg e R$/cab/dia, R-06).
  - Prévia do impacto v3 × v2 por suplemento em kg e o custo, **sem núcleo/ano** (P-09).

### T-220 · primeiro PAN da fazenda (P-02, ⚠ a confirmar)
- Estado vazio do primeiro PAN: "Preencher com o uso atual" (principal) e "Começar em branco" (secundário).
- Prévia do que o app usa hoje por categoria: cabeças, lotes, suplemento em uso e o consumo de referência que vai para os 12 meses.
- Casos de borda desenhados: categoria com **dois suplementos** em uso (usa o de mais cabeças, ⚠) e categoria **sem suplemento** no lote (fica em branco).
- Aviso no topo: exceção à D-300, só no primeiro PAN de cada fazenda, pendente do OK do dono.

### T-291 · Publicar (PC)
- Tabela por suplemento no ano: kg da v2, kg da v3, diferença em kg, **sacos da v3**, R$ da v3 e diferença em R$ (R-11).
- Linha de **custo total no ano** (v2, v3, % e R$) e **custo por cabeça** (R$ do ano ÷ média de cabeças dos 12 meses, e o R$/cab/dia).
- "sem preço" e "sem peso do saco" escritos na célula; o total leva "*" com a explicação.
- **Núcleo/ano saiu** do resumo (P-09), com um quadro "Fica para depois do núcleo".
- "Fica guardado na v3": cabeças, R$/kg de cada suplemento e peso do saco (R-08).
- Estado "Publicar" desligado enquanto houver pendência, dizendo o que falta (R-09); avisos não bloqueiam.
- Quadro "Como a conta é feita" em linguagem simples (R-02, R-04, R-05, R-07).

## 3. Dados fictícios usados (conferidos por conta)

Fazenda Boa Vista, 4.210 cab: vaca 1.402, bezerro ao pé 1.114, garrote 820, novilha 464, boi magro 370, touro 40.

| Suplemento | Saco | R$/kg | Situação |
|---|---|---|---|
| Mineral 80 | 25 kg | 3,10 | completo |
| Prot. 0,1% | 30 kg | 2,45 | completo |
| Prot. 0,2% | 30 kg | — | **sem preço** (insumo "Ureia pecuária" sem custo) |
| Creep 0,3% | — | 3,40 | **sem peso do saco** |

Exemplos de conferência: Mineral 80 em janeiro = 6.602,4 kg (vaca 1.402 × 90 g × 31 d + garrote 820 × 100 g × 31 d + touro 40 × 120 g × 31 d) → 265 sacos de 25 kg → R$ 20.467,38. Total do ano no editor (com as pendências fora da conta): 318.541,5 kg e R$ 801.807,41 sem o Prot. 0,2%. No Publicar (pendências resolvidas): R$ 855.978,87, média de 3.489,5 cab/mês, R$ 245,30 por cabeça no ano (R$ 0,67/cab/dia).

## 4. Paridade (D-844)

| Atual | O que tem hoje | Onde ficou |
|---|---|---|
| `lots.supplement_id` | Um suplemento por lote | Prévia do "Preencher com o uso atual" (P-02) |
| `supplements.consumption_g_day` | Consumo de referência | g/cab/dia sugerido na célula (R-10) e no preenchimento |
| `rotaCampo.calcularMetaDoLote` | kg = cab × g × dias ÷ 1000; sacos para cima | Rodapé da grade (mês a mês) e Publicar (ano) |
| `rotaCampo.pesoDoSaco` | Não chuta 30 kg | "sem peso do saco" no rodapé, nos avisos e no Publicar |
| `supplement_ingredients.unit_cost` (R$/t) | Custo do insumo | R$/kg do suplemento no rodapé (convertido, P-04) e "sem preço" quando falta |

## 5. Componentes novos
Nenhum componente novo no design system. Variações desenhadas dentro das telas: linha de **cabeças planejadas** na grade editável, **rodapé de consumo** (kg · sacos · R$) da grade, marcador "parcial" e "sem preço"/"sem peso" em cor de atenção.

## 6. Conflitos e escolhas feitas
1. **Painel da direita foi para baixo da grade:** com a coluna "Ano" e o rodapé, a grade precisa da largura toda (12 meses + ano). Pendências, célula selecionada e impacto ficaram em três quadros abaixo.
2. **Prévia de impacto no editor** compara só células sem pendência; o resumo completo (T-291) só abre com tudo resolvido.
3. **Cor de "sem preço" e "sem peso do saco":** usei a de atenção (âmbar) com a palavra escrita, porque falta dado mas não impede publicar.
4. **Celular (D-843) da T-220 não foi redesenhado** nesta issue: a prancheta de celular aprovada segue valendo; as cabeças planejadas e o consumo entram nela na mesma lógica (uma categoria por vez) quando o dono aprovar o PC.

## 7. Dúvidas para o dono (linguagem simples)

1. **Cabeças do PAN (P-01).** O PAN já vem com o rebanho de hoje (ex.: 820 garrotes em todos os meses) e o consultor muda mês a mês se quiser (ex.: bezerros caem para 0 depois da desmama). Pode ser assim enquanto a projeção de rebanho não entra?
2. **Preencher com o uso atual (P-02).** No primeiro PAN de cada fazenda, mostrar o botão que copia o suplemento que cada lote já recebe no app? Ou começa sempre em branco, como foi decidido antes?
3. **Dois suplementos na mesma categoria.** Se 640 garrotes comem Mineral 80 e 180 comem Proteinado, o preenchimento usa o de mais cabeças (Mineral 80) e o consultor ajusta. Está bom ou prefere que essa categoria fique em branco?
4. **Faltou preço ou peso do saco.** Quando falta o preço de um insumo ou o peso do saco, a tela mostra os kg e escreve "sem preço" ou "sem peso do saco", sem inventar número, e deixa publicar. Pode publicar assim ou deve travar até cadastrar?
5. **Núcleo/ano fora do resumo (P-09).** O resumo antes de publicar mostra kg, sacos e custo de cada suplemento, mas não o "núcleo por ano", porque ainda não temos o catálogo de núcleos. Pode ficar para depois?
