# Central Máxima · Registro de decisões de produto

> Dono: @jvsurmano123 · Registro: 27/11/2026 · Status: **em descoberta** (nenhuma linha de código até o mapa fechar)
> Origem: rodadas de perguntas de descoberta de produto (sessão de 27/11/2026), a issue #120 e a [ADR 0004](../../adr/0004-central-maxima-evoluir-o-sal.md).
> Regra deste documento: cada decisão tem um código `D-xxx` e é citada por ele em spec, ADR e PR. Para mudar uma decisão, **não apague**: marque como _Substituída por D-yyy_ e registre a nova. Decisões já substituídas estão na seção 22.

---

## Sumário

1. [Visão e contexto](#1-visão-e-contexto)
2. [A Máxima](#2-a-máxima)
3. [Escopo: dentro e fora](#3-escopo-dentro-e-fora)
4. [Princípios do produto](#4-princípios-do-produto)
5. [Pessoas, papéis e acesso](#5-pessoas-papéis-e-acesso)
6. [Fundação de dados](#6-fundação-de-dados)
7. [Rebanho e eventos](#7-rebanho-e-eventos)
8. [Nutrição: PAN, instrução de campo e fechamento de consumo](#8-nutrição-pan-instrução-de-campo-e-fechamento-de-consumo)
9. [Pastagem: avaliação, carga suporte e tratos culturais](#9-pastagem-avaliação-carga-suporte-e-tratos-culturais)
10. [Planejamento alimentar](#10-planejamento-alimentar)
11. [Insumos, estoque e projeção](#11-insumos-estoque-e-projeção)
12. [Confinamento, Plano Tático e MaxSync](#12-confinamento-plano-tático-e-maxsync)
13. [Calendário sanitário](#13-calendário-sanitário)
14. [Indicadores e fórmulas](#14-indicadores-e-fórmulas)
15. [Metas e saúde do cliente](#15-metas-e-saúde-do-cliente)
16. [PBC · Painel de Bordo do Cliente](#16-pbc--painel-de-bordo-do-cliente)
17. [Entregas (ciclo de vida dos produtos)](#17-entregas-ciclo-de-vida-dos-produtos)
18. [Rotina do consultor, gestor e diretoria](#18-rotina-do-consultor-gestor-e-diretoria)
19. [Alertas e avisos](#19-alertas-e-avisos)
20. [App da fazenda, mapas e offline](#20-app-da-fazenda-mapas-e-offline)
21. [Relatórios, exportação, API, MCP, LGPD e auditoria](#21-relatórios-exportação-api-mcp-lgpd-e-auditoria)
22. [Decisões substituídas](#22-decisões-substituídas)
23. [Diagnóstico do sistema atual](#23-diagnóstico-do-sistema-atual)
24. [Consequências técnicas e alertas de escopo](#24-consequências-técnicas-e-alertas-de-escopo)
25. [Pendências, materiais e próximos tópicos](#25-pendências-materiais-e-próximos-tópicos)

---

## 1. Visão e contexto

O sistema atual (app "Sal") nasceu como protótipo para o **dono da fazenda e seus funcionários** lançarem dados e verem um painel. A Central Máxima muda o centro de gravidade:

- **Os dados continuam sendo coletados na fazenda**, pelo app de campo, que funciona offline.
- **Cada consultor da Máxima gerencia a sua carteira de clientes** numa central: distribuição de sal, pastagens, plano tático, insumos e projeções, além das ferramentas de trabalho dele (agenda, visitas, plano de ação, metas).
- **Gestores e diretoria** acompanham a equipe, a carteira e a previsão de núcleo.

Hoje os dados **não conversam entre si** (ver seção 23). A Central precisa ser um produto profissional com **um modelo de dados único**, em que cada produto de consultoria é uma camada sobre os mesmos dados.

| Código | Decisão |
|---|---|
| D-001 | Nenhuma linha de código até todos os pontos da Central estarem definidos e documentados. |
| D-002 | **Refatoração liberada**: o produto pode passar por reformas completas para ficar profissional, desde que **não se percam os conceitos e as funcionalidades** existentes. Isso revisa a premissa "evoluir sem reescrever" da ADR 0004, e uma ADR nova vai registrar o caminho técnico (seção 24). |
| D-003 | Todos os dados de todas as partes devem conversar entre si: um modelo integrado, sem ilhas, sem duplicidade e sem números digitados que poderiam ser calculados. |

## 2. A Máxima

| Código | Decisão / fato |
|---|---|
| D-010 | A Máxima Agronegócios atende o agro brasileiro com **3 produtos principais**: (1) consultoria orçamentária e técnica de fazendas de pecuária ou integração; (2) venda de nutrição personalizada (**núcleos**); (3) venda de software. Também tem o **MaxScan** (diagnóstico de propriedades) e o **MaxSync** (controle de confinamento). |
| D-011 | Receita: **mensalidade recorrente** de consultoria + **venda de nutrição**. |
| D-012 | Tamanho: **15 consultores**, vários gestores, **mais de 50 clientes ativos** em todas as regiões. Sede em Goiânia. Só 15 fazendas estão no app hoje. |
| D-013 | Operações atendidas: **cria**, **recria/engorda a pasto**, **confinamento/terminação intensiva** (confinamento, semiconfinamento, sequestro) e **integração lavoura-pecuária (ILP)**. |
| D-014 | A Central é de uso **exclusivo da Máxima** (não é plataforma para várias consultorias). |
| D-016 | **Por que o cliente renova**: resultado zootécnico, economia de custo, organização e controle, e presença do consultor. |
| D-017 | **Por que o cliente cancela**: não enxerga resultado, preço, a fazenda não executa o plano, e pouco contato. A Central precisa atacar os quatro: mostrar resultado (D-167), mostrar custo, medir a execução da fazenda e cobrar a rotina do consultor. |
| D-018 | **Cliente típico**: **2 mil a 10 mil cabeças**, com capataz e equipe. |
| D-019 | **Como medir o sucesso da Central**: retenção de clientes (antes e depois da Central), uso real (fazendas lançando toda semana, consultores usando todo dia), entregas e visitas em dia, e evolução média dos indicadores da carteira. |
| D-015 | Os produtos de consultoria são vendidos em **pacote único**: todo cliente recebe todos. |

## 3. Escopo: dentro e fora

**Produtos de consultoria (do slide da Central Máxima):**

| Código | Produto | Resumo |
|---|---|---|
| D-020 | **PAN** (Programa Anual de Nutrição) | Suplemento e consumo-alvo por categoria × mês (seção 8). |
| D-021 | **Fechamento de consumo e ajuste de fórmula** | Fechamento mensal real vs. alvo, com sugestão de ajuste (seção 8). |
| D-022 | **PBC** (Painel de Bordo do Cliente) | Painel da fazenda (seção 16). |
| D-023 | **Tratos culturais** | Plano de manutenção/reforma de pasto (seção 9). |
| D-024 | **Fechamento de carga suporte (manejo)** | Lotação vs. capacidade por pasto (seção 9). |
| D-025 | **Planejamento alimentar** | Orçamento forrageiro em matéria seca (seção 10). |
| D-026 | **Calendário sanitário sugerido** | Aplicações por categoria × mês (seção 13). |

**Ferramentas do consultor:** agenda de visitas, relatório de visita, plano de ação/tarefas, metas e indicadores, assistente de implantação (D-027).

**Projeções:** projeção de rebanho → projeção de insumos → previsão de núcleo (D-028).

**Fica FORA da Central:**

| Código | Fora | Observação |
|---|---|---|
| D-030 | Consultoria orçamentária (orçamento, receitas, caixa) | Continua em outra ferramenta. |
| D-031 | MaxScan | Fora por enquanto. |
| D-032 | "Venda de software" | É outro produto, sem relação com este app. Por isso, **toda fazenda no sistema é cliente de consultoria**. |
| D-033 | Gestão da lavoura (talhões, safras, produtividade agrícola) | A lavoura entra só como oferta de alimento (D-101). |
| D-034 | Controle de ração do confinamento (trato, dieta, vagão, leitura de cocho) | Fica no **MaxSync** (seção 12). |
| D-035 | Reprodução (estação de monta, diagnóstico de gestação, IATF) | Fora agora; só nascimentos e desmama. |
| D-036 | NDVI / imagem de satélite para condição de pasto | Depois da v1. |
| D-037 | Dados do Painel antigo | **Descartados**: a Central começa limpa nesse aspecto. O Painel será desligado. |

## 4. Princípios do produto

| Código | Princípio |
|---|---|
| D-040 | **A fazenda lança o operacional; o consultor planeja.** O consultor **vê tudo** das fazendas da carteira, mas **edita só planejamento** (PAN, projeções, metas, tabelas, planos). Exceções: a fórmula de suplemento (D-085) e os lançamentos de campo feitos durante a visita (D-318). |
| D-041 | **Dado calculado não é digitado.** Indicadores, confinamento, lotação e realizado do plano tático saem dos eventos, não de lançamentos agregados. |
| D-042 | **Plano vivo + versão entregue.** Todo produto é um plano vivo no sistema e, ao ser entregue, gera uma versão congelada (PDF com data e versão). |
| D-043 | **Número sem base é mostrado como tal.** Quando falta dado, a tela mostra "sem pesagem" ou "estimado", e nunca um número inventado. É o caso do "Peso médio: 8 kg" do Painel antigo. |
| D-044 | **Padrão Máxima comparável.** Categorias, catálogo de insumos, tabelas de forragem, tolerâncias e núcleo de metas são padrões da Máxima, para que a carteira inteira seja comparável. |
| D-046 | **Governança dos padrões Máxima**: um papel de **diretoria técnica** mantém todos os padrões (categorias, tabela de forragem, % PV, tolerâncias, fatores de condição, modelos sanitários, núcleo de metas, faixas de semáforo, limites de alerta, calendário de prazos, catálogo de insumos, roteiro de visita, causas de morte) numa área de configuração. Gestores e consultores só usam. |
| D-047 | **Padrões têm versão.** Uma mudança vale na hora para os **cálculos vivos** (carga suporte, alertas). Os **planos publicados mantêm a versão que usaram**, e o consultor recebe aviso para revisar, se quiser. |
| D-048 | O consultor pode fazer um **ajuste local de padrão para um cliente, com justificativa registrada**. Se o ajuste afetar a comparabilidade, o cliente **sai do benchmark** naquele indicador. |
| D-400 | **Identidade visual = marca Máxima Agronegócios** (verde, marrom e dourado, como no slide e nos tokens do `AGENTS.md`). O `DESIGN.md` atual descreve a marca Datashake e **precisa ser reescrito para a Máxima** antes de qualquer tela nova. |
| D-401 | **Nome único: "Central Máxima"**. É um só app/PWA, e cada pessoa vê o que o seu papel permite (fazenda, consultor, gestor, diretoria). |
| D-402 | **Tema claro e escuro**: segue o aparelho, com opção manual. |
| D-403 | **Vocabulário (30/11/2026)**: sal/suplemento no cocho = **Distribuição**; Produto de consultoria enviado ao Cliente = **Entrega**. Isso **substitui** a regra da #120 ("entrega só para suplemento", citada na ADR 0004). Os termos oficiais da Central estão no [`GLOSSARY.md`](../../../GLOSSARY.md). |
| D-045 | **Uso em dois mundos.** O consultor usa o celular no campo (offline) e o PC no escritório, e as duas experiências são de primeira classe. |

## 5. Pessoas, papéis e acesso

| Código | Decisão |
|---|---|
| D-050 | Hierarquia da Máxima em **3 níveis**: **diretoria** (vê tudo) > **gestor** por região/equipe (vê os consultores e clientes dela) > **consultor** (vê só a própria carteira). |
| D-051 | Cada cliente tem um **consultor responsável** e pode ter um **consultor secundário** (apoio ou férias) com o mesmo acesso. |
| D-052 | **Dono e funcionários da fazenda continuam no app atual**, com o acesso que já têm. Eles ganham o PBC e o plano de ação (D-160, D-183). |
| D-053 | Perfis da fazenda: **perfis padrão** (dono/admin, gerente, capataz, vaqueiro, suplementador, só leitura), e o **admin da fazenda liga e desliga permissões por usuário**. |
| D-058 | **Matriz de permissões padrão da fazenda** (o admin ajusta por pessoa, D-053). Tabela logo abaixo desta. |
| D-054 | Dentro da fazenda, **só dono/admin e gerente veem valores em R$** (preços, custos). _O gerente foi incluído na rodada de permissões._ |
| D-335 | **Correção do próprio lançamento**: quem lançou corrige livremente **até o mês ser fechado**. Depois, só admin/gerente. **Confirmado em 30/11/2026:** "mês fechado" = o consultor **entregou o fechamento de consumo** daquele mês. |
| D-336 | **Excluir**: só o **admin apaga**, com registro na auditoria (D-216). |
| D-337 | **O consultor sugere a correção** de um lançamento suspeito (ex.: 500 sacos em vez de 5): marca o lançamento e sugere o valor, e o admin/gerente aceita. |
| D-055 | Aprovação do admin da fazenda para: transferência entre pastos (já existe), **compra e venda de animais**, **abate** e **ajuste de estoque**. |
| D-056 | Cliente que cancela: a fazenda fica **inativa, com histórico preservado** (para eventual retorno e para os números da Máxima). |
| D-057 | O capataz continua limitado aos retiros dele, como hoje. |

**Matriz padrão (D-058)** — ✅ pode · ⏳ pode, sujeito à aprovação (D-055) · — não pode

| Ação | Dono/admin | Gerente | Capataz | Vaqueiro | Suplementador | Só leitura |
|---|---|---|---|---|---|---|
| Cocho/sal (distribuição) | ✅ | ✅ | ✅ | — | ✅ | — |
| Pesagem, nascimento, morte, desmama | ✅ | ✅ | ✅ | ✅ | — | — |
| Avaliação de pasto, chuva | ✅ | ✅ | ✅ | ✅ | — | — |
| Baixa sanitária | ✅ | ✅ | ✅ | ✅ | — | — |
| Baixa de tratos culturais | ✅ | ✅ | ✅ | — | — | — |
| Transferência entre pastos | ✅ | ⏳ | ⏳ | ⏳ (pedido) | — | — |
| Compra/venda de animais, abate | ✅ | ⏳ | ⏳ | — | — | — |
| Batida de suplemento | ✅ | ✅ | — | — | ✅ | — |
| Entrada e baixa de insumo | ✅ | ✅ | — | — | ✅ | — |
| Ajuste de estoque (inventário) | ✅ | ⏳ | — | — | — | — |
| Aprovar | ✅ | ✅ | — | — | — | — |
| Ver PBC e entregas | ✅ | ✅ | — | — | — | ✅ |
| Ver valores em R$ | ✅ | ✅ | — | — | — | — |
| Marcar ações do plano como feitas | ✅ | ✅ | se responsável | se responsável | se responsável | — |

_O capataz e os demais perfis de campo não veem o PBC por padrão. O admin pode liberar._

**Lado da Máxima**

| Código | Decisão |
|---|---|
| D-338 | O **gestor só vê, comenta e aprova** (para consultores marcados, D-171). Ele **não edita nem publica** planos dos clientes. |
| D-339 | O **consultor secundário edita rascunhos e registra visitas**, mas **não publica nem entrega**: só o responsável faz isso. |
| D-340 | O **gestor cadastra consultores da sua equipe e distribui a carteira** da região; a diretoria pode fazer isso em qualquer região. |
| D-341 | O **consultor cadastra cliente novo livremente** e já começa a implantar. |
| D-342 | **Ausência do responsável** (férias etc.): o **gestor troca o responsável temporariamente**, e essa pessoa publica e entrega no período. |
| D-343 | Cliente identificado por **CPF/CNPJ** do produtor. O sistema **bloqueia duplicado** e **avisa o gestor** de cada cliente novo. |
| D-344 | **Um cliente (produtor/empresa) pode ter várias fazendas.** Contrato e carteira são **por cliente**; o PBC mostra **por fazenda ou consolidado**. A espinha da seção 6 passa a ser **Cliente → Fazenda → Retiro → …** |
| D-345 | Num cliente com várias fazendas, **todos os planos são por fazenda** (projeção, PAN, metas, tratos, sanitário, estoque). O consolidado do cliente é a soma (ex.: núcleo do cliente = soma das fazendas). |
| D-346 | **Transferência entre fazendas do mesmo cliente** é um evento próprio (não é compra/venda): tira o lote de uma fazenda e coloca na outra, mantendo o histórico. As projeções consideram esse fluxo. |
| D-347 | A **frequência de visita contratada é por fazenda**. |
| D-348 | **Um usuário da fazenda pertence a uma única fazenda** (como hoje). O dono vê todas pelo consolidado do cliente. |

| Ação | Consultor resp. | Consultor sec. | Gestor | Diretoria | Diretoria técnica |
|---|---|---|---|---|---|
| Ver dados dos clientes | carteira | clientes onde é secundário | região | todos | todos |
| Editar rascunho de plano | ✅ | ✅ | — | — | — |
| Publicar plano / entregar | ✅ | — | — | — | — |
| Aprovar entrega (consultor marcado) | — | — | ✅ | ✅ | — |
| Lançar dados de campo na visita (D-318) | ✅ | ✅ | — | — | — |
| Cadastrar cliente | ✅ | — | ✅ | ✅ | — |
| Cadastrar consultor / distribuir carteira | — | — | região | todos | — |
| Quebrar trava de rascunho (D-222) | — | — | ✅ | ✅ | — |
| Editar padrões Máxima (D-046) | — | — | — | — | ✅ |
| Benchmark | carteira | — | região | todos | todos |

## 6. Fundação de dados

A espinha dorsal única que todos os produtos usam:

```
Cliente (CPF/CNPJ, contrato, consultores) → Fazenda → Retiro → Pasto / Curral → Lote (composição por categoria, era, cochos)
        → Eventos (compra, venda, nascimento, desmama, morte, transferência, mudança de categoria, pesagem, abate)
        → Consumo (distribuição por cocho, baixas de insumo) → Estoque (catálogo de insumos)
Planos por cima: Plano Tático · Projeção de rebanho · PAN · Tratos · Sanitário · Dieta planejada · Planejamento alimentar
             → Projeção de insumos → Previsão de núcleo
```

| Código | Decisão |
|---|---|
| D-060 | **Categoria animal** é uma **lista padrão Máxima fixa**, comparável entre fazendas. Ela deixa de ser texto livre. A lista oficial ainda precisa ser enviada pela Máxima (seção 25). |
| D-061 | **Lote com composição**: um lote pode ter várias categorias, e cada linha tem cabeças, sexo e peso. |
| D-062 | **Histórico do lote**: pasto, categoria, suplemento e peso passam a ter histórico por evento. Hoje só existe o valor atual, que reescreve o passado. |
| D-063 | Controle **por lote com era** (mês/ano de nascimento do grupo), **sem brinco individual**. |
| D-064 | **Currais** são um cadastro separado (dentro do sistema de terminação), distinto dos pastos. |
| D-065 | **Um lote pode ter vários cochos**, um por suplemento (ex.: cocho geral + creep privativo), e cada cocho registra as categorias que atende. |
| D-066 | **Vínculo consultor ↔ fazenda** com acesso protegido no banco. Gestores e diretoria herdam o acesso pela hierarquia (D-050). |
| D-067 | **Catálogo Máxima central de insumos**, com unidade, tipo e prazo de entrega padrão, mais **itens próprios da fazenda**. Os itens próprios não somam nas visões de carteira. |
| D-068 | **Núcleos Máxima** fazem parte do catálogo central e entram como **ingrediente** nas fórmulas da fazenda. |
| D-069 | **Unidades padronizadas** (kg, g/cab/dia, sacos com peso definido), acabando com a mistura atual de ton/kg/saco. |

## 7. Rebanho e eventos

| Código | Decisão |
|---|---|
| D-070 | A mudança de categoria acontece por **evento registrado pela fazenda** (desmama, apartação, parição etc.), com **sugestão automática por idade** a partir da era ("estes animais já têm idade de desmama"). |
| D-071 | **Pesagem**: peso médio por lote/categoria, lançado pela fazenda. É um módulo novo. |
| D-072 | **Desmama** é um evento **sem peso**: bezerros mudam de categoria/lote. |
| D-073 | **Compra e venda de animais vivos** são eventos com **lote e peso**. A compra cria ou abastece um lote (cabeças, categoria, era, peso) e a venda tira cabeças de um lote. Isso **substitui o lançamento mensal agregado de "Reposição"**. |
| D-074 | **Abate** é registrado com o **romaneio do frigorífico**: cabeças, peso vivo, peso de carcaça, rendimento e PDF anexo. |
| D-075 | **Projeção de rebanho completa**, por categoria × mês: nascimentos, desmama, mudanças de categoria, compras, vendas e abates do plano tático. |
| D-076 | Os índices da projeção (natalidade, mortalidade, desmama, descarte, compras/vendas) são **calculados pelo sistema a partir dos últimos 12 meses** e **ajustados pelo consultor**. |
| D-077 | **Um cenário oficial** de projeção por ano, que alimenta PAN, insumos e alimentar. |
| D-078 | Horizonte de todos os planos: **ano civil (jan–dez)**. |
| D-330 | **Transferência**: o lote inteiro muda de local e o **histórico registra** a mudança. Transferência **parcial divide o lote** (cria um novo), e juntar lotes no mesmo pasto **funde** os lotes, tudo com histórico. |
| D-332 | **Dois lotes no mesmo pasto**: ao transferir para um pasto ocupado, o app **pergunta** se funde os lotes ou mantém separados (dividindo os cochos). Isso muda a regra atual de "um lote ativo por pasto". |
| D-333 | **Nascimento**: registrado no lote das mães, **no dia, por sexo**. Os bezerros entram na composição como **"bezerro ao pé"**, com era = mês do nascimento. |
| D-334 | **Morte**: causa de uma **lista padrão Máxima** + opção **"outra" com texto livre**. |
| D-319 | **Ordem obrigatória**: **projeção de rebanho → PAN → insumos**. O PAN só pode ser publicado se houver uma projeção publicada para o ano. |
| D-320 | **Projeção rolante**: os meses passados usam o **rebanho real** e os futuros são **reprojetados** a partir dele com os mesmos índices. A versão publicada no início do ano fica guardada para comparar **plano original × atual**. Isso complementa D-077: existe um cenário oficial com a versão original e a versão atual. |
| D-321 | **Compras e vendas planejadas** (reposição, venda de bezerros, descarte) são lançadas **dentro da projeção de rebanho**. Os abates vêm do Plano Tático. |
| D-322 | Real distante da projeção acima de um limite (padrão da diretoria) gera **alerta ao consultor** para revisar a projeção e o PAN. |

## 8. Nutrição: PAN, instrução de campo e fechamento de consumo

| Código | Decisão |
|---|---|
| D-080 | O **PAN** é definido por **categoria animal × mês**: qual suplemento e qual consumo-alvo. |
| D-081 | O consumo-alvo é **sempre em g/cab/dia**. |
| D-082 | **O PAN vira instrução no app de campo**: para cada cocho de cada lote, mostra qual suplemento e quanto colocar. O suplementador segue a instrução ou registra a divergência. |
| D-083 | Quantidade da instrução = **Σ (cabeças da categoria atendida pelo cocho × g/cab/dia do PAN) × dias desde a última distribuição**, convertida em sacos. |
| D-084 | As **fórmulas são de cada fazenda**. O núcleo Máxima entra nelas como ingrediente do catálogo (D-068). |
| D-085 | **Exceção ao D-040**: o consultor **altera a fórmula e ela vale direto** para a batida da fazenda, com histórico de versões e auditoria. |
| D-086 | O **fechamento de consumo é mensal**. |
| D-087 | Consumo real = **distribuído ÷ cabeças ÷ dias**, sem leitura de sobra. |
| D-088 | Quando um cocho atende várias categorias, o consumo é **rateado por cabeça** entre as categorias atendidas por aquele cocho (D-065). |
| D-089 | O alerta de desvio dispara pela **tolerância padrão Máxima por tipo de suplemento** (ex.: mineral ±15%, proteinado ±20%; valores finais a definir pela Máxima). |
| D-090 | **Sugestão de ajuste de fórmula**: o sistema recalcula a fórmula para **manter o núcleo-alvo por cabeça em g/cab/dia**, mesmo com o consumo total diferente. O **consultor decide** se aceita ou edita. |
| D-091 | O fechamento é apresentado **por categoria, abrindo por lote/pasto**. |
| D-092 | O fechamento mostra **custo**: R$/cab/dia e total, real vs. planejado. O **real** usa o custo médio pago (D-324) e o **planejado** usa a tabela do cliente (D-114). |
| D-300 | **Criar o PAN**: o consultor parte **em branco** (sem copiar ano anterior nem modelo). |
| D-301 | **Para publicar**, toda categoria com cabeças projetadas em cada mês precisa ter um suplemento ou **"sem suplementação" explícito**. Não há buraco na instrução de campo. |
| D-302 | **Antes de publicar**, o consultor vê um **resumo comparativo**: núcleo/ano, kg de cada suplemento, custo total e por cabeça, e a diferença para a versão anterior. |
| D-303 | **Vigência**: a nova versão vale **da data de publicação em diante**. Os meses passados continuam medidos contra a versão que valia na época. |
| D-304 | **Atalho de preenchimento do PAN**: ao escolher o suplemento, o g/cab/dia vem com o **consumo de referência da fórmula** (editável). Não há preencher período nem copiar categoria. |
| D-305 | Categoria no rebanho real **sem plano no PAN** (ex.: compra inesperada): o cocho mostra **"sem plano para esta categoria"**, o suplementador lança livremente e o consultor recebe **alerta** para ajustar o PAN. |
| D-306 | **Divergência da instrução**: o suplementador só registra a quantidade real, **sem motivo**. A diferença aparece no fechamento. |
| D-307 | O **fechamento de consumo é iniciado pelo consultor** quando ele quiser; o sistema calcula na hora. Não há rascunho automático, mas o prazo de D-176 continua sendo cobrado. |
| D-308 | Sugestão de ajuste aceita → **nova versão da fórmula vale na próxima batida**, e a fazenda é avisada da mudança. |
| D-309 | **Sacos já batidos com a fórmula antiga continuam válidos até acabar.** O núcleo consumido é calculado pela versão de cada batida. **Confirmado em 30/11/2026:** a baixa do produto pronto segue "primeiro que entra, primeiro que sai" (FIFO), e o suplementador não informa a batida. |
| D-093 | **Dados atrasados** (celular que estava offline): o fechamento vivo **recalcula automaticamente**, e o PDF já entregue fica como registro, com aviso ao consultor (D-172). |

## 9. Pastagem: avaliação, carga suporte e tratos culturais

| Código | Decisão |
|---|---|
| D-095 | **A avaliação de pastagem é feita pela fazenda**, no app, **por época (2 a 4 vezes por ano)**. Ela coleta: escore de condição (bom/regular/degradado); % e tipo de invasoras (mole/dura/mista); capim predominante; altura (cm); % de solo exposto, cupins, erosão; estado de cerca, cocho e aguada; **fotos georreferenciadas**. |
| D-096 | **Chuva**: pluviômetro registrado pela fazenda, **só como registro e comparativo** (mês vs. média histórica e vs. ano anterior). Não entra em cálculo. |
| D-097 | **Capacidade de suporte** = capacidade derivada da tabela de forragem (D-100) × **fator de condição** (ex.: bom 1,0 / regular 0,8 / degradado 0,5) × (1 − % de invasoras). |
| D-098 | **Área efetiva** = área de pasto **descontando invasoras**. |
| D-099 | O **fechamento de carga suporte** entrega o **status por pasto** (sublotado / ok / superlotado) e a **recomendação de manejo escrita pelo consultor**. Não há sugestão automática de movimento. |
| D-310 | **Carga suporte**: lotação vs. suporte **sempre visível e atualizada (mensal vivo)**. O **fechamento formal** (entrega ao cliente) acontece **por época**, junto com as avaliações. |
| D-327 | **Plano de tratos por operação**: o consultor cria a operação (ex.: "Adubação de manutenção out/26") com produto e dose/ha e **seleciona os pastos**. |
| D-328 | **Execução real do trato**: a fazenda informa data, área realmente feita e quantidade usada (pode ser parcial). O plano mostra **planejado × executado**. |
| D-331 | **Pasto vedado ou em reforma** (entre datas) **sai das contas** no período: fica fora da oferta do planejamento alimentar e da área de lotação. A transferência para ele continua permitida, mas **com aviso**. Substitui D-329 (seção 22). |
| D-099a | **Tratos culturais**: o consultor informa produto e dose/ha por pasto e época; o sistema multiplica pela área. Não há análise de solo. **A fazenda dá baixa no app** quando executa, e o insumo sai do estoque. |

## 10. Planejamento alimentar

| Código | Decisão |
|---|---|
| D-100 | **Tabela única de forragem**: **kg MS/ha por capim × mês** (12 valores por capim, padrão Máxima). A capacidade em UA/ha é **derivada** dela (oferta × aproveitamento ÷ consumo de 1 UA). Um dado, duas visões. |
| D-101 | O **balanço é em kg de matéria seca**, mês a mês. Oferta = pastos (tabela × área efetiva × condição × aproveitamento) + **áreas de ILP**. |
| D-102 | **Demanda** = **% do peso vivo por categoria** (padrão Máxima) × peso × cabeças da projeção de rebanho. |
| D-103 | **Aproveitamento de pastejo** (perdas por pisoteio e rejeição) definido **por fazenda** pelo consultor. |
| D-104 | **ILP**: o consultor cadastra cada **área integrada** com hectares, tipo (palhada de soja/milho, capim safrinha, silagem), meses disponíveis para pastejo e produção em kg MS/ha. O pasto fica indisponível nos meses de lavoura. |
| D-105 | As **entradas do Plano Tático tiram cabeças do pasto** no balanço (é o mesmo dado). |
| D-356 | **Tabela de forragem nacional única** (padrão Máxima). Diferenças regionais entram como **ajuste local por cliente, com justificativa** (D-048). |
| D-349 | O planejamento alimentar é feito **no início do ano** (depois da projeção de rebanho) e **revisado a cada época** com as avaliações de pasto. Cada revisão publicada é uma **versão**. |
| D-350 | O balanço é calculado e mostrado **só no nível da fazenda** (sem detalhe por retiro). |
| D-351 | Visual: **gráfico** mês a mês de oferta (pasto + ILP) × demanda, com a faixa de déficit destacada, e **tabela** com os números e o equivalente em silagem/ha nos meses de déficit. |
| D-352 | O **cliente só vê a versão entregue**; o balanço vivo é só do consultor. |
| D-106 | O **déficit é só mostrado**, junto com o equivalente informativo em **toneladas de silagem e hectares a plantar**. Esse valor **não entra** na projeção de insumos. O sistema não monta a solução: a decisão fica com o consultor. |

## 11. Insumos, estoque e projeção

| Código | Decisão |
|---|---|
| D-110 | Os insumos planejados cobrem **todos os tipos**: suplementos/núcleos, dieta de confinamento, insumos de pastagem (adubo, calcário, semente, herbicida) e sanidade. |
| D-111 | **A fazenda controla o estoque de todos os insumos** no app, com entrada (compra) e saída (uso/baixa). É um módulo novo. |
| D-112 | **Um estoque por fazenda** (sem depósitos por retiro). |
| D-113 | Fluxo do suplemento: **ingrediente → batida → produto pronto (sacos) → distribuição no cocho**. A batida baixa os ingredientes e cria estoque de produto pronto, e a distribuição baixa o produto pronto. |
| D-114 | **Preço estimado** vem da **tabela de preços do consultor, por cliente**. |
| D-115 | A **projeção de insumos** responde "**quanto comprar e quando**", com **quantidade + preço estimado** (desembolso mensal). Ela não gera pedido de compra. |
| D-116 | **Quando comprar** = data em que o saldo projetado fura o **estoque de segurança**, menos o **prazo de entrega** do insumo. |
| D-117 | A projeção soma automaticamente: PAN (via fórmulas → núcleo e ingredientes), dieta planejada do confinamento (D-122), tratos culturais e calendário sanitário, sobre o rebanho projetado. |
| D-323 | **Entrada de estoque** (compra): insumo, quantidade, **preço pago** e data. Sem fornecedor nem nota fiscal. |
| D-324 | **Custo real = custo médio ponderado do preço pago** nas entradas. A tabela do consultor (D-114) vale só para o **planejado**. |
| D-325 | **Embalagens no catálogo**: cada insumo tem uma unidade de uso e embalagens de compra com fator (ex.: saco = 25 kg; frasco = 50 doses). A fazenda lança na embalagem e o sistema converte. |
| D-326 | **Inventário quando a fazenda quiser**, sem rotina. Diferenças viram ajuste com aprovação do admin (D-055). |
| D-118 | A **previsão de núcleo** (soma da demanda de núcleo por cliente, consultor e região, mês a mês) vai para **gestores e diretoria como visão de vendas**. É **só previsão**: não há comparação com vendas ou consumo real e não há pedido. |

## 12. Confinamento, Plano Tático e MaxSync

| Código | Decisão |
|---|---|
| D-120 | O **controle de ração** do confinamento é feito no **MaxSync**. A Central só lança a **baixa de insumos para confinamento, em total por período**. Não há leitura de cocho. |
| D-121 | **MaxSync** é software da Máxima. Na v1 a baixa é **manual**; a **integração automática vem depois**. |
| D-122 | A **dieta planejada por sistema de terminação × fase** (adaptação, crescimento, terminação), em kg/cab/dia + composição, fica na Central **só para projetar compra de insumos**, cruzada com as entradas do Plano Tático. |
| D-123 | O **módulo de Confinamento deixa de ser digitado** (hoje são números mensais por retiro). Os indicadores (GMD, custo/cab/dia, @) são **calculados** dos lotes, das pesagens de entrada e saída, do romaneio e das baixas de insumos. |
| D-357 | O **Plano Tático vira produto de consultoria completo**: rascunho, publicação, versões e entrega (D-170 a D-175). |
| D-358 | **Quem preenche o Plano Tático é o consultor** (é planejamento, D-040); a fazenda só vê. A capacidade do sistema de terminação continua **informada**, e não calculada pelos currais. A categoria das entradas passa a usar a lista Máxima por coerência com D-060. |
| D-124 | **Plano Tático ligado ao lote**: quando a fazenda move um lote para o sistema de terminação, a entrada vira **Realizada** sozinha, com as cabeças reais. O abate aparece como **saída real** no cronograma (plano vs. real). |

## 13. Calendário sanitário

| Código | Decisão |
|---|---|
| D-130 | Parte de **modelos Máxima por tipo de operação**. O consultor aplica o modelo ao cliente e ajusta. |
| D-131 | O gatilho é **só por mês fixo** (categoria × mês). |
| D-132 | **Campanhas oficiais obrigatórias** por estado vêm incluídas, destacadas e **não removíveis** pelo consultor. |
| D-133 | Quantidade = **dose × cabeças projetadas da categoria** no mês, arredondada para embalagens. |
| D-134 | A **baixa é simples**: lote, data, produto e cabeças (sem carência nem partida). O insumo sai do estoque. |
| D-353 | **Montagem**: o consultor aplica o modelo Máxima da operação (ou a soma de modelos, se a fazenda tem mais de uma operação) e ajusta numa **grade categoria × mês**: adiciona, remove ou muda o mês. As obrigatórias ficam travadas. |
| D-354 | **Na fazenda**: no início do mês, o app lista **por lote** as aplicações previstas (produto e cabeças da categoria no lote). A fazenda dá baixa lote a lote, inclusive parcial. |
| D-355 | O calendário é **publicado e entregue para o ano** (PDF + app), com **nova versão** se mudar. |
| D-135 | Aplicação não registrada no prazo gera **pendência no app da fazenda e alerta para o consultor**. |

## 14. Indicadores e fórmulas

| Código | Indicador | Fórmula decidida |
|---|---|---|
| D-140 | **UA** | Peso real da última pesagem ÷ 450 kg. Sem pesagem, usa a **tabela de equivalência por categoria** como reserva, marcada como **"estimada"**. |
| D-141 | **Lotação** | UA nos pastos ÷ **área efetiva** de pasto. Currais não entram. |
| D-142 | **GMD de período** | (Peso médio atual − peso médio anterior) ÷ dias entre pesagens, por lote/categoria. Usado no acompanhamento mensal e nas metas. |
| D-143 | **GMD de ciclo** | (Peso de saída − peso de entrada) ÷ dias de permanência, por lote que sai. É o resultado final. |
| D-144 | **Natalidade** | Nascidos no ano ÷ matrizes em 1º de janeiro. |
| D-145 | **Mortalidade** | Mortes ÷ rebanho médio do período, **por categoria**. |
| D-146 | **Arrobas** | **Só arrobas vendidas/abatidas**. No abate: kg de carcaça do romaneio ÷ 15. Não se usa o balanço de peso do rebanho. |
| D-147 | **Consumo real** | Distribuído ÷ cabeças ÷ dias (D-087), rateado por cabeça entre as categorias do cocho (D-088). |
| D-148 | **Capacidade de suporte** | D-097, a partir da tabela única de forragem D-100. |
| D-149 | **Área efetiva** | D-098. |

## 15. Metas e saúde do cliente

| Código | Decisão |
|---|---|
| D-150 | Metas cobrem **zootecnia** (GMD, natalidade, desmama, mortalidade, peso e idade de abate), **pastagem** (lotação, aproveitamento de área), **nutrição** (consumo real vs. alvo, custo de suplementação) e **produção/abate** (abates vs. plano tático, arrobas). |
| D-151 | Um **núcleo fixo de metas padrão Máxima** é obrigatório para todos (comparável), e o consultor ativa **opcionais** conforme a operação. |
| D-152 | As metas são **anuais, abertas mês a mês** (metas sazonais), e o realizado é comparado mês a mês e no acumulado. |
| D-153 | O valor da meta nasce de uma **sugestão do sistema** (histórico do cliente + referência Máxima) e é **acordado com o cliente** pelo consultor. |
| D-154 | O **semáforo** usa **faixas por indicador**, definidas pela diretoria (ex.: GMD verde ≥ 100% da meta; mortalidade com lógica inversa). |
| D-155 | **Saúde do cliente** = **nota 0–100** + **semáforo por área** (nutrição, pastagem, sanidade, rebanho, rotina). |
| D-156 | A nota de saúde combina **resultados (metas) + alertas abertos (pesados por gravidade) + rotina/disciplina** (lançamentos em dia, ações concluídas). Os pesos são ajustáveis pela diretoria (ex.: 50/30/20). |
| D-157 | **Benchmark entre clientes só interno** (consultor, gestor e diretoria); o cliente não vê. |

## 16. PBC · Painel de Bordo do Cliente

| Código | Decisão |
|---|---|
| D-160 | O PBC aparece **no app do cliente** (só leitura) **e** é exportável/compartilhável. |
| D-161 | Tem **4 blocos**: **Área e pastagem** (eficiência de área, lotação vs. suporte por pasto, mapa, capim e invasoras, chuva); **Rebanho e zootecnia** (cabeças e UA por categoria, evolução, GMD, natalidade, mortalidade); **Nutrição e insumos** (consumo vs. PAN, custo, estoque, próximas compras); **Produção e metas** (abates vs. plano tático, @ vendidas, metas com semáforo, ações abertas). |
| D-162 | O cliente vê **o mesmo PBC do consultor, sem as visões internas**: alertas internos, benchmark, notas privadas e, para quem não é admin, R$. |
| D-163 | **Período livre**: o usuário escolhe as datas. |
| D-164 | **Drill-down**: fazenda → retiro → pasto/lote → histórico. Todo número abre o seu detalhe. |
| D-165 | O consultor **comenta indicadores** com nota **pública** (o cliente vê) ou **privada** (interna). |
| D-167 | **Prova de valor: antes × depois.** O PBC guarda uma **linha de base** de quando o cliente entrou na Máxima e mostra a evolução desde então (lotação, GMD, custo, @). |
| D-168 | **Linha de base = primeiro período medido no sistema** (os primeiros 3 meses após a implantação). Para as 15 fazendas migradas, vale o histórico que já existe. |
| D-169 | **Índice de execução da fazenda**: combina aderência à instrução de cocho, sanitário no prazo, tratos executados, ações concluídas e lançamentos em dia. Aparece no PBC e compõe a saúde do cliente (D-156). |
| D-166 | **O PBC é a tela inicial do dono da fazenda** (com entregas recebidas, ações e aprovações pendentes). |

## 17. Entregas (ciclo de vida dos produtos)

| Código | Decisão |
|---|---|
| D-170 | Os planos são editados em **rascunho**. Só ao **publicar** nasce uma **nova versão**, que passa a valer no campo (instruções) e nas projeções. |
| D-171 | **Aprovação do gestor só para consultores marcados** (ex.: em treinamento). Os demais entregam direto. |
| D-172 | Ao entregar, gera-se uma **versão congelada**. Se os dados mudarem depois, o PDF entregue **fica como registro**, o consultor recebe aviso e pode emitir uma **revisão (v2)**. |
| D-173 | A entrega **aparece no app do cliente** e gera um **PDF/link** para o consultor compartilhar por onde quiser. |
| D-174 | **Ciência do cliente** = registro automático de visualização (quando abriu). |
| D-175 | **PDF no modelo padrão Máxima** (logo, cliente, período, consultor responsável, versão e data) + **seção de comentário livre** do consultor. |
| D-176 | Os **prazos dos produtos** seguem um **calendário padrão Máxima configurável pela diretoria** (ex.: PAN do ano seguinte até 15/dez; fechamento até o dia 10 do mês seguinte). |

## 18. Rotina do consultor, gestor e diretoria

| Código | Decisão |
|---|---|
| D-180 | **Agenda**: o consultor monta livremente e **o sistema cobra** (cliente sem visita dentro da frequência contratada, entrega atrasada). |
| D-181 | A **frequência de visita varia por cliente** e a Central controla o cumprimento. |
| D-182 | **Relatório de visita** = **roteiro padrão Máxima** (checklist) + campo livre + fotos. O roteiro oficial ainda precisa ser enviado pela Máxima. |
| D-183 | **Check-in e check-out da visita com GPS** e horário, funcionando offline. |
| D-184 | **Plano de ação**: as ações nascem de **qualquer lugar** (visita, fechamento, carga suporte, meta, alerta) e **guardam a origem**. Cada ação tem responsável, prazo, **prioridade**, **área** e **comentários**. A **fazenda vê e marca como feita no app**, e o consultor valida. |
| D-185 | **Home do consultor** em abas: **"Meu dia"** (agenda, alertas novos, entregas a vencer, ações vencidas) como padrão + **Carteira** (clientes com saúde). |
| D-186 | **Home do gestor** em abas: **Equipe** (por consultor: visitas feitas vs. contratadas, entregas em dia, alertas, clientes no vermelho), **Carteira** e **Previsão de núcleo**. |
| D-187 | **Relatório gerencial** é **interno da Máxima** (carteira e equipe, para gestor e diretoria), não do cliente. |
| D-188 | **Implantação de cliente novo** é feita pelo consultor com um **assistente**, em **uma visita**: retiros, pastos (desenho/KML), lotes com composição e era, estoque inicial e usuários. PAN, metas, tabelas e calendário vêm depois. |
| D-311 | **Assistente de implantação**: etapas em ordem (fazenda → retiros → pastos → lotes → estoque → usuários), cada uma **salva sozinha**, **funciona offline** e pode ser **retomada**. A fazenda só "abre" para lançamentos quando o mínimo está completo. |
| D-312 | **Rebanho inicial com era estimada**: animais existentes podem ter era aproximada, marcada como **estimada**, e a sugestão por idade (D-070) a usa com cautela. |
| D-313 | **Estoque inicial opcional**: sem contagem, a projeção mostra **"saldo inicial desconhecido"** até alguém contar. |
| D-314 | **Login dos funcionários pelo celular** (convite e código por SMS/WhatsApp). _Custo por mensagem a validar; hoje o login é por e-mail._ |
| D-315 | A **visita começa pela agenda ou de forma avulsa** (não agendada); as duas contam para a frequência. |
| D-316 | **Item do roteiro**: status **ok / atenção / problema**, fotos opcionais, observação e botão **"gerar ação"** (a ação já nasce com a origem). |
| D-317 | O **relatório de visita** fica em **rascunho no check-out**; o consultor completa no escritório e **entrega depois**, dentro do prazo do calendário Máxima. |
| D-318 | **Exceção ao D-040**: durante a visita, o consultor **pode lançar** avaliação de pasto, pesagem e contagem de estoque, marcados como **"lançado pelo consultor"**. |
| D-189 | **Offline do consultor**: ele **escolhe a fazenda a baixar** antes de sair. Não há download automático da carteira. |

## 19. Alertas e avisos

| Código | Decisão |
|---|---|
| D-190 | **Alertas de animais e pasto**: desvio de consumo, lotação acima do suporte, mortalidade anormal, avaliação de pasto vencida. |
| D-191 | **Alertas de operação e rotina**: estoque/data de compra, fazenda sem lançamentos há X dias, prazos do consultor (visita, entrega, ação vencida), plano tático (capacidade estourada, entrada não realizada após a data), sanitário atrasado (D-135). |
| D-192 | O alerta **fecha sozinho** quando a condição some. O consultor também pode marcá-lo como **tratado com justificativa** ou **gerar uma ação** a partir dele. |
| D-193 | Os limites dos alertas são **padrão da diretoria + ajuste por cliente** pelo consultor. |
| D-195 | **Consultor**: avisos **críticos** (mortalidade anormal, estoque furando, conflito de sincronização) vão na hora por **push e WhatsApp**. O resto fica **no app** e num **resumo diário por e-mail**. |
| D-196 | **Fazenda** é avisada de: entrega nova do consultor, ação atribuída ou vencendo (para o responsável), aprovação pendente (para o admin) e pendências de campo (sanitário do mês, fórmula alterada, celular sem sincronizar). Canal: **app + push para todos**; o **dono também por WhatsApp** (entregas e aprovações pendentes). |
| D-197 | **Gestor e diretoria** recebem um **resumo semanal** (equipe, clientes no vermelho, entregas atrasadas). O detalhe fica no painel. |
| D-194 | Canais: **no app** (sino), **push no celular** (PWA), **e-mail** e **WhatsApp**. O WhatsApp exige API paga (ver D-241). |

## 20. App da fazenda, mapas e offline

| Código | Decisão |
|---|---|
| D-200 | A fazenda continua coletando **tudo** no app atual. São telas **novas**: pesagem, avaliação de pastagem, chuva, estoque de todos os insumos (entrada, baixa, ajuste), compra/venda, abate com romaneio, desmama, aplicação sanitária, baixa de tratos culturais, baixa de insumos de confinamento e ações do plano. |
| D-201 | A **home do app de campo é um menu por módulo** (não uma lista de tarefas). |
| D-202 | **Todos os lançamentos novos funcionam offline**, com sincronização depois (como a distribuição de sal hoje). |
| D-203 | **Mapa**: pinta os pastos **por indicador** (lotação vs. suporte, condição, invasoras, descanso, lote/categoria). Infraestrutura, fotos e ILP não aparecem no mapa. |
| D-204 | **Área do pasto** é calculada do polígono, mas o consultor pode **sobrescrever com a área oficial** (fica registrado qual vale). |
| D-205 | **Mapa offline**, com imagem de satélite baixada antes de sair; polígonos e GPS funcionam sem sinal. |
| D-206 | **Conflito de sincronização vai todo para revisão**. Há conflito quando eventos vindos de aparelhos diferentes, feitos offline sobre um estado desatualizado, mexem no **mesmo lote, pasto/curral ou item de estoque** (ex.: transferência e mortes no mesmo lote). Eventos sem conflito entram direto. Os conflitantes só valem depois da revisão. **Confirmado em 30/11/2026: não há exceção por tipo de evento.** Qualquer conflito de versão (D-713) vai para revisão, inclusive chuva, distribuição e pesagem. |
| D-207 | Quem resolve as pendências de sincronização: **admin da fazenda ou consultor**, com registro de quem resolveu. |
| D-208 | **Edição de planos**: há **um rascunho por plano**, e quem abre primeiro trava a edição; o outro vê como somente leitura. Offline, a trava é feita quando o consultor baixa a fazenda (D-189). |
| D-222 | A trava de rascunho **só é liberada pelo gestor**, manualmente. Quando o consultor travado voltar, o rascunho offline dele vira uma **cópia separada** (nada se perde). |
| D-230 | **Aparelhos**: Android de entrada (pouca memória, tela pequena), iPhone, tablet e PC/notebook, todos de primeira classe. |
| D-231 | **Distribuição: só PWA** (instalação pelo navegador), sem lojas. _Atenção: no iPhone, o push só funciona com o app instalado na tela inicial (iOS 16.4+), e o armazenamento offline é mais limitado; isso precisa ser testado cedo._ |
| D-232 | **Escala-alvo com folga**: até **~200 clientes**, consultor com até ~20 clientes, fazendas de até ~30 mil cabeças e ~300 pastos. |
| D-209 | **Sem limite de dias offline**: o app sempre deixa lançar. Depois de X dias sem sincronizar, mostra um aviso forte, e o alerta "fazenda sem lançamentos" dispara na Central (D-191). |

## 21. Relatórios, exportação, API, MCP, LGPD e auditoria

| Código | Decisão |
|---|---|
| D-210 | **Excel por módulo**: toda lista exporta com os filtros aplicados. |
| D-211 | **PDF das entregas** (D-175). |
| D-212 | **Exportar tudo de um cliente** (pacote completo da fazenda, para cancelamento ou pedido do cliente). |
| D-213 | **API** para outros sistemas (ex.: MaxSync, BI da Máxima). |
| D-214 | **MCP**: fazenda e consultor podem conectar **agentes de IA** ao sistema via MCP, para consultar e operar o software. |
| D-218 | O agente pode **consultar e operar**: faz tudo que o usuário faria (lançar, publicar, entregar). A auditoria marca a ação como **"feita por agente"** em nome do usuário. |
| D-219 | O agente age **com as permissões do usuário que o conectou**: o mesmo acesso, nem mais nem menos. |
| D-220 | É **um único MCP da Central**, com ferramentas **agrupadas por módulo/produto** e ativadas conforme a permissão do usuário. Isso substitui o "um MCP por produto" citado na conversa. |
| D-221 | O MCP entra **depois da v1**, mas a arquitetura **já nasce pronta para ele**: as regras de negócio ficam fora das telas, num núcleo que telas, API e MCP usam da mesma forma. |
| D-215 | **LGPD**: o uso **anonimizado** dos dados (benchmark, referências, estudos) é **previsto em contrato**, e o sistema registra o **aceite** do cliente. |
| D-216 | **Auditoria completa**: **toda** criação, edição e exclusão guarda autor, data e antes/depois. |
| D-217 | **Migração**: os dados das 15 fazendas atuais são **migrados por inteiro, convertidos** para o modelo novo (ex.: categoria texto livre → lista Máxima, com revisão do consultor). Nada se perde. |

## 22. Decisões substituídas

| Antes | Substituída por | Motivo |
|---|---|---|
| "Peso só das pesagens, sem peso padrão de reserva" | D-140 | Fazenda sem pesagem ficaria sem lotação; a tabela por categoria entra como reserva marcada como "estimada". |
| "Capacidade de suporte por tabela de UA/ha por capim × época" | D-100 + D-097 | Para os dados conversarem, existe uma tabela só (kg MS/ha por capim × mês) e a UA/ha é derivada dela. |
| "GMD só entrada → saída" | D-142 + D-143 | Metas mensais precisam de GMD todo mês: dois GMDs. |
| "Hierarquia consultor + gestor" | D-050 | Passou a ter três níveis (diretoria > gestor por região > consultor). |
| "Fórmulas só da fazenda, sem catálogo Máxima" | D-068 + D-084 | A fórmula continua da fazenda, mas o núcleo vem do catálogo Máxima. |
| "Mistura de dieta (vagão) na Central" | D-120 | O controle de ração fica no MaxSync. |
| D-329 "pasto vedado é só informativo" | D-331 | O pasto vedado mascarava o déficit da seca no planejamento alimentar. |
| ADR 0004 "evoluir sem reescrever" | D-002 | O dono liberou refatoração completa, mantendo conceitos e funcionalidades. |

## 23. Diagnóstico do sistema atual

Feito em 27/11/2026, só com leitura de código e migrations (sem acesso ao banco). Confirma que **os dados não conversam**:

1. **O lote não tem memória**: pasto, categoria, suplemento e peso guardam só o valor de hoje, e mudar reescreve o passado.
2. **Categoria animal é texto livre** em 4 colunas, sem cadastro nem composição por lote.
3. **Consumo desligado do estoque**: a distribuição não registra suplemento nem batida, não existe estoque de produto pronto e as unidades se misturam (ton/kg/saco). Não há nada para dieta, pastagem ou sanidade.
4. **Ilhas**: confinamento e reposição são números mensais digitados por retiro; o plano tático não se liga aos lotes; os destinos das transferências ficam em JSON sem chave.
5. **Faltam fundações**: não há pesagem nem chuva; a avaliação de pasto está vazia e sem tela; cada usuário pertence a uma única fazenda; o schema-base não está todo versionado; os tipos foram escritos à mão e divergem do banco.
6. Menores: meta de consumo duplicada em dois lugares, nomes copiados como texto em transferências, datas em UTC que viram o dia seguinte depois das 21h em uma tela.

Referências: [`docs/arquitetura.md`](../../arquitetura.md), [`docs/arquitetura-painel.md`](../../arquitetura-painel.md) e a réplica do schema em `supabase/tests/replica_local/01_tabelas.sql`.

## 24. Consequências técnicas e alertas de escopo

- **Nova ADR necessária**: D-002 (refatoração liberada) e o volume de mudanças no modelo de dados revisam a ADR 0004. A opção B dela (mudar a tenancy) deixa de ser "depois da v1" e passa a ser parte da fundação (D-066).
- **Fase 0 = fundação de dados (seção 6)**, antes de qualquer produto. Quase todos os produtos dependem dela.
- **Escopo vs. prazo**: o dono marcou os 4 blocos como v1. Isso **não cabe** no prazo de 30 dias da ADR 0004. A estratégia decidida está abaixo (D-500 a D-506).

### Estratégia de entrega

| Código | Decisão |
|---|---|
| D-500 | **Lançamento único ("tudo de uma vez")**: a Central vai para produção quando todo o escopo da v1 estiver pronto. |
| D-501 | **Sem piloto**: toda a Máxima entra no mesmo lançamento. |
| D-502 | **Sem data fixa de negócio**: a qualidade vem primeiro, e a data sai do plano. |
| D-503 | **Ordem de construção interna**: Fundação → Nutrição → Carteira/PBC → Pastagem → Alimentar/Sanitário/Insumos. Cada bloco é **testado e aceito pela diretoria técnica** antes do próximo. |
| D-504 | **Validação antes do lançamento**: ensaio com dados reais, num ambiente de teste com cópia migrada das 15 fazendas. A diretoria técnica e o dono fazem a **revisão técnica** dos números (D-507). _Ajustado na rodada de aceite: a comparação com as planilhas deixou de ser obrigatória._ |
| D-507 | **Aceite dos números por revisão técnica**: a diretoria técnica avalia se PAN, fechamento, carga suporte etc. fazem sentido, **sem exigir que batam com as planilhas atuais**. |
| D-508 | **Quem aceita cada bloco**: a **diretoria técnica** e o **dono do produto (@jvsurmano123), que valida tudo**. |
| D-509 | **Obrigatório para aceitar um bloco**: funciona **offline** (lançamentos testados sem sinal e sincronizando certo); testado num **Android de entrada real**; **permissões** testadas perfil a perfil conforme a matriz; toda alteração aparece na **auditoria**. |
| D-505 | **Virada das 15 fazendas planejada**: data marcada; antes dela, todos os celulares sincronizam as pendências; a migração roda fora do horário de trabalho; o app antigo fica **só leitura** por um tempo. |
| D-506 | Não foi escolhido **ensaio de migração** separado (_na prática, ele passou a existir via D-839: 2 ensaios seguidos em homologação_). _Recomendação registrada: reduz muito o risco de D-500/D-501 e custa pouco._ O **treinamento antes do dia D foi incluído** em 30/11/2026 (D-803). |

**Riscos aceitos pelo dono (D-500 + D-501):** nenhum uso real antes do lançamento; todos os consultores e fazendas mudam no mesmo dia; um erro de cálculo ou de migração atinge a carteira inteira; o app atual segue sem melhorias até a virada. As mitigações são D-503 (aceite por bloco), D-504 (ensaio com dados reais) e D-505 (virada planejada).
- **Custos recorrentes a validar**: API do WhatsApp (D-194), imagem de satélite offline (D-205), envio de push e e-mail.
- **App da fazenda cresce muito** (D-200): o offline (outbox, pacote de campo) precisa absorver muitos tipos novos de lançamento.

## 25. Pendências, materiais e próximos tópicos

### Materiais que a Máxima precisa enviar
- [ ] Apresentação completa da Central Máxima (o slide 22 já foi visto).
- [ ] **Lista oficial de categorias animais** (D-060) e **tabela de equivalência em UA por categoria** (D-140).
- [ ] **Tabela de forragem** kg MS/ha por capim × mês (D-100) e **% PV de consumo de MS por categoria** (D-102).
- [ ] **Fatores de condição** de pasto (D-097).
- [ ] **Tolerâncias de desvio por tipo de suplemento** (D-089).
- [ ] Planilhas atuais de **PAN**, **fechamento de consumo**, **carga suporte** e **planejamento alimentar**, com as fórmulas exatas.
- [ ] **Roteiro padrão de visita** (D-182).
- [ ] **Modelos de calendário sanitário por operação** e campanhas obrigatórias por estado (D-130, D-132).
- [ ] **Núcleo fixo de metas** e faixas de semáforo por indicador (D-151, D-154).
- [ ] **Calendário padrão de prazos** dos produtos (D-176).
- [ ] Catálogo de núcleos e insumos (D-067, D-068).
- [ ] **Manual de marca da Máxima**: logo em vetor, cores oficiais e fontes, para reescrever o `DESIGN.md` (D-400).
- [ ] Lista padrão de **causas de morte** (D-334).

### Perguntas abertas
- [ ] Lista final de perfis da fazenda e matriz de permissões padrão (D-053).

### Próximos tópicos de descoberta
- [ ] Fluxos de tela detalhados de cada produto (passo a passo do consultor e da fazenda).
- [ ] Comportamento offline em conflito (dois usuários editando o mesmo dado).
- [ ] Desempenho e limites (tamanho do pacote offline, número de fazendas por consultor).
- [ ] Lista de verificação detalhada de aceite por bloco (a partir de D-507 a D-509), para montar na spec.
- [ ] **Teto de custo mensal** de infraestrutura e serviços externos (D-804): o dono vai definir o valor.

## 26. Funcionalidades de valor agregado

Rodada de 27/11/2026, a partir da lista de sugestões F1–F7 (fazenda), M1–M8 (Máxima) e A1–A5 (ambos). Cada item é decidido um por um.

### F1 · POPs e treinamento

| Código | Decisão |
|---|---|
| D-600 | **POPs no app entram na v1**: procedimentos curtos com texto, foto e vídeo, abertos direto da tela de lançamento correspondente. |
| D-601 | **Só a Máxima cria POPs** (diretoria técnica). É conteúdo oficial, igual para todos os clientes. |
| D-602 | **POPs só online**: não entram no pacote offline. |
| D-603 | **Confirmação "li e entendi"**: o funcionário confirma cada POP do seu perfil, e admin e consultor veem quem está treinado. A confirmação **entra no índice de execução** (D-169). |

### F2 · Linha do tempo

| Código | Decisão |
|---|---|
| D-604 | A **linha do tempo entra na v1**: um feed único com eventos, entregas, visitas, ações e alertas. |
| D-605 | Existe em **três níveis**: **cliente/fazenda**, **lote** (compra, pastos, pesagens, sanitário, consumo, mortes, abate) e **pasto** (lotes que passaram, avaliações, tratos, vedações). |
| D-606 | **Todos veem, conforme a permissão**: cada perfil vê só os itens que já poderia ver (sem R$ para quem não vê R$, sem notas privadas para o cliente). |
| D-607 | Interação: **filtrar** (tipo, período) e **abrir o item**. Sem comentários no feed. |

### F3 · Previsão do tempo

| Código | Decisão |
|---|---|
| D-608 | A **previsão do tempo entra na v1**: chuva e temperatura dos próximos **7 a 15 dias**, na home do dono e na ficha do cliente, via serviço externo (fornecedor e custo a escolher). |
| D-609 | Sem alertas climáticos e sem chuva estimada por satélite. A previsão é **só informativa**. |
| D-610 | A previsão é **pela sede da fazenda** (um ponto por fazenda). |

### F4 · Indicadores de mercado

| Código | Decisão |
|---|---|
| D-611 | **Cotações de mercado entram na v1**: boi gordo (@) por praça/estado, reposição (bezerro, garrote, vaca) e grãos/insumos (milho, soja, farelo, ureia). A fonte de dados e a licença ainda precisam ser escolhidas. |
| D-612 | As cotações são **só informativas**: não entram em nenhum cálculo. |
| D-613 | **Só quem vê R$** vê as cotações (dono, gerente e equipe Máxima). |

### F5 · Cofre de documentos

| Código | Decisão |
|---|---|
| D-614 | O **cofre de documentos entra na v1**. |
| D-615 | Cada documento se liga **ao evento ou à fazenda**: romaneio ao abate, GTA à compra/venda/transferência, nota à entrada de estoque; CAR, licenças e laudos à fazenda. Os documentos aparecem na linha do tempo (D-604). |
| D-616 | Documento com validade gera **aviso de vencimento** ao dono e ao consultor X dias antes (padrão da diretoria). |
| D-617 | **Dono, gerente e consultor** veem e enviam documentos. Os funcionários de campo só anexam ao próprio lançamento (ex.: foto da GTA). |

### F6 · Dossiê para crédito rural

| Código | Decisão |
|---|---|
| D-618 | O **dossiê para crédito rural e certificadora entra na v1**. |
| D-619 | Conteúdo, por seções escolhidas na hora de gerar: **estrutura e rebanho** (área, pastos, rebanho por categoria, evolução em 12 a 36 meses), **indicadores zootécnicos** (lotação, GMD, natalidade, mortalidade, @ vendidas), **plano e projeção** (projeção de rebanho e Plano Tático) e **documentos** do cofre (CAR, licenças, certidões). |
| D-620 | **Dono, gerente ou consultor** geram o dossiê, escolhendo período e seções. Sai em PDF no modelo Máxima. |

### F7 · Balança eletrônica

| Código | Decisão |
|---|---|
| D-621 | **A integração com balança eletrônica não entra** (nem na v1 nem no roadmap). A pesagem continua digitada como média por lote/categoria (D-071). |

### M1 · Contratos e renovação

| Código | Decisão |
|---|---|
| D-622 | **Contratos entram na v1**, um por cliente (D-344). |
| D-623 | O contrato guarda: **vigência** (início, fim, renovação automática ou não), **valor da mensalidade** e reajuste, **fazendas cobertas e frequência de visita** de cada uma (D-347) e o **PDF assinado**. |
| D-624 | **Renovação próxima**: X dias antes (padrão da diretoria), alerta ao consultor e ao gestor. Com saúde baixa (D-155), o cliente vira **"cliente em risco"**. A retrospectiva anual (M4) é sugerida para a conversa de renovação. |
| D-625 | **Acesso**: gestor e diretoria veem tudo. O consultor vê vigência e escopo, **sem o valor**. |

### M2 · Biblioteca de recomendações

| Código | Decisão |
|---|---|
| D-626 | A **biblioteca de recomendações padrão entra na v1**. É mantida pela diretoria técnica, como os demais padrões (D-046). |
| D-627 | O consultor **escolhe da lista ou escreve livre**. A ação livre continua permitida, mas **não entra na medição de efetividade** (M3). |
| D-628 | Cada recomendação padrão traz **área, prioridade e prazo sugeridos**, o **indicador que deve melhorar** (base do M3) e o **POP relacionado** (F1). |

### M3 · Efetividade das recomendações

| Código | Decisão |
|---|---|
| D-629 | A **efetividade das recomendações fica para depois da v1**. A v1 **já guarda o necessário** para medir depois: ação vinda da biblioteca, indicador-alvo (D-628) e datas de criação e conclusão. O método de medição e quem vê serão decididos quando o M3 for retomado. |

### M4 · Retrospectiva anual

| Código | Decisão |
|---|---|
| D-630 | A **retrospectiva anual entra na v1**. |
| D-631 | É gerada **no fim do ano civil** (dezembro) para todos os clientes. Na renovação (D-624), o sistema sugere a retrospectiva mais recente. |
| D-632 | Conteúdo: **antes × depois** contra a linha de base (D-168), **o que a Máxima fez** (visitas, entregas, ações recomendadas e concluídas), **atingimento das metas do ano** e **próximos passos** escritos pelo consultor. |
| D-633 | Chega ao cliente **como as outras entregas**: rascunho automático, revisão do consultor e entrega (app + PDF). |

### M5 · Roteiro de visitas e despesas

| Código | Decisão |
|---|---|
| D-634 | O **roteiro de visitas entra na v1**: sugestão da **ordem das visitas** da semana pela menor distância (serviço de mapas), **km por visita**, **despesas da viagem** (pedágio, hospedagem, alimentação, com foto do recibo) e **relatório mensal de reembolso**. |
| D-635 | **Km pelo odômetro informado**: o consultor registra o km inicial e o final do veículo, com foto do painel. |
| D-636 | Km e despesas do mês **passam pela aprovação do gestor** antes de irem para o relatório de reembolso. |
| D-637 | Cada despesa e cada km **se ligam à visita e ao cliente**. O gestor vê o **custo de atendimento por cliente**, que é a base do M6. |

### M6 · Capacidade da equipe

| Código | Decisão |
|---|---|
| D-638 | A **capacidade da equipe entra na v1**. |
| D-639 | **Horas por cliente** = duração das visitas (check-in/out, D-183) + **tempo de escritório estimado** por tipo de entrega (ex.: PAN = 4h), num padrão definido pela diretoria. Não há apontamento manual de horas. |
| D-640 | O gestor vê a **carga por consultor** (clientes, horas e visitas contra uma capacidade-alvo) e o **custo por cliente** (horas + despesas, D-637). A **margem por cliente** (mensalidade D-623 − custo) é **só da diretoria**. |

### M7 · Satisfação do cliente

| Código | Decisão |
|---|---|
| D-641 | A **satisfação do cliente entra na v1**: **NPS trimestral** (0–10, "recomendaria a Máxima?") ao dono e uma **nota rápida (1–5)** após cada visita e entrega. |
| D-642 | **Só gestor e diretoria** veem as notas e os comentários. O consultor não vê, para o cliente responder com liberdade. |
| D-643 | A satisfação entra como **4º componente da nota de saúde** (resultados + alertas + rotina + satisfação), com pesos da diretoria. Isso **amplia D-156**. O **consultor vê a nota calculada sem a satisfação** (resultados + alertas + rotina); gestor e diretoria veem a nota completa. |

### M8 · Base de conhecimento e formação

| Código | Decisão |
|---|---|
| D-644 | A **base de conhecimento interna entra na v1**, só para a equipe Máxima. Ela tem **materiais técnicos** (artigos, planilhas de referência, apresentações), **casos de clientes** documentados e anonimizados, e uma **trilha de formação** para consultor novo. |
| D-645 | A **conclusão da trilha é registrada** e se liga ao "consultor marcado" (D-171): o gestor usa isso para decidir quando a aprovação de entregas deixa de ser necessária. O conteúdo é mantido pela diretoria técnica. |

### A1 · Conversa dentro do sistema

| Código | Decisão |
|---|---|
| D-646 | A **conversa dentro do sistema fica para depois da v1**. Na v1, a conversa continua no WhatsApp, e os comentários das ações (D-184) seguem valendo. |
| D-647 | Desenho já definido para quando entrar: **conversa geral por fazenda + conversas por item** (entrega, ação, lote, pasto, alerta). Participam os **consultores e quem a fazenda incluir**. Aceita **texto, foto/arquivo e áudio**, e funciona **offline**. |

### A2 · Assistente de IA

| Código | Decisão |
|---|---|
| D-648 | O **assistente de IA entra na v1** e é **só da equipe Máxima** (consultores, gestores, diretoria). |
| D-649 | Capacidades na v1: **rascunho do relatório de visita** (a partir de fotos, áudio e checklist), **detecção de lançamento suspeito** (alimenta D-337), **perguntas em linguagem natural** sobre os dados e **rascunho do resumo/comentário do mês** (fechamento e PBC). |
| D-650 | **A IA age com confirmação**: prepara ações (criar ação do plano, marcar lançamento suspeito, rascunhos) e um humano confirma. Nada é publicado, entregue ou alterado sem confirmação. A auditoria marca "sugerido por IA". |
| D-651 | **Dados**: o provedor precisa ter contrato que **proíba usar os dados para treino**; cada pergunta envia só os dados mínimos necessários; o uso aparece no termo de uso (D-215). |
| D-652 | **Custo**: **cota mensal por usuário** e **painel de consumo** para a diretoria. |
| D-653 | **Lançamento suspeito = regras + IA**: regras simples (fora de faixa, salto em relação ao histórico) rodam sempre e sem custo; a IA só analisa os casos ambíguos. |
| D-654 | A IA usa o **mesmo núcleo de regras e permissões** que telas, API e MCP (D-221): só enxerga o que o usuário enxerga. |

### A3 · Lançamento por voz

| Código | Decisão |
|---|---|
| D-655 | O **lançamento por voz entra na v1**, para **todos os tipos de lançamento** da fazenda. |
| D-656 | Fluxo: **áudio → rascunho → confirmar**. Sem sinal, o app grava o áudio; com sinal, transcreve e preenche o formulário como rascunho; o funcionário confere e confirma. **Nada entra sem confirmação.** |
| D-657 | Os funcionários da fazenda usam **só a transcrição** de voz em lançamento. O assistente de perguntas continua só da Máxima (D-648). O consumo de transcrição entra na cota e no painel de custo (D-652). |

### A4 · Busca global

| Código | Decisão |
|---|---|
| D-658 | A **busca global entra na v1**: cliente, fazenda, lote, pasto, entrega e documento, respeitando as permissões. Funciona **só online**. |

### A5 · Simulador "e se"

| Código | Decisão |
|---|---|
| D-659 | O **simulador "e se" fica para depois da v1**. Na v1 existe só o cenário oficial de projeção (D-077, D-320). |

### Resumo da rodada de valor

| Entra na v1 | Depois da v1 | Não entra |
|---|---|---|
| F1 POPs · F2 Linha do tempo · F3 Previsão do tempo · F4 Cotações · F5 Cofre de documentos · F6 Dossiê de crédito · M1 Contratos · M2 Biblioteca de recomendações · M4 Retrospectiva · M5 Roteiro e despesas · M6 Capacidade da equipe · M7 Satisfação · M8 Base de conhecimento · A2 Assistente de IA · A3 Voz · A4 Busca | M3 Efetividade · A1 Conversa · A5 Simulador | F7 Balança eletrônica |

## 27. Decisões de arquitetura

Rodada de 27/11/2026. Cada decisão AR vira uma ADR em `docs/adr/` depois de aprovada.

ADRs escritas: [0005 · Reconstrução no monorepo](../../adr/0005-central-maxima-reconstrucao-no-monorepo.md) (AR1) · [0006 · Núcleo de domínio](../../adr/0006-central-maxima-nucleo-de-dominio-compartilhado.md) (AR2, AR6, AR7) · [0007 · Livro de eventos](../../adr/0007-central-maxima-livro-de-eventos.md) (AR3, AR12) · [0008 · Sincronização offline](../../adr/0008-central-maxima-sincronizacao-offline.md) (AR4, em aberto até a prova de conceito) · [0009 · Modelo de acesso](../../adr/0009-central-maxima-modelo-de-acesso.md) (AR5). As demais decisões AR ficam registradas só nesta seção até virarem ADR, se for preciso.

### AR1 · Estratégia de reconstrução

| Código | Decisão |
|---|---|
| D-700 | **Mesmo repositório, reorganizado como monorepo** com pacotes (domínio, app, servidor). O app atual continua em produção na `main` até a virada, e a Central cresce ao lado. Ficam aproveitados o histórico, o CI, os testes e o aprendizado do offline. Revisa a ADR 0004 (D-002). |
| D-701 | **Mesmo banco (projeto Supabase atual), com um schema novo ao lado** das tabelas atuais. A migração das 15 fazendas (D-217) roda dentro do mesmo banco, do schema atual para o novo, no dia D (D-505). |
| D-702 | **A plataforma continua Supabase** (Postgres, Auth, Storage, Realtime). Um servidor próprio cobre só o que o Supabase não faz: API, MCP, filas, PDFs e integrações. |
| D-703 | **Front-end continua React + Vite + PWA** (Tailwind, shadcn), reorganizado dentro do monorepo. |

**Cuidados obrigatórios de D-701** (mesmo banco, dois modelos):
- O schema novo **não tem chave estrangeira para as tabelas antigas**. Só o script de migração lê as duas.
- O RLS e as funções do schema novo são independentes das antigas, para que uma mudança num modelo não quebre o outro.
- Os ensaios de migração (D-504) rodam numa **cópia do banco** (branch do Supabase), nunca na produção.
- Depois da virada e do período só leitura (D-505), o schema antigo é arquivado e removido, com uma trava, como foi feito com os backups (#131).

### AR2 · Onde mora a regra de negócio

| Código | Decisão |
|---|---|
| D-704 | **Núcleo de domínio em TypeScript puro e compartilhado** (sem React, sem Supabase), com todas as regras e cálculos. Ele roda no **celular** (offline), no **servidor** (API, MCP, IA) e nos **testes**. O banco guarda os dados e garante o acesso (RLS), sem regra de negócio pesada. |
| D-705 | **O servidor revalida toda escrita** com o mesmo núcleo, venha do celular, da API ou do MCP. O celular valida só para dar resposta rápida; quem decide é o servidor. _Consequência: as escritas passam por um servidor que roda TypeScript (funções ou serviço), e não mais direto do app para tabelas e RPCs._ |
| D-706 | **Cálculos pesados rodam no servidor** (fechamento, projeções, saúde, previsão de núcleo, indicadores). Eles são recalculados quando os dados mudam e **guardados prontos para leitura**. O celular só calcula o que precisa offline: instrução de cocho e validações. |

### AR3 · Registro de eventos

| Código | Decisão |
|---|---|
| D-707 | **Rebanho, estoque e consumo são um livro de eventos imutável + foto atual.** Todo fato (compra, venda, transferência, pesagem, nascimento, morte, desmama, mudança de categoria, abate, distribuição, batida, entrada, baixa, ajuste) é um **evento imutável**. A **foto atual** (lote hoje, saldo de estoque) é calculada dos eventos e guardada. É a base de D-062 (histórico), D-093 (recálculo com atraso), D-206 (conflitos) e D-216 (auditoria). |
| D-708 | **Cadastros e planos** (clientes, fazendas, pastos, fórmulas, PAN, metas, contratos, padrões) usam **tabelas tradicionais com auditoria completa** e o **mecanismo genérico de versões** (rascunho → publicado → entregue). |
| D-709 | **Correção = evento de correção.** O evento original nunca muda: um novo evento o anula ou substitui, e a foto atual e os cálculos são refeitos. O "apagar" do admin (D-336) vira um **evento de anulação**: some das telas normais, mas continua no histórico e na auditoria. |
| D-710 | **Todo evento guarda duas datas**: **quando aconteceu**, no "dia da fazenda" (fuso da fazenda, nunca UTC nem o fuso do aparelho), e **quando foi registrado e sincronizado**. Os cálculos usam a data do fato. |

### AR4 · Sincronização offline

| Código | Decisão |
|---|---|
| D-711 | ~~**O motor de sincronização será decidido por prova de conceito**~~ _(substituída por D-893 a D-898: fila própria, validada por testes automáticos)_: evolução da fila própria (outbox + Dexie) vs. um motor pronto compatível com Supabase (ex.: PowerSync). O teste roda em **Android de entrada real**, com o volume de uma fazenda de **30 mil cabeças e 300 pastos** (D-232). A escolha final vira ADR. |
| D-712 | **Cada aparelho baixa a fazenda com o histórico completo** (cadastros, foto atual e todos os eventos). _Risco: no Android barato, com fazenda grande e anos de eventos, o pacote pode ficar pesado. A prova de conceito precisa medir isso. Se não couber, a alternativa é baixar uma janela de histórico, e a decisão volta para o dono._ |
| D-713 | **Conflito detectado pela versão da entidade**: cada evento leva a versão do lote, pasto ou item de estoque que o aparelho conhecia. Se o servidor já tem outra versão, vinda de outro aparelho, o evento vai para revisão (D-206). Isso confirma a interpretação de D-206. |

**Plano da prova de conceito:** [`docs/specs/0002-poc-sincronizacao-offline/plano.md`](../../specs/0002-poc-sincronizacao-offline/plano.md). Emulador Android de entrada (D-746), fila própria vs. PowerSync (D-747), até 2 semanas (D-748), código descartável (D-749).

**Critérios da prova de conceito (D-711):** tamanho do pacote e tempo do primeiro download; tempo para abrir telas com a fazenda grande; 7 dias offline com centenas de eventos e depois a sincronização; conflito entre dois aparelhos; consumo de memória e bateria no Android de entrada; esforço para adicionar um tipo novo de evento; custo mensal do motor pronto.

### AR5 · Modelo de acesso

| Código | Decisão |
|---|---|
| D-714 | **Serviço único de autorização no núcleo + RLS como barreira.** Uma única função de autorização (papel + permissões ajustáveis + escopo de fazendas) decide tudo, e telas, API, MCP, IA e offline a usam. O RLS do banco garante que, mesmo com erro no código, ninguém lê ou grava fora do próprio escopo. |
| D-715 | **Escopo por vínculos explícitos**: uma tabela de vínculos usuário ↔ fazenda com o papel (usuário da fazenda, consultor responsável ou secundário, gestor por região, diretoria global). Trocar o consultor (D-342) ou mudar a região muda os vínculos, com auditoria. O RLS e o núcleo leem a mesma fonte. |
| D-716 | **Permissões = perfil + exceções**: o perfil define o padrão (matriz D-058) e cada usuário guarda só as exceções (liga/desliga), com auditoria. Mudar a matriz padrão atualiza todos os que não têm exceção. |
| D-717 | **Agentes (MCP) e IA usam token delegado do usuário** (OAuth): o usuário autoriza o agente, que recebe um token com as permissões dele, **revogável a qualquer momento**. A auditoria marca "via agente" (D-218). |

### AR6 · Camada de servidor

| Código | Decisão |
|---|---|
| D-718 | **O servidor roda em Supabase Edge Functions** (TypeScript/Deno), sem servidor próprio para manter. Elas validam e gravam eventos (D-705), servem a API (D-213) e o MCP (D-221) e executam as tarefas da fila. Isso **ajusta D-702**: o "servidor próprio" passa a ser Edge Functions. _Atenção: as Edge Functions têm limite de tempo e memória por chamada. Recálculos longos e envios em massa precisam ser **quebrados em partes pela fila**. PDFs precisam de uma biblioteca que rode no Deno (sem navegador embutido) ou de um serviço de renderização atrás de adaptador. Isso é validado junto com a prova de conceito da AR4._ |
| D-719 | **A fila de tarefas fica no próprio Postgres** (ex.: pgmq) + o agendador pg_cron, que já usamos. Nenhum serviço externo novo para filas. |
| D-720 | **Serviços externos atrás de adaptador + fila + cache.** Cada serviço (previsão do tempo, cotações, mapas e rotas, IA, transcrição, WhatsApp, SMS, imagem de satélite, e-mail, push) fica atrás de um **adaptador próprio e trocável**. As chamadas passam pela fila com nova tentativa, e o último resultado fica em cache. Se o serviço cair, a tela mostra o último dado com aviso, e o resto do sistema segue funcionando. |

### AR7 · Motor de cálculo

| Código | Decisão |
|---|---|
| D-721 | **Os testes dos cálculos são escritos pelo time de desenvolvimento**, a partir das fórmulas deste documento (seções 8 a 15), cobrindo casos normais e casos-limite. Junto com a revisão técnica (D-507), são a garantia de que os números estão certos. _Sem casos de ouro da Máxima, a fidelidade às planilhas não é testada automaticamente._ |
| D-722 | **Todo resultado calculado guarda as versões usadas** (padrões D-047, fórmulas, PAN, regra de cálculo). Dá para refazer exatamente o mesmo cálculo depois. |
| D-723 | **Mudou a regra de cálculo, recalcula tudo**, inclusive o histórico mostrado nas telas. **Os PDFs já entregues continuam como foram** (D-172), com a versão da regra registrada. |

### AR8 · Documento versionado

| Código | Decisão |
|---|---|
| D-724 | **Um mecanismo genérico único de "documento versionado"** cobre estados (rascunho → publicado → entregue), trava (D-208, D-222), aprovação (D-171), versões, publicação com vigência (D-303), entrega, PDF e ciência (D-174). PAN, Plano Tático, sanitário, alimentar, tratos, metas, fechamentos, relatório de visita e retrospectiva **só definem o conteúdo e as validações**. |

### AR9 · PDFs e links

| Código | Decisão |
|---|---|
| D-725 | **PDFs gerados no servidor e imutáveis**: a partir de modelos da marca Máxima, guardados no Storage com versão e hash. O mesmo PDF é servido sempre. Vale para entregas, dossiê, retrospectiva e reembolso. |
| D-726 | **Link compartilhado com validade, sem login**: link secreto que expira (ex.: 30 dias, padrão da diretoria) e pode ser revogado. É fácil de mandar por WhatsApp. Cada abertura é registrada (alimenta D-174). |

### AR10 · Camada analítica

| Código | Decisão |
|---|---|
| D-727 | **As visões que cruzam fazendas usam tabelas de leitura pré-calculadas no mesmo Postgres** (carteira, benchmark, saúde, previsão de núcleo, capacidade da equipe), atualizadas pela fila quando os dados mudam (D-706). Não há data warehouse na v1, o que é suficiente para a escala de D-232. |
| D-728 | A **base anonimizada para estudos fica para depois da v1**. Na v1, o aceite do cliente é registrado (D-215), e o benchmark interno (D-157) usa os dados normais, só para a equipe Máxima. |

### AR11 · Fotos e arquivos offline

| Código | Decisão |
|---|---|
| D-729 | **Fotos comprimidas no aparelho** (ex.: ~1600 px, boa qualidade) mantendo a localização, guardadas localmente e **enviadas em segundo plano** quando houver sinal. Há opção de "só no Wi-Fi" e um **limite de espaço local com aviso**. Vale para avaliações, visitas, recibos, GTAs e romaneios. |

### AR12 · Datas e fuso

| Código | Decisão |
|---|---|
| D-730 | **"Dia da fazenda" em tudo**: toda data de negócio é um dia local no **fuso cadastrado da fazenda** (sem hora e sem UTC). Horários técnicos (registro, sincronização, auditoria) ficam em UTC. Uma **biblioteca única de datas no núcleo** é obrigatória, e conversões soltas são proibidas (regra de lint). Isso elimina o bug do dia que vira depois das 21h. |

### AR13 · Ambientes e entrega

| Código | Decisão |
|---|---|
| D-731 | **Três ambientes**: **dev** (local + branch do Supabase por PR), **homologação** (cópia controlada para o ensaio D-504 e o aceite D-503) e **produção**. **Toda migration é versionada e aplicada por pipeline**, nunca à mão. Os tipos são **gerados do banco**, sem tipos escritos à mão. |
| D-732 | **Feature flags por bloco**: o código novo entra na `main` desligado. Cada bloco é ligado em homologação para o aceite e **todos são ligados juntos no dia D** (D-500). Não há branch longa da Central. |

### AR14 · Observabilidade

| Código | Decisão |
|---|---|
| D-733 | Obrigatório desde o início: **rastreio de erros** do app e do servidor (com aparelho e versão), **painel de saúde da sincronização** por fazenda e aparelho (última sincronização, fila pendente, falhas), **métricas de produto** (D-019) e **logs estruturados com alertas** para o time (fila parada, integração fora do ar, erro em massa). |

### AR15 · Qualidade

| Código | Decisão |
|---|---|
| D-734 | **O CI bloqueia o PR sem**: TypeScript estrito **sem `any`** e lint bloqueante; testes do núcleo com **cobertura mínima** (ex.: ≥ 90%); **testes de permissão (RLS)** perfil a perfil; **testes offline ponta a ponta** (fluxos de campo sem rede e sincronizando, num navegador emulando Android de entrada). |
| D-735 | **Código novo cumpre todas as regras. No legado vale a regra do escoteiro**: arquivo legado alterado até a virada sai limpo, e o resto é desligado no dia D (D-505) sem esforço extra. _Ajustado na mesma rodada: antes era "tudo"._ |
| D-736 | **Revisão obrigatória**: todo PR passa por revisão (humana ou de agente de IA com os critérios do projeto) antes de entrar na `main`. **O dono aprova os PRs de regra de negócio.** |

### AR16 · Segurança e LGPD

| Código | Decisão |
|---|---|
| D-737 | **Backup contínuo (PITR)** com **ensaio de restauração a cada trimestre**. |
| D-738 | **Exportação e exclusão de dados** a pedido do titular (D-212), com prazo e registro. |
| D-739 | **Política de retenção escrita**: por quanto tempo guardar dados de cliente inativo (D-056), fotos, áudios, PDFs e logs. Os prazos serão definidos com o jurídico. |
| D-740 | **2FA obrigatório para a equipe Máxima** (consultores, gestores, diretoria), porque eles acessam muitos clientes. |

### AR17 · Mapas offline

| Código | Decisão |
|---|---|
| D-741 | **Imagem de satélite de fonte gratuita** (ex.: Esri World Imagery, Sentinel-2). _Pré-requisito: confirmar que a licença permite **uso comercial com cache offline**. Se não permitir, a decisão volta para o dono, com cotação de um fornecedor comercial._ |

### AR18 · API e integrações

| Código | Decisão |
|---|---|
| D-742 | **API REST versionada** (`/v1`), com documentação OpenAPI, e **webhooks** para avisar outros sistemas de eventos (ex.: abate registrado, PAN publicado). Parceiros **não acessam o banco direto**. A API usa o mesmo núcleo e a mesma autorização (D-704, D-714). |

### AR19 · Orçamento de desempenho

| Código | Decisão |
|---|---|
| D-743 | **O CI bloqueia o PR que estoura os limites de desempenho**: **tamanho do app** (ex.: JavaScript inicial ≤ 250 KB comprimido, telas pesadas sob demanda), **tempo de abertura** (ex.: tela inicial utilizável em ≤ 3 s num Android de entrada simulado) e **tamanho do pacote offline** por fazenda (limite definido pela prova de conceito, D-711). |

### AR20 · Sistema de design

| Código | Decisão |
|---|---|
| D-744 | **Antes de qualquer tela nova**: (1) **reescrever o `DESIGN.md`** para a marca Máxima, com modo escuro e uso no sol do campo (D-400, D-402); (2) **biblioteca de componentes** base documentada e testada (botão, formulário, tabela, grade de PAN, cartão de indicador, semáforo, linha do tempo); (3) **protótipos navegáveis de 5 a 8 telas-chave** (home do consultor, PAN, PBC, instrução de cocho, fechamento, visita), **validados pelo dono antes de codar**. |
| D-745 | **Acessibilidade WCAG 2.1 AA**: contraste, alvos de toque ≥ 44 px e suporte a leitores de tela. |

## 28. Execução e operação

Rodada de 30/11/2026.

| Código | Decisão |
|---|---|
| D-800 | **Quem constrói: o dono + agentes de IA.** Os agentes escrevem código e testes, e o dono é produto, revisor e aprovador (D-736). _Consequência: o dono vira o gargalo de revisão e aceite (D-508), num escopo de lançamento único (D-500). Para não travar, os PRs precisam ser pequenos, com revisão de agente antes da humana, e a revisão do dono concentrada em regra de negócio e telas._ |
| D-801 | **Suporte, 1º nível = consultor**: a fazenda fala com o seu consultor, que escala os problemas técnicos para o dono e o time. |
| D-802 | **Central de ajuda** com perguntas frequentes e tutoriais, reaproveitando os POPs (F1, D-600). Não há botão de "reportar problema" nem WhatsApp de suporte na v1. _O painel de saúde da sincronização (D-733) e o rastreio de erros ajudam o consultor a diagnosticar o problema da fazenda._ |
| D-803 | **Treinamento antes do dia D**: consultores treinados no ambiente de homologação e material curto para as fazendas (POPs + vídeos) antes da virada. Atualiza D-506. |
| D-804 | **Teto de custo mensal** para infraestrutura e serviços externos (Supabase, IA, transcrição, WhatsApp, SMS, mapas, previsão do tempo, cotações, motor de sincronização), **valor a definir pelo dono**. O plano estima o custo por serviço e mostra onde cortar se passar do teto. |
| D-805 | **Lançamento único reafirmado** em 30/11/2026, já considerando a equipe de D-800. A construção segue em blocos com aceite interno e feature flags (D-503, D-732). A estimativa de custo por serviço (D-804) fica para depois da prova de conceito e do modelo de dados. |

## 29. Roadmap depois da v1

Rodada de 30/11/2026.

| Código | Decisão |
|---|---|
| D-810 | **Gatilho da onda 2**: começa **depois de estabilizar a v1** (ex.: 1 a 2 meses sem incidente grave após o dia D). Até lá, só correções e ajustes. |
| D-811 | **Onda 2 = MCP (D-214, D-218 a D-221) + integração automática com o MaxSync (D-121).** Abre o sistema para agentes e elimina a baixa manual de insumos do confinamento. |
| D-812 | **Backlog sem previsão**: efetividade das recomendações (M3, D-629), conversa no sistema (A1, D-646), simulador "e se" (A5, D-659), NDVI/satélite (D-036) e estudos anonimizados (D-728). A ordem será decidida depois da onda 2. |
| D-813 | **Continuam fora do produto**: reprodução (D-035), MaxScan (D-031), consultoria orçamentária (D-030) e balança eletrônica (D-621). Nenhum foi trazido de volta na revisão do roadmap. |

| v1 (lançamento único) | Onda 2 (após estabilizar) | Backlog sem previsão | Fora |
|---|---|---|---|
| Fundação, 7 produtos + Plano Tático, rotina do consultor, 16 funcionalidades de valor (seção 26) | MCP · Integração MaxSync | M3 · A1 · A5 · NDVI · Estudos anonimizados | Reprodução · MaxScan · Orçamento · Balança |

## 30. Modelo de dados

O modelo integrado está em [`docs/specs/0003-modelo-de-dados-central/modelo.md`](../../specs/0003-modelo-de-dados-central/modelo.md), aprovado como rascunho em 30/11/2026. Decisões D-820 a D-829 (retiro obrigatório, cocho físico no local, código do lote, estoque de produto pronto por suplemento com FIFO, schema `central`, escrita só via Edge Functions, sem DELETE, fazenda com um contratante e vários sócios, lote vazio encerra sozinho, chuva por pluviômetro) estão registradas na seção 13 daquele documento.

## 31. Migração das 15 fazendas

Plano em [`docs/specs/0004-migracao-15-fazendas/plano.md`](../../specs/0004-migracao-15-fazendas/plano.md), aprovado como rascunho em 30/11/2026. Decisões D-830 a D-839 estão na seção 8 daquele documento: revisão de 100% dos lotes pelos consultores antes do dia D, suplemento inferido nas distribuições antigas, login por e-mail com celular cadastrado no 1º acesso, clientes cadastrados pelos consultores, "Cocho principal" por pasto, histórico de lote reconstruído, rollback até a conferência manual, app antigo só leitura por 30 dias e 10 conferências automáticas em 2 ensaios seguidos. Na mesma etapa, o modelo ganhou **raça na composição** (D-835) e o evento **`contagem_ajustada`** (D-836).

## 32. Telas e protótipos

O inventário completo de telas (T-001 a T-613), cascas, componentes, design system e a ordem das sessões de protótipo no paper.design está em [`inventario-de-telas.md`](inventario-de-telas.md). Decisões de navegação: D-840 (menu lateral no PC e barra inferior no celular), D-841 (página do cliente com abas e seletor de fazenda), D-842 (campo em grade de botões grandes) e D-843 (planos editáveis também no celular).

**D-844 · Paridade (30/11/2026):** o redesenho precisa cobrir **tudo o que está ativo hoje** no produto. A seção 11 do inventário liga cada rota atual a uma tela nova, e toda sessão de protótipo confere essa tabela antes de entregar.

**Combinado com o dono (30/11/2026):** os protótipos de todas as telas, componentes e do design system serão feitos em **sessões novas com o paper.design**, usando o inventário como entrada.

## 33. Design system aprovado (onda 1 dos protótipos)

Aprovado pelo dono em 30/11/2026 (gate D-744). Base: página `01 · Design system` do arquivo do Paper e [`DESIGN.md`](../../../DESIGN.md). O diário de cada onda está em [`prototipos.md`](prototipos.md).

| Código | Decisão |
|---|---|
| D-850 | **Raio 0 px** (cantos retos, como o `AGENTS.md`); badge 3 px; avatar, switch e botão de voz circulares. Na implementação, `--radius` vai a 0 no `src/index.css`. |
| D-851 | **Quatro correções de contraste (WCAG AA)**: texto escuro sobre o dourado (`--accent-foreground`); texto escuro sobre o vermelho no tema escuro (`--destructive-foreground`); borda de campo mais forte (`--input` separado de `--border`); nova paleta de 5 séries de gráfico, sem reaproveitar o vermelho de perigo. |
| D-852 | **Tokens de status** `--status-{ok, warning, danger, info, estimated, offline, conflict}` + `-soft`, nos dois temas. **Conflito em ameixa** e **offline em cinza-terra neutro**, separados de erro. |
| D-853 | **Títulos de página em Newsreader** em todas as telas (hoje o código usa Inter 700). |
| D-854 | No lote, **"Excluir" vira "Encerrar lote"** com motivo. O lote vai para Lotes encerrados (T-213), coerente com D-826. |
| D-855 | **Modo correção (lançamento retroativo) em âmbar** (atenção); o vermelho fica só para falha. |
| D-856 | **No campo, o tema padrão é o claro** (leitura ao sol), com o escuro como opção do usuário. Fora do campo continua valendo D-402. |
| D-857 | **"Aguardando envio" é estado offline (neutro)**, não dourado. O dourado nunca é usado como cor de texto. |
| D-859 | **Logos, favicon e ícones são sempre os originais da Máxima**: `src/assets/logo.svg` (logo horizontal), `public/SUBLOGO PNG 2.png` (selo circular) e `src/assets/logo-m.png` (símbolo "M"). Nunca trocar por texto, redesenhar ou recolorir fora dos tokens. `public/favicon.svg` é o ícone padrão do Vite e será trocado na implementação. Prancheta `10 · Marca` no Paper. |
| D-858 | **Manual de marca** continua pendente: o design system usa as cores e fontes do `src/index.css`. Se o manual oficial divergir, a onda 1 é revisada. |

## 34. Navegação (dúvidas da onda 2 dos protótipos)

Respondidas pelo dono em 30/11/2026.

| Código | Decisão |
|---|---|
| D-860 | **Menu do dono/gerente** ganha o grupo **"Operação"** com Rebanho, Pastagem, Nutrição e suplementos, Plano Tático e Estoque e compras, mantendo tudo o que ele usa hoje (D-844). |
| D-861 | **"As duas juntas" (Consolidado) é só para olhar.** Para lançar ou editar plano, a pessoa escolhe uma fazenda. |
| D-862 | **Botão "Como fazer"** na tela inicial do campo (instruções com foto e vídeo, só online), além do atalho dentro de cada formulário. |
| D-863 | **Busca para o dono/gerente**, restrita à fazenda dele. |
| D-864 | **Confinamento** e **Compras e vendas** ficam dentro de Rebanho (fazenda) e nas abas Rebanho/Nutrição (Máxima). _Proposta do agente, aceita por padrão._ |
| D-865 | **Barra inferior do dono no celular**: Início · Aprovações · Ações · Campo · Mais. O gerente sem permissão de aprovar vê "Entregas" no lugar. _Proposta do agente, aceita por padrão._ |
| D-866 | **Assistente de IA no celular**: ícone no cabeçalho, ao lado da busca. _Proposta do agente, aceita por padrão._ |
| D-867 | **Diretoria**: seletor "Todas as regiões" no topo do menu, que filtra tudo. _Proposta do agente, aceita por padrão._ |

## 35. Dúvidas dos protótipos (respondidas pelo dono)

Rodada de 01/12/2026, a partir dos diários das ondas 3 e 4.

| Código | Decisão |
|---|---|
| D-870 | **Entrada de estoque pelo campo sem preço**: a suplementadora lança só a quantidade; o **preço fica pendente** até o gerente ou dono completar. Ajusta D-323. |
| D-871 | **Qualidade do cocho e do reservatório é opcional**: aparece como "reportar problema no cocho", só quando houver. |
| D-872 | **Pesagem informa quantos animais foram pesados** (amostra), além do peso médio. |
| D-873 | **Contagem de estoque funciona sem internet** e é enviada depois; o ajuste continua passando pela aprovação do admin (D-055). |
| D-874 | **Nota de saúde de cliente novo só depois de 30 dias de lançamentos**; até lá, "em implantação · sem base ainda". |
| D-875 | **Foto do painel (km) no check-out é opcional.** Ajusta D-635. |
| D-876 | **Índice de execução só para a Máxima**: o dono não vê. Ajusta D-169 (sai do PBC do cliente). |
| D-877 | **Fechamento com distribuição pendente calcula assim mesmo**, marcado "≈ incompleto". |
| D-878 | **Convite só pelo número do celular**; o convite funciona só para aquele número. |
| D-879 | **O app nunca apaga os dados do aparelho** por tempo sem internet; só avisa forte (coerente com D-209). O apagamento atual sai. |
| D-880 | **Cotações pela praça mais próxima da fazenda** (boi gordo, garrote, milho, ureia); o dono pode trocar. |
| D-881 | **Só o dono/admin conecta agentes de IA** à conta da fazenda. Completa D-717. |
| D-882 | **Faixas de lotação (padrão Máxima)**: abaixo de 70% da capacidade = sobrando pasto; 70% a 100% = ok; acima de 100% = lotado demais. |
| D-883 | **Mapa de pastos também no celular**, com a imagem de satélite baixada antes de ir ao campo. |
| D-884 | **O dono vê o mapa de pastos ao vivo**; carga suporte e planejamento alimentar continuam só na versão entregue (D-352). |
| D-885 | **Cota de IA estourada**: o assistente para até o dia 1º, e a diretoria pode liberar mais. |

**Respondidas pelas decisões já existentes** (sem pergunta ao dono): Plano Tático com rascunho e publicação (D-357); revisões de sincronização decididas pelo admin ou consultor (D-207); metas mensais já cobrem a seca (D-152); consultor vê o contrato sem o valor (D-625); uso anonimizado previsto em contrato, com aceite registrado (D-215).

**Propostas dos agentes aceitas por padrão** (podem ser revistas): o consultor publica o PAN depois da aprovação do gestor; troca temporária de consultor volta sozinha no fim das férias; margem baixa em vermelho a partir de 20% (padrão da diretoria); recomendação de carga suporte só nos pastos fora da faixa e uma geral; referência de silagem (33% MS, 40 t/ha) como padrão Máxima ajustável por cliente (D-048); "antes × depois" ligado por filtro no PBC; abate travado na projeção (vem do Plano Tático); célula do PAN sem animais mostra "— 0 cab"; gráfico de GMD do confinamento mantido (paridade); raça pode ficar em branco na implantação e ser preenchida depois; importação de pastos guardada no aparelho sem internet; edição do PAN offline com a trava de rascunho (D-208); barra inferior do gestor (Meu dia, Equipe, Aprovações, Alertas, Mais); rodapé dos PDFs com versão, publicação, geração e página N de M; nota rápida dentro da entrega e NPS trimestral na tela inicial; sem item fixo de "revisões" no menu do dono.

**Erros de desenho corrigidos**: o gerente **vê** preços e custos (D-054); o antigo cargo "Controller" vira **consultor** na migração, não gerente.

### 35.1 Fechamento do desenho (rodada de 01/12/2026)

| Código | Decisão |
|---|---|
| D-886 | **"Antes × depois" sai da tela inicial do dono** e vira o filtro "Comparar com a entrada" na barra do PBC, ligado quando a pessoa quiser (confirma a correção do comentário do dono). |
| D-887 | **O "antes × depois" do PBC do consultor segue o mesmo padrão do dono**: filtro "Comparar com a entrada", sem faixa fixa. |
| D-888 | **A tela de entrar no celular segue o mesmo estilo limpo da tela do computador** (logo original, campo do celular com +55, "Receber código", conta antiga, "Peça um convite", rodapé). |
| D-889 | **"Nova ação" e o detalhe da ação também no celular do dono**, como folha que sobe de baixo, com os mesmos campos do computador. |
| D-890 | **A baixa de estoque fora do cocho não tem lista de destinos**: o funcionário escreve o motivo (texto obrigatório), para todos os casos, inclusive o confinamento. Substitui a lista "confinamento, perda, uso na fazenda, outro" de T-531. _Consequência: relatórios de consumo do confinamento não conseguem separar a baixa automaticamente; a integração com o MaxSync (D-811) volta a tratar isso na onda 2._ |
| D-891 | **Na visita, o consultor pode lançar tudo o que o funcionário lança** no campo (distribuição, rebanho, estoque, pasto, chuva, sanitário, tratos), com o registro de que foi ele quem lançou. |
| D-892 | **As 5 variações de visual ficam guardadas** no arquivo "Variacoes design system", só como referência. O design system oficial é o original (página 01 do arquivo "Central máxima"). |

## 36. Sincronização offline sem prova de conceito separada

Rodada de 01/12/2026. O dono trocou a abordagem da prova de conceito (D-711, D-746 a D-749): a prova separada tomava 2 semanas, jogava o código fora, usava celular simulado e comparava duas opções quando o caminho já estava claro.

| Código | Decisão |
|---|---|
| D-893 | **Sem prova de conceito separada.** A spec 0002 (D-746 a D-749) é cancelada. Substitui o "decidido por prova de conceito" de D-711. |
| D-894 | **Motor do offline: evolução da fila própria** (outbox + Dexie, já em uso nas fazendas), adaptada para eventos com versão da entidade (ADR 0007, D-713). Sem PowerSync e sem mensalidade de motor de sincronização. |
| D-895 | **O offline é validado construindo o módulo de campo de verdade**, com o **campo inteiro** (distribuição no cocho, rebanho, estoque, pasto, chuva, vedação, sanitário, tratos, ações, voz). Nenhum código descartável. |
| D-896 | **A validação é por testes automáticos no código, feitos junto com o desenvolvimento**, não por aparelhos reais nem por piloto. Os testes simulam: dias sem sinal, sinal caindo no meio do envio, reenvio, dois aparelhos no mesmo lote (conflito), atualização do app com fila pendente e fazenda grande (D-232). O lançamento único sem piloto (D-500) continua valendo. |
| D-897 | **Critério de aprovado: nenhum lançamento perdido nem duplicado**, em todos os cenários acima. Desempenho (D-743) e usabilidade seguem as regras gerais do manual, mas não travam a aprovação do offline. _Os celulares do campo são bem variados; os testes de desempenho usam o perfil de Android de entrada._ |
| D-898 | **Consequência para o manual**: a camada de dados das telas (ENG-051) não espera mais uma prova; ela começa com o módulo de campo, já sobre a fila própria. |

## 37. Engenharia: arquitetura e código

Rodada de 01/12/2026. O dono pediu que todo código novo da Central siga práticas de engenharia de nível sênior e que o código não tenha comentários. As regras verificáveis estão no [manual de engenharia](../../engenharia/manual.md) e a arquitetura na [ADR 0010](../../adr/0010-central-maxima-arquitetura-em-camadas-e-portas.md).

| Código | Decisão |
|---|---|
| D-899 | **Arquitetura em camadas, portas e adaptadores, SOLID e DDD tático são obrigatórios no código novo** ([ADR 0010](../../adr/0010-central-maxima-arquitetura-em-camadas-e-portas.md)): domínio puro (`@central/dominio`), casos de uso com nome do negócio e portas pequenas (`@central/aplicacao`), adaptadores na plataforma e uma composição por ambiente, sem framework de injeção de dependência. O mesmo caso de uso roda no celular offline, no servidor e no teste. **Leitura e cadastro simples usam o caminho direto**, sem caso de uso nem porta, quando não há regra de negócio, escrita offline nem mais de um adaptador possível. Manual: ENG-210 a ENG-233. |
| D-900 | **Código sem comentários** (ENG-199): nenhum comentário no código novo (TS, TSX, SQL, CSS, configs). O porquê vai no **nome do teste**, na **mensagem do commit**, na **descrição do PR**, nas **ADRs** e no **registro D-xxx**. Proibidos também `eslint-disable`, `@ts-ignore` e `@ts-expect-error`: regra que não serve muda na configuração do lint, com justificativa no PR. Regras ajustadas para não pedir comentário: ENG-005 (decisão no nome do teste, no commit e no PR), ENG-037 (asserção só em função de conversão nomeada e testada), ENG-070 (porquê da migration no nome do arquivo e no PR), ENG-078 (justificativa de `SECURITY DEFINER` em `supabase/SEGURANCA.md`), ENG-161 e ENG-166 (prancheta e nó do Paper como metadado em código), além de ENG-123, ENG-140 e ENG-142. |

## 38. Decisões que destravam o backlog

Rodada de 01/12/2026, para as tarefas bloqueadas do backlog (#201, #213, #234, #241, #254, #292, #293).

| Código | Decisão |
|---|---|
| D-901 | **Instrução de cocho arredonda os sacos para cima** (4,3 → 5), como no app atual. Nunca falta suplemento. Completa D-083. |
| D-902 | **Primeira distribuição de um cocho** (sem distribuição anterior): o app pergunta "para quantos dias?", com o intervalo da rota da fazenda já preenchido. |
| D-903 | **Homologação**: um 2º projeto Supabase **gratuito** só para teste, separado da produção, e os previews da Vercel atual. Custo zero por enquanto; o projeto pausa por inatividade e é reativado quando preciso. |
| D-904 | **Aviso forte de "sem enviar" depois de 5 dias** sem sincronizar (completa o "X" de D-209). |
| D-905 | **Peso do saco fica no produto/embalagem** do catálogo (ex.: "Mineral X · saco 25 kg"), não na fazenda (D-325). |
| D-906 | **Categorias de animais e causas de morte**: lista completa criada pela equipe, como padrão Máxima ajustável (D-048), em [`referencias/categorias-e-causas-de-morte.md`](referencias/categorias-e-causas-de-morte.md). A UA da tabela só é usada sem pesagem, marcada "≈ estimado". |
| D-907 | **Transcrição de voz pelo Whisper que já roda na VPS** do dono, atrás de adaptador (D-720); sem custo por uso. _Risco: depende da VPS estar de pé; com a VPS fora, o áudio fica guardado e vira rascunho quando ela voltar (D-656)._ |
| D-908 | **A fala vira campos do formulário por IA**, que lê a transcrição e preenche os campos; o funcionário sempre confere antes de salvar (D-656). Custo por uso entra no teto de D-804. |
| D-909 | **Protótipos aprovados pelo dono em 01/12/2026**: todas as pranchetas das páginas 01 a 09 do arquivo "Central máxima" no Paper estão aprovadas e liberadas para código (ENG-161, D-744). Mudança visual depois disso volta ao Paper primeiro. |

## 39. Núcleo em 15 dias e metodologia de pastagem

Rodada de 01/12/2026. O dono quer o núcleo da Central pronto em 15 dias e mandou a planilha de manejo de pastagem da Máxima (spec 0005).

| Código | Decisão |
|---|---|
| D-910 | **Lançamento em fases.** Primeiro o **Núcleo** (consultor no PC: lotação carga × suporte, planejamento forrageiro e planejamento alimentar, com dados importados do app atual), em **15 dias**. Os funcionários seguem lançando no app atual até a fase do campo. Ajusta D-500 e D-805 (lançamento único). |
| D-911 | **Suporte calculado por 2 épocas (águas e seca)**, como a planilha da Máxima (spec 0005). Substitui o "mês a mês" de D-100/D-310 no núcleo. |
| D-912 | **Faixas de lotação da planilha**: verde até 100% do suporte, amarelo de 100% a 110%, vermelho acima de 110%. Substitui D-882. |
| D-913 | **Produção de capim por tabela padrão por forrageira** (padrão Máxima, D-048), com ajuste por pasto só quando ele foge do padrão (produção, diferimento, oferta). |
| D-914 | **Módulos de rotação ficam para depois do núcleo.** No núcleo, cada pasto é calculado sozinho. Quando entrarem, a dupla contagem de suporte da planilha não pode ser copiada. |
| D-915 | **Arroba = 30 kg de peso vivo** na projeção (a planilha usa 30,42 por engano). |
| D-916 | **Oferta de forragem 5% e consumo 2,5% do PV** são padrão Máxima, ajustáveis por fazenda. |
| D-917 | **"Impedimento" da planilha = pasto vedado** (D-331): sai da conta de suporte até a data de fim. |
| D-918 | **Tamanho máximo de lote** como padrão Máxima ajustável (bezerros 240, garrotes 120, engorda 80, bezerras 360, novilhas/vacas 180), avaliado pela categoria do próprio lote. |

## 40. Telas do núcleo (respostas do dono, 01/12/2026)

| Código | Decisão |
|---|---|
| D-919 | **Águas de novembro a março (150 dias) e seca de abril a outubro** como padrão Máxima, ajustável por fazenda. |
| D-920 | **O PAN usa o rebanho de hoje, igual nos 12 meses**, e o consultor edita o mês que quiser. A projeção automática do rebanho (D-319) fica para depois do núcleo. |
| D-921 | **O PAN pode ser publicado com "sem preço" ou "sem peso do saco"**, mostrando o aviso no lugar do número; nada é inventado. |
| D-922 | **O PDF de entrega mostra o custo em R$ do PAN** (por suplemento, total e por cabeça). |

Dúvidas menores das telas (#311, #312, #325) seguem as propostas dos diários `nucleo-311.md`, `nucleo-312.md` e `nucleo-325.md` até o dono dizer o contrário.
| D-923 | **Telas do núcleo aprovadas** (páginas 05, 06, 07 e 09 do Paper, diários `nucleo-311/312/325`). |
| D-924 | **O dono delega todas as aprovações durante a construção**: regra de negócio, telas, mudanças de CI/configuração (ENG-124) e revisão (D-736) são decididas e aprovadas pelo coordenador, com CI verde e revisão de agente. Dúvidas menores seguem a proposta documentada no PR/diário. **O dono valida o produto pronto no fim** (tarefa #358). Ajusta D-736, D-800 e ENG-124 enquanto durar a construção do núcleo. |

## 41. Reconciliação do backlog e decisões de 07/12/2026

Rodada de 07/12/2026, sobre a `origin/main` em `f5449f38`. O backlog do GitHub foi conferido contra o código: **66 tarefas concluídas foram fechadas** com evidência, **16 tarefas** ficaram abertas por gap real ou dependência externa, e **8 tarefas novas** foram criadas para as decisões abaixo (#444 a #451). Os épicos seguem abertos até o aceite formal da diretoria técnica e do dono (D-503, D-508).

| Código | Decisão |
|---|---|
| D-925 | **Assistente de IA, agentes e custo de IA adiados.** As telas T-110, T-008 e T-309 continuam mostrando “Indisponível: falta configurar o provedor de IA”. A porta fica pronta; a contratação do provedor, a cota por usuário, o limite de custo e a política de dados ficam para quando houver uso real. |
| D-926 | **Lançamento por voz adiado.** Sem provedor de transcrição disponível no ambiente, o áudio fica no aparelho e a tela T-590 continua indisponível; nada é simulado. Suspende a implantação prevista em D-907 (Whisper na VPS) até o provedor estar disponível, sem apagar a decisão de produto. |
| D-927 | **Login por celular/SMS adiado.** O lançamento usa e-mail + 2º fator TOTP, que já são reais. Celular por SMS/WhatsApp fica para depois, com provedor, custo e fallback definidos; as telas T-001/T-003 seguem com o aviso de provedor ausente. |
| D-928 | **Cofre mínimo agora; dossiê e retrospectiva depois.** O cofre (T-271) entra com tabela, bucket privado, validade e vínculo com evento, sem DELETE e com RLS por vínculo. Dossiê de crédito (T-272) e retrospectiva (T-273) ficam para depois do aceite, quando o conteúdo oficial estiver definido. |
| D-929 | **Publicação versionada de categorias, raças e causas autorizada.** A RPC de publicação vale para `categoria_animal`, `raca` e `causa_morte`, que já têm `padrao_versao_id`. O conteúdo oficial continua sob revisão da diretoria técnica (D-906). Insumos (T-604) não têm a coluna e vão numa migration própria, fora dessa RPC. |
| D-930 | **Aprovações endurecidas no servidor conforme a matriz D-058.** Compra, venda e abate só admin/dono; gerente decide transferência e ajuste de estoque; o capataz do retiro de destino não aprova transferência; ninguém decide o próprio lançamento. A tela T-403 passa a refletir a mesma regra do servidor. |
