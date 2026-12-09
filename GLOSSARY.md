# Máxima — Gestão Pecuária

Vocabulário do sistema de gestão das fazendas de gado: rebanho, pastos, suplementação e planejamento da terminação para abate.

Os termos da Central Máxima vêm do registro de decisões de produto, mantido no Traycer (épico da Central Máxima); o código `D-xxx` entre parênteses aponta a decisão de origem.

## Planejamento da terminação

**Plano tático**:
O conjunto das entradas planejadas de uma fazenda, que mostra quantas cabeças entram em terminação e quando saem para o abate.
_Evite_: Plano de terminação, plano de confinamento, cronograma

**Cronograma de abates**:
A visão do Plano tático pelas saídas para abate, mês a mês.
_Evite_: Escala de abate (é a agenda acertada com o frigorífico, que o Plano tático não registra)

**Entrada planejada**:
Um grupo de cabeças que vai entrar num Sistema de terminação numa data, com uma média de dias até a saída para abate.
_Evite_: Fechamento, lote planejado

**Situação da entrada**:
Planejada (ainda vai acontecer), Realizada (as cabeças entraram de fato) ou Cancelada (não vai acontecer e sai das contas, mas continua registrada).
_Evite_: Status, concluída

**Fechar (cabeças)**:
Expressão de campo para colocar cabeças num Sistema de terminação; é o que a Entrada planejada registra.

**Sistema de terminação**:
A forma como a fazenda termina o gado para o abate, como Confinamento, Semiconfinamento, Sequestro ou Terminação a pasto; cada fazenda mantém a sua lista.
_Evite_: Modalidade, tipo de confinamento

**Capacidade**:
O número máximo de cabeças que um Sistema de terminação comporta ao mesmo tempo na fazenda; passar dela é um alerta, não um impedimento.
_Evite_: Lotação (é usada para pasto, em cabeças por hectare)

**Sequestro**:
Sistema de terminação com confinamento curto, normalmente na seca, para aliviar os pastos.

**Dias de terminação**:
A média de dias que as cabeças de uma Entrada planejada ficam no Sistema de terminação.
_Evite_: Dias de cocho (vale só para confinamento e semi)

**Saída para abate**:
O dia em que as cabeças de uma Entrada planejada terminam e seguem para o frigorífico: a data de entrada mais os Dias de terminação.
_Evite_: Embarque, abate (o abate acontece no frigorífico)

## Pessoas

**Consultor**:
Profissional da Máxima que atende uma Carteira de Clientes, planeja com eles (PAN, Plano tático, metas) e faz as Entregas. Vê todos os dados das fazendas da Carteira e edita só o planejamento (D-040).
_Evite_: Controller (é o papel antigo no sistema, não a pessoa), técnico

**Consultor responsável / Consultor secundário**:
O responsável publica planos e faz Entregas; o secundário apoia (rascunhos, visitas) sem publicar nem entregar (D-051, D-339).
_Evite_: Consultor titular, substituto

**Carteira**:
O conjunto de Clientes atendidos por um Consultor.
_Evite_: Portfólio, lista de clientes

**Atribuição**:
O período em que um Consultor atende um Cliente, como responsável ou secundário, com início e fim; enquanto vale, o Consultor tem acesso a todas as Fazendas do Cliente (D-051, D-342, D-715).
_Evite_: Alocação, designação

**Região**:
O agrupamento de Fazendas da Máxima que um Gestor acompanha (D-050).
_Evite_: Território, área (área é medida de pasto)

**Gestor**:
Pessoa da Máxima que acompanha os Consultores e Clientes de uma região ou equipe; vê, comenta e aprova, mas não edita planos (D-050, D-338).
_Evite_: Coordenador, supervisor

**Diretoria / Diretoria técnica**:
A Diretoria vê toda a Máxima. A Diretoria técnica mantém os Padrões Máxima (D-046).

**Equipe Máxima**:
As pessoas da Máxima com papel ativo de Consultor, Gestor, Diretoria ou Diretoria técnica. No núcleo, só elas entram na Central; quem não tem papel continua no App atual (D-715, D-910).
_Evite_: Staff, time interno

**App atual**:
O app que as fazendas usam hoje, em produção até o dia D; a Central entra com o mesmo e-mail e a mesma senha dele (D-832, ADR 0005).
_Evite_: App legado (na conversa com o cliente), sistema antigo

**Dono do cliente / Admin da fazenda**:
Quem responde pela fazenda no app: aprova lançamentos sensíveis, vê valores em R$ e ajusta permissões dos funcionários (D-053 a D-055).
_Evite_: Proprietário (pode não ser quem usa o app)

**Pessoa sem e-mail / E-mail interno**:
Quem entra só com o nome de usuário; a conta no Auth usa um endereço interno `<usuario>@<domínio interno>` que a pessoa nunca vê e para o qual a Central nunca envia e-mail (D-986, D-1001).

**Domínio interno**:
O domínio reservado aos endereços das pessoas sem e-mail; fica numa constante única reutilizada pelo convite, pelo primeiro acesso e pelo envio de e-mail, que recusa qualquer destinatário dele (D-986, D-1000).

## Cliente e acompanhamento

**Cliente**:
O produtor ou empresa que contrata a consultoria da Máxima, identificado por CPF/CNPJ; pode ter várias Fazendas (D-344).
_Evite_: Fazenda (é uma das propriedades do Cliente), conta

**Cliente provisório**:
Cliente criado pela importação do app atual com o nome da Fazenda, sem CPF/CNPJ, para a Fazenda já existir no `central`; o consultor completa o cadastro e tira a marca (D-833).
_Evite_: cliente falso, cliente genérico

**Fazenda**:
Uma propriedade de um Cliente, com retiros, pastos, rebanho e estoque próprios; todos os planos são por Fazenda (D-345).
_Evite_: Propriedade, unidade

**Contrato**:
O acordo do Cliente com a Máxima: vigência, mensalidade, Fazendas cobertas e frequência de visita de cada uma (D-623).

**Implantação**:
O cadastro inicial de um Cliente novo pelo Consultor, em uma visita, até a Fazenda poder lançar (D-188, D-311).
_Evite_: Onboarding, cadastro inicial

**Visita**:
Ida do Consultor à Fazenda, com check-in e check-out por GPS e um relatório de visita (D-183, D-315 a D-317).

**Ação**:
Uma tarefa do plano de ação, com responsável, prazo, prioridade, área e origem (D-184).
_Evite_: Tarefa, pendência (pendência é o que falta lançar no campo)

**Alerta**:
Aviso de uma condição fora do esperado (desvio de consumo, lotação acima do suporte, estoque furando…); fecha sozinho quando a condição some (D-190 a D-193).
_Evite_: Notificação (é o meio pelo qual o aviso chega)

**Saúde do cliente**:
Nota de 0 a 100 mais semáforo por área, que combina resultados, Alertas, rotina e satisfação (D-155, D-156, D-643).

**Cliente em risco**:
Cliente com Saúde baixa e renovação de Contrato próxima (D-624).

**Linha de base**:
Os indicadores dos primeiros 3 meses medidos no sistema, usados no antes × depois (D-168).

**Índice de execução**:
Quanto a Fazenda cumpre o plano: instrução de cocho, sanitário no prazo, tratos, ações e lançamentos em dia (D-169).

## Planos e entregas

**Produto de consultoria**:
Cada serviço que a Máxima presta ao Cliente: PAN, Fechamento de consumo, PBC, Tratos culturais, Fechamento de carga suporte, Planejamento alimentar, Calendário sanitário, Plano tático e Retrospectiva (D-020 a D-026, D-357, D-630).

**Rascunho / Publicar / Versão**:
Um plano é editado em Rascunho e só passa a valer ao Publicar, que cria uma nova Versão (D-170).
_Evite_: Salvar (salvar não publica)

**Entrega**:
O envio de um Produto de consultoria ao Cliente: versão congelada no app e em PDF, com data e versão (D-042, D-172, D-173). Decisão de 30/11/2026: "Entrega" é só isso; o sal no cocho é Distribuição.
_Evite_: Envio, relatório (relatório é um tipo de conteúdo)

**Padrão Máxima**:
Referência mantida pela Diretoria técnica e usada por todos os Clientes (categorias, tabela de forragem, tolerâncias, modelos sanitários, faixas de meta…), com versão (D-044, D-046, D-047).
_Evite_: Configuração, parâmetro

**PAN (Programa Anual de Nutrição)**:
Qual suplemento e quanto (g/cab/dia) cada Categoria animal recebe em cada mês do ano (D-080, D-081).
_Evite_: Plano de suplementação, plano nutricional

**Instrução de cocho**:
O que o app de campo manda colocar em cada Cocho: suplemento e quantidade, calculados pelo PAN (D-082, D-083).
_Evite_: Ordem de trato, sugestão

**Fechamento de consumo**:
Comparação mensal do Consumo real com o alvo do PAN, por categoria, com custo e sugestão de ajuste de fórmula (D-086 a D-092).

**Projeção de rebanho / Projeção de insumos / Previsão de núcleo**:
A evolução planejada do rebanho por categoria e mês; o que comprar e quando a partir dela e dos planos; e a soma de Núcleo que a carteira vai consumir (D-075, D-115, D-118).

**Calendário sanitário**:
Aplicações de vacinas e vermífugos por categoria e mês, a partir de modelos da Máxima, com as campanhas obrigatórias travadas (D-130 a D-135).

**Aplicação sanitária**:
A baixa que a Fazenda dá num item do Calendário sanitário, lote a lote: Lote, dia, produto e cabeças, sem carência nem partida; pode ser parcial ("faltam 162") e o produto sai do estoque (D-134, D-354). Item com cabeças faltando depois do fim do mês fica **atrasado** (D-135).
_Evite_: Vacinação (é um tipo de aplicação), manejo sanitário

**POP (Procedimento Operacional Padrão)**:
Instrução curta da Máxima, com foto e vídeo, para executar um lançamento ou tarefa de campo (D-600 a D-603).

## Rebanho e eventos

**Categoria animal**:
Lista padrão Máxima, fixa e igual para todos (vaca, novilha, bezerro ao pé, garrote…) (D-060).
_Evite_: Tipo de animal, classe

**Lote**:
Grupo de animais manejado junto num local, com Composição por categoria (D-061).
_Evite_: Rebanho (é o total da fazenda), turma

**Composição**:
As linhas de um Lote: categoria, sexo, cabeças e peso (D-061).

**Categoria a revisar**:
Categoria técnica de lote importado sem categoria: fica fora da lista, não tem UA de referência nem classe de tamanho e gera aviso até ser corrigida (D-906).

**De-para**:
Tabela da importação que liga um valor do app atual ao da Central: id antigo → id novo, texto de categoria → categoria da lista, capim antigo → forrageira do catálogo (spec 0004).
_Evite_: Mapa, mapeamento solto

**Revisão da importação**:
O que o consultor completa antes do dia D para cada lote e pasto do app atual: categoria, sexo, era, raça e cabeças do lote; forrageira do pasto (D-830).

**Tamanho máximo de lote**:
Máximo de cabeças por lote em cada classe de tamanho (bezerros, garrotes, engorda, bezerras, novilhas/vacas), padrão Máxima ajustável; a classe vem da categoria com mais cabeças no próprio lote (D-918).

**Era**:
Mês e ano de nascimento de um grupo de animais, usado para sugerir mudança de categoria (D-063, D-070).
_Evite_: Idade (a idade muda; a era não)

**Cocho**:
Ponto de distribuição de suplemento de um Lote; um Lote pode ter vários, um por suplemento (D-065).

**Evento**:
Fato registrado sobre rebanho, estoque ou consumo (compra, transferência, pesagem, morte, Distribuição, batida…); nunca é alterado, só corrigido por outro Evento (D-707, D-709).
_Evite_: Lançamento (é o ato de registrar; o que fica gravado é o Evento)

**Livro de eventos / Foto atual**:
O Livro de eventos guarda, sem alterar, todos os Eventos da Fazenda; a Foto atual (lote hoje, saldo de estoque) é recalculada dele na ordem do Dia da fazenda e, no mesmo dia, do id do Evento (D-707, ENG-096).
_Evite_: Histórico (é uma leitura do Livro), estado salvo

**Correção / Anulação**:
Correção é um Evento novo que substitui outro nas contas; Anulação é o Evento que tira outro das contas (o "apagar" do admin). Nos dois casos o Evento original continua no Livro de eventos (D-709, D-335, D-336).
_Evite_: Editar, excluir

**Dia da fazenda**:
A data de um fato no fuso da Fazenda, sem hora; é a data que vale nos cálculos (D-710, D-730).
_Evite_: Data UTC, data do celular

**Fuso da fazenda**:
O fuso horário cadastrado da Fazenda, com nome IANA (ex.: `America/Cuiaba`); é ele que define o Dia da fazenda (D-710, D-730).
_Evite_: Fuso do aparelho, sigla (BRT), deslocamento fixo (-04:00)

**Instante**:
O momento técnico em UTC em que algo foi registrado ou sincronizado; não é data de negócio (D-710).
_Evite_: Data do fato (use Dia da fazenda)

**Peso médio**:
Quilos de peso vivo por cabeça de um Lote, com a origem: da pesagem ou estimado; conta com peso estimado sai estimada (D-043, D-140).
_Evite_: Peso (sozinho, sem dizer de onde veio)

**Arroba (@)**:
30 kg de peso vivo (D-915).
_Evite_: 30,42 kg (engano da planilha)

## Nutrição e estoque

**Distribuição**:
Colocar suplemento no Cocho. Decisão de 30/11/2026: substitui o uso de "entrega" para o cocho.
_Evite_: Entrega (é o envio de um Produto de consultoria), trato

**Núcleo**:
Produto de nutrição vendido pela Máxima, usado como ingrediente nas fórmulas da Fazenda (D-068).

**Fórmula / Batida / Produto pronto**:
A Fórmula diz os ingredientes; a Batida é a produção na Fazenda, que baixa ingredientes e gera Produto pronto em sacos (D-084, D-113).
_Evite_: Receita, mistura (mistura de dieta fica no MaxSync)

**Insumo da fazenda**:
Ingrediente que a Fazenda usa nas Fórmulas (núcleo, sal, milho, farelo…), com custo em R$/kg; sem custo cadastrado, aparece "sem preço" (D-084, spec 0006 P-04 e P-05).
_Evite_: Matéria-prima, ingrediente solto

**Embalagem**:
Saco em que o suplemento sai, com o peso em kg; é dela que o PAN tira o peso do saco para contar sacos (D-905, D-901). Sem Embalagem, aparece "sem peso do saco", nunca 30 kg.
_Evite_: Peso do saco da fazenda

**Catálogo de insumos**:
Lista central da Máxima com os insumos (núcleos, ingredientes, sanidade…), a unidade de uso, o prazo de entrega padrão e as Embalagens de compra (D-067, D-325). O Insumo da fazenda pode apontar para o catálogo ou ser próprio; os próprios não somam na carteira.
_Evite_: Cadastro de produtos

**Embalagem de compra**:
Como o insumo chega (saco 25 kg, big bag 1.000 kg), com o peso em kg; a fazenda lança na embalagem e o sistema converte para kg (D-325). Não confundir com a Embalagem do suplemento.
_Evite_: Unidade de compra

**Saldo de estoque**:
Quanto a Fazenda tem de cada insumo (em kg) e de cada Produto pronto (em sacos), com a versão que sobe a cada evento aceito e serve de base para o conflito (D-111, D-112, D-713).
_Evite_: Inventário (é a Contagem de estoque)

**Camada do produto pronto**:
Os sacos de uma Batida, com a versão da Fórmula usada. A Distribuição baixa a camada mais antiga primeiro (FIFO), e o núcleo consumido é contado pela versão de cada camada (D-309, D-823).
_Evite_: Lote de fabricação (Lote é de animais)

**Custo médio / Preço pendente**:
Custo médio é o valor pago nas entradas dividido pelos kg com preço (D-324). Entrada lançada no campo fica com o Preço pendente até o gerente ou o dono completar (D-870). Os dois só aparecem para quem vê R$: admin, gerente, dono do cliente e equipe Máxima (D-054).
_Evite_: Preço de custo, preço a definir
**Baixa de estoque**:
Saída de um Insumo da fazenda ou produto do estoque por uso: aplicação sanitária, trato executado, confinamento ou outro destino (D-120, D-134, D-099a).
_Evite_: Saída, consumo (Consumo real é g/cab/dia no cocho)

**Consumo real**:
Quantidade distribuída ÷ cabeças ÷ dias, em g/cab/dia (D-087).
_Evite_: Consumo efetivo, ingestão

## Pastagem

**Área efetiva**:
Área de pasto descontando invasoras (D-098).

**Capacidade de suporte**:
Quanto um pasto aguenta em cada Época, em kg de peso vivo (ou UA) por ha de Área efetiva: nas águas, (Produção efetiva − Diferimento) ÷ dias de águas ÷ oferta de forragem; na seca, Diferimento ÷ dias de seca ÷ oferta de forragem (D-097, D-911).
_Evite_: Lotação (é quanto o pasto tem; capacidade é quanto aguenta)

**Lotação**:
UA nos pastos ÷ Área efetiva (D-141).

**Saldo em cabeças**:
Cabeças que ainda cabem (+) ou que passam (−) do suporte do pasto, do retiro ou da fazenda na época: (suporte − carga) × Área efetiva ÷ peso médio (spec 0005, C-15).

**Recomendação da lotação**:
Texto de manejo escrito pelo consultor, geral e por pasto, publicado em versão junto com a lotação calculada e as versões de padrão usadas. Não há sugestão automática de movimento (D-099, D-722).

**UA (unidade animal)**:
450 kg de peso vivo; sem pesagem, usa a equivalência da categoria, marcada como estimada (D-140).

**Forrageira**:
Capim do pasto na tabela padrão Máxima: produção potencial, diferimento, densidade, dias de safra e alturas de entrada e saída (D-913). Cada linha tem um código estável, que liga o pasto à forrageira entre as versões da tabela, e o nome é único na tabela.

**Tabela de forrageiras**:
Documento versionado dos Padrões Máxima com uma linha por forrageira (T-602). Só a diretoria técnica edita o rascunho e publica a versão nova; a publicada não muda e os cálculos vivos passam a usar a nova (D-046, D-047).

**Oferta de forragem (OF)**:
kg de matéria seca à disposição de cada kg de peso vivo por dia, em fração do PV (padrão 5%, D-916).

**Curva de ganho**:
Ganho anual em arrobas por grupo (Boi, Garrote, Bezerro, Desponte, Repasse) e a fração do ganho em cada mês, usada na projeção de peso (spec 0005, D-915).

**Tamanho máximo de lote**:
Limite de cabeças do lote pela classe da categoria (bezerros 240, garrotes 120, engorda 80, bezerras 360, novilhas e vacas 180) (D-918).

**Ajuste local**:
Valor de um Padrão Máxima trocado para uma fazenda ou um pasto, sempre com justificativa e autor (D-048, D-913).
_Evite_: Exceção, customização

**Produção efetiva**:
Produção de capim que o pasto entrega no ano (kg de MS/ha): produção potencial da forrageira × fator de condição (D-097, D-913).

**Diferimento**:
Capim guardado em pé nas águas para alimentar a seca (kg de MS/ha). Não é Pasto vedado: o pasto diferido continua nas contas (spec 0005, C-05).
_Evite_: Vedação (é o pasto fora de uso)

**Saldo da época**:
Oferta aproveitável de capim menos a demanda do rebanho na época, em kg de MS; negativo é déficit (spec 0006, F-05).

**Equivalente em silagem**:
Toneladas de silagem e hectares de milho que cobririam o déficit da época (padrão 33% MS e 40 t/ha, ajustáveis). É informativo: a recomendação é escrita pelo consultor (D-106).

**Operação do trato / Trato executado**:
A Operação do trato é uma linha do plano de Tratos culturais: nome, produto, dose em kg/ha, mês e os pastos escolhidos; o planejado do pasto é dose × área (D-099a, D-327). O Trato executado é o que a Fazenda informa: dia, área feita e quantidade usada, inclusive parcial; o plano mostra planejado × executado e o insumo sai do estoque (D-328).
_Evite_: Adubação (é um tipo de operação), serviço
**Planejamento forrageiro**:
Balanço de capim da fazenda inteira por Época no ano: oferta, demanda, saldo e equivalente em silagem, com a recomendação escrita pelo consultor. É um documento versionado; o balanço vivo é só do consultor e o cliente vê a versão entregue (spec 0006 Parte B, V-01, D-349, D-350, D-352).

**Premissa do lote**:
Grupo da Curva de ganho e peso de venda escolhidos para um Lote no Planejamento forrageiro. Começa sugerida pelo grupo da categoria com mais cabeças (Boi, Garrote, Bezerro) e é editável; lote sem curva fica com o peso de hoje (spec 0006, F-04).

**Resíduo final da seca**:
Capim que sobra no pasto no fim da seca (kg de MS/ha e cm): Produção efetiva − cobertura morta desejada − forragem consumida no ano (spec 0005, 3.2).

**Época**:
Águas ou seca: o período do ano que define o suporte do pasto no núcleo (D-911).
_Evite_: Estação, safra/entressafra (são os nomes da planilha)

**Pasto vedado**:
Pasto fora de uso entre datas (vedação ou reforma); sai das contas de oferta e lotação (D-331).

**Área integrada**:
Área de integração lavoura-pecuária que oferece alimento em alguns meses (palhada, capim safrinha, silagem) (D-104).

**Planejamento alimentar**:
Balanço mensal de matéria seca entre oferta (pastos e áreas integradas) e demanda do rebanho (D-101, D-102).

## Serviços externos

**Serviço externo**:
Fornecedor que a Central chama ou que o navegador chama direto e que tem custo, cota ou limite próprio: e-mail, push, erros, IA, transcrição, WhatsApp, satélite, clima e cotações (D-996, D-1000).
_Evite_: Integração, fornecedor (é o nome da empresa; o serviço é o que a Central usa dela)

**Chave do serviço**:
O liga/desliga de um serviço externo, lido em tempo real pelo app; desligado, o serviço responde "indisponível no momento" e nada é simulado (D-1000).
_Evite_: Flag, toggle, interruptor

**Medidor de uso**:
A reserva feita antes e a confirmação feita depois de cada chamada a um serviço externo, com o limite em R$ ou em quantidade, por dia, por mês e por pessoa quando houver cota (D-996, D-1000, D-946).
_Evite_: Contador, quota (é o limite por pessoa da IA)

**Consumo de serviço**:
Uma linha do medidor: o serviço, o dia, o mês, a pessoa quando houver cota, a quantidade e o custo reservados e depois confirmados (D-996).
_Evite_: Uso, gasto

**Serviço só cliente**:
Serviço que o navegador chama sem passar pelo servidor (os tiles de satélite e o Sentry): obedece só à chave, e o consumo é acompanhado no painel do fornecedor (D-1000).

**Enviador de e-mail**:
A porta que entrega a mensagem ao fornecedor (Brevo) depois da reserva no medidor; sem a chave configurada responde `email_nao_configurado` e nunca finge que enviou (D-1000).

**Limite do plano gratuito**:
Tamanho de banco e espaço de arquivos contratados no plano gratuito do Supabase; aos 70% de qualquer um, a diretoria e o suporte recebem um aviso, uma vez por limite (D-1000, D-1005).
_Evite_: Cota do Supabase
