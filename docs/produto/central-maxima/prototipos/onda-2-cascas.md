# Onda 2 · Cascas, navegação e estados (30/11/2026)

> Diário da onda 2 dos protótipos da Central Máxima. Base: design system aprovado (D-850 a D-858) e regra de marca D-859.
> Arquivo do Paper: **Central máxima** (`https://app.paper.design/file/01M8P3HZYJBMDDT4JM5XRG7KFN`).
> **Página do Paper:** `02 · Cascas e navegação` (`p-2-0`).
> **Status:** dúvidas respondidas pelo dono em 30/11/2026 (D-860 a D-867, seção 34 do registro); ajustes aplicados no Paper. Nada de código, `DESIGN.md`, inventário ou registro de decisões foi alterado.

---

## 1. Pranchetas

| Prancheta (nome no Paper) | Código | Decisões | O que mostra |
|---|---|---|---|
| S-01 · Máxima · PC · menu aberto · consultor | S-01 | D-840, D-050, D-859 | Menu lateral aberto (logo original), grupos Rotina e Planejamento e apoio, contadores, pendências de envio, perfil; barra superior com busca (Ctrl K), Assistente, sino; conteúdo em esqueleto |
| S-01 · Máxima · PC · menu recolhido · gestor | S-01 | D-840, D-859 | Menu de 72 px (selo original), só ícones com contador, dica ao passar/focar ("Aprovações · 6 aguardando"), botão expandir |
| S-01 · Menus por papel | S-01 | Inventário 1.2, D-050, D-338, D-046 | Quatro colunas: consultor (base) · gestor (+ Gestão) · diretoria (+ seletor de região, Margem, Custo de IA) · diretoria técnica (+ Padrões Máxima com 13 subitens T-600 a T-613) |
| S-02 · Máxima · celular · Meu dia (barra inferior) | S-02 | D-840 | Cabeçalho com logo, busca, assistente e sino; faixa de pendências; barra inferior Meu dia · Carteira · Agenda · Alertas · Mais |
| S-02 · Máxima · celular · tela Mais (consultor) | S-02 | D-840, D-402 | Perfil; Trabalho (Ações, Previsão de núcleo, Despesas e km, Conhecimento, Fazendas no aparelho); Conta (Pendências de envio, Tema, Ajuda, Sair com aviso de não enviados) |
| D-841 · Página do cliente · PC · aba Visão (esqueleto) | T-200 (casca) | D-841, D-051, D-155, D-643 | Trilha, nome do cliente, **seletor de fazenda**, saúde (68 · Atenção), consultor resp./sec., previsão de 7 dias, atalhos (Baixar para offline, Nova ação, Nova visita), 9 abas, esqueleto dos 4 blocos do PBC |
| D-841 · Página do cliente · celular · aba Visão (esqueleto) | T-200 (casca) | D-841, D-843 | Mesmo cabeçalho em uma coluna; tempo e abas com rolagem horizontal; atalhos Visita / Ação / Offline |
| S-03 · Fazenda · dono/gerente · PC · home PBC (esqueleto) | S-03, T-400 | D-052, D-054, D-162, D-648 | Seletor de fazenda no menu; Início · PBC; grupo **Operação** (D-860), com Rebanho › Lotes · Confinamento · Compras e vendas (D-864); Acompanhamento (Entregas, Ações, Aprovações, Documentos, Histórico de distribuições); Administração (Equipe e permissões, Configurações da fazenda, Ajuda); "Abrir modo campo"; sem assistente de IA |
| S-03 · Fazenda · dono/gerente · celular · home PBC | S-03, T-400 | D-055 | Barra inferior Início · Aprovações · Ações · Campo · Mais; aviso de aprovações pendentes na home |
| S-04 · Campo · capataz · grade (T-500) + faixa (T-501) | T-500, T-501 | D-842, D-058, D-856, D-733 | Faixa "Tudo enviado"; tiles Distribuição, Rebanho, Pasto, Sanitário, Tratos, Ações, Sincronizar, **Como fazer** (fotos e vídeos, só online, D-862); botão "Lançar falando" |
| S-04 · Campo · vaqueiro · grade + faixa offline | T-500, T-501 | D-058, D-209 | Faixa "Sem sinal · 12 no aparelho"; tiles Rebanho, Pasto, Sanitário, Ações, Sincronizar, **Como fazer desativado** (tracejado, "precisa de sinal", D-862) |
| S-04 · Campo · suplementador · grade + faixa enviando | T-500, T-501 | D-058 | Faixa "Enviando 3 de 12…"; tiles Distribuição, Batida, Estoque, Ações, Sincronizar, Como fazer |
| Estados transversais · aplicados à página do cliente (PC) | — | Inventário seção 0, D-857, D-625, D-058 | Carregando (skeleton), vazio (com ação T-214), offline (neutro, o que funciona e o que não), erro (com saída e código), sem permissão (chegou por link) |
| T-009 · Estados de acesso (celular) | T-009 | D-845, D-314, D-053 | Sem fazenda · Sessão expirada (lançamentos guardados continuam) · Convite inválido/vencido · "Peça um convite" no lugar do `/signup` |
| D-861 · Página do cliente · Consolidado (só para olhar) | T-200 (casca) | D-861 | Seletor em "Consolidado · 3 fazendas", Nova visita e Nova ação desativadas, aviso "Escolha uma fazenda para lançar" com atalho "Escolher fazenda" |
| S-04 · Campo · menu ☰ aberto (capataz) | S-04, T-502, T-592 | D-862, D-856, D-057 | Gaveta: Pronto para o campo, Pendências, Trocar retiro, Tema (claro ao sol), Sair (avisa se há algo sem enviar) |
| T-111 · Busca global aberta (PC) | T-111 | D-658 | Modal com filtros por tipo e contagem, resultados agrupados (pastos, lotes, clientes), teclado, "só online" |
| D-841 · Seletor de fazenda aberto (Consolidado) | — | D-841 | Consolidado no topo (soma), fazendas com cabeças, selo "no aparelho" e semáforo; nota "só para olhar" (D-861) |
| T-110 · Painel do assistente de IA (moldura) | T-110 | D-648, D-652 | Gaveta de 460 px: contexto (cliente › fazenda), conversa em esqueleto, entrada, cota do mês, "só online" |
| T-112 · Central de notificações aberta | T-112 | D-195, D-206 | Popover com Não lidas/Todas; crítico, conflito, atenção, informativo, cada um com faixa de 3 px na cor do status |
| Componentes novos (onda 2) | — | D-859 | Item do menu lateral, barra inferior, seletor de fazenda, regras da barra superior, casca de acesso, cabeçalho do campo, nota de marca |

## 2. Paridade: item de menu atual → onde ficou

Fonte: `src/features/layout/components/AppLayout.tsx` (menu lateral), `src/components/BottomNav.tsx` (mesmos itens no celular), `src/App.tsx` (rotas) e `PAPEIS_POR_ROTA` em `src/features/auth/permissoes.ts`.

| Item atual (rota) | Quem vê hoje | Onde ficou nas cascas novas |
|---|---|---|
| Dashboard (`/`, `/dashboard`) | gestão; `/` aberto a todos | S-03 **Início · PBC** (T-400); para a Máxima, aba **Visão** da página do cliente (T-200). Quem não tem PBC (campo) cai na grade S-04 |
| Pastos & Mapa (`/pastos`, `/pastos/retiros`, `/pastos/cadastro`, `/pastos/importacao`) | operação | S-03 › Operação › **Pastagem** (T-230, T-231, T-283); retiros e cadastro em Cadastro (T-280); Máxima: abas **Pastagem** e **Cadastro**; campo: tile **Pasto** |
| `/pastagens-analytics` (sem item de menu hoje) | gestão | S-03 › Pastagem › Análise (T-236); Máxima: aba Pastagem |
| Rebanho (`/rebanho`) | operação | S-03 › Operação › **Rebanho** (T-210 a T-216); Máxima: aba **Rebanho**; campo: tile **Rebanho** (T-540) |
| Modo Campo (`/campo`) | campo | S-04 tile **Distribuição** (T-510, T-511, rota do dia T-512, retroativo T-513); S-03 "Abrir modo campo" (PC) e **Campo** na barra inferior (celular) |
| `/pronto-para-o-campo` (sem item de menu hoje) | todos | S-04 menu ☰ › **Pronto para o campo** (T-502); Máxima: "Baixar para offline" no cabeçalho do cliente e "Fazendas no aparelho" em Mais |
| Histórico (`/historico`) | gestão | S-03 › **Histórico de distribuições** (T-411); Máxima: aba Rotina (T-265) |
| Confinamento (`/confinamento`) | só admin | S-03 › Operação › Rebanho › Confinamento (T-224); Máxima: abas Rebanho/Nutrição (D-864) |
| Reposição (`/reposicao`) | só admin | S-03 › Operação › Rebanho › Compras e vendas (T-216); Máxima: aba Rebanho |
| Plano tático (`/plano-tatico`) | gestão (capataz só consulta) | S-03 › Operação › **Plano tático** (T-240); Máxima: aba **Planos** |
| Transferir (`/transferencia`) | operação | Campo: tile **Rebanho** › Transferência (T-543); S-03 › Rebanho › ação "Transferir" |
| Transferências (`/transferencias`) | gestão | S-03 › Rebanho › Históricos (T-215); Máxima: aba Rebanho |
| Aprovações (`/aprovacoes`, com contador) | gestão | S-03 › **Aprovações** com contador (T-403) no PC e na barra inferior do celular |
| Suplementos (`/suplementos`, `/fabricacao`, `/estoque`) | suplementos | S-03 › Operação › **Nutrição e suplementos** (T-222) e **Estoque e compras** (T-250, T-405); campo: tiles **Batida** e **Estoque**; batidas em conflito em Revisões (T-263/T-404) |
| Equipe (`/usuarios`, retiros do capataz) | só admin | S-03 › **Equipe e permissões** (T-406) |
| Configurações (`/configuracoes`: perfil, tema, peso do saco, capacidade do veículo) | todos | Perfil e tema: menu do perfil (PC) e Mais › Tema (celular) (T-007); dados da fazenda: S-03 › **Configurações da fazenda** (T-284) |
| `/pendencias` + `ContadorPendencias` | todos | Faixa "N aguardando envio · Ver" no rodapé do menu lateral e no topo do celular; Mais › Pendências de envio; campo: faixa T-501 e tile Sincronizar (T-592) |
| Modo escuro (switch no rodapé do menu) | todos | Menu do perfil (PC) e Mais › Tema (celular), com "Seguir o aparelho" (D-402); campo padrão claro (D-856) |
| Sair (com aviso de não enviados, `useSair`) | todos | Menu do perfil (PC) e Mais › **Sair** "avisa se há não enviados" (celular); campo: menu ☰ › Sair |
| Faixa "MODO OFFLINE" (vermelha) | todos | Faixa **offline neutra** (estado 3) e faixa T-501 no campo (D-857) |
| `SemFazenda`, sessão expirada, `/convite/:token`, `/signup` | — | **T-009** (4 telas) |
| `/dev/components` | dev | Não é tela de produto (design system no Paper) |

## 3. Componentes novos

| Componente | Onde está | Regra |
|---|---|---|
| Item do menu lateral (ativo / padrão / contador) e menu recolhido com dica | S-01, Componentes novos | 40 px; ativo = fundo `card` + traço 3 px `primary` + 600; contador vermelho/âmbar/azul; recolhido 72 px |
| Barra inferior | S-02, S-03 celular | 64 px, 5 alvos; ativo = traço superior 3 px; ponto âmbar em "Mais" |
| Seletor de fazenda (com Consolidado) | Página do cliente, S-03 | Gatilho 40/48 px; lista com Consolidado, cabeças e selos |
| Faixa de previsão do tempo | Página do cliente | 7 dias, °C + mm em `status-info`; link 15 dias |
| Barra superior (busca, assistente, sino) + modal de busca, gaveta de IA, popover de notificações | S-01, overlays | Sombra "sobreposto" no modal/gaveta, "flutuante" no popover |
| Casca de acesso (T-009) | T-009 | Logo original, rótulo, título Newsreader, texto 16 px, 2 botões 48 px |
| Cabeçalho do campo + tile "Sincronizar" | S-04 | Selo 40 px, fazenda · retiro, pessoa · papel 16 px; tile igual ao T-500 |
| Botão "Lançar falando" na grade | S-04 | Reusa o botão de voz dourado da onda 1 (T-590) |

**Marca (D-859):** logo horizontal original (`src/assets/logo.svg`, inline, cores por token) no menu aberto, cabeçalho do celular e T-009; selo original (`public/SUBLOGO PNG 2.png`) no menu recolhido e no cabeçalho do campo. O símbolo M (`logo-m.png`) foi testado no cabeçalho do campo, mas o "M" creme some no fundo claro; ficou o selo.

## 4. Conflitos

1. **Menu S-03 do inventário não cobria a paridade.** Resolvido por **D-860**: grupo **Operação** (Rebanho, Pastagem, Nutrição e suplementos, Plano Tático, Estoque e compras).
2. **Selo no Paper:** o MCP do Paper não carregou o PNG pelo caminho local; o selo foi embutido como cópia reduzida (88 px, 32 cores), sem recolorir nem distorcer. Na implementação, usar o arquivo original.
3. **Faixa offline vermelha do `AppLayout`** contraria D-857 (offline é neutro). Nas cascas novas ficou neutra.
4. **"Carregando módulo…" e `ErrorBoundary` genérico** do `AppLayout` foram trocados por skeleton e erro dentro da aba (a casca não some).
5. ~~Rótulo "Fazenda" no grupo de menu~~: resolvido, o grupo chama "Operação" (D-860).
6. O `finish_working_on_nodes` foi chamado sem lista no fim da sessão; se outra onda estava com indicador de trabalho no Paper, ele pode ter sido liberado.

## 5. Dúvidas para o dono (respondidas em 30/11/2026, seção 34)

| # | Dúvida | Resposta | Aplicado no Paper |
|---|---|---|---|
| 1 | Grupo extra no menu do dono/gerente e nome | **D-860**: grupo "Operação" | S-03 PC: rótulo "Operação", sem "⚠" |
| 2 | Confinamento e Compras e vendas | **D-864**: dentro de Rebanho (fazenda) e nas abas Rebanho/Nutrição (Máxima) | S-03 PC: subitens "Lotes · Confinamento · Compras e vendas" |
| 3 | Busca para dono/gerente | **D-863**: sim, restrita à fazenda dele | S-03 PC: "Buscar na Fazenda Boa Vista: lote, pasto, entrega…" |
| 4 | Barra inferior do dono no celular | **D-865**: Início · Aprovações · Ações · Campo · Mais; gerente sem aprovar vê "Entregas" | S-03 celular (já estava assim) |
| 5 | Assistente de IA no celular | **D-866**: ícone no cabeçalho, ao lado da busca | S-02 (já estava assim) |
| 6 | Consolidado só lê | **D-861**: só para olhar | Nova prancheta "Consolidado (só para olhar)" e nota no seletor aberto |
| 7 | POP na grade do campo | **D-862**: botão "Como fazer" na grade (só online), além do atalho no formulário | Tile "Como fazer" nos 3 perfis; desativado no vaqueiro offline; menu ☰ do campo completo |
| 8 | "Todas as regiões" da diretoria | **D-867**: seletor no topo do menu, filtra tudo | S-01 · Menus por papel (já estava assim) |

## 5b. Comentário do dono no Paper (01/12/2026)

| Comentário do dono | Página / prancheta | O que foi feito |
|---|---|---|
| "Aqui deve ser só o M mesmo." (sobre o selo circular no menu recolhido) | 02 · S-01 · Máxima · PC · menu recolhido · gestor | O selo circular (SUBLOGO PNG 2) saiu do topo do menu recolhido; no lugar entrou o **símbolo "M" original** (`src/assets/logo-m.png`, recortado) sobre quadrado `--foreground`, 44 px. Segue a regra de marca (símbolo M creme só sobre fundo escuro, D-859) |

## 6. O que ficou de fora

- Conteúdo das telas (T-100, T-200 etc.): fica com as ondas 3 a 8; aqui só esqueleto.
- Tema escuro das cascas: não desenhado nesta onda (tokens já existem; campo é claro por padrão, D-856).
- Tablet (640–1024 px): segue a regra do `DESIGN.md` (menu recolhido); não desenhado.
