# Metodologia de manejo de pastagem da Máxima (engenharia reversa da planilha)

> Dono: @jvsurmano123 · Levantamento: 01/12/2026 · Status: **rascunho para revisão técnica**
> Fonte: a planilha "Manejo de Pastagem" que a Máxima usa hoje (22 abas, formato `.xlsb`). A cópia analisada tem dados reais de um cliente; **aqui tudo foi anonimizado** ("Fazenda Exemplo", "Proprietário A", "Pasto 01"…). Só os números foram mantidos.
> Base: [`GLOSSARY.md`](../../../GLOSSARY.md), [decisões de produto](../../produto/central-maxima/decisoes-de-produto.md) (D-095 a D-106, D-140 a D-149, D-310, D-331, D-882, D-906), [modelo de dados](../0003-modelo-de-dados-central/modelo.md), [categorias](../../produto/central-maxima/referencias/categorias-e-causas-de-morte.md), [ADR 0010](../../adr/0010-central-maxima-arquitetura-em-camadas-e-portas.md).
> Casos de teste: [`casos-dourados.json`](casos-dourados.json) (28 casos, entradas e saídas numéricas).

**Como foi feito.** As fórmulas foram extraídas célula a célula, incluindo as fórmulas compartilhadas do formato binário (que as bibliotecas comuns não mostram). Depois, cada fórmula de cálculo da aba **Manejo** foi **recalculada fora da planilha** e comparada com o valor gravado: 266 células conferidas, nenhuma diferença. A projeção de abate também foi recalculada e bate mês a mês.

## 1. Visão geral

A planilha responde a três perguntas, nesta ordem:

1. **Quanto cada pasto aguenta?** A partir da produção de forragem do pasto (kg de matéria seca por hectare no ano), do quanto fica guardado para a seca (diferimento) e de uma **oferta de forragem** (OF, em % do peso vivo), ela calcula o **suporte** em kg de peso vivo por hectare de área efetiva, separado em **águas** (safra) e **seca** (entressafra).
2. **Quanto cada pasto tem?** Com os lotes digitados por pasto (categoria, cabeças e peso), ela calcula a **carga** em kg de peso vivo por hectare e em cabeças, compara com o suporte e mostra o **saldo** (cabeças que cabem ou que sobram).
3. **Quando o gado sai?** Com uma curva de ganho de peso mensal por grupo, ela projeta o peso de cada lote mês a mês e marca o **mês de abate** quando o lote chega ao peso de venda.

Em volta disso há o planejamento de **tratos culturais** (manutenção de pastagem, planejado × ocorrido), o **estoque de gado** por categoria, os **indicadores** (relação carga:suporte, tamanho de lote) e relatórios.

### 1.1 Fluxo entre as abas

```mermaid
flowchart LR
  PI[Parâmetros Iniciais<br/>listas, alturas, curvas de ganho] --> CP[Cadastro de Pastos<br/>área, AEE, módulo, forragem]
  CP --> MJ[Manejo<br/>suporte, carga, saldo, lotes]
  PI --> MJ
  CP --> MPP[Manutenção Planejamento] --> MPO[Manutenção Ocorrido]
  MJ --> CRG[Controle de Rebanho<br/>Geral / Retiro / Proprietário]
  MJ --> RMA[Rel. Manejo Analítico] --> IND[Indicadores]
  MJ --> RMS[Rel. Manejo Sintético]
  MJ --> RRC[Rel. Rebanho Cat.]
  MJ --> PA[Programação de Abate] --> RA[Rel. Abate]
  PI --> PA
  CP --> RF[Rel. Mapa Forrageiro / Cochos / Invasoras / Cercas]
```

### 1.2 As 22 abas

| # | Aba | Propósito | Entradas (o que se digita) | Saídas | Liga com |
|---|---|---|---|---|---|
| 1 | Menu | Capa com botões | — | — | todas |
| 2 | Parâmetros Iniciais | Listas da fazenda e padrões | nome da fazenda; listas de retiros, forrageiras, cobertura e acesso de cocho, topografia, plantas daninhas, nível de infestação, aguada, cercas, categorias, proprietários; **tabela de alturas de entrada/saída por forrageira**; **curvas de ganho de peso** (grupo, @/cab/ano, peso de venda, % do ganho em cada mês) | @/mês e GMD do mês por grupo | Cadastro, Manejo, Programação de Abate, Rel. Analítico |
| 3 | Cadastro de Pastos | Cadastro físico e agronômico de cada pasto | código, retiro, nome, área aberta, área formada, **AEE %**, forrageira, **módulo**; cocho (metros, cm/cab, cobertura, acesso, sal, estrutura, estoque); pauzeira/pedra/brejo %; topografia; invasoras e nível; aguada; cercas; **altura média, densidade (kg MS/cm), potencial de produção, % de produção efetiva, diferimento, cobertura morta, consumo % PV, OF safra, OF entressafra, dias de safra**; impedimento e datas | AEE ha, área e AEE do módulo, capacidade do cocho, produção efetiva | Manejo, Manutenção, relatórios |
| 4 | Manutenção Pastagem Planejamento | Plano de tratos culturais | até 3 ações por pasto: serviço, área, época (mês), custo R$/ha; prioridade, manejo pré/pós, degradação | custo por ação, custo total do pasto, resumo por mês e por serviço | Manutenção Ocorrido |
| 5 | Manutenção Pastagem Ocorrido | Execução dos tratos | área, mês e custo realmente feitos de cada ação | planejado × ocorrido por pasto, mês e serviço | — |
| 6 | Manejo | **Coração da planilha**: suporte, carga, saldo e ocupação | chave **"Defina Manejo" (Águas ou Seca)**; até 5 linhas de lote por pasto (categoria, sexo, proprietário, cabeças, peso); marca **"x" no pasto base** do lote; dias de descanso | suporte (safra, entressafra, médio), forragem consumida, resíduo final (kg e cm), carga, suporte e saldo em kg PV/ha e em cabeças, por pasto e por módulo; ocupação e ciclo | quase todas |
| 7 | Controle de Rebanho Geral | Estoque de gado | — (lê o Manejo) | cabeças, peso médio e estoque em @ por grupo de categoria | Rel. |
| 8 | Controle de Rebanho Retiro | Idem, filtrado por retiro | filtro | idem | — |
| 9 | Controle de Rebanho Proprietário | Idem, filtrado por proprietário do gado | filtro | idem | — |
| 10 | Rel. Manejo Analítico | Relatório técnico de carga × suporte | **altura do capim medida** (cm) por pasto | carga e suporte por pasto e fazenda, UA/ha, faixas verde/amarela/vermelha, altura × alturas de entrada/saída, tamanho de lote por classe de peso, % de pastos e de lotes adequados | Indicadores |
| 11 | Indicadores | Painéis de meta (tabelas dinâmicas) | filtros | relação carga:suporte adequada (meta 90% dos pastos), tamanho de lote (meta 97%), relação carga:suporte em cabeças e em % (meta ≤ 100%, aceitável ≤ 110%) | — |
| 12 | Rel. Manejo Sintético | Folha de distribuição de gado por pasto | retiro | módulo, pasto, AEE do módulo, suporte e carga em cabeças, ocupação | — |
| 13 | Rel. Rebanho Cat. | Rebanho por categoria (tabela dinâmica) | filtro | cabeças e peso médio por categoria | — |
| 14 | Programação de Abate | Projeção de peso e abate por lote | mês inicial; **grupo** de cada lote (Boi, Garrote, Desponte, Repasse…) | peso de cada lote em 36 meses, mês de abate, cabeças abatidas por mês, peso médio do rebanho no mês | Rel. Abate |
| 15 | Rel. Abate | Relatório da programação | — | abates por mês | — |
| 16 | Rel. Mapa Forrageiro | AEE por forrageira (tabela dinâmica) | filtros | ha por capim | — |
| 17 | Rel. Cochos | Contagem por cobertura de cocho | filtros | contagem | — |
| 18 | Rel. Invasoras | Contagem por nível de infestação | filtros | contagem | — |
| 19 | Rel. Cercas | Contagem por qualidade de cerca | filtros | contagem | — |
| 20 | Rel Coleta de Dados | Formulário impresso para o campo | — | frente (estrutura do pasto) e verso (altura, densidade, produção, diferimento, cobertura morta, OF, safra, cabeças, peso, categoria) | Cadastro |
| 21 | Considerações Gerais | Orientações técnicas (seção 9) | — | — | — |
| 22 | Dúvidas | Lista de pendências do autor da planilha (seção 9) | — | — | — |

## 2. Glossário: termos da planilha × `GLOSSARY.md`

| Planilha | Significado | Termo da Central | Observação |
|---|---|---|---|
| Área aberta / Área formada | Área total do pasto / área com capim formado | Pasto (`area_oficial_ha` ou calculada) | A Central tem uma área só por pasto; a planilha usa a **formada** nos cálculos |
| **AEE** (área efetiva de exploração), % e ha | Parte da área formada que o gado realmente usa | **Área efetiva** (D-098) | Na planilha é um **% digitado**; na Central é calculada descontando invasoras |
| Módulo | Grupo de piquetes em rotação; o lote gira dentro do módulo | — (não existe) | **Lacuna**: a Central não tem módulo de pastejo rotacionado |
| Pasto base ("x") | Piquete onde o lote está digitado dentro do módulo | Local do Lote | — |
| Contínuo | Pasto sem módulo (pastejo contínuo) | Pasto | — |
| Forrageira predominante | Capim do pasto, por sigla (Bra, Dec, Mom…) | Capim (`capim_id`) | Siglas precisam de tradução (seção 4.1) |
| Potencial de produção (kg MS/ha) | Produção anual de matéria seca do pasto | Tabela de forragem (D-100) | Planilha: **valor anual por pasto**; Central: **12 valores por capim** |
| Produção efetiva do ano (%) | Quanto do potencial o pasto entrega este ano (condição) | Fator de condição (D-097) | Mesmo papel, outro nome |
| Diferimento (kg MS/ha) | Forragem guardada em pé para a seca | Vedação (D-331), mas não é a mesma coisa | Ver conflito C-05 |
| Cobertura morta (kg MS/ha) | Palhada que deve ficar no solo (desejada) | — | Lacuna |
| Consumo médio anual (% PV) | Consumo de matéria seca do animal (2,5% do peso vivo) | % PV por categoria (D-102) | Planilha: por pasto; Central: por categoria |
| **OF** (oferta de forragem) safra / entressafra (%) | kg de MS **ofertados** por kg de PV por dia (5%) | Aproveitamento de pastejo (D-103) | OF ÷ consumo = 1 ÷ aproveitamento (seção 6, C-03) |
| Período de safra (dias) | Duração das águas (150 dias); seca = 365 − safra | Época | — |
| Suporte (kg PV/ha AEE, cab.) | Quanto o pasto aguenta | **Capacidade de suporte** (D-097) | Planilha em kg PV/ha e cabeças; Central em UA/ha |
| Carga (kg PV/ha AEE, cab.) | Quanto o pasto tem | **Lotação** (D-141) | A Central reserva "carga" para "carga suporte" (o produto) |
| Saldo (cab.) | Cabeças que ainda cabem (+) ou passam (−) | — | Útil para a recomendação (D-099) |
| Impedimento / Data prevista de liberação | Pasto fora de uso | **Pasto vedado** (D-331) | Mesmo conceito |
| Categoria (Boi, Garrote, Vaca c/ bez…) | Categoria do lote | **Categoria animal** (D-060, D-906) | Listas diferentes (C-08) |
| Grupo (B, G, BZO, DP, RP…) | Curva de ganho usada na projeção | — | Desponte e Repasse são estratégias de terminação, não categorias |
| @ (arroba) | 30 kg de **peso vivo** na planilha | — | Atenção: no frigorífico @ = 15 kg de carcaça |
| Proprietário do gado | Dono dos animais (gado de terceiros, parceria) | — | Lacuna |
| Manutenção de pastagem / Ação / Época | Trato cultural planejado e executado | **Tratos culturais** (D-099a, D-327, D-328) | Planilha usa custo R$/ha; Central usa produto e dose |

## 3. Fórmulas

Notação: letras entre colchetes são as colunas da aba **Manejo** (linha 5 = primeiro pasto). `AEE` em hectares. Todas as fórmulas de pasto se repetem por linha.

### 3.1 Área

| Cálculo | Fórmula | Planilha |
|---|---|---|
| AEE do pasto (ha) | $AEE_{ha} = \text{Área formada} \times AEE_{\%}$ | Cadastro!H7: `IF(F7*G7<>0, F7*G7, "-")` |
| Área do módulo (ha) | $\sum$ área formada dos pastos do mesmo módulo; sem módulo = a do próprio pasto | Cadastro!K7: `IF(SUMIF($J$7:$J$503,J7,$F$7:$F$503)>0, SUMIF(...), F7)` |
| AEE do módulo (ha) | $\sum AEE_{ha}$ dos pastos do módulo | Cadastro!L7 (idem sobre a coluna H) |
| AEE % da fazenda | $\sum AEE_{ha} \div \sum$ área formada | Cadastro!G6: `IFERROR(H6/F6, "-")` |
| Pauzeira, pedra, brejo (ha) | % × área formada (só informativo, **não desconta a AEE**) | Cadastro!V, X, Z |

### 3.2 Produção de forragem e suporte (por pasto)

| Cálculo | Fórmula | Planilha |
|---|---|---|
| Produção efetiva do ano (kg MS/ha) | $P_{ef} = P_{pot} \times \%_{ef}$ | Cadastro!AO7: `IFERROR(AM7*AN7, "-")` |
| **Suporte de safra (águas)**, kg PV/ha AEE | $S_{safra} = \dfrac{P_{ef} - Dif}{D_{safra} \times OF_{safra}}$ | Manejo!X5: `IFERROR((Q5-R5)/W5/U5, "-")` |
| **Suporte de entressafra (seca)**, kg PV/ha AEE | $S_{seca} = \dfrac{Dif}{(365 - D_{safra}) \times OF_{seca}}$ | Manejo!Y5: `IFERROR(R5/(365-W5)/V5, "0")` |
| Suporte anual médio | $S_{ano} = \dfrac{D_{safra} S_{safra} + (365 - D_{safra}) S_{seca}}{365}$ | Manejo!Z5 |
| Forragem consumida no ano (kg MS/ha) | $C_{ano} = S_{ano} \times 365 \times Consumo_{\%PV}$ | Manejo!AA5: `IFERROR(Z5*365*T5, "-")` |
| Resíduo final da seca (kg MS/ha) | $Res = P_{ef} - CobMorta - C_{ano}$ | Manejo!AB5: `IFERROR(Q5-S5-AA5, "-")` |
| Resíduo final da seca (cm) | $Res_{cm} = Res \div Densidade_{kg\,MS/cm}$ | Manejo!AC5: `IFERROR(AB5/N5, "-")` |

**Leitura.** A forragem das águas é a produção do ano menos o que fica guardado para a seca, dividida pelos dias de águas: isso dá kg de MS por hectare por dia. Dividindo pela oferta de forragem (kg de MS que cada kg de peso vivo precisa ter à disposição por dia), sai quantos kg de peso vivo o hectare aguenta. Na seca, a forragem é só o diferimento, dividido pelos dias de seca. Exemplo do Pasto 01: (11.000 − 6.500) ÷ 150 ÷ 0,05 = **600 kg PV/ha** nas águas e 6.500 ÷ 215 ÷ 0,05 = **604,7 kg PV/ha** na seca (CD-03).

**Época vigente.** Uma única chave da fazenda, "Defina Manejo" (Manejo!BL5), escolhe a época de todos os pastos:

$$S = \begin{cases} S_{safra} & \text{se Águas} \\ S_{seca} & \text{se Seca} \end{cases}$$ (Manejo!BS5: `IF($BL$5="Águas", X5, Y5)`)

### 3.3 Lote, peso e carga

| Cálculo | Fórmula | Planilha |
|---|---|---|
| Cabeças do pasto | soma das 5 linhas de categoria | Manejo!AI5: `SUM(AS5, AW5, BA5, BE5, BI5)` |
| Peso médio do pasto | $\bar{p} = \sum(cab_i \cdot p_i) \div \sum cab_i$ | Manejo!AJ5 |
| PV total do pasto (kg) | $cab \times \bar{p}$ | Manejo!AM5 |
| Cabeças e PV do módulo | soma dos pastos do módulo | Manejo!AG5, AN5 (`SUMIF` por módulo) |
| **Peso médio usado** | módulo: $PV_{mód} \div cab_{mód}$; contínuo: o do pasto | Manejo!AO5: `IF(BZ5="Contínuo", AJ5, AN5/AH5)` |
| Peso médio da fazenda | $\sum(cab \cdot \bar{p}_{usado}) \div \sum cab$ | Manejo!AO4 (325,09 kg na cópia) |
| **Carga do pasto**, kg PV/ha AEE | $L = cab \times \bar{p}_{usado} \div AEE_{ha}$ | Manejo!BO5: `IFERROR(AI5*AO5/H5, "-")` |
| PV total de carga | $L \times AEE_{ha}$ | Manejo!BP5 |
| **Carga do módulo**, kg PV/ha AEE | $\sum PV \div AEE_{mód}$ | Manejo!BQ5: `SUMIF(módulo, BP)/CG5` |
| UA/ha (relatório) | $cab \times \bar{p} \div 450 \div AEE_{ha}$ | Rel. Analítico!V6: `V7*T7/450/H7` |
| Peso em @ | $\bar{p} \div 30$ | Controle de Rebanho!H3: `G3/30` |
| Estoque em @ | $cab \times \bar{p} \div 30$ | Controle de Rebanho!I3 |

### 3.4 Suporte em cabeças e saldo

| Cálculo | Fórmula | Planilha |
|---|---|---|
| Suporte PV total do pasto (kg) | $S \times AEE_{ha}$ | Manejo!BT5 |
| Suporte do módulo, kg PV/ha | $\sum (S \times AEE) \div AEE_{mód}$ | Manejo!BU5 |
| **Suporte em cabeças** (peso da fazenda) | $N_S = S \times AEE_{ha} \div \bar{p}_{fazenda}$ | Manejo!BX5: `IFERROR(BS5*H5/$AO$4, "")` |
| Suporte em cabeças do módulo | $\sum N_S$ dos pastos do módulo (só na linha com "x") | Manejo!CH5, CI5 |
| **Suporte em cabeças (peso do lote)** | $N_S \times \bar{p}_{fazenda} \div \bar{p}_{usado}$ | Manejo!CJ5: `IFERROR(CI5*$AO$4/AO5, "-")` |
| Suporte final | 0 se o pasto tiver impedimento; senão o anterior | Manejo!CK5: `IF(CD5="-", IF(CJ5<>"-", CJ5, CI5), "0")` |
| **Saldo em cabeças** | $(S - L) \times AEE_{ha} \div \bar{p}_{usado}$ | Manejo!BY5: `IFERROR((BS5-BO5)*H5/AO5, "")` |
| Diferença carga × suporte (cab) | $N_S - cab$ | Rel. Analítico!AP9: `AF9-S9` |
| Diferença % | $(N_S - cab) \div N_S$ | Rel. Analítico!AQ9 |
| **Relação carga:suporte** | $cab \div N_S$ (ou $L \div S$) | Indicadores (tabela dinâmica), Rel. Analítico!AA9 |

### 3.5 Ocupação e descanso (pastejo rotacionado)

| Cálculo | Fórmula | Planilha |
|---|---|---|
| Ocupação média (dias) | $O = Descanso \div (n - 1)$, com $n$ = piquetes do módulo | Manejo!CP5: `CO5/((COUNTIF($J$5:$J$506, BZ5))-1)` |
| Ciclo (dias) | $\sum O = n \cdot Descanso \div (n-1) = Descanso + O$ | Manejo!CQ5 |
| Ocupação do piquete $i$ | $O_i = \dfrac{AEE_i \cdot S_i}{\sum_{mód} AEE \cdot S} \times Ciclo$ | Manejo!CV5: `IF(Águas, CR5/CS5*CQ5, CT5/CU5*CQ5)` |

Piquete que aguenta mais fica mais dias. A coluna Descanso está vazia na cópia, então a ocupação aparece como 0. Em pasto contínuo a fórmula divide por −1 (defeito, seção 6).

### 3.6 Altura de entrada e saída

Rel. Manejo Analítico mostra, lado a lado, a **altura medida** (digitada no relatório, col. AK), a **altura de entrada** e a **altura de saída** da forrageira (`VLOOKUP(forrageira, 'Parâmetros Iniciais'!$O$7:$R$31, 3 ou 4)`). **Não há fórmula de decisão**: a coluna "Mudança Gado" está vazia. A regra implícita (que precisa ser confirmada, dúvida 8) é: entra gado quando a altura medida chega à de entrada; tira gado quando cai à de saída. A altura **não entra no cálculo do suporte** (a "Dúvida" 6 pedia isso e está marcada "ok", mas não há fórmula).

### 3.7 Faixas e indicadores

| Indicador | Regra | Planilha |
|---|---|---|
| Faixa da fazenda/retiro | **Verde** se carga ≤ suporte; **amarelo** se suporte < carga ≤ 1,1 × suporte; **vermelho** se carga > 1,1 × suporte | Rel. Analítico!Z, AB, AC (limites em AH = 1, AI = 1,1) |
| Pasto acima da carga | $(N_S - cab)/N_S < -0{,}1$, ou seja, carga > 110% do suporte | Rel. Analítico!BA9 |
| % de pastos dentro do suporte | $1 - \dfrac{\text{pastos acima}}{\text{pastos com dado}}$; meta **≥ 90%** | Rel. Analítico!BC9, BF9 = 0,9 |
| Classe de tamanho de lote | Macho: ≤ 299 kg → 1 (Bezerros), ≤ 389 → 2 (Garrotes), > 389 → 3 (Engorda). Fêmea: ≤ 299 → 4 (Bezerras), > 299 → 5 (Novilhas/Vacas). Usa o peso médio **do módulo** | Rel. Analítico!AX9, AY9, AZ9 |
| Limite de cabeças do lote | tabela da classe (seção 4.4); folga = limite − cabeças | Rel. Analítico!BG9, BH9 |
| % de lotes de tamanho adequado | $1 - \dfrac{\text{lotes acima do limite}}{\text{lotes}}$; meta **≥ 97%** | Rel. Analítico!BL9, BO9 = 0,97 |
| Tamanho médio e maior lote | média e máximo das cabeças dos lotes | Rel. Analítico!AP4, AP5 |

### 3.8 Ganho de peso e programação de abate

| Cálculo | Fórmula | Planilha |
|---|---|---|
| @ ganhas no mês | $@_{mês} = G_{anual} \times \%_{mês}$ | Parâmetros!I36: `VLOOKUP(grupo, ..., 3)*H36`; Prog. Abate!CL11: `$CH11*CL$10` |
| GMD do mês (kg/dia) | $@_{mês} \times 30 \div 30{,}42$ | Parâmetros!J36: `I36*30/30.42` |
| Ganho em kg no mês **usado na projeção** | $@_{mês} \times 30{,}42$ | Prog. Abate!CL50: `CL32*30.42` |
| Peso do mês seguinte | $p_{m+1} = p_m + kg_{mês(m)}$, enquanto $p_m < p_{venda}$; senão "saiu" | Prog. Abate!N6: `IF(L6>=$K6, "-", L6+VLOOKUP($H6, $CK$50:$DU$66, 2))` |
| Mês de abate | primeiro mês com $p_m \ge p_{venda}$; as cabeças do lote aparecem nesse mês | Prog. Abate!M6: `IF(AND(N6="-", L6<>"-"), $I6, "")` |
| Abates no mês | soma das cabeças abatidas | Prog. Abate!L3 |
| Peso médio do rebanho no mês | $\sum (cab \cdot p_m) \div \sum cab$ | Prog. Abate!L5 (trata "saiu" como 0 kg: defeito) |

Os meses avançam de 30,42 em 30,42 dias a partir do mês da programação, e o % de cada mês vem do mês do calendário. Exemplo (CD-23): boi de 450 kg em janeiro, 5,5 @/ano → 476,8 (fev) → 506,9 (mar) → 532,0 (abr) ≥ 525 → **abate em abril**.

### 3.9 Outros cálculos

| Cálculo | Fórmula | Planilha |
|---|---|---|
| Capacidade do cocho (cab.) | $\text{metros de cocho} \times 100 \div \text{cm por cabeça}$ | Cadastro!O7: `IFERROR(M7*100/N7, "-")` |
| Custo do trato no pasto | área × custo R$/ha, por ação (até 3); total = soma | Manutenção!M12: `L12*J12`; X12 |
| Custo por mês / por serviço | `SUMIF` por época e por serviço | Manutenção!AE13, AJ13 |
| Grupo de categoria do estoque | Vc Par, Leit, Vc Desc, Vc Solt, Vc Pre → Matriz; Nov >10, Nov <10 → Novilha; Rufião, M >14, M 10-13, M <10 → Novilho; o resto fica como está | Controle de Rebanho!D3 (IFs aninhados) |
| Médias ponderadas da fazenda | $\sum (AEE \cdot x) \div \sum AEE$ para produção, diferimento, OF e suporte | Manejo!Q4 a AB4 |

## 4. Parâmetros e tabelas de referência

### 4.1 Forrageiras, código e alturas (Parâmetros Iniciais!O6:R31)

| Cód. | Sigla | Provável capim (confirmar) | Entrada (cm) | Saída (cm) |
|---|---|---|---|---|
| 1 | Bra | *Brachiaria brizantha* (braquiarão/marandu) | 45 | 25 |
| 2 | Dec | *Brachiaria decumbens* | 30 | 15 |
| 3 | Mom | Mombaça | 80 | 40 |
| 4 | Bra/Dec | braquiarão + decumbens | 35 | 20 |
| 5 | Mom/Bra | mombaça + braquiarão | 70 | 35 |
| 6 | Col/Dec | colonião + decumbens | 60 | 30 |
| 7 | Col | colonião | 80 | 40 |
| 8 | Tob/Bra | tobiatã + braquiarão | 45 | 30 |
| 9 | Jar | jaraguá | 60 | 30 |
| 10 | Bra/Col | braquiarão + colonião | 70 | 35 |
| 11 | MG5/Col | MG-5 + colonião | 70 | 35 |
| 12 | Bra/Col | **repetido** (sem altura) | — | — |
| 13 | Col | **repetido** (sem altura) | — | — |
| 14 | Ang | angola | — | — |
| 15 | Ang/Bra | angola + braquiarão | — | — |
| 16 | Bra/MG5/Tanz/Col | mistura | — | — |
| 17 a 25 | — | vazios | — | — |

### 4.2 Parâmetros de forragem por pasto (valores da cópia)

| Parâmetro | Unidade | Pastos 01–16 | Pastos 17–36 | Linhas-modelo vazias |
|---|---|---|---|---|
| Densidade média | kg MS/cm/ha | 90 | 90 | — |
| Potencial de produção | kg MS/ha/ano | 11.000 | 9.500 | 8.500 |
| Produção efetiva | % | 100% | 100% | 100% |
| Diferimento | kg MS/ha | 6.500 | 4.000 | 4.000–6.000 |
| Cobertura morta (desejada) | kg MS/ha | 2.000 | 2.000 | 2.000 |
| Consumo médio anual | % PV | 2,5% | 2,5% | 2,5% |
| OF safra | % PV | 5% | 5% | 7,3% |
| OF entressafra | % PV | 5% | 5% | 6,3% |
| Período de safra | dias | 150 | 150 | 210 |

As linhas-modelo (sem pasto) sugerem que a Máxima já usou OF de 7,3% e 6,3% e safra de 210 dias em outra fazenda: os valores mudam por região.

### 4.3 Curvas de ganho de peso (Parâmetros Iniciais!B35:J47)

| Grupo | Descrição | Ganho médio (@/cab/ano) | Peso de venda/saída (kg) |
|---|---|---|---|
| B | Boi | 5,5 | 525 |
| G | Garrote | 5,5 | 300 |
| BZO | Bezerro | 5,5 | 420 |
| BZA | Bezerra | — | — |
| V | Vaca | — | — |
| VL | Vaca de leite | — | — |
| NV | Novilha | — | — |
| DP | Desponte | 7,5 | 525 |
| RP | Repasse | 6,0 | 525 |

Distribuição do ganho anual no ano (soma 100%):

| Jan | Fev | Mar | Abr | Mai | Jun | Jul | Ago | Set | Out | Nov | Dez |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 16% | 18% | 15% | 9% | 6% | 5% | 2% | 1% | 0% | 4% | 9% | 15% |

Exemplo (Repasse, janeiro): 6,0 × 16% = 0,96 @ no mês = GMD de 0,947 kg/dia.

### 4.4 Tamanho máximo de lote por classe de peso (Rel. Manejo Analítico!BS9:BW15)

| Classe | Nome | Sexo | Peso médio (kg) | Máximo de cabeças |
|---|---|---|---|---|
| 1 | Bezerros | M | 0 a 299 | 240 |
| 2 | Garrotes | M | 300 a 389 | 120 |
| 3 | Engorda | M | 390 ao abate | 80 |
| 4 | Bezerras | F | 0 a 299 | 360 |
| 5 | Novilhas/Vacas | F | 300 ao abate | 180 |

### 4.5 Metas e faixas

| Item | Valor |
|---|---|
| UA | 450 kg de peso vivo |
| Arroba | 30 kg de peso vivo |
| Dias por mês | 30,42 |
| Relação carga:suporte | meta ≤ 100%; aceitável ≤ 110%; acima de 110% = vermelho |
| Pastos dentro do suporte | meta ≥ 90% |
| Lotes de tamanho adequado | meta ≥ 97% |
| Massa mínima de entrada (Considerações) | 2.000 kg MS/ha |
| Descanso nas águas (Considerações) | 15 dias até 150–200 mm de chuva, depois 21 e 30 dias; *Panicum* aguenta 21 dias por mais tempo |

### 4.6 Listas de cadastro (Parâmetros Iniciais!B6:M22)

- **Categorias de gado**: Boi, Garrote, Bezerro, Bezerra, Vaca, Vaca de Leite, Novilha, Vaca c/ bez, Touro.
- **Cobertura do cocho**: coberto, descoberto. **Acesso ao cocho**: bom, ruim.
- **Topografia**: plano, ondulado, declivoso, misto.
- **Plantas daninhas**: malva, assa-peixe, moita, árvores, cabeçudo, rabo-de-burro, erva-canudo e combinações. **Nível de infestação**: leve, média, sujo, limpa.
- **Aguada (tipo)**: natural corrente, artificial, natural/artificial, natural parada. **Aguada (quantidade/acesso)**: boa, ruim.
- **Cercas**: boa, reforma, retoque, retoque/reforma.
- **Serviços de manutenção**: roço manual, roço mecânico, correntão, herbicida (trator, avião, pinça, pasto reformado, pasto manutenção), gradeamento, plantio, fogo, construção/reforma de açude, construção/reforma/aterro de casa de sal, adubação, calagem, arranquio de capim duro, roço de pé de cerca, reforma/construção de cerca elétrica e convencional, herbicida em cerca, colchete, cancela.

## 5. Casos de teste dourados

Todos estão em [`casos-dourados.json`](casos-dourados.json), com tolerância de 1e-6. Os valores vêm da cópia da planilha; os casos CD-27 e CD-28 usam a fórmula da planilha com uma entrada trocada (marcados na nota).

| Caso | Cálculo | Entradas principais | Saída esperada |
|---|---|---|---|
| CD-01 | AEE | 6,66 ha × 90%; 19,36 ha × 60% | 5,994 ha; 11,616 ha |
| CD-02 | Área do módulo | 8 piquetes de 6,66 ha (1 com 90% e 7 com 95%) | 53,28 ha; AEE 50,283 ha |
| CD-03 | Suporte do pasto | 11.000 kg MS; dif. 6.500; safra 150 d; OF 5%; consumo 2,5%; cob. morta 2.000; dens. 90 | safra 600; seca 604,651; médio 602,740 kg PV/ha; consumida 5.500; resíduo 3.500 kg MS/ha = 38,89 cm |
| CD-04 | Suporte do pasto | 9.500; dif. 4.000; demais iguais | safra 733,333; seca 372,093; médio 520,548; consumida 4.750; resíduo 2.750 = 30,56 cm |
| CD-05 | Produção efetiva | 11.000 × 100% | 11.000 kg MS/ha |
| CD-06 | Peso do módulo | 126 garrotes × 306 kg + 20 bois × 450 kg | 146 cab; 47.556 kg; 325,726 kg |
| CD-07 | Peso da fazenda | 7 lotes, 447 cab | 145.314 kg; 325,087 kg |
| CD-08 | Carga do pasto | 126 cab × 325,726 kg ÷ 5,994 ha | 6.847,09 kg PV/ha |
| CD-09 | Carga do módulo | PV 41.041,5 + 6.514,5 ÷ 50,283 ha | 945,77 kg PV/ha |
| CD-10 | Suporte em cab. | 604,651 × 5,994 ÷ 325,087 | 11,149 cab |
| CD-11 | Suporte do módulo | 8 piquetes; peso fazenda 325,087; peso módulo 325,726 | 93,525 cab; 93,341 cab |
| CD-12 | Saldo | (604,651 − 6.847,09) × 5,994 ÷ 325,726 | −114,87 cab |
| CD-13 | Pasto contínuo | 8 vacas c/ cria × 296 kg em 2,55 ha, seca | suporte 3,206 cab; saldo −4,794; diferença −149,6% |
| CD-14 | Pasto contínuo | 87 bois × 400 kg em 15,972 ha, seca | suporte 14,858 cab; saldo −72,14; diferença −485,6% |
| CD-15 | UA/ha | 447 cab × 325,087 kg ÷ 450 ÷ 323,695 ha | carga 0,998 UA/ha; suporte da planilha 1,212 UA/ha |
| CD-16 | Carga × suporte da fazenda | carga 448,92 × suporte seca 432,95 kg PV/ha | **103,7%** |
| CD-17 | Relação do relatório (defeito) | 447 cab ÷ 543,07 cab | 82,3% (verde) |
| CD-18 | Médias ponderadas | 36 pastos | safra 698,44; seca 432,95; médio 542,06 kg PV/ha |
| CD-19 | Tamanho de lote | 4 lotes machos | Pasto 01: classe 2, limite 120, folga −6; Pasto 11: classe 1, 240, +129; Pasto 25: classe 2, 120, +45; Pasto 35: classe 3, 80, −7 |
| CD-20 | Indicadores | 7 de 17 pastos acima; 2 de 7 lotes acima | 58,8% (< 90%); 71,4% (< 97%) |
| CD-21 | Ganho do mês | 6,0 @/ano × 16% | 0,96 @; GMD 0,947 kg/d; 29,20 kg na projeção |
| CD-22 | Projeção e abate | Desponte, 306 kg, 126 cab, jan | 342,5 → … → 534,15 kg no mês 12: abate de 126 cab |
| CD-23 | Projeção e abate | Boi, 450 kg, 20 cab, jan | 476,8; 506,9; 532,0: abate no mês 3 |
| CD-24 | Projeção e abate | Repasse, 240 kg, 111 cab, jan | abate no mês 16 |
| CD-25 | Arrobas | 111 cab × 240 kg ÷ 30 | 8 @/cab; 888 @ |
| CD-26 | Capacidade do cocho | 5 m; 5 cm/cab | 100 cab |
| CD-27 | Ocupação | 8 piquetes; descanso 28 d | ocupação 4 d; ciclo 32 d; piquete 01: 3,81 d |
| CD-28 | Suporte nas águas | 600 kg PV/ha × 5,994 ÷ 325,087 | 11,063 cab |

## 6. Conflitos e lacunas

### 6.1 Com as decisões da Central

| # | Tema | Planilha | Central | Proposta |
|---|---|---|---|---|
| C-01 | **Faixas de lotação** | Verde ≤ 100%; amarelo 100–110%; vermelho > 110%; **não existe "sobrando pasto"** | D-882: < 70% sobrando; 70–100% ok; > 100% lotado | Pergunta ao dono (dúvida 2). Sugestão: manter D-882 e usar o 110% da planilha como "tolerância" do padrão Máxima |
| C-02 | **Base do suporte: época × mês** | Duas épocas (águas e seca) e **uma chave para a fazenda toda** | D-100: tabela kg MS/ha por capim × **12 meses**; D-310: carga suporte mensal viva | A fórmula da planilha vira o caso particular de 2 épocas. Pergunta (dúvida 1) |
| C-03 | **Oferta de forragem × aproveitamento** | OF de 5% do PV por dia (forragem ofertada) | D-100/D-101: oferta × aproveitamento ÷ consumo de 1 UA; D-103: aproveitamento por fazenda | São equivalentes: aproveitamento = consumo ÷ OF (2,5% ÷ 5% = 50%). Guardar **OF** (é o que o técnico usa) e derivar o aproveitamento, ou o contrário |
| C-04 | **Dados de forragem por pasto × por capim** | Potencial, diferimento, OF, safra, densidade digitados **por pasto** | D-100/D-356: tabela única nacional por capim; ajuste local com justificativa (D-048) | Tabela padrão por capim + ajuste por pasto com justificativa |
| C-05 | **Diferimento × vedação** | Diferimento é **forragem guardada** (kg MS/ha) que alimenta a seca; o pasto continua nas contas | D-331: pasto vedado **sai** das contas de oferta e lotação | Conceitos diferentes: vedação é "fora de uso", diferimento é "estoque de capim em pé". Precisa de um campo novo |
| C-06 | **Condição do pasto** | "% de produção efetiva" digitado | D-097: fator de condição (bom 1,0 / regular 0,8 / degradado 0,5) × (1 − % invasoras) | Mapear: % efetiva = fator de condição. Confirmar se a planilha também desconta invasoras (hoje não desconta) |
| C-07 | **Área efetiva** | AEE % digitado; pauzeira/pedra/brejo são só informativos | D-098: área descontando invasoras, calculada | Aceitar o % do técnico como entrada e mostrar a área calculada ao lado; ou calcular. Pergunta (dúvida 13) |
| C-08 | **Categorias** | Boi, Garrote, Bezerro, Bezerra, Vaca, Vaca de Leite, Novilha, Vaca c/ bez, Touro; e grupos Desponte e Repasse | D-906: 18 categorias com código (`garrote`, `boi_terminacao`, `vaca_com_cria`…) | Tabela de equivalência na migração; Desponte e Repasse viram **sistema/estratégia de terminação** (ou grupo de curva), não categoria |
| C-09 | **UA e peso** | Peso digitado por lote; sem pesagem não há número | D-140/D-906: peso da última pesagem ÷ 450; sem pesagem, UA da tabela "≈ estimado" | Compatível. A Central é mais rigorosa (D-043) |
| C-10 | **Unidade de exibição** | kg PV/ha AEE e cabeças | UA/ha (D-141) | Mostrar UA/ha (= kg PV/ha ÷ 450) e o saldo em cabeças, que é o número que o técnico usa |
| C-11 | **Módulo de rotação** | Existe: área do módulo, suporte e carga somados no módulo, ocupação e descanso | Não existe no glossário nem no modelo | Lacuna grande (seção 7). Pergunta (dúvida 5) |
| C-12 | **Programação de abate × Plano tático** | Projeção por curva de ganho mensal até o peso de venda | Plano tático com Entradas planejadas e dias de terminação (D-357); GMD de período/ciclo medido (D-142, D-143) | A curva mensal é útil para a **Projeção de rebanho** e para estimar o peso no mês (planejamento alimentar). Pergunta (dúvida 11) |
| C-13 | **Tratos culturais** | Serviço + área + mês + **custo R$/ha**; planejado × ocorrido | D-099a/D-327/D-328: produto + dose/ha; baixa de estoque | Juntar: operação com serviço, produto/dose **e** custo. Pergunta (dúvida 15) |
| C-14 | **Proprietário do gado** | Cada linha de lote tem dono (parceria, gado de terceiros) | Não previsto | Lacuna (dúvida 14) |
| C-15 | **Recomendação** | Saldo em cabeças por pasto ajuda a decidir movimento | D-099: sem sugestão automática de movimento | Compatível: o saldo é informação, a recomendação continua escrita pelo consultor |

### 6.2 Com o app atual (`src/features/pastures/`)

| # | App atual | Planilha | Consequência |
|---|---|---|---|
| A-01 | `usePastureAgronomic.ts`: `stocking_rate = cabeças × peso médio ÷ área total` | Carga = cab × peso ÷ **AEE** | O app usa a área total, não a efetiva: a carga do app sai **menor** que a da planilha (no Pasto 01, 10% menor) |
| A-02 | "Cap. (UA)" é **digitada** no cadastro do pasto (`capacity`) | Suporte é **calculado** da forragem | Nada do app atual calcula suporte; o número digitado não tem base (D-041, D-043) |
| A-03 | Guarda `effective_area_pct` (AEE %) e mostra a rosca de área efetiva | Igual | Dado aproveitável na migração |
| A-04 | Não guarda produção, diferimento, OF, safra, densidade, altura de entrada/saída | São as entradas do cálculo | Tudo isso é novo na Central |
| A-05 | Não tem módulo nem ocupação/descanso | Tem | Lacuna |
| A-06 | Espécies em nome científico (`brachiaria_brizantha`…) | Siglas (Bra, Dec, Mom…) | Precisa de tabela de tradução |

### 6.3 Defeitos da planilha (não copiar)

| # | Defeito | Efeito na cópia analisada |
|---|---|---|
| P-01 | **Suporte do módulo contado uma vez por lote**: com dois lotes no mesmo módulo, as duas linhas "x" mostram o suporte inteiro do módulo, e o relatório soma as duas | Suporte da fazenda inflado |
| P-02 | **Módulo sem lote fica fora do suporte da fazenda**: só a linha com "x" recebe o suporte do módulo | Suporte de 7 piquetes (módulos 3 e 5) some do total |
| P-03 | Efeito de P-01 + P-02 no indicador | O relatório mostra **82,3%** de carga:suporte (verde); o cálculo correto, com as próprias fórmulas de kg PV/ha da planilha, dá **103,7%** (448,92 ÷ 432,95), ou seja, **lotado** pela D-882 (CD-16, CD-17) |
| P-04 | Carga em cabeças do módulo repetida em cada linha "x" | Rel. Analítico soma 724 cab, mas a fazenda tem 447 |
| P-05 | Ganho em kg = @ × **30,42** (dias do mês); o GMD usa @ × 30 | Projeção de peso 1,4% acima do certo |
| P-06 | Peso médio do rebanho por mês conta o lote já abatido como 0 kg | Média mensal cai artificialmente depois dos abates |
| P-07 | Ocupação em pasto contínuo divide por (0 − 1) | Valor negativo/sem sentido |
| P-08 | Forrageiras repetidas com códigos diferentes (Bra/Col = 10 e 12; Col = 7 e 13) | O `VLOOKUP` pega sempre a primeira |
| P-09 | Controle de Rebanho só reconhece códigos (Vc Par, Nov >10…) que não estão na lista de categorias | Boi, Garrote, Vaca c/ bez não entram no resumo por categoria (só os 111 bezerros aparecem) |
| P-10 | Rel. Manejo Sintético: coluna "Categoria" busca a coluna errada | Mostra cabeças no lugar da categoria |
| P-11 | Manutenção: "% Área" divide por um intervalo de células | Valor errado |
| P-12 | Classe de tamanho de lote usa o peso médio **do módulo**, não o do lote | Lote de bois num módulo com garrotes é classificado como garrote |
| P-13 | Indicadores em tabelas dinâmicas com cache antigo (suporte 564,81 cab × 543,07 atual) | Painel desatualizado sem aviso |
| P-14 | Pasto vazio conta como "dentro do suporte" no % de pastos adequados | Indicador sobe por ter pasto vazio |

## 7. Proposta: como isso vira o domínio

Tudo é **função pura** no `@central/dominio` (ADR 0010, seção 4), testada a partir dos casos dourados (TDD: cada `CD-xx` vira um teste com o nome da regra). Nenhuma função lê banco ou relógio.

### 7.1 Objetos de valor (construtoras que validam e devolvem `Resultado`)

| Objeto | Contexto | Regra da construtora |
|---|---|---|
| `Hectares` (já previsto) | compartilhado | > 0 |
| `Fracao` (0 a 1) | compartilhado | AEE %, produção efetiva %, OF, consumo % PV, distribuição mensal |
| `KgMsPorHa` | pastagem | ≥ 0 |
| `KgPvPorHa` | pastagem | ≥ 0; converte para `UaPorHectare` (÷ 450) |
| `UaPorHectare` (já previsto) | pastagem | ≥ 0 |
| `Quilos`, `Cabecas` (já previstos) | compartilhado / rebanho | ≥ 0 |
| `Arrobas` | rebanho | kg PV ÷ 30 (nome explícito: `arrobasDePesoVivo`) |
| `Epoca` | pastagem | `'aguas' \| 'seca'` (enquanto a dúvida 1 não muda para mês) |
| `Dias` | compartilhado | inteiro ≥ 0 |
| `PesoMedio` | rebanho | `{ quilos, origem: 'pesagem' \| 'estimado' }` (D-043, D-140) |

### 7.2 Funções puras por contexto

**`pastagem/`** (capacidade de suporte, lotação, módulo)
- `areaEfetiva(areaFormada, aee)` → `Hectares` (CD-01).
- `areaDoModulo(pastos)` → `{ area, areaEfetiva }` (CD-02).
- `producaoEfetiva(potencial, fracaoEfetiva)` (CD-05).
- `suporteDeSafra({ producaoEfetiva, diferimento, diasDeSafra, ofSafra })`, `suporteDeEntressafra({ diferimento, diasDeSafra, ofEntressafra })`, `suporteAnualMedio(...)` → `KgPvPorHa` (CD-03, CD-04).
- `forragemConsumidaNoAno`, `residuoFinalDaSeca` (kg e cm) (CD-03, CD-04).
- `suporteNaEpoca(pasto, epoca)` (CD-28).
- `cargaDoPasto({ cabecas, pesoMedio, areaEfetiva })` e `cargaDoModulo(pastos)` → `KgPvPorHa` (CD-08, CD-09).
- `suporteEmCabecas({ suporte, areaEfetiva, pesoMedio })` e `saldoEmCabecas(...)` (CD-10 a CD-14, CD-28).
- `relacaoCargaSuporte(carga, suporte)` e `classificarLotacao(relacao, faixas)` → `'sobrando' | 'ok' | 'lotado'`, com as faixas do **padrão Máxima** como parâmetro (D-882 hoje; o 110% da planilha se o dono escolher) (CD-16).
- `cargaSuporteDaFazenda(pastos, lotes, epoca)`: soma **cada piquete uma vez**, inclusive módulos vazios, e exclui vedados (D-331). Corrige P-01 a P-04 (CD-16; o CD-17 fica como teste do defeito **que não pode voltar**).
- `ocupacaoDoModulo({ piquetes, descanso })` → ocupação média, ciclo e ocupação por piquete; recusa módulo com menos de 2 piquetes (CD-27, corrige P-07).
- `sinalDeAltura({ alturaMedida, alturaDeEntrada, alturaDeSaida })` → `'pode_entrar' | 'pastejando' | 'tirar_gado'` (só depois da dúvida 8).

**`rebanho/`**
- `pesoMedioPonderado(composicao)` → `PesoMedio` (CD-06, CD-07).
- `arrobasDePesoVivo(quilos)` (CD-25).

**`planejamento/`** (projeção de rebanho)
- `ganhoDoMes(curva, mes)` em @ e kg, com **30 kg/@** (corrige P-05; o CD-21 guarda os dois números para a decisão do dono).
- `projetarPeso({ pesoInicial, curva, pesoDeVenda, mesInicial, meses })` → pesos por mês e `mesDeSaida` (CD-22 a CD-24).

**`acompanhamento/`** (indicadores e metas)
- `classeDeTamanhoDeLote(sexo, pesoMedio, tabela)` e `folgaDoLote(...)` (CD-19, usando o peso **do lote** depois da dúvida 10).
- `percentualDePastosDentroDoSuporte(...)` e `percentualDeLotesAdequados(...)` (CD-20), contando só pastos ocupados (corrige P-14, após confirmação).

**`estrutura/`**
- `capacidadeDoCocho(metros, cmPorCabeca)` (CD-26).

**`nutricao/`** (planejamento alimentar, D-101/D-102): reaproveita `suporte*` e `cargaDoPasto` como oferta × demanda em kg MS: demanda = cabeças × peso × consumo % PV; oferta = forragem disponível ÷ dias. As mesmas funções, outra soma.

### 7.3 Padrões Máxima novos (versionados, D-046/D-047)

| Padrão | Conteúdo inicial (da planilha) |
|---|---|
| Parâmetros de forragem por capim | potencial, diferimento, densidade, OF safra/seca, período de safra (seção 4.2), com ajuste local por pasto com justificativa (D-048) |
| Alturas de entrada e saída por capim | seção 4.1 (sem as repetições) |
| Consumo % PV | 2,5% (por categoria, D-102) |
| Curvas de ganho por grupo | seção 4.3 |
| Tamanho máximo de lote por classe | seção 4.4 |
| Faixas de carga:suporte | D-882, ou 100%/110% da planilha |
| Metas de manejo | 90% dos pastos dentro do suporte; 97% dos lotes de tamanho adequado |

### 7.4 Dados novos no modelo (para a spec 0003)

`modulo_pastejo` (fazenda, nome, descanso em dias) e `pasto.modulo_id`; em `pasto` ou numa tabela de parâmetros por pasto: `aee_fracao`, `producao_potencial_kg_ms_ha`, `producao_efetiva_fracao`, `diferimento_kg_ms_ha`, `cobertura_morta_kg_ms_ha`, `densidade_kg_ms_cm`, `of_safra`, `of_seca`, `dias_de_safra`; na avaliação de pasto (D-095), a `altura_cm` medida já está prevista.

## 8. Dúvidas para o dono

1. **Duas épocas ou mês a mês?** A planilha divide o ano em águas (150 dias) e seca (215 dias), e o técnico escolhe uma chave para a fazenda toda. A Central decidiu fazer mês a mês (uma tabela de capim com 12 valores). Exemplo: o Pasto 01 aguenta 600 kg de peso vivo por hectare nas águas e 605 na seca; no mês a mês, outubro e março teriam números diferentes. Qual dos dois a Central deve seguir?
2. **Quando o pasto está lotado?** A planilha pinta verde até 100% do suporte, amarelo até 110% e vermelho acima disso. A Central decidiu (D-882): abaixo de 70% "sobrando pasto", de 70% a 100% "ok" e acima de 100% "lotado". Um pasto com 105% fica amarelo na planilha e "lotado" na Central. Qual regra vale? Quer manter os 10% de tolerância?
3. **Quem informa a produção do pasto?** Na planilha, o técnico digita para cada pasto quanto ele produz (11.000 kg de capim seco por hectare no ano) e quanto fica guardado para a seca (6.500). Na Central a ideia é uma tabela padrão por capim. Pode ser a tabela padrão e o técnico ajusta pasto por pasto, com justificativa?
4. **Oferta de 5% e consumo de 2,5%**: na planilha, cada kg de boi precisa ter 50 g de capim seco à disposição por dia (5%) e come 25 g (2,5%). Esses números são da Máxima para todo mundo ou mudam por fazenda? Nas linhas vazias da planilha aparecem 7,3% e 6,3%.
5. **Módulos de rotação**: a planilha agrupa piquetes em módulos e calcula o módulo inteiro. Na fazenda analisada há módulos de 8 piquetes. A Central precisa ter módulo? E, ao conferir as contas, achamos um erro: com dois lotes no mesmo módulo, o suporte do módulo é contado duas vezes, e módulo sem gado some do total. Na fazenda analisada, o relatório mostra 82% (verde), mas a conta certa dá 104% (lotado). Podemos corrigir na Central?
6. **Peso para transformar suporte em cabeças**: a planilha calcula o suporte em cabeças com o peso médio da fazenda (325 kg) e depois corrige pelo peso do lote. Na Central, o peso vem da última pesagem do lote. Tudo bem usar sempre o peso do lote (e "≈ estimado" quando não há pesagem)?
7. **Arroba na projeção de peso**: para passar arroba para kg, a planilha multiplica por 30,42 (os dias do mês), e no ganho diário usa 30. A diferença é de 1,4%: um boi de 450 kg chega a 532 kg em abril em vez de 531. Era para ser 30 kg por arroba?
8. **Altura de entrada e saída**: a planilha mostra a altura medida ao lado das alturas certas do capim (braquiarão entra com 45 cm e sai com 25 cm), mas não diz o que fazer. A Central deve avisar "pode entrar gado" e "hora de tirar o gado"? E a tabela de alturas tem capins repetidos e capins sem altura (angola, misturas): pode completar?
9. **Cobertura morta**: a planilha pede 2.000 kg de palhada por hectare e usa só para ver quanto sobra no fim da seca (38 cm no Pasto 01). Isso vira um alerta ("o pasto vai terminar a seca abaixo de X cm")?
10. **Tamanho máximo de lote**: a planilha limita os lotes por peso (bezerros até 240 cabeças, garrotes 120, engorda 80, bezerras 360, novilhas/vacas 180). Isso é padrão da Máxima? E a classe deve vir do peso do próprio lote? (Hoje um lote de bois num módulo com garrotes é tratado como garrote.)
11. **Programação de abate**: a planilha projeta o peso mês a mês com uma curva de ganho (16% do ganho do ano em janeiro, 0% em setembro…) e marca o mês em que o lote chega a 525 kg. A Central já tem o Plano tático. A curva de ganho por mês deve entrar na projeção do rebanho e no planejamento alimentar?
12. **Impedimento = pasto vedado?** A planilha tira o pasto com impedimento do suporte. É o mesmo que "pasto vedado ou em reforma" da Central?
13. **Área efetiva**: na planilha o técnico digita "90% do pasto é útil". A Central planejou calcular descontando as invasoras. Fica o número do técnico, o calculado, ou os dois lado a lado?
14. **Dono do gado**: a planilha registra o proprietário de cada lote (gado de parceria ou de terceiros) e tem relatório por proprietário. A Central precisa disso?
15. **Tratos com custo**: a planilha planeja os tratos com serviço (roço, gradeamento, adubação…) e custo por hectare. A Central planejou produto e dose. Precisamos dos dois (serviço com custo, e produto com dose)?
16. **Pendências que estavam abertas na planilha**: relatório de estoque de gado; carga média da fazenda nas águas e na seca usando a programação de abate; nome do responsável do retiro; peso médio de um grupo filtrado. Alguma delas é importante para os 15 dias?
17. **Desponte e Repasse**: a planilha trata como grupos de ganho de peso (7,5 e 6 arrobas por ano). Na Central, são formas de terminação (como confinamento e semiconfinamento) ou categorias?

## 9. O que dizem as abas "Considerações Gerais" e "Dúvidas"

**Considerações Gerais** (orientação técnica, sem fórmula):
- Medir a altura em **5 pontos por pasto**; com pastejo desuniforme, 5 nas áreas pouco pastejadas e 5 nas muito pastejadas; conferir a média com o pessoal de campo no giro.
- Fazenda de cria: vacada em pasto com boa oferta; sem observação de cio e IA, entrar com touro; vacada com bezerro em lugar sujo e afastado: aplicar antiparasitário nos bezerros.
- Para definir a **OF %**: ver se a altura de entrada nas águas foi respeitada e se o pasto tem **pelo menos 2.000 kg MS/ha**; depois uniformidade do pastejo, topografia, área, limpeza, forrageira e cobertura morta.
- **Descanso**: começar com 15 dias até a safra firmar (150 a 200 mm de chuva), depois 21 e 30 dias; *Panicum* aguenta 21 dias por mais tempo que as braquiárias.

**Dúvidas** (31 itens do autor da planilha; 27 marcados "ok"): as já resolvidas explicam escolhas da planilha (suporte em cabeças pelo peso médio; módulo somado pelo pasto base; diferimento subtraído do potencial nas águas; impedimento tira o pasto do suporte; aviso de pasto repetido). As **abertas** são: relatórios de estoque de gado; carga média da fazenda nas águas e na seca pela programação de abate; nome do responsável do retiro; peso médio do rebanho filtrado. Duas "ok" não têm fórmula correspondente: ponderar a OF pela altura e pela cobertura morta, e a altura que o pasto deve ter no fim da seca (só existe o resíduo em cm).

## 10. Explicação para o dono

A planilha da Máxima faz uma conta simples e boa: quanto capim seco cada pasto produz no ano, quanto fica guardado para a seca, e quanto capim cada quilo de boi precisa ter à disposição por dia. Com isso ela diz quantos quilos de boi (e quantas cabeças) cada pasto aguenta nas águas e na seca, compara com o gado que está lá e mostra quantas cabeças sobram ou faltam. Também projeta o peso de cada lote mês a mês até o abate. Conferimos todas as contas, uma por uma, e elas batem. Achamos alguns erros que a Central não vai repetir; o mais importante é que, quando há dois lotes no mesmo módulo, o pasto é contado duas vezes, e módulo sem gado some da conta: na fazenda analisada o relatório mostrava 82% (tudo bem), mas a conta certa dá 104% (lotado). Para a Central reproduzir a metodologia, precisamos que você responda 17 perguntas simples (seção 8). As principais: se a conta é por época (águas e seca) ou mês a mês; qual faixa de cor vale para "lotado"; e se a Central deve ter módulos de rotação.
