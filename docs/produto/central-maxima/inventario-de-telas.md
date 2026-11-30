# Central Máxima · Inventário de telas, componentes e design system

> Dono: @jvsurmano123 · 30/11/2026 · Status: **base para os protótipos**
> Uso: este é o **documento de entrada das sessões de protótipo no paper.design**. Cada sessão pega um grupo de telas daqui, lê as decisões citadas no [registro de decisões](decisoes-de-produto.md), no [modelo de dados](../../specs/0003-modelo-de-dados-central/modelo.md) e no [`GLOSSARY.md`](../../../GLOSSARY.md), e devolve as telas, que são aprovadas pelo dono antes de codar (D-744).
> Decisões de navegação desta etapa: D-840 a D-843 (seção 1).

---

## 0. Regras de design para todas as telas

| Regra | Origem |
|---|---|
| **Marca Máxima Agronegócios** (verde, marrom, dourado). O `DESIGN.md` atual (Datashake) **não vale** e será reescrito na 1ª sessão de design system | D-400, D-744 |
| Nome do produto: **Central Máxima**, um só app; cada pessoa vê o que o papel permite | D-401 |
| **Tema claro e escuro**, seguindo o aparelho, com opção manual | D-402 |
| **WCAG 2.1 AA**, alvos de toque ≥ 44 px, legível no **sol do campo** | D-745 |
| Celular de entrada (Android barato) é de primeira classe: telas leves, sem animação pesada | D-230, D-743 |
| Vocabulário **sempre do glossário**: Distribuição (cocho) × Entrega (consultoria), Evento, Dia da fazenda… | D-403 |
| Dinheiro (R$) só aparece para quem pode ver | D-054 |
| Número sem base aparece como **"sem pesagem"** ou **"estimado"**, nunca inventado | D-043, D-140 |
| Todo número abre o seu detalhe (drill-down) | D-164 |
| Todo formulário de campo tem **botão de voz** | D-655 |
| Status de sincronização sempre visível nas telas de campo | D-733 |

**Estados que toda tela precisa desenhar:** carregando (skeleton) · vazio (com ação para resolver) · offline (o que funciona e o que não) · erro (com caminho de saída) · sem permissão.

---

## 1. Estrutura e navegação

| Código | Decisão |
|---|---|
| D-840 | **Equipe Máxima: menu lateral no PC e barra inferior no celular** (4 a 5 atalhos + "Mais"). |
| D-841 | **Página do cliente com abas**: Visão (PBC), Rebanho, Nutrição, Pastagem, Planos, Estoque, Rotina, Documentos, Cadastro. Clientes com várias fazendas têm um **seletor de fazenda no topo**, inclusive "Consolidado". |
| D-842 | **App de campo em grade de botões grandes** (ícone + texto), para uso com uma mão e alto contraste, com status de sincronização sempre visível e botão de voz em todo formulário. |
| D-843 | **Planos editáveis também no celular** (PAN, projeção, alimentar etc.), com layout adaptado. _Consequência: cada editor pesado precisa de duas versões de layout (PC e celular)._ |

### 1.1 Cascas (shells)
| Código | Casca | Quem | Conteúdo fixo |
|---|---|---|---|
| S-01 | **Máxima · PC** | Consultor, gestor, diretoria | Menu lateral recolhível · busca global · sino de notificações · assistente de IA · perfil |
| S-02 | **Máxima · celular** | Idem | Barra inferior: Meu dia · Carteira · Agenda · Alertas · Mais |
| S-03 | **Fazenda · dono/gerente** | Admin, gerente, leitura | Home = PBC · menu: Entregas, Ações, Aprovações, Estoque, Documentos, Equipe, Ajuda |
| S-04 | **Campo** | Capataz, vaqueiro, suplementador | Grade de módulos · faixa de sincronização · pendências · voz |

### 1.2 Menus por papel
- **Consultor:** Meu dia · Carteira · Agenda · Alertas · Ações · Previsão de núcleo (da carteira) · Conhecimento · Despesas · Ajuda.
- **Gestor:** + Equipe · Aprovações · Contratos · Capacidade · Satisfação · Relatório gerencial.
- **Diretoria:** + todas as regiões · Margem · Custo de IA.
- **Diretoria técnica:** + Padrões Máxima (seção 6).

---

## 2. Acesso e conta

| Código | Tela | Notas | Decisões |
|---|---|---|---|
| T-001 | Entrar com celular | Número → código por SMS/WhatsApp | D-314 |
| T-002 | Entrar com e-mail (usuários migrados) | Depois do login, pede o celular | D-832 |
| T-003 | Cadastrar e confirmar celular (1º acesso) | | D-832 |
| T-004 | 2FA da equipe Máxima | Configurar e usar | D-740 |
| T-005 | Aceitar convite | Fazenda ou Máxima; mostra papel e fazenda | D-053 |
| T-006 | Termo de uso e aceite de dados anonimizados | Dono do cliente | D-215 |
| T-007 | Perfil e preferências | Tema, avisos, "só no Wi-Fi" para fotos | D-402, D-729 |
| T-008 | Agentes conectados (onda 2) | Tokens, revogar | D-717, D-811 |

---

## 3. Equipe Máxima

### 3.1 Rotina
| Código | Tela | Conteúdo e ações | Decisões |
|---|---|---|---|
| T-100 | **Meu dia** | Agenda de hoje/semana, alertas novos, entregas a vencer, ações vencidas, clientes em risco | D-185, D-624 |
| T-101 | **Carteira** | Cartões/lista de clientes com nota de saúde (sem satisfação para o consultor) + semáforo por área, renovação, última visita; filtros e ordenação | D-155, D-643 |
| T-102 | **Agenda** | Semana e mês; visitas e prazos de entrega; frequência contratada × realizada; criar visita | D-180, D-181, D-176 |
| T-103 | **Roteiro da semana** | Ordem sugerida das visitas no mapa, distâncias | D-634 |
| T-104 | **Visita · em andamento** (celular, offline) | Check-in GPS · roteiro de itens (ok/atenção/problema + foto + gerar ação) · lançamentos de campo pelo consultor · áudio · check-out · km inicial e final com foto do odômetro | D-183, D-316, D-318, D-635 |
| T-105 | **Relatório de visita · editor** | Rascunho a partir do roteiro; botão "rascunho por IA"; texto livre; entregar | D-317, D-649 |
| T-106 | **Alertas** | Lista da carteira por gravidade; tratar com justificativa; gerar ação | D-190 a D-193 |
| T-107 | **Ações (todas)** | Por cliente, prazo, prioridade, área; validar concluídas | D-184 |
| T-108 | **Despesas e km** | Lançar despesa com foto do recibo; relatório mensal; situação da aprovação | D-634 a D-637 |
| T-109 | **Conhecimento** | Materiais, casos e trilha de formação com progresso | D-644, D-645 |
| T-110 | **Assistente de IA** | Conversa sobre os dados (só equipe Máxima); respostas com fontes; ações sugeridas para confirmar; cota de uso | D-648 a D-654 |
| T-111 | **Busca global** | Resultados por tipo (cliente, fazenda, lote, pasto, entrega, documento); só online | D-658 |
| T-112 | **Notificações** | Central de avisos | D-195 |
| T-113 | **Previsão de núcleo (carteira)** | Por núcleo, cliente e mês | D-118 |

### 3.2 Cliente novo e implantação
| Código | Tela | Notas | Decisões |
|---|---|---|---|
| T-120 | Novo cliente | CPF/CNPJ (bloqueia duplicado), sócios, fazendas | D-341, D-343, D-827 |
| T-121 | **Assistente de implantação** (offline, retomável) | Etapas: fazenda → retiros → pastos (desenho/KML) → lotes (composição, era estimada, raça) → cochos → estoque inicial (opcional) → usuários → abrir a fazenda | D-188, D-311 a D-313 |

### 3.3 Página do cliente (abas, D-841)
Cabeçalho: cliente, seletor de fazenda (ou Consolidado), saúde, consultor responsável/secundário, previsão do tempo (7 a 15 dias), atalhos (nova visita, nova ação, baixar fazenda para offline).

| Aba | Código | Tela | Conteúdo e ações | Decisões |
|---|---|---|---|---|
| Visão | T-200 | **PBC** | 4 blocos (área e pastagem; rebanho e zootecnia; nutrição e insumos; produção e metas); período livre; drill-down; notas públicas/privadas; antes × depois; índice de execução; exportar PDF | D-160 a D-169 |
| Visão | T-201 | Linha do tempo da fazenda | Filtros por tipo e período; abrir item | D-604 a D-607 |
| Rebanho | T-210 | Lotes | Lista com código, nome, local, composição resumida, cabeças, UA, última pesagem | D-061, D-822 |
| Rebanho | T-211 | **Lote · detalhe** | Composição (categoria × sexo × era × raça × cabeças × peso), cochos e suplementos, linha do tempo do lote, GMD de período e ciclo | D-061, D-142, D-143, D-605 |
| Rebanho | T-212 | **Projeção de rebanho · editor** (documento versionado) | Índices sugeridos do histórico + ajuste; compras e vendas planejadas; gráfico por categoria × mês; original × atual | D-075, D-076, D-319 a D-322 |
| Nutrição | T-220 | **PAN · editor** (documento versionado) | Grade categoria × mês; suplemento + g/cab/dia (referência da fórmula); validação "toda categoria com plano"; resumo de impacto antes de publicar | D-080, D-081, D-300 a D-304 |
| Nutrição | T-221 | **Fechamento de consumo** | Mês; por categoria abrindo por lote; real × alvo × tolerância; custo real × planejado; sugestão de ajuste de fórmula (manter núcleo/cabeça); comentário; entregar | D-086 a D-093, D-307 |
| Nutrição | T-222 | Fórmulas e versões | Ingredientes (núcleo do catálogo), versões, ajuste aceito | D-084, D-085, D-308 |
| Nutrição | T-223 | Dieta planejada (confinamento) | Sistema × fase → kg/cab/dia + composição | D-122 |
| Pastagem | T-230 | **Mapa** | Pastos pintados por indicador (lotação × suporte, condição, invasoras, descanso, lote/categoria); camada offline | D-203 a D-205 |
| Pastagem | T-231 | Pasto · detalhe | Área (calculada/oficial), capim, última avaliação, ocupação, vedações, tratos, linha do tempo do pasto | D-204, D-605 |
| Pastagem | T-232 | **Carga suporte** | Vivo mensal + fechamento por época; status por pasto; recomendação; entregar | D-097, D-099, D-310 |
| Pastagem | T-233 | Tratos culturais · plano | Operações (produto, dose/ha, mês) × pastos; planejado × executado | D-327, D-328 |
| Pastagem | T-234 | **Planejamento alimentar** | Gráfico oferta × demanda (MS) + tabela; déficit com silagem/ha equivalente; revisão por época | D-100 a D-106, D-349 a D-352 |
| Pastagem | T-235 | Áreas integradas (ILP) e chuva | Áreas, meses e produção; série de chuva por pluviômetro × média histórica × ano anterior | D-104, D-096, D-829 |
| Planos | T-240 | **Plano Tático** (documento versionado) | Entradas planejadas, cronograma de abates, plano × real, capacidade | D-124, D-357, D-358 |
| Planos | T-241 | **Calendário sanitário · editor** | Aplicar modelo; grade categoria × mês; obrigatórias travadas | D-130 a D-133, D-353, D-355 |
| Planos | T-242 | **Metas** | Núcleo fixo + opcionais; sugestão + acordo; ano abrindo por mês; semáforo | D-150 a D-154 |
| Estoque | T-250 | Saldos | Por insumo e suplemento; custo médio (quem vê R$) | D-111, D-324 |
| Estoque | T-251 | **Projeção de insumos** | Necessidade mês a mês por insumo; data limite de compra; desembolso | D-115 a D-117 |
| Estoque | T-252 | Tabela de preços do cliente | | D-114 |
| Rotina | T-260 | Visitas e relatórios do cliente | | D-182 |
| Rotina | T-261 | Ações do cliente | | D-184 |
| Rotina | T-262 | Alertas do cliente | | D-190 |
| Rotina | T-263 | **Revisões de sincronização** | Eventos em conflito: comparar, aceitar, rejeitar ou ajustar | D-206, D-207 |
| Rotina | T-264 | Sugestões de correção | Lançamentos suspeitos (regras/IA) com valor sugerido | D-337, D-653 |
| Documentos | T-270 | **Entregas** | Todas as entregas, versões, visualizações, links, revisão v2 | D-170 a D-175 |
| Documentos | T-271 | Cofre de documentos | Por tipo; validade; ligação com eventos | D-614 a D-617 |
| Documentos | T-272 | Dossiê de crédito | Escolher período e seções; gerar PDF | D-618 a D-620 |
| Documentos | T-273 | Retrospectiva anual | Rascunho automático + próximos passos | D-630 a D-633 |
| Cadastro | T-280 | Estrutura | Retiros, pastos, currais, cochos, pluviômetros, sistemas de terminação | D-820, D-821, D-829 |
| Cadastro | T-281 | Ajustes locais de padrão | Com justificativa e efeito no benchmark | D-048 |
| Cadastro | T-282 | Contrato (vigência e escopo, sem valor para o consultor) | | D-625 |

### 3.4 Componente transversal: documento versionado (D-724)
Usado por T-105, T-212, T-220, T-221, T-232, T-233, T-234, T-240, T-241, T-242, T-273.

| Código | Peça | Conteúdo |
|---|---|---|
| T-290 | Barra do documento | Estado (rascunho/publicado), versão, trava ("editando: Fulano"), publicar, entregar |
| T-291 | Publicar | Resumo de impacto e diferença para a versão anterior; vigência a partir de hoje | 
| T-292 | Aprovação (consultor marcado) | Enviar para o gestor; aprovar/devolver com comentário |
| T-293 | Entregar | Prévia do PDF, comentário livre, gerar link com validade, compartilhar |
| T-294 | Histórico de versões e visualizações | Quem viu, quando; "mudou após a entrega" → emitir v2 |

### 3.5 Gestor e diretoria
| Código | Tela | Conteúdo | Decisões |
|---|---|---|---|
| T-300 | **Equipe** | Por consultor: visitas feitas × contratadas, entregas em dia, alertas, clientes no vermelho, carga | D-186, D-640 |
| T-301 | Carteira da região | Clientes por saúde, filtro por consultor | D-186 |
| T-302 | Previsão de núcleo | Por núcleo, consultor, região e mês | D-118 |
| T-303 | **Aprovações** | Entregas de consultores marcados; despesas e km | D-171, D-636 |
| T-304 | Contratos e renovações | Vigência, valor, clientes em risco | D-622 a D-625 |
| T-305 | Capacidade e custo por cliente | Horas, despesas; margem (só diretoria) | D-638 a D-640 |
| T-306 | Satisfação | NPS trimestral e notas por visita/entrega (não visível ao consultor) | D-641, D-642 |
| T-307 | Distribuir carteira | Atribuir responsável/secundário; troca temporária | D-340, D-342 |
| T-308 | Relatório gerencial | Interno: carteira e equipe | D-187 |
| T-309 | Custo de IA | Consumo por usuário e cotas (diretoria) | D-652 |

---

## 4. Fazenda · dono e gerente (S-03)

| Código | Tela | Conteúdo | Decisões |
|---|---|---|---|
| T-400 | **Home = PBC** | Mesmo PBC sem as visões internas; previsão do tempo; cotações (quem vê R$) | D-162, D-166, D-608, D-611 |
| T-401 | Entregas recebidas | PAN, fechamentos, relatórios, retrospectiva | D-173 |
| T-402 | Ações | As do responsável; marcar feita | D-184 |
| T-403 | **Aprovações pendentes** | Transferências, compra/venda, abate, ajuste de estoque | D-055 |
| T-404 | Revisões de sincronização | Igual a T-263 | D-207 |
| T-405 | Estoque e próximas compras | Saldos e projeção (como T-250/T-251, sem preço para quem não vê R$) | D-111, D-115 |
| T-406 | **Equipe e permissões** | Usuários, perfis e exceções (liga/desliga) | D-053, D-058, D-716 |
| T-407 | Documentos e dossiê | | D-614, D-618 |
| T-408 | Linha do tempo | | D-604 |
| T-409 | Avaliação (NPS e nota rápida) | Pergunta trimestral e após visitas/entregas | D-641 |
| T-410 | Central de ajuda | Perguntas frequentes e tutoriais | D-802 |

---

## 5. Campo (S-04, D-842)

| Código | Módulo / tela | Conteúdo e ações | Decisões |
|---|---|---|---|
| T-500 | **Grade de módulos** | Distribuição · Batida · Estoque · Rebanho · Pasto · Sanitário · Tratos · Ações · Sincronização (conforme o perfil) | D-201, D-058 |
| T-501 | Faixa de sincronização | Online/offline, pendentes, última sincronização, aviso forte após X dias | D-209, D-733 |
| T-510 | **Distribuição · lista de cochos** | Por retiro/pasto: cocho, lote, suplemento, **quantidade da instrução em sacos**; "sem plano" quando faltar PAN | D-082, D-083, D-305 |
| T-511 | Distribuição · lançar | Quantidade real (sem motivo de divergência), voz | D-306, D-655 |
| T-520 | Batida | Fórmula vigente (aviso de versão nova), quantidade | D-308 |
| T-530 | Estoque · entrada | Insumo, embalagem, quantidade, preço pago | D-323, D-325 |
| T-531 | Estoque · baixa | Insumo, quantidade, destino (confinamento, outro), período | D-120 |
| T-532 | Estoque · contagem | Contagem → ajuste (aprovação) | D-326 |
| T-540 | Rebanho · menu | Nascimento, morte, desmama, pesagem, mudança de categoria, transferência, compra, venda, abate | D-070 a D-074 |
| T-541 | Nascimento | Lote das mães, machos, fêmeas | D-333 |
| T-542 | Morte | Lote, linha, cabeças, causa (lista + outra), foto | D-334 |
| T-543 | Transferência | Lote, destino, parcial, fundir/separar, aviso de pasto vedado | D-330 a D-332 |
| T-544 | Pesagem | Peso médio por linha da composição | D-071 |
| T-545 | Compra / venda / abate | Linhas, peso, GTA/romaneio (foto) | D-073, D-074 |
| T-546 | Desmama e mudança de categoria | Sugestão por idade (era) | D-070, D-072 |
| T-550 | **Avaliação de pasto** | Condição, invasoras, capim, altura, solo, cupim, erosão, cerca, cocho, aguada, fotos georreferenciadas | D-095 |
| T-551 | Chuva | Pluviômetro, mm | D-829 |
| T-552 | Vedação | Pasto, início, fim, motivo | D-331 |
| T-560 | **Sanitário do mês** | Por lote: produto e cabeças previstas; baixa (parcial) | D-354 |
| T-570 | Tratos · baixa | Operação, área feita, quantidade | D-328 |
| T-580 | Ações | As atribuídas; marcar feita | D-184 |
| T-590 | **Lançamento por voz** | Gravar (offline) → rascunho preenchido → conferir e confirmar | D-656 |
| T-591 | POP | Abrir do formulário; "li e entendi"; só online | D-600 a D-603 |
| T-592 | Sincronização · detalhe | Fila, falhas, conflitos enviados para revisão | D-206 |

---

## 6. Diretoria técnica · Padrões Máxima (D-046)

Cada padrão tem lista, editor e **publicar nova versão** (D-047), com aviso aos consultores afetados.

| Código | Padrão | Decisões |
|---|---|---|
| T-600 | Visão geral de padrões e versões | D-046, D-047 |
| T-601 | Categorias animais (UA, % PV, sugestão por idade) | D-060, D-102, D-140 |
| T-602 | Capins e tabela de forragem (kg MS/ha × mês) | D-100, D-356 |
| T-603 | Fatores de condição e tolerâncias de suplemento | D-089, D-097 |
| T-604 | Catálogo de insumos e embalagens (núcleos) | D-067, D-068, D-325 |
| T-605 | Modelos sanitários e campanhas obrigatórias por UF | D-130, D-132 |
| T-606 | Indicadores de meta e faixas do semáforo | D-151, D-154 |
| T-607 | Limites de alerta e calendário de prazos | D-176, D-193 |
| T-608 | Pesos da nota de saúde e tempo padrão por entrega | D-156, D-639, D-643 |
| T-609 | Roteiro de visita | D-182 |
| T-610 | Biblioteca de recomendações | D-626 a D-628 |
| T-611 | POPs (editor) | D-600 a D-603 |
| T-612 | Causas de morte e raças | D-334, D-835 |
| T-613 | Base de conhecimento e trilha (editor) | D-644, D-645 |

---

## 7. Componentes (biblioteca, D-744)

| Grupo | Componentes |
|---|---|
| Base | Botão (primário, secundário, perigo, ícone, grande de campo), campo de texto, número com unidade, seletor, data (dia da fazenda), seletor de mês/época, chip/badge, abas, menu lateral, barra inferior, modal, gaveta, toast, tooltip, skeleton |
| Dados | Tabela densa (ordenar, filtrar, exportar Excel, D-210), lista de cartões, **grade editável categoria × mês** (PAN, sanitário, metas), cartão de indicador (valor, unidade, variação, semáforo, "estimado"), semáforo, nota de saúde, gráfico de linhas/barras/área (oferta × demanda), série de chuva |
| Domínio | Composição do lote (linhas categoria × sexo × era × raça), seletor de lote por código/nome, item de instrução de cocho, cartão de alerta, cartão de ação, item da linha do tempo, resumo de impacto, diferença entre versões |
| Documento | Barra do documento versionado, estados (rascunho/publicado/entregue/v2), trava, prévia de PDF, gerador de link |
| Campo | Faixa de sincronização, botão de voz + gravação, captura de foto com localização, grade de módulos, formulário passo a passo |
| Mapa | Mapa com camadas, legenda de indicador, polígono de pasto, controle de download offline |
| Layout PDF | Modelo de entrega Máxima (capa, cabeçalho, rodapé com versão e data), dossiê, retrospectiva, reembolso |

## 8. Design system (1ª sessão de design)
- Reescrever o `DESIGN.md` com a marca Máxima: cores (claro/escuro), tipografia, espaçamento, raio, sombra, ícones, movimento, densidade (campo × escritório) e acessibilidade.
- Tokens para o `src/index.css` (`@theme`), seguindo as regras do `AGENTS.md`: só tokens semânticos, sem cores fixas no código.
- **Semântica de status**: verde/amarelo/vermelho do semáforo, informativo, estimado, offline, conflito.
- Paleta de gráficos acessível nos dois temas.
- Material necessário: **manual de marca da Máxima** (logo vetorial, cores oficiais, fontes). Está na lista de pendências.

## 9. Ordem sugerida das sessões no paper.design

| Sessão | Entrega | Depende de |
|---|---|---|
| 1 | **Design system** (tokens, tipografia, cores claro/escuro, componentes base) + novo `DESIGN.md` | Manual de marca |
| 2 | Cascas S-01 a S-04 + navegação + estados (vazio, offline, erro) | 1 |
| 3 | **Campo**: T-500 a T-592 | 2 |
| 4 | **Consultor**: Meu dia, Carteira, Agenda, Visita (T-100 a T-113) | 2 |
| 5 | **Página do cliente**: PBC, Rebanho, Nutrição (T-200 a T-223) + documento versionado (T-290 a T-294) | 2 |
| 6 | Pastagem, Planos, Estoque, Rotina, Documentos (T-230 a T-282) | 5 |
| 7 | Fazenda dono/gerente (T-400 a T-410) + acesso (T-001 a T-008) | 5 |
| 8 | Gestor e diretoria (T-300 a T-309) + Padrões (T-600 a T-613) + PDFs | 5 |

**Telas-chave para aprovação do dono antes de codar (D-744):** T-100 Meu dia, T-200 PBC, T-220 PAN, T-221 Fechamento, T-104 Visita, T-510 Instrução de cocho, T-500 Grade do campo, T-212 Projeção de rebanho.

## 10. Roteiro para cada sessão de protótipo
1. Ler este inventário, o `GLOSSARY.md` e as decisões citadas nas telas do grupo.
2. Usar o design system aprovado na sessão 1.
3. Desenhar cada tela em **PC e celular** (os editores pesados também no celular, D-843), com os estados obrigatórios (seção 0).
4. Usar dados realistas (fazenda de 2 a 10 mil cabeças, D-018), nunca "lorem ipsum".
5. Entregar a lista das telas feitas com o código T-xxx e as dúvidas que surgirem, para virarem decisões D-xxx no registro.

---

## 11. Paridade com o app atual (nada que está ativo pode sumir)

> Regra do dono (30/11/2026, **D-844**): o redesenho precisa **cobrir tudo o que está ativo hoje no produto**. Toda rota e funcionalidade atual tem uma tela correspondente abaixo. As telas novas desta seção (T-0xx com sufixo de paridade) entram nas mesmas ondas das telas vizinhas. **Toda sessão de protótipo confere esta tabela** antes de entregar.

### 11.1 Rota atual → tela nova

| Rota / funcionalidade atual | Arquivo(s) atual(is) | Tela(s) nova(s) |
|---|---|---|
| `/login`, `/signup`, `/convite/:token` | `features/auth` | T-001 a T-005 (o cadastro aberto vira convite; ver 11.3) |
| Sem fazenda, sessão expirada | `SemFazenda`, `SessaoExpirada` | **T-009** (estados de acesso) |
| `/` e `/dashboard` (KPIs, consumo, planejado × real) | `features/dashboard` | T-200 PBC (bloco nutrição), T-400 home do dono, T-221 fechamento |
| `/pastagens-analytics` (eficiência de área, gramíneas, invasoras, estrutura) | `PastureAnalyticsPage`, `AreaEfficiencyDonut`, `BotanicalInsights`, `WeedInfestationCrossChart`, `StructuralInsights` | **T-236 Análise de pastagens** |
| `/pastos` (lista, mapa, detalhe, filtros, avaliação) | `PasturesPage`, `PastureMap`, `PastureDetail`, `PastureEvaluationEntryForm` | T-230, T-231, T-550 |
| `/pastos/retiros` | `PastureRetirosPage` | T-280 (estrutura) |
| `/pastos/cadastro` | `PastureCadastroPage` | T-280 |
| `/pastos/importacao` (KML/KMZ/GeoJSON) | `PastureImportacaoPage` | **T-283 Importar pastos** (também no assistente T-121) |
| `/rebanho` (lotes, cartões, filtros, detalhe, marca do lote) | `HerdPage`, `LotCard`, `LotDetailsModal`, `LotFilters`, `MarcaDoLote` | T-210, T-211 |
| Rebanho · lotes arquivados | `ArchivedLotsTab` | **T-213 Lotes encerrados** |
| Rebanho · cadastro de lotes em massa | `BulkLotForm` | **T-214 Cadastro de lotes em massa** |
| Rebanho · nascimentos e mortes (formulários e históricos) | `BirthFormModal`, `BirthHistoryTab`, `DeathFormModal`, `DeathHistoryTab` | T-541, T-542 + **T-215 Históricos de eventos** |
| Aviso de lançamentos parados | `AvisoLancamentosParados` | T-501 (faixa de sincronização) + alerta D-191 |
| `/campo` (modo campo: retiro, lote, formulário de distribuição, **rota do dia**, **retroativo**, status do cache) | `FieldModePage`, `RetiroSelector`, `LotSelector`, `FulfillmentForm`, `RouteProgress`, `RetroactivePanel`, `CacheStatus` | T-510, T-511 + **T-512 Rota do dia** + **T-513 Lançamento retroativo** (dia do fato no passado, D-710) |
| `/pronto-para-o-campo` | `ProntoParaCampoPage`, `CardProntoParaCampo` | **T-502 Pronto para o campo** (preparar o aparelho para ficar offline) |
| `/historico` (distribuições, filtros, cartões, situação dos pastos, **exportar PDF/Excel**) | `features/reports` | **T-265 Histórico de distribuições** (consultor) e **T-411** (fazenda), com exportação (D-210) |
| `/confinamento` (painel, gráfico, métricas, histórico) | `features/confinement` | **T-224 Confinamento** (indicadores calculados, D-123: lotes em currais, baixas de insumo, GMD, custo) |
| `/reposicao` (painel, gráficos, histórico) | `features/replacement` | **T-216 Compras e vendas de animais** (calculado dos eventos, D-073) |
| `/plano-tatico` (sistemas, entradas, cronograma, realizada) | `features/plano-tatico` | T-240 (+ sistemas de terminação em T-280) |
| `/suplementos` (suplementos, fórmulas) | `SupplementsPage`, `SupplementForm` | T-222 |
| `/suplementos/fabricacao` (batidas, **batidas em conflito**) | `FabricacaoPage`, `BatidasEmConflito` | T-520 (campo), T-263 (revisões) |
| `/suplementos/estoque` | `EstoquePage` | T-250, T-530 a T-532 |
| `/usuarios` (equipe, convites, **retiros do capataz**) | `UsersPage`, `TeamTable`, `InviteSection`, `RetiroManager` | T-406 (inclui atribuição de retiros ao capataz, D-057) |
| `/transferencia` (assistente em etapas) | `TransferWizardPage`, `TransferStepper` | T-543 |
| `/transferencias` (histórico) | `TransferHistoryPage` | T-215 |
| `/aprovacoes` | `ApprovalsPage`, `TransferApprovals` | T-403 |
| `/pendencias` (falhas de sincronização, corrigir) | `PendenciasPage`, `CorrigirPendenciaDialog`, `ContadorPendencias` | T-592 + T-263 |
| `/configuracoes` (perfil, tema, **peso do saco, capacidade do veículo**) | `SettingsPage`, `FarmSettingsForm`, `ProfileInfo` | T-007 + **T-284 Configurações da fazenda** |
| Notificações | tabela `notificacoes` | T-112 |
| `/dev/components` | `DevComponents` | Não é tela de produto (substituído pelo design system no Paper) |

### 11.2 Telas novas criadas pela paridade

| Código | Tela | Onda |
|---|---|---|
| T-009 | Estados de acesso: sem fazenda, sessão expirada, convite inválido | 7 |
| T-213 | Lotes encerrados (antigos "arquivados"), com motivo e histórico | 5 |
| T-214 | Cadastro de lotes em massa | 5 |
| T-215 | Históricos de eventos (nascimentos, mortes, transferências, ajustes) com filtros | 5 |
| T-216 | Compras e vendas de animais (antiga Reposição) | 5 |
| T-224 | Confinamento (indicadores calculados) | 5 |
| T-236 | Análise de pastagens (eficiência de área, gramíneas, invasoras, estrutura) | 6 |
| T-265 | Histórico de distribuições com exportação | 6 |
| T-283 | Importar pastos (KML/KMZ/GeoJSON) | 6 |
| T-284 | Configurações da fazenda (peso do saco, capacidade do veículo) | 6 |
| T-411 | Histórico de distribuições (fazenda) com exportação | 7 |
| T-502 | Pronto para o campo | 3 |
| T-512 | Rota do dia (progresso da distribuição por retiro) | 3 |
| T-513 | Lançamento retroativo | 3 |

### 11.3 Ponto para o dono decidir
- **Cadastro aberto (`/signup`)**: hoje qualquer pessoa pode criar conta. Na Central, a entrada é por **convite** (fazenda) ou pelo **consultor** (cliente novo, D-341). Proposta: o `/signup` deixa de existir, e quem chegar por ele vê T-009 com "peça um convite". _A confirmar com o dono._

### 11.4 Componentes que as telas atuais exigem (para o design system)
Assistente em etapas (stepper, da transferência), gráfico de rosca (eficiência de área), gráfico cruzado (invasoras), cartão de lote com marca, seletor de retiro/lote do campo, barra de progresso da rota, painel de lançamento retroativo, painel de exportação (PDF/Excel), contador de pendências.
