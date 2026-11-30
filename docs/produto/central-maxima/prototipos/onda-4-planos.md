# Onda 4B · Página do cliente: Planos, Estoque, Rotina, Documentos e Cadastro (30/11/2026)

> Diário da onda 4B dos protótipos da Central Máxima.
> Arquivo do Paper: **Central máxima** (`https://app.paper.design/file/01M8P3HZYJBMDDT4JM5XRG7KFN`).
> **Página do Paper:** `07 · Cliente · Planos, Estoque, Rotina, Documentos` (`p-9-0`).
> Design system: **original** (página `01 · Design system`) com as cascas da página `02 · Cascas e navegação`. Não usei a página "00 · Direção de arte" nem o arquivo "Variacoes design system".

---

## 0. Como a página está organizada

- **Linha 1 (topo):** a T-240 está **com a moldura inteira** (menu lateral, barra superior, cabeçalho do cliente, previsão do tempo e abas D-841, com a aba **Planos** ativa) no PC e no celular. Ela é a referência de moldura das outras telas.
- **Demais telas:** desenhadas como **"recorte do conteúdo"** (só a área abaixo das abas, 1176 px de largura). A moldura é a mesma da T-240 PC, só muda a aba ativa. Cada recorte diz no topo qual aba e sub-aba está ativa.
- **Sub-navegação da aba** (componente novo): dentro de cada aba da página do cliente, um segundo nível (ex.: Planos → Plano Tático · Calendário sanitário · Metas).
- **Linha 4:** celulares em recorte (casca igual à T-240 celular), prancheta de **estados**, e **Componentes novos**.
- **Linha 5:** molduras-base reutilizáveis (PC com a aba Planos ativa; celular com as abas Planos a Cadastro).

## 1. Pranchetas

| Prancheta (nome no Paper) | Código | Decisões |
|---|---|---|
| T-240 · Plano Tático · cronograma · PC · consultor | T-240, T-290 | D-124, D-357, D-358, D-724 |
| T-240 · Plano Tático · entradas + sistemas · PC (recorte do conteúdo) | T-240 | D-124, D-357 |
| T-240 · Plano Tático · celular · consultor | T-240, T-290 | D-843 |
| T-241 · Calendário sanitário · editor · PC (recorte do conteúdo) | T-241, T-290, T-291 | D-130 a D-133, D-353, D-355 |
| T-241 · Calendário sanitário · celular (recorte · uma categoria por vez) | T-241 | D-843 |
| T-242 · Metas · PC (recorte do conteúdo) | T-242 | D-150 a D-154, D-043, D-140 |
| T-250 · Estoque · saldos · PC (recorte do conteúdo) | T-250 | D-111, D-324, D-054 |
| T-251 · Projeção de insumos · PC (recorte do conteúdo) | T-251 | D-115 a D-117 |
| T-252 · Tabela de preços do cliente · PC (recorte do conteúdo) | T-252 | D-114, D-054 |
| T-260 · T-261 · T-262 · Rotina · visitas, ações e alertas · PC (recorte) | T-260, T-261, T-262 | D-182, D-184, D-190 |
| T-263 · Revisões de sincronização · PC (recorte do conteúdo) | T-263 | D-206, D-207 |
| T-264 · Sugestões de correção · PC (recorte do conteúdo) | T-264 | D-337, D-653 |
| T-265 · Histórico de distribuições com exportação · PC (recorte) | T-265 | D-210 |
| T-270 · Entregas (+ T-293 entregar, T-294 versões e visualizações) · PC (recorte) | T-270, T-293, T-294 | D-170 a D-175 |
| T-271 · Cofre de documentos · PC (recorte) | T-271 | D-614 a D-617 |
| T-272 · Dossiê de crédito + T-273 · Retrospectiva anual · PC (recorte) | T-272, T-273 | D-618 a D-620, D-630 a D-633 |
| T-280 · Cadastro · Estrutura · PC (recorte) | T-280 | D-820, D-821, D-829, D-204 |
| T-283 · Importar pastos (KML) · PC (recorte) | T-283 | — (paridade) |
| T-284 · Configurações da fazenda · PC (recorte) | T-284 | — (paridade), D-845 |
| T-281 · Ajustes locais de padrão + T-282 · Contrato · PC (recorte) | T-281, T-282 | D-048, D-625 |
| Celular · recortes (casca igual à T-240 celular) · T-242, T-250, T-251, T-263, T-265, T-270, T-284 | T-242, T-250, T-251, T-263, T-265, T-270, T-284 | D-843 |
| Estados · carregando, vazio, offline, erro, sem permissão (abas Planos a Cadastro) | — | Inventário seção 0, D-054 |
| Componentes novos (onda 4B) | T-290 | D-724 |
| Base · moldura PC · aba Planos ativa (onda 4B) | — | D-841 |
| Base · moldura celular · abas Planos a Cadastro (onda 4B) | — | D-840, D-841 |

## 2. Paridade (D-844): tela/componente atual → onde foi coberto

| Atual | O que tem hoje | Onde ficou |
|---|---|---|
| `plano-tatico/PlanoTaticoPage` | Título, descrição, abas Cronograma de abates · Entradas · Sistemas, carregando | T-240 PC (título, descrição e as 3 abas internas), estado carregando |
| `plano-tatico/CronogramaDeAbates` | Mês, Entram, Em terminação, Saem para abate, Total no período, filtro "Todos os sistemas", voltar/avançar 12 meses, aviso "pico × capacidade" | T-240 PC e celular (+ ocupação do confinamento e plano × real, D-357/D-358) |
| `plano-tatico/ListaDeEntradas` | Entrada, Sistema, Cabeças, Dias, Saída para abate, Situação; Editar, Marcar realizada, Voltar para planejada, Cancelar, Apagar | T-240 recorte "entradas + sistemas" |
| `plano-tatico/FormularioEntrada` | Sistema, Data de entrada, Cabeças, Dias de terminação, Peso médio, GMD esperado, Categoria, Sexo, Retiro, Observação (opcionais), prévia da saída | Modal "Nova entrada" (dias padrão do sistema como valor sugerido) |
| `plano-tatico/DialogoRealizada` | Data de entrada real, Cabeças reais | Modal "Marcar como realizada" (com erro de validação) |
| `plano-tatico/ListaDeSistemas` + `FormularioSistema` | Nome, Dias padrão, Capacidade, Entradas, Situação; Editar, Desativar, Reativar, Apagar (só nunca usado) | T-240 aba Sistemas (e atalho em T-280) |
| `plano-tatico/EstadoVazio` | "Nenhuma entrada no plano ainda" | Prancheta de estados (vazio) |
| `reports/ReportsPage` | Título "Histórico", "Auditorias e repasses em campo", atualizar, dados desatualizados, sincronizando, seleção e exclusão em massa (só admin) | T-265 PC (atualizar, seleção em massa, "só o administrador pode excluir", aviso de dados desatualizados) |
| `reports/StatCards` | Total de kg movimentados, Pastos atendidos | T-265 resumo (sacos + kg; pastos atendidos com quais faltaram) |
| `reports/DistributionFilters` | Período, Retiro | T-265 PC e celular |
| `reports/DistributionTable` | Data, Retiro, Pasto, Localização, Sacos, Reservatório, Qualidade, excluir | T-265 PC (+ coluna Envio) |
| `reports/DistributionCard` | Sacos no cocho, antes do abastecimento, adicionados, abastecido, qualidade do cocho, reservatório, observação, excluir | T-265 celular (cartão) e nota do PC |
| `reports/PastureStatus` | Pastos não atendidos / todos atendidos | T-265 cartão "Pastos atendidos" |
| `reports/ExportPanel` | Auditoria (PDF), Desvios (PDF), Planilha (XLSX), desabilitado sem registros | T-265 grupo "Exportar" (PC) e "Exportar · PDF ou planilha" (celular) |
| `settings/SettingsPage` | Configurações da fazenda e perfil, "App offline", "Criar fazenda / Tenho um convite" | T-284 (fazenda); perfil/tema → T-007; App offline → T-502; convite → T-009 (indicado na tela) |
| `settings/FarmSettingsForm` | Peso padrão do saco, Capacidade do veículo, Nome da fazenda, Raças da fazenda (adicionar/excluir), Salvar | T-284 PC e celular |
| `settings/ProfileInfo` | Nome, e-mail, função, "conectado a" | Fora desta onda: T-007 (indicado na T-284) |
| `pastures/PastureImportacaoPage` | Importar KML, retiro padrão, N polígonos detectados, separação inteligente, nome/retiro/capacidade por polígono, pré-visualização no mapa, Salvar tudo, sem retiro cadastrado, erros de leitura, pastos já existentes pulados, precisa de internet | T-283 PC (todos os estados listados na própria prancheta) |
| `pastures/PastureRetirosPage` + `PastureCadastroPage` | Retiros (adicionar, excluir com aviso de pastos e cochos); pasto: nome, retiro, capacidade UA opcional | T-280 |
| `supplements/EstoquePage` | Insumos (estoque, mínimo, custo/t, status Ok/Baixo/Esgotado), entrada de estoque, ajustar saldo, novo insumo, batidas, consumo de insumos 6 meses, aviso offline | T-250 PC e celular |
| `supplements/BatidasEmConflito` | Batidas não registradas, entrada de estoque, tentar de novo, corrigir lançamento | T-263 (fila + faixa de ação) e T-250 (batida "conflito em revisão") |
| `/pendencias` (falhas, corrigir) | Corrigir pendência | T-263 (o lado do escritório; o campo fica em T-592) |

## 3. Componentes novos
Prancheta **Componentes novos (onda 4B)**:
1. **Sub-navegação da aba**: segundo nível dentro de uma aba da página do cliente; ativo = fundo `secondary` + 600.
2. **Barra do documento versionado (T-290)** no PC e no celular: nome, versão publicada, rascunho com nº de alterações, quem está editando, Versões, Salvar rascunho, Entregar, Publicar vN.
3. Desenhados dentro das telas: **Resumo de impacto (T-291)** na T-241, **Entregar (T-293)** e **Versões e visualizações (T-294)** na T-270, **Comparar** (T-263), **Painel de exportação** em grupo segmentado (T-265), **célula obrigatória travada** na grade (T-241).

## 4. Conflitos e escolhas feitas
1. **Moldura por recorte:** para cobrir 25 telas, só a T-240 tem a moldura inteira; as outras são recortes do conteúdo. A moldura não muda entre abas (só a aba ativa).
2. **Paridade de "Sistemas de terminação":** a lista fica dentro do Plano Tático (como hoje) **e** tem atalho em Cadastro › Estrutura (inventário 11.1 diz "+ sistemas em T-280").
3. **Batidas** aparecem resumidas em T-250 (Saldos); a tela cheia de batidas é do campo (T-520).
4. **Configurações do app atual** foram divididas: fazenda em T-284; perfil e tema em T-007; "App offline" em T-502; convite em T-009.
5. **T-283** mantém só KML (como o código atual); o inventário cita KMZ/GeoJSON. Hoje o código recusa .kmz com mensagem; a tela mostra essa mensagem.
6. Os estados de lifecycle (Ativo/Desativado, Planejada/Realizada) usam cor + palavra; os ícones ficaram nas linhas de semáforo (Na meta/Atenção/Crítico).

## 5. Dúvidas para o dono (linguagem simples)
1. **Plano Tático: quem pode mudar uma entrada já publicada?** Hoje qualquer administrador edita a lista na hora. No novo desenho, mudanças viram um **rascunho** que alguém precisa **publicar** (como o PAN). Pode ser assim, ou o Plano Tático deve continuar sendo editado direto, sem rascunho?
2. **Revisões de sincronização: quem decide?** Desenhamos que o **consultor marcado ou o gerente da fazenda** escolhe entre o número do celular do capataz e o que já estava no sistema. O capataz só recebe o aviso. Está certo, ou o dono também deve decidir?
3. **Metas por época:** o GMD despenca na seca e deixa o ano inteiro "Crítico". Quer metas separadas para **águas** e **seca** (ex.: 0,60 nas águas e 0,30 na seca), ou uma meta só para o ano?
4. **Tabela de preços para o gerente:** desenhamos que o gerente **não vê** preços nem custos (some a aba e a coluna de custo). O dono quer liberar isso para algum gerente específico?
5. **Contrato:** o consultor vê a vigência, o escopo e quantas visitas faltam, mas **não o valor**. Está bom assim?

## 6. Telas que ficaram de fora ou simplificadas
- **Celular de T-252, T-260 a T-262, T-264, T-271 a T-273, T-280 a T-283:** não desenhados; seguem o padrão dos recortes de celular (lista em cartões, um item por linha, botão principal de 48 px). Prioridade dada aos editores (T-240, T-241, T-242) e às telas de paridade (T-265, T-284).
- **T-292 (aprovação do gestor)** não foi desenhada nesta onda.
- **Tema escuro** não foi desenhado (os tokens já trocam sozinhos).
