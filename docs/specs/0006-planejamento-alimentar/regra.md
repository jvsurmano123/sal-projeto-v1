# Regra do planejamento alimentar (PAN) e do balanço forrageiro do núcleo

> Dono: @jvsurmano123 · Versão 0.1 · 01/12/2026 · Status: **proposta para revisão do dono**
> Pedido do dono (D-910): "não tenho planilha de planejamento alimentar; faça da forma que acha bom". Esta spec define a regra a partir das decisões já tomadas e do que o app atual faz hoje (paridade, D-844). **Tudo marcado como `P-xx` ou `F-xx` é escolha nossa e pode ser revista**; o que é `R-xx` vem de uma decisão existente.
> Base: [decisões de produto](../../produto/central-maxima/decisoes-de-produto.md) (D-078, D-080 a D-085, D-092, D-114, D-300 a D-305, D-319, D-345, D-349 a D-352, D-722, D-901, D-905, D-910 a D-918), [`GLOSSARY.md`](../../../GLOSSARY.md), [spec 0005](../0005-metodologia-manejo-pastagem/metodologia.md) (pastagem), [modelo de dados](../0003-modelo-de-dados-central/modelo.md) (seção 9.2), app atual (`src/features/supplements`, `src/features/field/lib/rotaCampo.ts`).

## 1. O que o app atual faz hoje (ponto de partida)

| Onde | Comportamento | O que a Central aproveita |
|---|---|---|
| `supplements.consumption_g_day` | Cada suplemento tem **um** consumo em g/cab/dia, igual o ano todo | Vira o **consumo de referência** do suplemento (D-304) |
| `lots.supplement_id` | Cada lote recebe **um** suplemento; não há plano por mês | Vira a **sugestão** de preenchimento (P-02) |
| `rotaCampo.calcularMetaDoLote` | kg da semana = cabeças × g/cab/dia × 7 ÷ 1000; sacos = **arredonda para cima** (`Math.ceil`) | Mesma conta, por mês (R-02) e com arredondamento para cima (R-04, D-901) |
| `rotaCampo.pesoDoSaco` | Sem peso do saco conhecido, **não chuta 30 kg** | P-07 |
| `supplement_formulas.inclusion_pct` | Fórmula com % de inclusão de cada insumo | Custo do suplemento por kg (R-05) |
| `supplement_ingredients.unit_cost` | Custo do insumo em **R$/ton** (a tela diz "/ton"; a quantidade é em kg) | Convertido para R$/kg (P-04) |

O app atual **não tem PAN**: não planeja mês a mês nem por categoria, não soma o ano e não mostra custo planejado. A Central passa a ter.

## 2. Vocabulário (V-01, pendente de confirmação)

A D-910 fala em "**planejamento forrageiro** e **planejamento alimentar**". O glossário chama de *Planejamento alimentar* o **balanço de capim** (oferta × demanda em kg de matéria seca, D-101) e de *PAN* a **suplementação** por categoria × mês (D-080).

**Proposta V-01:** nas telas do núcleo, "**Planejamento forrageiro**" = balanço de capim por época (Parte B) e "**PAN**" = planejamento alimentar de suplementação (Parte A). O tipo do documento no banco continua `planejamento_alimentar` para o balanço e `pan` para o PAN. Com o OK do dono, o `GLOSSARY.md` ganha "Planejamento forrageiro" e "Planejamento alimentar" passa a ser sinônimo evitado.

---

## Parte A · PAN (planejamento alimentar de suplementação)

### 3. Entradas

| Entrada | Unidade | De onde vem |
|---|---|---|
| Ano do PAN | ano civil jan–dez | D-078; um PAN por fazenda (D-345) |
| Cabeças planejadas por categoria × mês | cabeças | **P-01** |
| Célula: suplemento e consumo-alvo, ou "sem suplementação" | g/cab/dia inteiro | R-01, D-080, D-081, D-301 |
| Peso do saco do suplemento | kg | Embalagem do catálogo (D-905); importada de `farms.bag_weight_kg` |
| Fórmula vigente do suplemento | inclusão de cada insumo (fração, soma 1) | D-084; importada de `supplement_formulas` |
| Custo de cada insumo | R$/kg | P-04, P-05 |

### 4. Fórmulas

| Código | Cálculo | Fórmula | Decisão |
|---|---|---|---|
| R-01 | Célula do PAN | suplemento + g/cab/dia **inteiro de 1 a 5.000** (P-08), ou "sem suplementação" explícito | D-080, D-081, D-301 |
| R-02 | kg da categoria no mês | $kg_{c,m} = cab_{c,m} \times g_{c,m} \times dias_m \div 1000$ | D-083 aplicado ao mês inteiro; dias reais do mês (P-06) |
| R-03 | kg do suplemento no mês | $kg_{s,m} = \sum_{c \text{ com } s} kg_{c,m}$ | — |
| R-04 | Sacos do suplemento no mês | $sacos_{s,m} = \lceil kg_{s,m} \div peso\_do\_saco_s \rceil$ | D-901 (nunca falta), D-905; arredonda por suplemento × mês (P-03) |
| R-05 | Custo do suplemento por kg | $R\$/kg_s = \sum_i inclusao_i \times R\$/kg_i$, pela versão vigente da fórmula | D-084, D-722 |
| R-06 | Custo do mês e por cabeça | $custo_{s,m} = kg_{s,m} \times R\$/kg_s$; $R\$/cab/dia_{c,m} = g_{c,m} \div 1000 \times R\$/kg_s$ | D-092 (lado planejado) |
| R-07 | Totais do ano | kg e sacos do ano = soma dos 12 meses (P-03); custo do ano = soma; custo por cabeça no ano = custo ÷ média mensal de cabeças | — |
| R-08 | Versão publicada | guarda as cabeças planejadas, o R$/kg de cada suplemento e o peso do saco usados; mudar o custo do insumo depois não muda a versão | D-722 |
| R-09 | Pode publicar? | toda categoria com $cab_{c,m} > 0$ tem, em cada mês, suplemento ou "sem suplementação"; categoria com 0 cabeças mostra "— 0 cab" e não é exigida | D-301 e proposta aceita na seção 37 das decisões |
| R-10 | Atalho | ao escolher o suplemento, o g/cab/dia vem com o consumo de referência dele (editável) | D-304 |
| R-11 | Resumo antes de publicar | kg e sacos de cada suplemento no ano, custo total, custo por cabeça e a diferença para a versão anterior (por suplemento, em kg e R$) | D-302 (sem o núcleo/ano, P-09) |
| R-12 | Vigência | a nova versão vale da data de publicação em diante | D-303 |

### 5. Propostas (revisáveis)

| Código | Proposta | Por quê |
|---|---|---|
| **P-01** | As **cabeças planejadas por categoria × mês ficam dentro da versão do PAN**. No rascunho novo elas vêm preenchidas com o rebanho atual (cabeças dos lotes ativos por categoria, iguais nos 12 meses) e o consultor ajusta mês a mês. **A D-319 (PAN só com projeção de rebanho publicada) fica suspensa no núcleo**: a projeção completa (D-075) não entra nos 15 dias | Sem isso, o PAN não teria cabeças para calcular kg e custo |
| **P-02** | Botão "**Preencher com o uso atual**": para cada categoria, o suplemento que os lotes dessa categoria usam hoje no app atual (`lots.supplement_id`), com o consumo de referência, nos 12 meses. É **exceção à D-300** (criar em branco) e só aparece no primeiro PAN de cada fazenda | Paridade: o consultor não redigita o que já existe |
| **P-03** | Sacos arredondados **por suplemento × mês**, nunca por categoria; os sacos do ano são a soma dos meses | É o que se bate e se compra por mês; arredondar por categoria inflaria a compra |
| **P-04** | Custo do insumo em **R$/kg**. O app atual guarda em R$/ton: na importação, R$/kg = `unit_cost` ÷ 1000 (R$ 6.500,00/t → R$ 6,50/kg) | Unidade única (D-069) |
| **P-05** | O preço planejado é o **custo do insumo da fazenda** importado do app atual. A tabela de preços do consultor (D-114) fica para depois do núcleo. Insumo sem custo: o custo aparece como "sem preço" (nunca 0); kg e sacos continuam | Não inventar número (D-043) |
| **P-06** | Dias do mês pelo calendário do ano do PAN (fevereiro com 28 ou 29) | É o que acontece no cocho |
| **P-07** | Suplemento sem peso do saco: kg aparece, sacos aparecem como "sem peso do saco"; **nunca 30 kg por padrão** | Igual ao `pesoDoSaco` do app atual |
| **P-08** | g/cab/dia inteiro de 1 a 5.000 (5 kg/cab/dia cobre proteinado e semiconfinamento); "sem suplementação" é um estado, não 0 | Barra erro de digitação (ex.: 10000) |
| **P-09** | O "núcleo/ano" do resumo (D-302) **fica fora do núcleo**: depende do catálogo Máxima de núcleos (D-068), que não entra nos 15 dias | Sem catálogo, o número seria chute |

### 6. Exemplo numérico (Fazenda Teste, PAN 2027)

Fórmulas e custos:
- **Mineral M**: 60% núcleo mineral (R$ 4,00/kg) + 40% sal comum (R$ 1,00/kg) → **R$ 2,80/kg**; saco de 25 kg.
- **Proteinado P**: 40% núcleo proteico (R$ 5,00/kg) + 60% milho moído (R$ 1,50/kg) → **R$ 2,90/kg**; saco de 30 kg.

Cabeças planejadas: 250 garrotes, 180 vacas com cria e 150 bezerros ao pé, nos 12 meses.

| Mês | Garrote | Vaca com cria | Bezerro ao pé |
|---|---|---|---|
| jan, fev | Mineral M · 100 g | Mineral M · 80 g | sem suplementação |
| jul | Proteinado P · 1.000 g | Mineral M · 80 g | sem suplementação |

| Mês | Suplemento | kg | Sacos | Custo |
|---|---|---|---|---|
| jan (31 d) | Mineral M | 250 × 100 × 31 ÷ 1000 = 775,0 + 180 × 80 × 31 ÷ 1000 = 446,4 → **1.221,4** | ⌈48,856⌉ = **49** | 1.221,4 × 2,80 = **R$ 3.419,92** |
| fev (28 d) | Mineral M | 700,0 + 403,2 = **1.103,2** | ⌈44,128⌉ = **45** | **R$ 3.088,96** |
| jul (31 d) | Proteinado P | 250 × 1.000 × 31 ÷ 1000 = **7.750,0** | ⌈258,33⌉ = **259** | **R$ 22.475,00** |
| jul (31 d) | Mineral M | **446,4** | ⌈17,856⌉ = **18** | **R$ 1.249,92** |

Custo por cabeça por dia: garrote no Mineral M = 100 ÷ 1000 × 2,80 = **R$ 0,28**; no Proteinado P = **R$ 2,90**; vaca com cria = **R$ 0,224**.

### 7. Casos de teste (viram testes do domínio, ENG-101)

| Caso | Entrada | Saída esperada |
|---|---|---|
| PAN-01 | 250 cab × 100 g × 31 dias | 775,0 kg |
| PAN-02 | Mineral M em jan (exemplo acima), saco 25 kg | 1.221,4 kg; 49 sacos; R$ 3.419,92 |
| PAN-03 | Fevereiro de 2028 (bissexto), 250 × 100 g | 725,0 kg (29 dias) |
| PAN-04 | Duas categorias com 255 kg cada no mesmo suplemento, saco 25 kg | 21 sacos (não 11 + 11 = 22), P-03 |
| PAN-05 | 1.000,0 kg, saco 25 kg | 40 sacos exatos (sem arredondar um saco a mais) |
| PAN-06 | Suplemento sem peso do saco | kg calculado; sacos = "sem peso do saco"; nunca 30 kg (P-07) |
| PAN-07 | Fórmula 60% × R$ 4,00 + 40% × R$ 1,00 | R$ 2,80/kg (R-05) |
| PAN-08 | Fórmula com um insumo sem custo | custo "sem preço"; kg e sacos normais (P-05) |
| PAN-09 | g/cab/dia = 0, 5.001 ou 12,5 | recusado (R-01, P-08); "sem suplementação" é aceito |
| PAN-10 | Garrote com 250 cab em março e célula vazia | não publica; a mensagem cita "Garrote · mar" (R-09) |
| PAN-11 | Bezerro com 0 cab em março e célula vazia | publica; a célula mostra "— 0 cab" (R-09) |
| PAN-12 | Versão 2 com garrote de 100 g para 120 g em jan e fev | resumo: Mineral M +295,0 kg no ano (jan +155,0; fev +140,0) e +R$ 826,00 (R-11) |
| PAN-13 | Custo do insumo muda depois da publicação | a versão publicada continua com R$ 2,80/kg (R-08) |
| PAN-14 | R$ 6.500,00/t no app atual | R$ 6,50/kg na Central (P-04) |
| PAN-15 | Totais do ano com jan e fev do exemplo e os outros meses sem suplementação | Mineral M: 2.324,6 kg; 94 sacos; R$ 6.508,88 (R-07) |

---

## Parte B · Balanço forrageiro por época (planejamento forrageiro do núcleo)

Usa as funções de suporte da spec 0005 (seção 7.2) com as decisões D-911 (2 épocas), D-913 (tabela por forrageira com ajuste), D-915 (30 kg/@), D-916 (OF 5% e consumo 2,5%) e D-917 (vedado sai). A recomendação é **escrita pelo consultor** (D-099, D-106).

| Código | Regra (proposta) |
|---|---|
| F-01 | **Meses de cada época**: as águas têm `round(dias de safra ÷ 30,42)` meses a partir do **mês de início das águas** (parâmetro de manejo, padrão proposto: **novembro**, ajustável por fazenda); a seca é o resto. Com 150 dias: nov, dez, jan, fev, mar. Cada mês vale `dias da época ÷ meses da época` dias (águas 150 ÷ 5 = 30; seca 215 ÷ 7 = 30,714) |
| F-02 | **Oferta aproveitável da época** (kg MS) = Σ pastos não vedados `forragem da época × área efetiva × (consumo ÷ OF da época)`, com forragem das águas = produção efetiva − diferimento e da seca = diferimento. É o mesmo que `suporte × área efetiva × consumo × dias da época`, então lotação e balanço sempre concordam |
| F-03 | **Demanda da época** (kg MS) = Σ lotes Σ meses da época em que o lote está na fazenda `cabeças × peso projetado no mês × consumo × dias do mês (F-01)` |
| F-04 | **Peso projetado**: pela curva de ganho do grupo escolhido para o lote (premissa da versão), com 30 kg/@ (D-915); o lote sai no mês em que chega ao peso de venda e **não conta** daí em diante (corrige P-06 da spec 0005). Lote sem grupo mantém o peso atual; sem pesagem, usa o peso de referência da categoria marcado "≈ estimado" (D-140) |
| F-05 | **Saldo** = oferta − demanda; **déficit** = o saldo negativo. Equivalente informativo (D-106): toneladas de silagem = déficit ÷ 0,33 ÷ 1000 e hectares = toneladas ÷ 40 (referência de silagem 33% MS e 40 t/ha, padrão Máxima ajustável, proposta aceita na seção 37 das decisões) |
| F-06 | **Pasto vedado** (D-917): a oferta do pasto na época é multiplicada pela fração de dias livres nos meses da época. Vedado a época toda = 0 |
| F-07 | Fora do núcleo: ILP (D-104), entradas do Plano Tático (D-105), compras e vendas futuras, chuva |

### 8. Exemplo e casos de teste do balanço

Pasto 01 da spec 0005 (área efetiva 5,994 ha; 11.000 kg MS/ha; diferimento 6.500; 150 dias de safra; OF 5%; consumo 2,5%) com 20 bois de 450 kg em janeiro, grupo Boi (5,5 @/ano, venda 525 kg), mês de início das águas = novembro, PAN do ano civil.

| Caso | Cálculo | Saída esperada |
|---|---|---|
| BF-01 | Oferta das águas | (11.000 − 6.500) × 5,994 × 0,025 ÷ 0,05 = **13.486,5 kg MS** (= 600 × 5,994 × 0,025 × 150) |
| BF-02 | Oferta da seca | 6.500 × 5,994 × 0,5 = **19.480,5 kg MS** |
| BF-03 | Peso projetado (30 kg/@) | jan 450,0 → fev 476,4 → mar 506,1 → abr 530,85 ≥ 525: sai em abril (CD-23 refeito com D-915) |
| BF-04 | Demanda das águas | 20 × 0,025 × (450,0 + 476,4 + 506,1) × 30 = **21.487,5 kg MS** (nov e dez não contam: o lote já saiu) |
| BF-05 | Saldo e silagem nas águas | −8.001,0 kg MS → 24,25 t de silagem → **0,61 ha** |
| BF-06 | Seca | demanda 0; saldo **+19.480,5 kg MS** |
| BF-07 | Pasto 01 vedado de 01/01 a 31/03 | oferta das águas × (61 ÷ 151 dias livres) |
| BF-08 | Projeção CD-22 refeita com 30 kg/@ | Desponte 306 kg: 342,0; 382,5; 416,25… chega a 531,0 kg no mês 12 |
| BF-09 | Projeção CD-24 refeita com 30 kg/@ | Repasse 240 kg: 524,4 kg no mês 16 (< 525) e 535,2 no mês 17: **sai no mês 17** (a planilha dizia 16) |

## 9. Decisões pendentes para o dono (em linguagem simples)

1. **V-01 · Nomes.** Na tela, "Planejamento forrageiro" para a conta de capim (sobra ou falta capim nas águas e na seca) e "PAN" para o sal e o proteinado de cada categoria. Pode ser assim?
2. **P-01 · Cabeças do PAN.** Como a projeção de rebanho fica para depois, o PAN usa o rebanho de hoje (ex.: 250 garrotes nos 12 meses) e o consultor muda mês a mês se quiser. Pode?
3. **P-02 · Preencher com o uso atual.** O primeiro PAN de cada fazenda pode vir preenchido com o suplemento que cada lote usa hoje no app, ou deve começar em branco (como decidido na D-300)?
4. **P-05 · Preço.** Usamos o custo dos insumos que a fazenda já cadastrou no app atual. A tabela de preços do consultor fica para depois. Pode?
5. **F-01 · Quando começam as águas?** Sugerimos novembro, ajustável por fazenda. Com 150 dias de águas, fica de novembro a março.
6. **F-04 · Curva de ganho no balanço.** O consultor escolhe a curva (Boi, Garrote, Desponte, Repasse…) de cada lote; vaca e lote sem curva ficam com o peso de hoje. Pode?
