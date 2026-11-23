# Auditoria de UX · Central Máxima (#120) · Descoberta

> Autor: Designer · Data: 23/11/2026 · Etapa: 1 Descoberta · Issue: #120
> Escopo: `sal-projeto-v1` (commit `e2dcaa3`), `painel-maxima-atualizado-kpis` (commit `7310846`) e o arquivo do Paper "Máxima — Design System & Telas (redesign)" (somente leitura).
> Nada foi desenhado e nenhum código foi alterado.

## 1. Resumo (o que o Tech Lead precisa saber)

1. **Os dois apps têm usuários e linguagem visuais diferentes.** O Sal é um app de campo (PWA, offline, papéis, tokens Máxima). O Painel é um painel de consultoria (metas, plano de ação, lançamentos mensais) feito em Tailwind genérico, sem offline e sem tokens Máxima.
2. **O Sal é a base certa para a Central** (estrutura offline, estados, acessibilidade e tokens já existem). O Painel traz o que o Sal não tem: **troca entre várias fazendas, metas x real, plano de ação, escala de fechamento**.
3. **O arquivo do Paper (TERRA) cobre só o domínio do Sal.** Os tokens batem 1:1 com `src/index.css` nas cores claras e escuras. Nenhuma das telas do Painel e nenhuma tela de consultor existe lá ainda.
4. **Problemas mais graves:** menu mobile do Sal com 13 módulos numa barra rolável; contraste abaixo de AA em cores de aviso (Sal) e no botão principal (Painel); Painel com tela em branco em URL inválida, "Esqueci a senha" morto, erro de rede disfarçado de "lista vazia" e nenhum suporte offline.
5. **Colisão de termo:** "entrega" no código do Sal é a distribuição de suplemento no cocho (`features/reports/utils/sacos.ts:13`). "Entregas da consultoria" (pedido #120) é outra coisa. Precisa de definição no glossário antes da spec.

## 2. Método e limites

| O que fiz | Como |
|---|---|
| Leitura do código dos dois apps | clone local, leitura de rotas, layout, login, formulários, componentes base e `DESIGN.md` |
| Medições objetivas | contagem por busca no código (texto pequeno, `confirm()`, cores fixas, `aria-*`) e cálculo de contraste WCAG |
| Execução real | os dois apps rodaram localmente **só até a tela de login** (variáveis fictícias, sem tocar em produção); medi o botão e a rota inválida do Painel no navegador |
| Paper | leitura de tokens, lista de telas e capturas de 5 artboards (fluxos, navegação mobile, estados, início do vaqueiro, início do capataz) |

**Limites (não verificado):**
- **Telas logadas não foram vistas em execução.** Não tenho credenciais e não usei os bancos de produção. Os problemas dessas telas vêm da **leitura do código** e estão marcados "código". Prints de telas logadas: precisam de um login de teste (ver Perguntas).
- Não testei em aparelho real, com leitor de tela ou com sinal ruim.
- Do Paper vi 5 artboards em imagem; o restante (≈100) conferi só por nome.
- Os links de produção dos dois apps não estão no repo; não os abri.

Escala de gravidade: **Crítico** (impede a tarefa ou perde dado) · **Alto** (a maioria dos usuários esbarra) · **Médio** (atrapalha, tem contorno) · **Baixo** (polimento). Heurísticas de Nielsen: H1 estado do sistema · H2 linguagem do usuário · H3 controle e liberdade · H4 consistência · H5 prevenção de erros · H6 reconhecer em vez de lembrar · H7 flexibilidade · H8 minimalismo · H9 recuperar de erros · H10 ajuda.

## 3. Inventário de telas e fluxos

### 3.1 Sal (`src/App.tsx:103-160`)

| Grupo | Rotas | Quem acessa (`features/auth/permissoes.ts`) |
|---|---|---|
| Acesso | `/login`, `/signup`, `/convite/:token`, "Criar fazenda / Tenho um convite", "Sessão expirada" | todos |
| Início | `/` (celular: grade de módulos `MobileHome`; computador: `Dashboard`), `/dashboard`, `/pastagens-analytics` | todos / gestão |
| Pastos | `/pastos`, `/pastos/retiros`, `/pastos/cadastro`, `/pastos/importacao` (KML) | admin, controlador, capataz, vaqueiro |
| Rebanho | `/rebanho` (lotes, nascimentos, mortes) | idem |
| Campo | `/campo`, `/pronto-para-o-campo`, `/pendencias` (fila de envio) | `/campo`: + suplementador; as outras: todos |
| Movimentação | `/transferencia`, `/transferencias`, `/aprovacoes` | operação / gestão |
| Gestão | `/historico` (relatórios), `/confinamento`, `/reposicao`, `/suplementos` (+ `/fabricacao`, `/estoque`), `/usuarios`, `/configuracoes` | gestão / admin / todos |

Papéis no código: admin, controller, foreman (capataz), cowboy (vaqueiro), supplementer, viewer. **Não existe papel "consultor".** Cada perfil é preso a uma fazenda (`profile.farm_id`, `App.tsx:100`).

### 3.2 Painel (`src/App.tsx:34-44`)

| Rota | Tela | Função |
|---|---|---|
| `/login` | Login | e-mail e senha |
| `/` | Dashboard | 3 abas: Pasto, Confinamento, Reposição + comparação de áreas |
| `/lancamentos` | Lançamentos | lista e edição dos lançamentos mensais (pasto, confinamento, reposição) |
| `/mapeamento` | Mapeamento | envio de KML/KMZ, mapa, lançamento por pasto |
| `/metas` | Metas | comparativo meta x real; metas anuais |
| `/escala-fechamento` | "Escala Plano Tático" | tabela de estratégia de fechamento por mês |
| `/plano-de-acao` | Plano de ação | tarefas por status (pendente, em andamento, concluído) |
| (sem rota) | `Financeiro.tsx`, `Upload.tsx`, `DataEntry.tsx`, `NotFound.tsx` | 503 linhas fora do menu e do roteador |

Única função de "vários clientes": `FarmSelector` lista as fazendas do usuário (`components/FarmSelector.tsx`). O Painel não tem papéis.

### 3.3 O que se sobrepõe e o que é exclusivo

| Tema | Sal | Painel | Leitura |
|---|---|---|---|
| Dashboards de pasto / confinamento / reposição | `/dashboard`, `/confinamento`, `/reposicao` | abas de `/` | **Sobrepõe no nome.** Se os dados são os mesmos, é tarefa do Arquiteto confirmar nas tabelas (`pasture_data`, `confinement_data`, `replacement_data` no Painel). |
| Mapa e importação KML | `/pastos`, `/pastos/importacao` | `/mapeamento` | **Sobrepõe.** Um só fluxo na Central. |
| Lançamento de confinamento e reposição | formulários dentro de `/confinamento` e `/reposicao` | `/lancamentos` | **Sobrepõe.** |
| Login, convite, usuários | completo (convite, papéis) | só login | Sal vence. |
| Troca de fazenda | não tem | `FarmSelector` | **Só no Painel. Obrigatório para o consultor.** |
| Metas x real, plano de ação, escala de fechamento | não tem | tem | **Só no Painel.** |
| Campo, offline, fila de envio, rebanho, transferências, aprovações, suplementos, equipe | tem | não tem | **Só no Sal.** |
| Financeiro, importação de planilha, lançamentos antigos | não tem | arquivos sem rota | Perguntar ao dono se migram. |

## 4. Problemas por gravidade

Caminho = onde o usuário vê. "Código" = achado só por leitura; "executado" = visto rodando.

### 4.1 Sal

| ID | Grav. | Heur. | Problema | Evidência | Caminho |
|---|---|---|---|---|---|
| S1 | **Alto** | H6, H7, H4 | Menu do celular com **13 módulos + Tema + Sair numa barra rolável**. Módulos ficam fora da tela. Rótulos abreviados ("Transf.", "Hist.", "Confin.", "Repos.", "Transf. Hist.", "Config.") diferem dos da lateral ("Transferir", "Histórico"…). | `components/BottomNav.tsx:97-112`; `features/layout/components/AppLayout.tsx:55-69` | qualquer tela logada, < 768 px (código) |
| S2 | **Alto** | H4 (acessibilidade) | **Texto de aviso com contraste 2,62:1** (AA pede 4,5:1): `text-accent` (#C4943A) sobre fundo claro, 25 pontos; inclui a tela de campo e fonte de 10 px. Botão `bg-accent` com texto branco: 2,75:1. | `features/field/components/FieldModePage.tsx:185`; `LotSelector.tsx:28`; `features/replacement/components/ReplacementPage.tsx:103,109`; `TransferSummary.tsx:103` | `/campo`, `/reposicao`, `/transferencia` (código + cálculo) |
| S3 | **Alto** | H7 (toque) | **Componentes base abaixo de 44 px**: botão padrão 36 px, `sm` 32 px, `xs` 24 px, ícone 24–36 px; campo de texto 36 px. O `DESIGN.md` exige 44 px (toque) e 48 px (botão). As telas de campo já usam `h-14`/`min-h-11` (bom); o problema está nas telas de gestão. | `components/ui/button.tsx:24-31`; `components/ui/input.tsx:11`; `DESIGN.md:48-49`; bom exemplo: `FulfillmentForm.tsx:51,109,337` | telas de gestão no celular (código) |
| S4 | **Médio** | H5, H3 | **Sair pede duas confirmações:** `confirm()` do navegador e depois o diálogo próprio (`useSair`). | `components/BottomNav.tsx:74-79` + `AppLayout.tsx` (`handleLogout` → `pedirSaida`) | menu inferior → Sair (código) |
| S5 | **Médio** | H5, H4 | **8 exclusões e reversões usam `confirm()` do navegador** (aparência diferente em cada celular, sem foco na ação). O Paper já tem telas próprias de confirmação. | `ReplacementDashboard.tsx:68`; `EstoquePage.tsx:219,450`; `SupplementsPage.tsx:232`; `DeathHistoryTab.tsx:143`; `BirthHistoryTab.tsx:238`; `ConfinementDashboard.tsx:97`; `BottomNav.tsx:75` | reposição, estoque, suplementos, mortes, nascimentos, confinamento |
| S6 | **Médio** | H2, H4 | **Papel mostrado de três jeitos:** cru em inglês na lateral ("admin", "foreman", em maiúsculas), "Capataz Geral" no selo e "Capataz" no perfil. | `AppLayout.tsx:165`; `features/users/components/RoleBadge.tsx:8`; `features/settings/components/ProfileInfo.tsx:20` | lateral, `/usuarios`, `/configuracoes` (código) |
| S7 | **Médio** | H9, H10 | **Login mostra a mensagem bruta do servidor** (`err.message`) e **não tem "Esqueci a senha"** (não há recuperação de senha no código). A mensagem do Supabase costuma vir em inglês (não testei login). | `features/auth/components/LoginForm.tsx:24`; `features/auth/services/authService.ts:53` | `/login` (executado: não há o link) |
| S8 | **Médio** | H4 (texto pequeno) | **25 usos de texto de 9 a 11 px**: rótulos e selo do menu, tabelas de confinamento e reposição (11 px e cabeçalho 9 px). Difícil de ler no sol. (O Paper também usa 11 px no rótulo da barra de abas.) | `BottomNav.tsx:150,154`; `ConfinementDashboard.tsx:279-280`; `ReplacementDashboard.tsx:163-164` | `/confinamento`, `/reposicao` (código) |
| S9 | **Médio** | H1 | **Carregando sem forma:** a troca de módulo mostra só o texto "Carregando módulo…"; o `DESIGN.md` §13 e o Paper pedem skeleton. | `AppLayout.tsx:188`; `App.tsx` ("Carregando Máxima…") | qualquer troca de rota (código) |
| S10 | **Médio** | H4 | **O `DESIGN.md` (fonte de verdade) se contradiz:** anel de foco `#4d65ff` (linha 50) x verde (linhas 24 e `index.css:102`); fonte "Altriviera" (linhas 57+) x Inter/Newsreader (`index.css:49-50`); raio 0 (`CLAUDE.MD`) x escala 2–24 px (`index.css:38-47`) e 43 usos de `rounded-*` com raio fora de `ui/` (alguns são o selo de 3 px, permitido). | arquivos citados | sistema inteiro |
| S11 | **Baixo** | H4 (leitor de tela) | Botões só com ícone usam `title` e não `aria-label` na lateral (recolher, expandir, tema, sair). O menu inferior tem `aria-label` (bom). | `AppLayout.tsx:97,106` e botões recolhidos | lateral, computador (código) |
| S12 | **Baixo (suspeita)** | H7 | O menu inferior reimplementa a rolagem por toque na mão (`scrollLeft`), o que costuma travar a rolagem nativa. **Não testei em aparelho.** | `BottomNav.tsx:86-95,132` | menu inferior |

### 4.2 Painel

| ID | Grav. | Heur. | Problema | Evidência | Caminho |
|---|---|---|---|---|---|
| P1 | **Crítico** | H9, H1 | **Sem rede ou erro, a lista aparece vazia.** O código só usa `data` e ignora `error`; o usuário lê "Nenhum lançamento encontrado" quando na verdade a busca falhou. | `pages/Lancamentos.tsx:41-43` (resposta de erro descartada); `ReplacementDashboard.tsx:51-52` (só `console.error`) | `/lancamentos`, aba Reposição do `/` (código) |
| P2 | **Alto** | H9 | **Tela em branco:** enquanto a sessão carrega (`return null`) e em qualquer URL que não existe (não há rota `*`; `NotFound.tsx` não está ligado). | `App.tsx:31` e `App.tsx:34-44`; **executado:** `/rota-que-nao-existe` não renderiza texto nenhum | todas |
| P3 | **Alto** | H4 (acessibilidade) | **Botão principal com contraste 2,62:1** (branco `#F8FAFC` sobre verde `#76AB3D`, medido no navegador) e link "Esqueci a senha" 2,74:1, em 12 px. O verde vem da paleta `green` redefinida no Tailwind e está em 725 classes. | `tailwind.config.ts:27`; `pages/Login.tsx:62` (executado) | login e app inteiro |
| P4 | **Alto** | H3, H10 | **"Esqueci a senha" é um link morto** (`href="#"`, verificado no navegador). Quem esquece a senha fica preso. | `pages/Login.tsx:62` | `/login` (executado) |
| P5 | **Alto** | H5 | **Exclusões destrutivas com `confirm()` do navegador**, inclusive excluir fazenda, com texto confuso ("os dados permanecerão no banco, mas não estarão acessíveis por aqui") e sem desfazer. | `components/AccountSettingsDialog.tsx:126`; `pages/Lancamentos.tsx:52` | configurações da conta; `/lancamentos` (código) |
| P6 | **Alto** | H7 | **Celular mal atendido:** cabeçalho fixo de 96 px (`h-24`) com fazenda, período e filtros numa faixa que rola de lado e **esconde a barra**; páginas com `p-8` fixo; no `/lancamentos` título e botão "Novo Lançamento Pasto" ficam na mesma linha sem quebrar. Telas de tabela largas. | `components/Header.tsx:56,74`; `pages/Lancamentos.tsx:101-102` | todas as telas, < 768 px (código) |
| P7 | **Alto** | H1 | **Não funciona sem sinal:** nenhum service worker, manifest nem fila de envio (`public/` só tem ícones; `vite.config.ts` e `index.html` sem PWA). Para o consultor no campo, é bloqueante. | `public/`, `vite.config.ts`, `index.html` | tudo |
| P8 | **Médio** | H6, H4 | **Seletor de fazenda "travado":** é preciso clicar em "Mudar", escolher e o botão vira "Confirmar" sem confirmar nada (a escolha já vale e ele trava de novo). Um clique a mais e rótulo enganoso, na ação mais frequente do consultor. | `components/FarmSelector.tsx:21,88` | cabeçalho de todas as telas (código) |
| P9 | **Médio** | H4, H2 | **Nomes inconsistentes:** menu "Escala Plano Tático", rota `/escala-fechamento`, componente `ClosingScale*`. O grupo "Lançamentos" contém "Mapeamento" (que não é lançamento) e o item pai não é clicável. As abas do dashboard têm rótulo diferente no celular e no computador. | `components/Sidebar.tsx:36-49`; `pages/Index.tsx:57-77` | menu lateral (código) |
| P10 | **Médio** | H7 (acessibilidade) | **Botões só de ícone sem nome:** menu (`Header.tsx:61`), avatar (`Header.tsx:99`), recolher menu (`Sidebar.tsx:61`). O app todo tem 23 atributos `aria-*` (o Sal tem 155). | arquivos citados | cabeçalho e lateral |
| P11 | **Médio** | H4 | **Fora do sistema Máxima:** 725 classes de paleta Tailwind, 196 raios arredondados, 18 cores em `style`, fonte do sistema (medido: `ui-sans-serif`; Inter e Newsreader não carregam). | busca no código; `tailwind.config.ts` | app inteiro |
| P12 | **Médio** | H1 | **Só spinner, sem estado de erro e sem skeleton** (skeleton em 2 arquivos); sem estado offline. | `PastureDashboard.tsx:200`; `FarmSelector.tsx:58`; `GoalForm.tsx:100` | dashboards e formulários |
| P13 | **Médio** | H8 | **3 telas prontas fora do menu e do roteador** (`Financeiro`, `Upload`, `DataEntry`, 503 linhas): ou funcionalidade perdida ou lixo. | `pages/Financeiro.tsx`, `Upload.tsx`, `DataEntry.tsx`; `App.tsx` | — |
| P14 | **Baixo** | H9 | Login mostra "Acesso negado: " + mensagem bruta do servidor e um aviso de sucesso desnecessário; a checagem de sessão está duplicada. | `Login.tsx:29`; `Index.tsx:25-31` | `/login`, `/` |

### 4.3 Encaminhar (fora da minha função)

- `src/integrations/supabase/client.ts:4-10` do Painel fixa a URL e a chave pública do Supabase no código. Para o Arquiteto avaliar na migração.
- Não está confirmado a qual projeto Supabase cada app pertence (já registrado pelo Dr. Eggbot).

### 4.4 O que está bom e deve ser mantido (Sal)

- **Fila de envio e pendências** com área viva para leitor de tela, alvo de 44 px e aviso de excesso (`features/pendencias/components/ContadorPendencias.tsx`).
- **Estado "sem dados do campo"** com saída clara (`components/SemDadosDoCampo.tsx`), **sessão expirada**, **estado do modo offline** (`EstadoOfflineDoApp.tsx`).
- **Telas de campo com botões grandes** (`h-14`) e formulários com rótulo e ícone; login com `h-11`/`h-12`.
- **Zero cores fixas** no código (só tokens), `h-dvh` e área segura do iPhone no layout (`AppLayout.tsx:~100`, `pb-[calc(5.25rem+env(safe-area-inset-bottom))]`).
- Testes de acessibilidade e regressão visual já existem (`src/__tests__/accessibility.test.tsx`, `visualRegression.test.ts`).

## 5. Design system atual: o que tem e o que falta para celular e offline

**Existe (Sal):** 31 componentes em `src/components/ui/` (shadcn: botão, campo, seleção, diálogo, gaveta, folha lateral, abas, tabela, skeleton, toast…), tokens semânticos claro/escuro em `src/index.css`, `DESIGN.md` (971 linhas), selos e estados próprios (offline, pendências, sem dados).

**Falta no sistema (e aparece nas telas do Paper):**

| Falta | Onde aparece no Paper | Hoje no Sal |
|---|---|---|
| Barra de abas inferior com 5 itens + "Mais" | DS 09; M-Campo 03; M-Gestão 01 | `BottomNav` próprio com 13 itens (S1) |
| Título grande que encolhe, cabeçalho compacto com voltar | DS 09 | não existe |
| Banner de conexão (online / enviando / falhou) | DS 09 | aviso vermelho fixo + `ContadorPendencias` (partes soltas) |
| Estado vazio e estado de erro **genéricos** (ícone, título, ação, código) | DS 11 | só `SemDadosDoCampo` |
| Skeleton aplicado nas listas | DS 11; M-Campo 20 | texto "Carregando…" |
| Linha com ação por deslize | DS 09 | não existe |
| Progresso de rota / passo 1 de 3 | M-Campo 06, 16 | `RouteProgress` e transferência próprios |
| Folha inferior de confirmação / motivo | M-Campo 13b; M-Gestão 10 | `confirm()` do navegador (S5) |
| Tokens de espaço, tamanho de texto, tracking, opacidade, breakpoints, estados `warning/info/*-soft` | página 01 | **não existem** em `index.css` |

**Falta para a Central (nem Sal nem Paper têm):** seletor de cliente/fazenda para consultor, painel de metas x real e plano de ação em celular, fila de envio para o que o consultor registra, tela de "entrega da consultoria" (conceito ainda indefinido).

## 6. Arquivo do Paper (TERRA, 17/11/2026), somente leitura

Arquivo: https://app.paper.design/file/01M7NQWG83GJAJ0S71Y3FACWA4 · 105 artboards: capa e fluxos (2), design system (12), mobile campo (21), mobile gestão (23), web admin (13), web pastos/rebanho/transferências (18), web suplementos/confinamento/reposição (16).

### 6.1 Serve para a Central

| Item | Por quê |
|---|---|
| **Cores claras e escuras idênticas às do código** (`#FAFAF5`, `#2B1F14`, `#4A7C3F`, `#D4CEC2`, `#1A1814`, `#5C9A4A`, …) | adoção sem retrabalho de cor |
| Fontes Newsreader (títulos) e Inter (texto) | já carregadas em `index.html:33` |
| **Estados completos** (skeleton, vazio, erro com saída, offline "tratado como normal") e **fila de envio** (M-Campo 12, 13, 13b) | exatamente o que o consultor sem sinal precisa |
| **Navegação mobile de 5 abas** com banner de conexão sempre visível | resolve S1 |
| Fluxos de campo, transferência com aprovação, suplementos e estoque | cobrem o Sal por completo |
| Correção de contraste dos avisos (`warning #8A6420` sobre `warning-soft`: 4,64:1) | resolve S2 |
| Variações escuras em telas-chave (Campo 18, Gestão 17, Admin 11, Rebanho 18, Nutri 14) | modo escuro já pensado |

### 6.2 Diverge do código atual do Sal

| Tema | Paper | `sal-projeto-v1` |
|---|---|---|
| Navegação mobile | 5 abas (Início, Campo, Rebanho, Fila, Perfil) | 13 itens rolando (`BottomNav.tsx:97`) |
| Tipo de app | "app nativo, não site encolhido" (DS 09: gesto de deslizar, folhas, status bar) | **PWA no navegador** (`src/sw.ts`, `public/pwa-*.png`) |
| Tokens extras | `warning`, `info`, `*-soft`, `inverse`, `primary-hover`, espaço, tamanho de texto, tracking, leading, opacidade, breakpoints | ausentes em `index.css` |
| Tokens que só o código tem | — | `signal`, `accent`, `popover`, `sidebar-*` e aliases antigos (`--primary-neon`, `--support-green`, `--glass-border`, `--bg-beige-light`: `index.css:74-80`) |
| Raio | 0 px, selo 3 px, círculo | escala 2–24 px definida (`index.css:38-47`), componentes forçam `rounded-none` |
| Fonte mono | JetBrains Mono | `ui-monospace` (JetBrains Mono não é carregada, `index.html:33`) |
| Telas sem equivalente no Paper (pelo nome dos artboards) | — | Pronto para o campo, Sessão expirada, Lançamento retroativo |
| Tablet | só 390 px e 1440 px (existe o token `breakpoint-tablet` 768 px, sem tela) | troca de layout em 768 px (`Dashboard.tsx`, `md:`) |
| Papéis | vaqueiro, suplementador, capataz, administrador/controlador (pelos nomes dos artboards) | + visualizador |
| Domínio do Painel e papel de consultor | **não existe** | não existe |

**Conclusão para o design:** o Paper TERRA é a base visual e de estados da Central. Ele precisa de uma segunda rodada (depois da spec aprovada) para: consultor e vários clientes, o domínio do Painel, tablet e as telas sem equivalente. Nada disso foi alterado nesta etapa.

## 7. Perguntas para a spec (máx. 3)

1. **Consultor:** é um papel novo com acesso a várias fazendas de clientes? Hoje o Sal prende cada perfil a uma fazenda; só o Painel troca de fazenda.
2. **"Entregas da consultoria":** o que é uma entrega (relatório, laudo, plano, meta, planilha)? Nenhum dos apps tem esse conceito, e no Sal "entrega" já significa distribuição de suplemento. Sugiro o Guardião fixar os dois termos no glossário.
3. **Celular:** a Central continua **PWA no navegador** (como o Sal) ou vira app nativo (como o Paper descreve)? Muda gestos, barra de abas e o offline.

Risco a registrar: `Financeiro`, `Upload` e `DataEntry` do Painel estão sem rota; confirmar com o dono se entram na migração.

## 8. Evidências (prints)

- `img/sal-login-375.png` · login do Sal em 375 px (executado)
- `img/painel-login-375.png` · login do Painel em 375 px (executado; note o verde, a fonte e o link "Esqueci a senha")
- `img/paper-fluxos.jpg`, `img/paper-nav-mobile.jpg`, `img/paper-estados.jpg` · capturas do Paper (somente leitura)
- Prints de telas logadas: **não feitos** (sem credenciais de teste).
