# Frente Cliente / Planos · estado da entrega

> Branch: `feat/frente-cliente-planos`
> Dono da área: página do cliente e planos (visão, pastagem, planos, estoque, aprovação do documento e ações do cliente).

## O que ficou real

- PBC (T-200) e linha do tempo (T-201) leem `fazenda`, `pasto`, `pasto_parametro`, `lote`, `lote_composicao`, `evento`, `entrega`, `visita`, `acao_do_plano`, `alerta_da_fazenda` e `pan_*`.
  - Sem pesagem, sem histórico de chuva ou sem plano, o bloco escreve **sem base** / **sem pesagem** (D-043).
  - O detalhamento de lotação usa a área efetiva e a UA de cada lote.
- Áreas integradas e chuva (T-235) leem `pluviometro`, eventos `chuva` e `area_integrada` (migration `20261204030000`).
- Análise de pastagens (T-236) monta os cartões a partir dos pastos, parâmetros e última avaliação de pasto.
- Plano tático (T-240) lê a versão publicada do documento `plano_tatico` e grava rascunho/publicação pela Edge Function `salvar-documento-do-cliente`.
- Metas (T-242) lê a versão publicada do padrão `metas` e o documento da fazenda; grava a publicação pela mesma função.
- Projeção de insumos (T-251) usa o PAN publicado, o rebanho planejado, o saldo e o custo do suplemento.
- Tabela de preços (T-252) lê o documento `tabela_precos` (migration `20261204030200`) e, quando não existe, o histórico de compras; o novo preço grava na mesma função.
- Ações do cliente (T-261) concluem e criam pela Edge Function `registrar-acao`.
- Aprovação do consultor marcado (T-292) usa `aprovacao_do_documento` (migration `20261204030100`) e a Edge Function `aprovar-documento`; registra quem decidiu e quando.
- Mapa (T-230) usa Leaflet 1.9.4 (BSD-2-Clause) com tiles do OpenStreetMap, sem chave; a atribuição "© OpenStreetMap contributors" fica visível. O adaptador fica em `plataforma/mapa/`, a URL dos tiles em um lugar só e a CSP do `apps/central/vercel.json` libera `tile.openstreetmap.org`.

## Tabela tela × estado

| Tela | Estado | Observação |
|---|---|---|
| T-200 PBC | real | blocos sem base aparecem como sem base |
| T-201 Linha do tempo | real | eventos, entregas, visitas, ações e alertas |
| T-230 Mapa | real (mapa base OSM; sem geometria) | mostra o mapa-base e "Sem área desenhada: os pastos ainda não têm geometria. O import de KML é a T-283"; cadastro de pastos real |
| T-235 Áreas integradas e chuva | real (leitura) | `area_integrada` e eventos `chuva`; sem botão de criação enquanto não houver gravação |
| T-236 Análise de pastagens | real | pastos e avaliação de pasto |
| T-240 Plano tático | real (leitura e gravação) | documento versionado |
| T-242 Metas | real (leitura e gravação) | padrão publicado + documento da fazenda |
| T-251 Projeção de insumos | real | PAN publicado × saldo |
| T-252 Tabela de preços | real (leitura e gravação) | R$ só para quem vê (D-054) |
| T-261 Ações do cliente | real (leitura e gravação) | `registrar-acao` |
| T-290 a T-294 barra do documento | real no PAN, lotação, planejamento, tratos e calendário; T-292 grava aprovação |  |
| T-220 PAN | real (revalidar) | leitura, edição, rascunho, publicação e entrega |
| T-232 Carga suporte | real (revalidar) |  |
| T-233 Tratos culturais | real (revalidar) |  |
| T-234 Planejamento forrageiro | real (revalidar) |  |
| T-241 Calendário sanitário | real (revalidar) |  |
| T-250 Saldos | real |  |
| T-281 Ajustes locais | real |  |
| T-284 Configurações da fazenda | real |  |

## Padrões adotados, a confirmar pelo dono

- Plano tático e metas usam `editar_pan`/`publicar_pan` como permissão de gravação, porque a matriz ainda não tem ação própria de plano tático/metas.
- O plano tático e as metas gravam o conteúdo atual da tela; campos sem resposta do dono (por exemplo, capacidade de confinamento) ficam como estão na leitura.
- A tabela de preços vive como documento versionado `tabela_precos`; não há fornecedor externo nem tabela Máxima carregada.
- A criação de ação usa área `gestao`, prioridade `media`, origem `avulsa` e prazo de 7 dias, porque o diálogo atual não coleta esses campos.
- A aprovação do consultor marcado é exibida na tela de entrega; o diálogo antigo do fechamento de consumo (frente Consultor) continua desenhado.

## Aguarda decisão do dono

- Provedor de clima (a PBC mostra `sem previsão`).
- Fornecedor/tabela Máxima para preços e cotações.

## Validação contra o banco de teste (SQL de conferência)

O projeto `znbkwjirbxcnujlgzkfa` tem 2 fazendas na base e, na Fazenda Serra Dourada: 24 pastos ativos, 24 parâmetros de pasto, 18 lotes ativos, 24 linhas de composição, 55 eventos, 1 PAN publicado com 192 itens, 8 saldos de estoque e 7 preços de compra. Não há pluviômetro, evento de chuva, avaliação de pasto, pluviômetro, plano tático, metas, entrega, visita, ação ou alerta semeados.

Consequência esperada nas telas: T-235 e T-236 abrem em estado vazio real; T-240 mostra "Ainda não há Plano Tático publicado"; T-242 mostra o padrão de metas com realizado "sem pesagem"; T-261 abre sem ações; T-252 mostra os 7 preços; PBC e linha do tempo têm base real.

## Validação no banco de teste (04/12/2026)

Leitores reais executados contra `znbkwjirbxcnujlgzkfa` com a conta `admin@serradourada.test` e a conta `leitura@serradourada.test`: 7 de 7 cenários passaram.

| Tela / leitor | Perfil | Resultado |
|---|---|---|
| T-200 PBC | admin | real; 4 blocos, Fazenda Serra Dourada, consultora cai para "Equipe Máxima" quando o RLS esconde o nome |
| T-201 Linha do tempo | admin | real; eventos > 0 |
| T-236 Análise | admin | real; 24 pastos |
| T-235 Áreas e chuva | admin | real; 0 áreas e 0 pluviômetros (estado vazio) |
| T-251 Projeção | admin | real; `podeVerReais = sim` |
| T-252 Preços | admin | real; preços agrupados por insumo |
| T-240 Plano tático | admin | real; sem versão publicada (estado vazio) |
| T-242 Metas | admin | real; indicadores do padrão, sem documento da fazenda |
| T-261 Ações | admin | real; 0 ações (estado vazio) |
| T-230 Mapa | admin | real; "Indisponível: falta configurar o provedor de mapa" |
| T-252 Preços (negativo de R$) | leitura | `podeVerReais = nao` e 0 preços; RPC devolve `false` |
| Consulta de outra fazenda | admin | 0 pastos na fazenda 2, sem vazamento |

O navegador não abriu a página do cliente nesta rodada: a conta de fazenda entra e aceita o termo, mas cai no shell `/fazenda/:id/inicio` (T-400, frente dono); as contas da equipe Máxima param na segunda confirmação e o cadastro de fator devolve 403 `insufficient_aal` (o app mostra `pedir_codigo` em vez de `configurar`). Sem um fator TOTP válido no teste, T-200 a T-292 não puderam ser percorridas pela UI.

## Gravação por Edge Function no banco de teste (04/12/2026)

As funções `salvar-documento-do-cliente` e `aprovar-documento` estão publicadas no teste. Chamadas reais com token de login:

| Chamada | Perfil | Resultado |
|---|---|---|
| `salvar-documento-do-cliente` · `tabela_precos` · rascunho | admin | 200; documento `tabela_precos` em rascunho gravado (QA-cliente-20261204) |
| `salvar-documento-do-cliente` · `plano_tatico` | admin | 403 `acao_fora_do_perfil` |
| `salvar-documento-do-cliente` · `tabela_precos` | leitura | 403 `acao_fora_do_perfil` |
| `aprovar-documento` · aprovar | admin, sem pedido | 422 `sem_aprovacao_pendente` (passou pela autorização) |
| `aprovar-documento` · aprovar | leitura | 403 `acao_fora_do_perfil` |
| `aprovar-documento` · solicitar | consultora B (sem TOTP) | 403 `segundo_fator_pendente` |
| qualquer função | sem login | 401 |

O rascunho de preço criado no teste fica invisível (o leitor usa a versão publicada) e será substituído no primeiro salvamento real. A decisão positiva de T-292 não foi exercitada porque não há pedido pendente semeado e a conta de consultor exige TOTP válido.

## T-230 · mapa base (04/12/2026)

- Leaflet 1.9.4 confirmado no npm como BSD-2-Clause; `react-leaflet` não é usado na tela nova (a versão 5.0.0 é Hippocratic-2.1 e segue só no legado `src/`).
- Tiles: `https://tile.openstreetmap.org/{z}/{x}/{y}.png`, em `apps/central/src/plataforma/mapa/mapaBaseOpenStreetMap.ts`. A atribuição é montada no controle do Leaflet e também aparece no cabeçalho do cartão.
- Sem marcador padrão (que dependeria de imagem); a tela não usa marcador nenhum porque não há geometria.
- O leitor `plataforma/supabase/nucleo/leitorDoMapa.ts` entrega o `mapaBase` junto com os pastos reais; a tela não importa o adaptador diretamente.
- Diferenças da prancheta: as abas Lotação/Suporte/Divisas/Satélite, a legenda de cores e o painel de detalhe do pasto não aparecem porque não há polígono; no lugar, o painel mostra contagens reais e o estado vazio. O restante do layout (cabeçalho, mapa, painel lateral) foi mantido.
- Tiles responderam 200 `image/png` no teste de rede. A tela não pôde ser aberta no navegador pela mesma trava de MFA da equipe Máxima registrada abaixo; a CSP foi alterada em `apps/central/vercel.json` e não há teste automatizado de CSP no repositório.

## Não validado nesta rodada

- As migrations `20261204030000`, `20261204030100` e `20261204030200` estão aplicadas no banco de teste (92 migrations, 81 tabelas no schema `central`, com `tabela_precos` aceito no CHECK de `documento`).
- O caso negativo de R$ (perfil sem permissão) e o caso negativo de aprovação precisam ser exercitados no banco de teste.
- O PostgREST do projeto de teste só expõe `public` e `graphql_public`: `Accept-Profile: central` devolve 406 PGRST106 e o app não faz login. Falta o coordenador expor o schema `central` no projeto `znbkwjirbxcnujlgzkfa` e publicar as Edge Functions `aprovar-documento` e `salvar-documento-do-cliente`.
- O celular das telas de PAN, lotação, planejamento e tratos não foi reconferido nesta rodada.

## Como repetir

1. `pnpm exec tsc -b`
2. `pnpm exec eslint --max-warnings 0 apps/central/src/plataforma/supabase/nucleo apps/central/src/funcionalidades/entrega apps/central/src/funcionalidades/cliente-planos apps/central/src/funcionalidades/cliente-pastagem apps/central/src/funcionalidades/cliente-estoque apps/central/src/funcionalidades/cliente-rotina`
3. `pnpm --filter @central/app exec vitest run --maxWorkers=2`
4. E2E com um worker, contra o banco de teste configurado em `apps/central/.env.local`.
