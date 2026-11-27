# 04 — Funcionalidades (módulos e telas)

> Cada seção traz: **objetivo**, **rota**, **como funciona** e **arquivos principais**. A coluna de
> papéis usa os grupos definidos em `src/features/auth/permissoes.ts:57-76`: `TODOS`, `GESTAO`
> (admin/controller/foreman), `OPERACAO` (admin/controller/foreman/cowboy/supplementer), `CAMPO`
> (foreman/cowboy/supplementer), `SUPLEMENTOS` (admin/controller) e `SO_ADMIN` (admin).

## 1. Tabela de rotas

Fonte: `src/App.tsx:106-164`. Rotas filhas herdam a permissão da rota pai
(`src/features/auth/permissoes.ts:79-89`).

| Rota | Tela | Papéis | Carregamento | Página / componente |
|---|---|---|---|---|
| `/dev/components` | DevComponents | (só `vite dev`) | lazy condicional | `src/pages/DevComponents.tsx` |
| `/` | Início / Dashboard (mobile) | TODOS | eager | `src/pages/Dashboard.tsx` → `MobileHome`/`Dashboard` |
| `/dashboard` | Dashboard | GESTAO | eager | `src/features/dashboard/components/DashboardPage.tsx` |
| `/pastagens-analytics` | Pastagens (analytics) | GESTAO | lazy | `src/features/dashboard/components/PastureAnalyticsPage.tsx` |
| `/pastos` | Pastos & Mapa | OPERACAO | eager | `src/features/pastures/components/PasturesPage.tsx` |
| `/pastos/retiros` | Retiros | OPERACAO | eager | `src/features/pastures/components/PastureRetirosPage.tsx` |
| `/pastos/cadastro` | Cadastro de pasto | OPERACAO | eager | `src/features/pastures/components/PastureCadastroPage.tsx` |
| `/pastos/importacao` | Importação geográfica | OPERACAO | lazy | `src/features/pastures/components/PastureImportacaoPage.tsx` |
| `/rebanho` | Rebanho | OPERACAO | lazy | `src/features/herd/components/HerdPage.tsx` |
| `/campo` | Modo Campo | CAMPO | eager | `src/features/field/components/FieldModePage.tsx` |
| `/pronto-para-o-campo` | Antes de sair para o campo | TODOS | eager | `src/features/field/components/ProntoParaCampoPage.tsx` |
| `/historico` | Histórico / Relatórios | GESTAO | lazy | `src/features/reports/components/ReportsPage.tsx` |
| `/confinamento` | Confinamento | SO_ADMIN | lazy | `src/features/confinement/components/ConfinementPage.tsx` |
| `/reposicao` | Reposição | SO_ADMIN | lazy | `src/features/replacement/components/ReplacementPage.tsx` |
| `/plano-tatico` | Plano tático | GESTAO | lazy | `src/features/plano-tatico/components/PlanoTaticoPage.tsx` |
| `/suplementos` | Suplementos | SUPLEMENTOS | lazy | `src/features/supplements/components/SupplementsPage.tsx` |
| `/suplementos/fabricacao` | Fabricação | SUPLEMENTOS | lazy | `.../FabricacaoPage.tsx` |
| `/suplementos/estoque` | Estoque | SUPLEMENTOS | lazy | `.../EstoquePage.tsx` |
| `/usuarios` | Equipe | SO_ADMIN | lazy | `src/features/users/components/UsersPage.tsx` |
| `/transferencia` | Transferir (wizard) | OPERACAO | eager | `src/features/transfers/components/TransferWizardPage.tsx` |
| `/transferencias` | Histórico de transferências | GESTAO | lazy | `src/features/transfer-history/components/TransferHistoryPage.tsx` |
| `/aprovacoes` | Aprovações | GESTAO | lazy | `src/features/approvals/components/ApprovalsPage.tsx` → `TransferApprovals` |
| `/pendencias` | Pendências | TODOS | eager | `src/features/pendencias/components/PendenciasPage.tsx` |
| `/configuracoes` | Configurações | TODOS | lazy | `src/features/settings/components/SettingsPage.tsx` |
| `/login`, `/signup`, `/convite/:token` | Auth | (sem sessão) | eager | `src/pages/{Login,Signup}.tsx`, `ConvitePage` |
| `*` (sem sessão) | redireciona `/login` | — | — | `src/App.tsx:161` |

## 2. Módulo por módulo

### a) Auth — `src/features/auth/`

**Objetivo**: login, cadastro, convites, sessão offline e guard de rotas.
**Rotas**: `/login`, `/signup`, `/convite/:token`.

Componentes `LoginForm`, `SignupForm`, `AuthLayout`, `ConvitePage`, `SemFazenda`, `SessaoExpirada`,
`RequireRole`; hooks `useAuth`, `useSair`; serviços `authService`, `conviteService`; utilidades
`usuarioLocal`, `recuperarSessao`, `encerrarSessaoLocal`, `purgarEscopoLocal`, `permissoes`.
`SemFazenda` permite criar fazenda (RPC `criar_fazenda`) ou aceitar um convite guardado;
`SessaoExpirada` permite exportar as pendências antes de exigir internet. O detalhamento do ciclo de
sessão está em `03-arquitetura.md` §6.

### b) Modo Campo — `src/features/field/`

**Objetivo**: registrar a distribuição de sal/suplemento no cocho, offline.
**Rota**: `/campo` (e `/pronto-para-o-campo`).

É a tela mais "offline" do app. Fluxo de 3 views em `FieldModePage.tsx`: escolher **retiro** →
iniciar **rota** → registrar **abastecimento** por lote.

- `useFieldMode.ts` (619 linhas) monta a rota a partir do banco local (`montarDadosDoCampo`), calcula
  a meta de sacos (`calcularMetaDoLote`), guarda a entrega **sempre pela outbox** e registra a
  geolocalização com timeout de 10 s (`obterLocalizacao`).
- **Regra da meta**: `kg = cabeças × consumo_g_dia × 7 / 1000`; `sacos = ceil(kg / pesoDoSaco)`
  (`src/features/field/lib/rotaCampo.ts:73-82`). **Nunca chuta 30 kg**: sem `bag_weight_kg` da
  fazenda, bloqueia o lançamento (`AVISO_SEM_PESO_SACO`).
- **Modo retroativo** (só admin) permite escolher a data da entrega.
- `ProntoParaCampoPage` avalia a prontidão offline (`avaliarStatusDoCampo` em
  `src/features/field/lib/statusDoAparelho.ts`) e mostra o que falta; `CardProntoParaCampo` é a versão
  compacta usada no `MobileHome`.
- Status de entrega por lote: `pendente | enviado | falhou` (`montarStatusEntregas`).

### c) Rebanho — `src/features/herd/`

**Objetivo**: lotes, nascimentos e arquivados.
**Rota**: `/rebanho`.

- `useHerd.ts` lê tudo do banco local; `useVisaoOtimistaLotes` aplica efeitos da outbox;
  `useMarcasDosLotes` marca lotes com lançamento não enviado/problema; `useLotesComReversaoPendente`.
- `HerdPage.tsx` tem 3 abas: `lots` (lotes), `births` (nascimentos), `archived` (arquivados).
- `LotForm` valida `validarNovoLote`, detecta pasto ocupado e nome repetido e, na edição, separa
  "editar campos" de "ajustar quantidade" (dois itens da outbox — ver `06-regras-de-negocio.md`).
- `BirthFormModal`/`BirthHistoryTab`/`useBirths` — nascimento por raça+sexo (idempotente).
- `ArchivedLotsTab` — admin desarquiva (exige internet).
- `BulkLotForm` — cadastro de vários lotes de uma vez (um item da outbox por lote).
- Utilitários: `composicaoDoLote`, `dataLocal` (fuso do aparelho), `lotesLocais`, `marcasDosLotes`,
  `formularioLote`, `erroDeRede`, `linhasEmMassa`.

### d) Mortalidade — `src/features/mortality/`

**Objetivo**: registrar baixa de animais por causa, com histórico e reversão.
**Rota**: usada dentro de `/rebanho` (mortalidade é uma sub-operação do rebanho).

`DeathFormModal`, `DeathHistoryTab`, `useMortality`, `mortalityService`. Registro pela outbox
(`morte`), com aviso de **baixa dupla** (`acharMortePendenteIgual`); reversão pela RPC `reverter_morte`
ou descarte se ainda estiver na outbox.

### e) Pastos — `src/features/pastures/`

**Objetivo**: pastos, retiros, cadastro, importação KML, mapa Leaflet e insights agronômicos.
**Rotas**: `/pastos`, `/pastos/retiros`, `/pastos/cadastro`, `/pastos/importacao`.

- `usePastures` lê retiros/pastos/lotes/suplementos do banco local; **cochos (`reservoirs`) ainda
  usam o cache antigo** (`useOfflineData` sem `local`) — comentário em `usePastures.ts:21`.
- `PastureImportacaoPage` (696 linhas): parseia KML (`parseKmlToPastures` em `src/utils/pastureGeo.ts`),
  agrupa por prefixo de nome, vincula a retiros (existentes ou cria novos com INSERT direto em
  `retiros`) e grava pastos com INSERT direto em `pastures` — **exige internet** e compara com o
  servidor para não duplicar.
- `PastureCadastroPage`, `PastureRetirosPage`, `PastureMap`/`PastureMapLazy` (Leaflet, lazy).
- `pastureService.ts` expõe `excluirRetiro` (RPC `excluir_retiro`) e `excluirPastures` (RPC
  `excluir_pastures`), ambas exigindo internet.
- Insights agronômicos: `AreaEfficiencyDonut`, `BotanicalInsights`, `StructuralInsights`,
  `WeedInfestationCrossChart`.

### f) Transferências — `src/features/transfers/` + `src/services/transferService.ts`

**Objetivo**: mover gado entre pastos, com ou sem aprovação do retiro de destino.
**Rota**: `/transferencia`.

Assistente em 3 etapas (origem → destino → revisão) com `useTransferWizard` (reducer). A criação vai
**sempre pela outbox**; online, tenta esperar o envio real (`acompanharEnvio`, espera até 8 s).
`TransferApprovals` lista/decide aprovações; `TransferService` também conta aprovações pendentes e
assina Realtime (`subscribeApprovals`). `executarTransferenciaRpc.ts` centraliza o contrato com a RPC
e o payload. As regras do servidor (somar/mover/criar/arquivar) estão em `06-regras-de-negocio.md`.

### g) Histórico de transferências — `src/features/transfer-history/`

**Objetivo**: consultar transferências já feitas.
**Rota**: `/transferencias`.

Paginação de 50 (`TAMANHO_PAGINA_TRANSFERENCIAS`); offline ou em erro de rede cai nas transferências do
pacote (90 dias) com aviso `AVISO_HISTORICO_DO_APARELHO`.

### h) Relatórios — `src/features/reports/`

**Objetivo**: KPIs e exportação (PDF/Excel) do período.
**Rota**: `/historico`.

- `ReportsPage` (Histórico) com filtros de período/retiro, seleção de linhas, KPIs (sacos, kg, pastos
  atendidos), tabelas e exportação.
- `useReports.ts` faz 8+ chamadas `useOfflineData` (distribuições, lotes, suplementos, pastos,
  retiros, fazenda, perfis, transferências) com fallback local; limita o período ao histórico do
  aparelho (janela do pacote).
- `exportService.ts` (969 linhas): gera PDF de auditoria (`generateAuditPDF`), PDF de desvios
  (`generateDeviationsPDF`) e Excel (`exportToExcel`) com jsPDF + autoTable + ExcelJS + file-saver.
- Utilitários puros: `desvios.ts`, `metaDoPeriodo.ts`, `periodo.ts`, `sacos.ts`, `pastos.ts`.
- `PeriodoAplicado` (hook `usePeriodoAplicado`): só aplica o período após pausa na digitação.

### i) Dashboard — `src/features/dashboard/`

**Objetivo**: visão gerencial de rebanho, consumo e pastagem.
**Rotas**: `/dashboard` e `/pastagens-analytics`.

`DashboardPage`, `PastureAnalyticsPage`; gráficos `ConsumptionChart`, `PlanVsActualChart`,
`GraficosLazy`, `StatCards`, `DashboardSkeleton`.
`useDashboard.ts` calcula rebanho atual, consumo semanal, sacos e viagens.
`utils/calculosDashboard.ts` e `calculosPastagem.ts` reconstroem o rebanho dia a dia (ver
`06-regras-de-negocio.md`). Hooks: `movimentosDoRebanho.ts`, `useDistributionCharts`,
`useMonthlyConsumption`.

### j) Suplementos — `src/features/supplements/`

**Objetivo**: cadastro de suplementos/fórmulas, fabricação (batidas) e estoque de insumos.
**Rotas**: `/suplementos`, `/suplementos/fabricacao`, `/suplementos/estoque`.

- `SupplementsPage` (cadastro de suplementos e fórmulas), `FabricacaoPage` (batidas), `EstoquePage`
  (insumos/entradas/ajustes), `SupplementCard`, `SupplementForm`, `BatidasEmConflito`.
- `supplementsService.ts`: criar/excluir suplemento pela outbox; registrar batida pela outbox; insumo
  (criar/atualizar/excluir) **exige internet**; entrada/ajuste de estoque por RPC
  (`registrar_entrada_estoque`, `ajustar_estoque`) **exigem internet**.
- **Fórmulas**: leitura online → servidor; offline → banco local (se o pacote tem
  `supplement_formulas`) → cache antigo (`lerFormula`, três origens).
- Utilitários/hooks: `lib/estoqueLocal.ts`, `lib/validarEstoqueBatida.ts`,
  `hooks/useSuplementosPendentes.ts` (aplica suplementos ainda na outbox na UI).

### k) Confinamento e Reposição — `src/features/{confinement,replacement}/`

**Objetivo**: lançamentos mensais de desempenho/custos (confinamento) e de compra de animais
(reposição).
**Rotas**: `/confinamento` (SO_ADMIN), `/reposicao` (SO_ADMIN).

Dashboards mensais por retiro/período. Ambos usam `useOfflineData` com fallback local
(`confinement_data`, `replacement_data`) e gravam pela outbox. Regra de "um lançamento por (retiro,
ano, mês)" (`src/lib/registrosMensais.ts`; `PeriodoOcupadoError`). `aggregation.ts` mescla linhas por
período com médias ponderadas (ver `06-regras-de-negocio.md`).

### l) Plano tático — `src/features/plano-tatico/`

**Objetivo**: cronograma de abates, entradas planejadas e sistemas de terminação.
**Rota**: `/plano-tatico`.

`PlanoTaticoPage` com 3 abas. **Escrita só online** (sem outbox — decisão em
`planoTaticoService.ts:1-8`); leitura local-first. `lib/planoTatico.ts` é o módulo puro de cálculo
(cronograma, saída para abate, arrobas). Vocabulário em `GLOSSARY.md` (ver `09-glossario.md`).

### m) Equipe — `src/features/users/`

**Objetivo**: convites, cargos e vínculo de capatazes a retiros.
**Rota**: `/usuarios` (SO_ADMIN).

`UsersPage`, `TeamTable`, `TeamCard`, `InviteSection`, `RetiroManager`, `RoleBadge`; hook `useTeam`;
serviço `usersService` (RPCs `atualizar_cargo_membro`, `remover_membro_equipe`; convites RPC
`criar_convite`/`revogar_convite`; vínculos de retiro direto em `retiro_capatazes`). **Todas exigem
internet.**

### n) Aprovações — `src/features/approvals/`

**Objetivo**: decidir transferências que exigem aprovação do retiro de destino.
**Rota**: `/aprovacoes`.

Wrapper de `TransferApprovals`.

### o) Pendências — `src/features/pendencias/`

**Objetivo**: ver e resolver os itens ainda na outbox.
**Rota**: `/pendencias` (TODOS).

Tela única de itens da outbox: lista em ordem de envio, estado por item (`estadoDoItem`), ações
"Tentar de novo", "Corrigir" (`CorrigirPendenciaDialog`), "Descartar" (com dependentes) e "Exportar
pendências" (JSON `pendencias-AAAA-MM-DD.json`). `ContadorPendencias` é a faixa fixa "N aguardando
envio · N com problema" no layout.

### p) Configurações — `src/features/settings/`

**Objetivo**: configurações da fazenda, perfil, estado offline e atualização.
**Rota**: `/configuracoes` (TODOS).

`SettingsPage` com `FarmSettingsForm` (`bag_weight_kg`, `vehicle_capacity_kg`; admin), `ProfileInfo`
(nome), `EstadoOfflineDoApp`, `AtualizacaoDoApp` (versão em uso + verificação manual) e seletor de
tema; hooks `useSettings`, `useBreeds`; serviços `settingsService`, `breedService`.

### q) Layout — `src/features/layout/`

**Objetivo**: casca da aplicação.
`AppLayout.tsx`: sidebar desktop colapsável, header mobile, faixa "MODO OFFLINE", `ContadorPendencias`,
`BottomNav`, `ErrorBoundary` e `React.Suspense`. O menu é **gerado de `PAPEIS_POR_ROTA`** e o item
"Aprovações" recebe badge com a contagem (Realtime via `TransferService.subscribeApprovals`).

### r) Componentes globais — `src/components/`

`BottomNav` (menu horizontal mobile com swipe/scroll, indicador de conexão, tema, sair), `MobileHome`
(grade de módulos no `/`), `Logo`, `ErrorBoundary`, `AvisoArmazenamento`, `AvisoServiceWorker`,
`AvisoDadosLocais`, `SeloIdadeDados`, `PWAUpdateToast`, `EstadoOfflineDoApp`, `AtualizacaoDoApp`,
`SemDadosDoCampo`, `OfflineFallback`, `CowIcon` e `pastures/PasturesSubNav`, além de `ui/` (shadcn).
