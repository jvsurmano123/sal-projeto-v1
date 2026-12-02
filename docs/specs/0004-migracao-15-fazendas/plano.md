# Plano de migração · 15 fazendas do Sal para a Central Máxima

> Dono: @jvsurmano123 · Plano: 30/11/2026 · Status: **aprovado como rascunho**
> Base: [modelo de dados](../0003-modelo-de-dados-central/modelo.md), [ADR 0005](../../adr/0005-central-maxima-reconstrucao-no-monorepo.md) (schema novo no mesmo banco), [ADR 0007](../../adr/0007-central-maxima-livro-de-eventos.md) (livro de eventos), D-217 (migrar tudo), D-504 (ensaio com dados reais), D-505 (virada planejada), D-803 (treinamento).
> Decisões desta etapa: D-830 a D-839 (seção 8).

## 1. Ponto de partida (contagem de produção, só leitura, 30/11/2026)

| Tabela atual | Linhas | Situação |
|---|---|---|
| `farms` / `retiros` / `pastures` | 15 / 39 / 1.374 | 1.200 pastos têm polígono; atributos agronômicos no próprio pasto |
| `lots` (ativos) | 333 (284) | **146 dos 284 ativos sem categoria**; categoria, sexo e peso como valor atual único |
| `distributions` | 1.865 | Todas com lote; **sem suplemento**; kg e sacos |
| `transferencias` (+ aprovações) | 109 | Destinos em JSON; algumas revertidas |
| `mortes` | 3 | Com causa em texto |
| `lot_ajustes_quantidade` | 17 | Ajustes de contagem |
| `births`, `supplement_batches`, `pasture_assessments`, `confinement_data`, `replacement_data`, `reservoirs` | **0** | Nada a migrar |
| `supplements` / `supplement_ingredients` / `supplement_formulas` | 29 / 27 / 39 | Unidade `ton` com valores em kg (0036) |
| `estoque_movimentos` | 10 | Movimentos de ingrediente |
| `breeds` | 6 | Por fazenda |
| `profiles` | 59 | Login por e-mail; papéis `admin`, `foreman`, `cowboy`, `supplementer`, `controller`, `viewer`; parte sem fazenda |
| `sistemas_terminacao` / `entradas_planejadas` | a conferir no dia | Migration do Plano Tático criada em 27/11, ainda não confirmada em produção |
| `notificacoes`, `sync_logs`, `daily_snapshots`, `pasture_bloqueios`, `_supabase_keepalive` | — | **Não migram** (temporários, técnicos ou sem uso) |

O volume é pequeno, e a migração inteira roda em minutos. O risco está na **qualidade** (lotes sem categoria, suplemento desconhecido, histórico de lote inexistente), não no volume.

## 2. Estratégia

1. **Antes do dia D**, os dados que não existem hoje (clientes, categorias e eras dos lotes, celulares, capim padrão dos pastos) são **completados pelos consultores no ambiente de homologação**, sobre uma cópia do banco (D-830 a D-833).
2. O **script de migração** é idempotente e determinístico. Ele lê o schema antigo + as revisões feitas em homologação e escreve no schema `central`: cadastros direto, e o histórico como **eventos com `origem = migracao`**.
3. O script roda **várias vezes em homologação** (ensaio D-504) até as conferências da seção 6 baterem. No dia D, roda **uma vez em produção**.
4. As revisões dos consultores ficam numa tabela de apoio (`migracao.revisao_*`), reaplicada a cada ensaio, para não se perderem entre rodadas.

**Implementado no núcleo (#319, migrations `20261201171900` e `20261201172000`).** O schema `migracao` tem:

| Tabela | Para quê |
|---|---|
| `execucao` | Uma linha por rodada do script: ambiente (`local`, `homologacao`, `producao`), quem rodou, versão do script, início, fim, situação (`rodando` → `concluida` ou `falhou`, com o erro) e as contagens em JSON. Só uma execução `rodando` por vez |
| `de_para` | Id antigo → id novo (`tabela_origem`, `id_origem`, `tabela_destino`, `id_destino`) e a execução que criou a ligação. Um id novo vem de um só id antigo; regravar a mesma ligação não duplica (C10). Um pasto antigo pode virar `pasto` e `cocho` (D-834) |
| `de_para_categoria` | Texto de categoria do app atual → código da lista D-906. A comparação ignora acento, caixa, sublinhado e espaços (`migracao.normalizar_texto`). Texto ambíguo (`vaca`, `bezerro`, `boi`) vai para `a_revisar` |
| `de_para_forrageira` | `grass_type` ou `grass_species` → código da forrageira. Sem par no catálogo (ex.: `Panicum maximum` sem cultivar, Tifton) fica com o código vazio: o consultor decide na revisão |
| `revisao_categoria_lote` | Revisão do consultor por lote antigo (D-830): uma linha por categoria × sexo × era × raça, com as cabeças. Não aceita `a_revisar`. A importação abre a linha 1 **pendente** (sem revisor, com o texto da origem, o sexo e as cabeças) com o motivo `categoria` (sem categoria ou texto que não casa) ou `sem_local` (lote ativo sem pasto). Revisada exige categoria, sexo, era, revisor e hora; `sem_local` revisada exige também o pasto escolhido. A revisão `categoria` é fechada pela Edge Function `corrigir-categoria-lote` (issue 342): o evento `mudanca_categoria` (a chave do comando é o id) troca a linha `a_revisar` da composição pela categoria escolhida e o sexo dela, sobe a versão do lote e fecha a revisão com a era da composição; a revisão é auditada (`via = 'api'`) |
| `suplemento_atual_lote` | O suplemento que cada lote ativo usa hoje no app atual (`lots.supplement_id`), com a categoria do lote (vazia quando é `a_revisar`) e o lote novo (vazio quando o lote ficou sem pasto). Base do botão "Preencher com o uso atual" do primeiro PAN (spec 0006, P-02). Um por lote antigo, sem `DELETE` |
| `revisao_forrageira_pasto` | Revisão de cada pasto antigo que a importação não conseguiu parametrizar: nasce **pendente** (sem revisor) com a forrageira sugerida, quando houver, e a AEE da origem; fica **revisada** quando o consultor escolhe a forrageira (e a AEE, se faltar). Revisada exige forrageira, revisor e hora |

**Importação da estrutura (#320).** `pnpm importar:app-atual` lê `farms`, `retiros` e `pastures` (só leitura) e grava no `central` e no `migracao`, numa transação só:

| Origem | Destino | Regra |
|---|---|---|
| `farms` | `cliente` provisório + `fazenda` | Cliente com o nome da fazenda e `provisorio = true`, sem CPF/CNPJ (D-833). O app atual não tem UF: o fuso entra como `America/Sao_Paulo` (horário de Brasília), provisório, e o consultor confirma (checklist, item 5) |
| `retiros` | `retiro` | Direto |
| `pastures` | `pasto` | `total_area_ha` → `area_oficial_ha` (vazia se não for positiva) |
| `pastures` | `pasto_parametro` | `effective_area_pct` ÷ 100 → `aee_fracao`; forrageira pelo de-para (`grass_species` vale mais que `grass_type`: espécie sem par **não** cai no tipo) e só da versão vigente do padrão. A revisão do consultor vale mais que o de-para. Sem forrageira ou sem AEE válida, nenhum parâmetro é inventado: o pasto vai para `revisao_forrageira_pasto` |

Regras da rodada:
- **Idempotente (C10).** Os ids novos são uuid v5 determinísticos (id antigo + tabela de destino) e ficam no `de_para`; rodar de novo só cria o que falta. Nada que já existe no `central` é atualizado: fuso, cliente, área, forrageira, AEE e produção ajustados pelo consultor nunca são sobrescritos. Pasto que já tem qualquer `pasto_parametro` não ganha outro.
- **C1 dentro da transação.** Se fazendas, retiros ou pastos importáveis não baterem com o `de_para`, a rodada falha e nada é gravado. Retiro sem fazenda e pasto sem retiro ficam fora e são contados.
- **Execução registrada** em `migracao.execucao` (ambiente, autor por id, versão do script, contagens de origem, importados, criados e pendentes). Falha registra `falhou` sem dado da origem.
- **Onde roda.** Local (localhost) ou homologação (`IMPORTACAO_AMBIENTE=homologacao` e `IMPORTACAO_HOMOLOGACAO_REF` igual ao projeto da URL, nunca o de produção). Produção só com `IMPORTACAO_AMBIENTE=producao` e `IMPORTACAO_APROVACAO` com o link da aprovação do dono na issue #357, que fica gravado na execução. O autor é `IMPORTACAO_AUTOR_EMAIL`, usuário ativo da equipe Máxima no `central`.
- **Log sem dado pessoal (ENG-112):** só contagens; o erro do banco não é repassado.
- **Conferência ponta a ponta:** `pnpm banco:testar-importacao` (no CI, depois dos seeds).

**Importação dos lotes ativos (#322).** O mesmo comando lê `lots` sem `arquivado_em` (lote arquivado não entra) e cria, para cada um:

| Destino | Regra |
|---|---|
| `evento` `lote_criado` | Origem `migracao`, aceito, autor = `IMPORTACAO_AUTOR_EMAIL`, dia do fato = `created_at` no dia da fazenda; o payload traz código, nome, local, a composição e a origem (`app_atual`, `lots`, id antigo). É o `lote.criado_por_evento_id` |
| `lote` | No pasto de origem; código `L-0001`… único na fazenda (D-822), na ordem de `created_at`, continuando do maior código que a fazenda já tem |
| `lote_composicao` | Uma linha: cabeças = `animal_count` (nulo ou negativo vira 0); categoria pelo de-para, só da versão vigente; sexo da origem, ou o da categoria quando a origem não tem; **era estimada** (`era_estimada = true`) = mês da importação menos a idade de referência da categoria (tabela abaixo); peso médio = `average_weight_kg` com a data da importação, `peso_estimado = true` e `peso_origem = app_atual` no evento. Sem peso (nulo ou 0): sem peso nem data, e o cálculo usa a UA da categoria marcada "≈ estimado" (D-043, D-140) |

Idade de referência (meses, provisória, decisão do coordenador D-924 sobre a #322, mesmas idades da seed da fazenda típica): bezerro/bezerra ao pé 5; desmamados 9; garrote 16; tourinho 17; novilha 18; novilha de reposição 28; boi magro 28; boi em terminação 34; primípara 36; rufião 36; vacas com cria, prenhe e solteira 60; touro 60; vaca e touro de descarte 108; `a_revisar` 24. Sai quando a `idade_meses_sugerida` (D-070) entrar no padrão.

- **Sem categoria** (ou texto que não casa, ou `a_revisar` no de-para, ou código fora da versão vigente): a composição entra com a linha técnica `a_revisar`, com as cabeças e o peso na lotação, e abre `revisao_categoria_lote` pendente (`categoria`). Sem sexo na origem e sem categoria, o sexo fica **vazio**, nunca inventado: `lote_composicao.sexo` só aceita vazio com a era estimada.
- **Lote ativo sem pasto** (ou com pasto de outra fazenda): não vira `lote` (o lote precisa de local), mas não some (D-844): abre revisão `sem_local` com a categoria sugerida, o sexo e as cabeças, e as cabeças aparecem na saída do comando e em `contagens.cabecas.sem_pasto`. Lote de fazenda não importada só é contado.
- **C1** inclui os lotes ativos com pasto; **C3** (cabeças da composição = `animal_count`) é conferida na transação para os lotes criados na rodada; a execução guarda as cabeças da origem, as importadas e as sem pasto (**C2**: importadas + sem pasto = origem).
- **Idempotente:** lote já no `de_para` não é tocado (nem composição, nem evento, nem revisão); a categoria que o consultor revisou fica. Aplicar a revisão à composição é do fluxo da tela de revisão, com evento.

**Importação da nutrição (#323).** O mesmo comando lê `supplements`, `supplement_ingredients`, `supplement_formulas`, `farms.bag_weight_kg` e `lots.supplement_id`:

| Origem | Destino | Regra |
|---|---|---|
| `supplements` | `suplemento` | `consumption_g_day` arredondado → `consumo_referencia_g` (D-304); fora de 1 a 5.000 g fica **vazio**. O app atual não tem tipo: ele vem do nome (`proteinad…` → proteinado, `energétic…` → energético, `ração` → ração, `mineral` → mineral); sem palavra reconhecível fica **vazio**, a revisar (D-043). Nome repetido na fazenda ganha " (2)" |
| `farms.bag_weight_kg` | `embalagem` | Uma "Saco N kg" para cada suplemento da fazenda (D-905). Fazenda sem peso (nulo ou ≤ 0) fica **sem embalagem**, nunca com 30 kg (P-07, D-921) |
| `supplement_ingredients` | `insumo_fazenda` | Tipo `ingrediente`, unidade `kg` (corrige o rótulo `ton`, migration 0036); `custo_kg` = `unit_cost` ÷ 1000 (P-04: R$ 6.500,00/t → R$ 6,50/kg). Sem custo (nulo ou 0) fica **sem preço** (P-05, D-921) |
| `supplement_formulas` | `formula` + `formula_versao` v1 + `formula_ingrediente` | Uma fórmula por suplemento que tem linhas; versão 1 com motivo `importacao`, autor da importação, vigente desde o dia da fazenda em que o suplemento foi criado; inclusão = `inclusion_pct` ÷ 100. O `grams_per_head_day` duplicado é descartado. Linha com inclusão zero, acima de 100% ou com insumo de outra fazenda fica fora e é contada |
| `lots.supplement_id` | `migracao.suplemento_atual_lote` | Para cada lote ativo com suplemento da mesma fazenda (P-02) |

- **C1** inclui suplementos, insumos e as linhas de fórmula importáveis; a execução guarda em `contagens.nutricao` os suplementos sem tipo, sem consumo e sem embalagem, os insumos sem preço e os lotes com o suplemento atual guardado.
- **Idempotente:** suplemento, insumo e fórmula já no `de_para` não são tocados (tipo, custo e peso ajustados pelo consultor ficam). Suplemento já importado sem fórmula ganha a fórmula quando ela aparece na origem; fórmula já importada nunca muda (a correção é a versão seguinte).

**Importação dos consultores (#321).** O mesmo comando lê `profiles` com papel `controller` (o e-mail vem do `auth.users`). Os perfis de fazenda (`admin`, `foreman`, `cowboy`, `supplementer`, `viewer`) **não entram no núcleo** (D-910): ficam para o épico do campo e só são contados.

| Origem | Destino | Regra |
|---|---|---|
| `profiles` `controller` com fazenda | `usuario` | Mesmo id do `auth.users` e o e-mail de login mantido (D-832); tipo `maxima`, 2FA obrigatório (D-740). Quem já é usuário Máxima no `central` não é recriado |
| idem | `equipe_maxima` | Papel `consultor`, sem região (a região vem da revisão da fazenda, checklist item 5). Quem já é consultor não ganha outra linha |
| idem | `atribuicao_cliente` | `responsavel` pelo cliente **atual** da fazenda do perfil (o provisório ou o real que o consultor já ligou, D-833), a partir do dia da fazenda da importação. Os vínculos saem da atribuição pela função de recálculo (D-715): o consultor A vê só a fazenda dele |

**Sem par claro, nada é adivinhado**: o perfil vai para `migracao.revisao_consultor` (uma por perfil, só o serviço lê, sem `DELETE`), com o motivo:

| Motivo | Quando | O que se cria |
|---|---|---|
| `sem_fazenda` | Controller sem fazenda (convite pendente, ex-funcionário ou pessoa da Máxima) | Nada. Se o dono puser a pessoa na lista do `pnpm equipe:definir`, a revisão se resolve na rodada seguinte |
| `fazenda_nao_importada` | A fazenda do perfil não está no `de_para` | Nada |
| `sem_email` · `sem_nome` | Login sem e-mail (D-832) ou perfil sem nome | Nada |
| `email_em_uso` · `usuario_de_fazenda` | O e-mail já é de outro usuário do `central`, ou a pessoa já é usuário de fazenda | Nada |
| `varios_na_fazenda` | Mais de um controller na mesma fazenda | Usuário e consultor; o responsável fica para o dono |
| `cliente_com_responsavel` | O cliente já tem outro responsável vigente no `central` | Usuário e consultor; nenhum segundo responsável |

- **Idempotente (C10):** usuário, equipe e atribuição já no `de_para` não são tocados. A atribuição mudada à mão no `central` (fim, troca de tipo, outro responsável) **não é desfeita**, e a `equipe_maxima` inativada não volta. Revisão igual não é regravada; revisão resolvida não é reaberta; o responsável escolhido à mão resolve a revisão daquele perfil.
- **C7 do núcleo** na transação: todo `controller` virou consultor ou está na revisão; nenhum perfil de fazenda entrou no `de_para`. A execução guarda em `contagens.equipe` os controllers, os consultores, os responsáveis, as revisões pendentes por motivo e os perfis de fazenda fora do núcleo.

**Gestores e diretoria (`pnpm equipe:definir lista.json`).** Gestor, diretoria e diretoria técnica **nunca** saem da importação: entram por uma lista JSON definida pelo dono, fora do repositório:

```json
[
  { "email": "gestora@maxima.com.br", "papel": "gestor", "regiao": "Centro-Oeste" },
  { "email": "diretor.tecnico@maxima.com.br", "papel": "diretoria_tecnica" }
]
```

- Papéis aceitos: `gestor` (com região), `diretoria` e `diretoria_tecnica` (sem região). Consultor vem da importação.
- A pessoa precisa ter login no Auth (convite antes). Usuário novo nasce tipo `maxima` com 2FA, com o nome do cadastro do app atual. A região é achada pelo nome sem diferenciar caixa; região nova é criada com o nome da lista.
- **Nada por suposição:** qualquer item sem par claro (sem login, mais de um login, usuário de fazenda, inativo, e-mail de outro usuário, sem nome, papel ou região errados, repetido) recusa a **lista inteira**, apontando o número do item, e nada é gravado.
- Só acrescenta: não desativa nem apaga quem ficou fora da lista. Rodar de novo não muda nada. Mesmas travas de ambiente da importação (local, homologação, produção com a aprovação da #357). Saída só com contagens (ENG-112).
- No banco novo de produção, é o primeiro comando: cria a diretoria que assina a importação (`IMPORTACAO_AUTOR_EMAIL`).

**Conferência e pendências (`pnpm importar:conferir`, #324).** Só lê (transação de leitura), com as mesmas travas de ambiente da importação, e roda depois de cada ensaio:

| Conferência | Regra |
|---|---|
| C1 | Fazendas, retiros e pastos importáveis da origem = linhas no `de_para` com o registro no `central` |
| C2 | Por fazenda: cabeças da composição dos lotes importados + cabeças dos lotes ativos sem pasto **com revisão** `sem_local` = `animal_count` dos ativos. Lote sem pasto e sem revisão sumiu e derruba a conferência (D-844) |
| C3 | Por lote: soma da composição e soma do `lote_criado` = `animal_count` da origem |
| C9 | Nenhum lote ativo sem composição; nenhum registro do `de_para` (retiro, pasto, lote, suplemento, insumo) sem o registro ou fora de uma fazenda importada; nenhum evento com dia de fato no futuro (fuso da fazenda) |
| C10 | As duas últimas execuções concluídas: a última não criou nada e as contagens importadas e de cabeças são iguais às da anterior. Com uma execução só, falha e pede a segunda |

- Qualquer conferência que falha faz o comando sair com erro e o nome dela (`ERRO: conferência falhou: C2, C3`). O terminal só mostra contagens.
- O **relatório de pendências** sai em markdown (`--relatorio arquivo.md`; padrão `pendencias-da-importacao.md`, fora do git): as conferências e, por fazenda, o que **entrou**, o que **ficou fora** e o que **espera revisão**, com o motivo: lotes sem categoria (com o texto do app atual), lotes sem pasto, pastos sem forrageira ou sem AEE (com o capim do app atual), peso do saco que falta, insumos sem custo, suplementos sem tipo e consultores em revisão (só a quantidade e o motivo). Leva nomes de fazenda, retiro, lote, pasto, suplemento e insumo; **nunca** nome ou e-mail de pessoa. O que ficou fora de qualquer fazenda (retiro sem fazenda, pasto sem retiro…) fecha o relatório.
- A tela de revisão (T-285) lê as mesmas tabelas `migracao.revisao_*`; o relatório é a versão para ler fora da Central nos ensaios.
- No CI, o job `banco` roda seed do app atual → importação → `pnpm importar:conferir` e publica o relatório no resumo do job.

Nenhuma tabela tem chave estrangeira para o schema antigo (D-701); as revisões apontam para `central.fazenda` e `central.usuario`. Leitura: só a equipe Máxima ativa com vínculo na fazenda (consultores, gestor, diretoria) lê as revisões; de-para e execuções são só do serviço. Escrita só pelo serviço (`service_role`), sem `DELETE`.

## 3. Mapeamento tabela a tabela

### 3.1 Pessoas e acesso
| Atual | Central | Regra |
|---|---|---|
| `profiles` (com fazenda) | `usuario` + `usuario_fazenda` | `admin`→`admin`, `foreman`→`capataz` (com `retiro_capatazes` → `retiros[]`), `cowboy`→`vaqueiro`, `supplementer`→`suplementador`, `viewer`→`leitura` |
| `profiles` `controller` | `equipe_maxima` (consultor) | Vira consultor responsável pelo cliente (`atribuicao_cliente`); sem par claro, vai para `revisao_consultor` (#321, seção 2) |
| `profiles` sem fazenda | — | **Revisão manual**: convite pendente, ex-funcionário ou pessoa da Máxima |
| — | `cliente`, `cliente_socio`, `contrato`, `contrato_fazenda` | **Cadastrados pelos consultores em homologação** (D-833) |
| e-mail de login | `usuario.email` | Mantido. O celular é pedido no 1º acesso e passa a ser o login (D-832) |

### 3.2 Estrutura
| Atual | Central | Regra |
|---|---|---|
| `farms` | `fazenda` | `fuso` pela UF (revisado pelo consultor); `regiao_id` do consultor; `bag_weight_kg` vira embalagem padrão dos suplementos |
| `retiros` | `retiro` | Direto |
| `pastures` | `pasto` | `geometry` → `poligono`; `total_area_ha` → `area_oficial_ha` (vale `oficial` se não houver polígono); `grass_type/species` → `capim_id` do catálogo (**mapeamento revisado pelo consultor**) |
| atributos agronômicos de `pastures` (infestação, altura, cerca, cocho, aguada) | evento `avaliacao_pasto` | Um evento por pasto com dados, dia = data da migração, marcado **"importado do cadastro antigo"** |
| — | `cocho` | **Um "Cocho principal" por pasto com lote ativo** (D-834); a fazenda cadastra os demais depois |
| `pasture_bloqueios` | — | Não migra (trava temporária de transferência) |
| `sistemas_terminacao` / `entradas_planejadas` | `sistema_terminacao` / documento `plano_tatico` | Se existirem em produção: migram como versão 1 publicada; categoria texto → lista Máxima (revisão) |

### 3.3 Rebanho e histórico (reconstrução de eventos)
O Sal não guarda o histórico do lote. O script **reconstrói** o que dá e marca o resto como inferido.

| Passo | O que gera | Como |
|---|---|---|
| 1 | Composição atual de cada lote | `animal_count` + categoria, sexo, **era estimada** e raça revisadas pelo consultor (D-830, D-835). Lote com várias categorias reais é dividido em linhas pelo consultor na revisão |
| 2 | Cabeças na criação do lote | Reconstrução de trás para frente (mesma lógica de `src/entities/lots/efetivoDoRebanho.ts`), incluindo os **ajustes de quantidade**, que hoje ficam de fora |
| 3 | `lote_criado` | Data = `lots.created_at` (dia da fazenda), com as cabeças do passo 2 |
| 4 | `transferencia` | De `transferencias` + `destinos` (JSON) e aprovações → `evento_aprovacao`; revertidas → `anulacao` |
| 5 | `morte` | De `mortes`; causa texto → lista Máxima ou "outra" com o texto |
| 6 | `contagem_ajustada` | De `lot_ajustes_quantidade` (D-836) |
| 7 | `pesagem` | De `lots.average_weight_kg`, dia = data da migração, **peso estimado** |
| 8 | `lote_encerrado` | Para lotes arquivados (`arquivado_em`), com o motivo |
| 9 | `cocho_configurado` | Lote ativo → "Cocho principal" do pasto, com o suplemento atual e todas as categorias |

A categoria e a raça de dias passados são **as atuais** (não há histórico), e o evento é marcado `inferido_na_migracao`. Indicadores anteriores ao dia D por categoria são aproximados e aparecem assim na tela.

### 3.4 Nutrição e estoque
| Atual | Central | Regra |
|---|---|---|
| `supplements` | `suplemento` | `consumption_g_day` → `consumo_referencia_g` |
| `supplement_formulas` | `formula` + `formula_versao` (v1) + `formula_ingrediente` | `grams_per_head_day` duplicado é descartado (fica a inclusão) |
| `supplement_ingredients` | `insumo_fazenda` | Ligado ao catálogo Máxima quando o nome casar (**revisão**); **unidade normalizada para kg** (o valor já está em kg, corrige-se o rótulo `ton`) |
| `current_stock` | evento `estoque_entrada` **"saldo de abertura"** | No dia D, preço = `unit_cost` |
| `estoque_movimentos` | eventos de estoque | Históricos, antes do saldo de abertura, sem efeito no saldo |
| `distributions` | evento `distribuicao` | Cocho = "Cocho principal" do pasto do lote; quantidade em kg (regra de `sacos.ts`); **suplemento = o atual do lote, marcado "inferido"** (D-831); **sem baixa de estoque** (não havia produto pronto) |
| `breeds` | `raca` (da fazenda) | Ligada à lista Máxima quando casar (D-835) |

### 3.5 O que não migra
`notificacoes`, `sync_logs`, `daily_snapshots`, `pasture_bloqueios`, `_supabase_keepalive`, fotos antigas de distribuição (URLs ficam como anexos se ainda existirem no Storage). Os dados do Painel antigo foram descartados (D-037).

## 4. Checklist antes do dia D (em homologação)

| # | Item | Responsável | Critério de pronto |
|---|---|---|---|
| 1 | Cadastrar **clientes** (CPF/CNPJ, sócios), ligar fazendas, contrato e frequência de visita | Consultores | 15 fazendas com cliente e contrato (D-833) |
| 2 | **Revisar os 284 lotes ativos**: categoria, sexo, era estimada, raça; dividir em linhas quando misturado | Consultores | 100% revisado; a virada não acontece antes (D-830) |
| 3 | Mapear **capim** dos pastos para o catálogo | Consultores | Pastos com lote ativo mapeados |
| 4 | Mapear **ingredientes** para o catálogo Máxima | Consultores / diretoria técnica | Núcleos identificados (previsão de núcleo depende disso) |
| 5 | Confirmar **fuso e região** de cada fazenda | Consultores | 15 fazendas |
| 6 | Resolver **perfis sem fazenda** e o papel `controller` | Dono | Lista fechada |
| 7 | Rodar o **ensaio da migração** e conferir a seção 6 | Dono + agentes | Todas as conferências batem em 2 ensaios seguidos |
| 8 | **Treinamento** dos consultores em homologação e material das fazendas | Dono / diretoria | D-803 |
| 9 | Projeção de rebanho, PAN e calendário sanitário **mínimos** de cada fazenda | Consultores | Para a instrução de cocho funcionar no dia D+1 |
| 10 | **Aviso às fazendas** com a data da virada e "sincronize antes" | Consultores | Todas avisadas com 7 dias |

## 5. Roteiro do dia D (D-505)

1. **D−1, fim do dia:** aviso no app atual: "sincronize agora". Painel de sincronização: todos os aparelhos com fila zerada.
2. **Fora do horário de trabalho:** o app atual entra em **só leitura** (bloqueio de escrita nas RPCs e tabelas).
3. Backup instantâneo (PITR marcado) + snapshot do schema antigo.
4. Script de migração em produção (`origem = migracao`).
5. Conferências da seção 6 automáticas. **Se qualquer uma falhar, para tudo e volta (seção 7).**
6. Recalcular as leituras pré-calculadas (seção 11 do modelo).
7. Ligar todas as feature flags (D-732) e publicar o app novo. O service worker força a atualização nos aparelhos.
8. Conferência manual de 3 fazendas (a maior, uma média e uma com transferências) pelo dono.
9. **Liberar** e avisar consultores e fazendas.
10. App antigo **só leitura por 30 dias**; depois, arquivar e remover o schema antigo com trava (ADR 0005).

## 6. Conferências obrigatórias (automáticas)

| # | Conferência | Regra |
|---|---|---|
| C1 | Fazendas, retiros, pastos | Contagens iguais à origem |
| C2 | Cabeças por fazenda | Soma da composição dos lotes ativos = soma de `animal_count` dos ativos |
| C3 | Cabeças por lote | Foto atual reconstruída dos eventos = `animal_count` atual |
| C4 | Distribuições | Quantidade de eventos e total em kg por fazenda e por mês = origem |
| C5 | Transferências, mortes, ajustes | Contagens iguais (anuladas contam à parte) |
| C6 | Estoque | Saldo de abertura por insumo = `current_stock` (em kg) |
| C7 | Usuários | Todos os perfis com fazenda têm usuário e vínculo; nenhum vínculo a mais |
| C8 | Acesso | Teste automático de RLS: cada perfil migrado vê só a própria fazenda (D-734) |
| C9 | Integridade | Nenhum lote ativo sem composição revisada; nenhum evento sem fazenda; nenhum dia de fato no futuro |
| C10 | Idempotência | Rodar o script duas vezes não muda nenhuma contagem |

## 7. Volta atrás (rollback)

O schema antigo **não é alterado** pela migração (ADR 0005). Voltar significa:
1. Desligar as feature flags e republicar o app atual.
2. Tirar o app atual do modo só leitura.
3. Esvaziar o schema `central` (ou restaurar o ponto do passo 3 do dia D).

Janela de decisão: até o fim da conferência manual (passo 8). Depois da liberação, os erros são corrigidos para frente, com eventos de correção.

## 8. Decisões desta etapa

| Código | Decisão |
|---|---|
| D-830 | **Os 146 lotes sem categoria (e todos os ativos) são revisados pelos consultores antes do dia D**, em homologação: categoria, sexo, era estimada e raça. A virada só acontece com 100% revisado. |
| D-831 | **Distribuições antigas assumem o suplemento atual do lote**, marcado como "inferido na migração". |
| D-832 | **Usuários migrados mantêm o login por e-mail** e cadastram e confirmam o celular no 1º acesso, que passa a ser o login (D-314). |
| D-833 | **Clientes, sócios e contratos das 15 fazendas** são cadastrados pelos consultores em homologação antes do dia D. |
| D-834 | Cada pasto com lote ativo ganha um **"Cocho principal"** na migração; os demais cochos são cadastrados depois pela fazenda. |
| D-837 | O histórico do lote é **reconstruído** (criação, transferências, mortes, ajustes, encerramento). Categoria e raça do passado são as atuais, marcadas como inferidas. |
| D-838 | **Rollback** possível até a conferência manual do dia D; depois, correção para frente. O app antigo fica só leitura por 30 dias. |
| D-839 | As **10 conferências automáticas** da seção 6 são condição para liberar o dia D, e precisam passar em **2 ensaios seguidos** em homologação. |
