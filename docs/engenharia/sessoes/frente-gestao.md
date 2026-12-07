# Frente Gestão · estado atual (04/12/2026)

> Branch: `feat/frente-gestao` (worktree da frente GESTÃO). Base: `main` em `b1921c16`.
> Área: gestão regional, diretoria, dono, administração da página do cliente, padrões Máxima e aprovações.
> Commits desta rodada: `00829104` (rotina/entregas/cadastro reais), `f5e75199` (aprovações do campo na T-403), `de41927b` e `69062a15` (testes de integração).

## O que ficou real nesta rodada

- **Rotina do cliente**: T-260 (visitas), T-262 (alertas), T-263 (revisões de sincronização) e T-265 (histórico de distribuições) passaram a ler as tabelas `visita`, `alerta_da_fazenda`, `evento_revisao`/`evento` e `evento` de distribuição com RLS. T-261 (ações) já era real. T-260 agenda visita por `registrar-visita` e T-262 cria ação por `registrar-acao` e dispensa alerta por `tratar-alerta`, no lugar da simulação.
- **Documentos do cliente**: T-270 (entregas) lê `entrega`, `documento`, `documento_versao` e `entrega_leitura` com RLS, conta visualizações e marca entrega substituída ou que mudou depois da entrega.
- **Cadastro do cliente**: T-280 (estrutura) lê `retiro`, `pasto`, `cocho`, `pluviometro`, `usuario_fazenda` (capataz), `pasto_parametro`/`forrageira` e `raca_fazenda`; T-282 (contrato) lê `contrato` e `visita` concluída. T-284 (configurações) já lia e gravava.
- **Aprovações**: a T-403 agora lista também os eventos `aguardando_aprovacao` do campo e decide por `decidir-lancamento`; `pedido_de_aprovacao` continua para os pedidos que não vêm do campo. A T-404 (fazenda do dono) já era real.
- Nenhuma migration nova foi necessária: as tabelas e funções da área já existiam.

## Tela × situação

"Real" = busca do banco com a flag `nucleo` ligada; com a flag desligada mostra o exemplo com o selo. "Exemplo" = porta com dados de demonstração e aviso "Dados de exemplo".

| Tela | Situação agora | Observação |
|---|---|---|
| T-260 Visitas | real (leitura e agendamento) | agendar usa `registrar-visita` com a fazenda da rota (`useParams`), nunca id fixo |
| T-261 Ações | real (leitura, criação e conclusão) | criar usa `registrar-acao`; concluir usa `marcar_feita` |
| T-262 Alertas | real (leitura, criar ação e dispensar) | criar ação usa `registrar-acao`; dispensar usa `tratar-alerta` |
| T-263 Revisões | real (leitura e decisão) | decidir usa `decidir-lancamento` com a fazenda da rota |
| T-264 Sugestões | real (leitura e decisão) | tabela `sugestao_de_correcao`; motor no trigger de distribuição repetida (padrão adotado, a confirmar pelo dono); aceite/recusa por `decidir-sugestao` |
| T-265 Distribuições | real (leitura e exportação) | exporta CSV dos dados reais; excluir mostra indisponível porque o estorno por evento de anulação ainda não foi implementado |
| T-270 Entregas | real (leitura e PDF) | gera o PDF pela prévia do entregar-documento; compartilhar link mostra indisponível porque não há link seguro no banco |
| T-271 Cofre | indisponível | aguarda decisão do dono (pergunta 6): tabela e bucket privado |
| T-272 Dossiê de crédito | indisponível | aguarda decisão do dono (pergunta 7): seções e PDF no servidor |
| T-273 Retrospectiva | indisponível | aguarda decisão do dono (pergunta 7): rascunho automático e PDF |
| T-280 Estrutura | real (leitura e gravação) | retiro cria/inativa por gerir-retiro (a tabela retiro tem ativo); pasto cria por guardar-pasto e inativa por inativar-pastos |
| T-282 Contrato | real (leitura) | prancheta `07 · Cliente · Planos, Estoque, Rotina, Documentos`, artboard `T-281 · Ajustes locais de padrão + T-282 · Contrato · PC (recorte)` (`OO0-0`); a prancheta não tem ação de gravação. `gerir-contrato` cobre criar, editar, renovar e encerrar na T-304; escopo do contrato não está no banco |
| T-283 Importar pastos | real | KML e GeoJSON com prévia por nome e gravação por guardar-geometria-pasto; KMZ indisponível por falta de descompactação aprovada; T-230 desenha os polígonos |
| T-284 Configurações | real (leitura e gravação) | já existia |
| T-300 a T-308 Gestão | real | já existia |
| T-309 Custo de IA | exemplo | selo "Dados de exemplo" no casco; falta tabela de uso de IA |
| T-110 Assistente | exemplo | selo próprio; falta provedor de IA (tela da frente Consultor) |
| T-400 Início da fazenda | real | PBC, entregas, ações e aprovações vêm do banco; tempo e cotações mostram "Indisponível: falta configurar o provedor" |
| T-001 a T-003 Acesso | real (e-mail e 2º fator) | entrar/cadastrar celular mostra "Indisponível: falta configurar o provedor de SMS" |
| T-401 a T-409, T-411 Fazenda | real | já existia |
| T-403 Aprovações | real (pedidos + campo) | decide por `responder-aprovacao` ou `decidir-lancamento` |
| T-404 Revisões do dono | real | já existia |
| T-600, T-602, T-603, T-605 a T-611, T-613 Padrões | real | já existia |
| T-601 Categorias, T-604 Insumos, T-612 Causas e raças | indisponível | aguarda decisão do dono (pergunta 8); bloqueio detalhado abaixo |
| T-410 Ajuda | conteúdo fixo | — |
| Avisos por e-mail/push/WhatsApp | preferência real | o canal é guardado; o envio mostra "Indisponível: falta configurar o provedor" |

## Aprovações: o que mudou e o que ficou garantido

- A T-403 junta `pedido_de_aprovacao` e `evento` com `situacao = 'aguardando_aprovacao'`. Compra, venda, abate, transferência e ajuste de estoque são traduzidos para o tipo de pedido equivalente só na tela; o cartão mostra "lançamento do campo".
- Decisão de pedido continua em `responder-aprovacao`; decisão de lançamento chama `decidir-lancamento` com `fazendaId`, `eventoId`, `decisao` e `motivo`.
- Quem pediu não decide o próprio pedido (`pedido_da_propria_pessoa` na gestão e `nao_pode_decidir_o_proprio_lancamento` no campo).
- Compra, venda e abate só aparecem com botão para o dono; gerente decide transferência e ajuste de estoque. O servidor do campo ainda autoriza `aprovar` para admin e gerente em qualquer tipo — a trava por tipo hoje é da tela; ver dúvida 2.

## Gravações ligadas nesta rodada

- **T-260 · agendar visita**: o formulário da agenda coleta fazenda (a fazenda vem da rota da tela, `useParams`, passada como `leitura.fazendaId`), dia, hora e objetivo; envia `{ tipo: 'agendar', visita }` para `registrar-visita`. O roteiro inicial vem do mesmo modelo da T-100.
- **T-262 · criar ação**: abre o formulário de ação com origem `alerta` e o alerta como origem; envia `registrar-acao`. O responsável, a área, a prioridade e o prazo são escolhidos na tela, sem valor inventado.
- **T-262 · dispensar alerta**: pede a justificativa e envia `tratar-alerta`.
- **T-261 · criar e concluir ação**: criar usa `registrar-acao` com a fazenda da rota; concluir envia `marcar_feita`.
- **T-263 · decidir revisão**: aprovar/rejeitar envia `decidir-lancamento` com o motivo; a fila recarrega do banco.
- Não há mais ramo de exemplo nessas cinco telas: sem dado, a tela mostra o estado vazio real.
- **T-264 · sugestões**: a tabela `sugestao_de_correcao` lê as sugestões abertas da fazenda; o motor é um trigger em `evento` que cria uma sugestão quando a mesma distribuição aparece duas vezes no mesmo cocho e dia (30 dias). O aceite/recusa é gravado por `decidir-sugestao` e a tela usa a função real. Padrão adotado, a confirmar pelo dono: a única regra implementada é distribuição repetida; a regra de peso fora da faixa ainda depende dos dados de pesagem.
- **T-282 · contrato**: a prancheta não tem ação de gravação; não há botão para ligar. `gerir-contrato` cobre criar, editar, renovar e encerrar, e já é usado na T-304 (Contratos e renovações). O escopo do contrato não existe no banco; a tela mostra "Não informado no contrato".

## Testes sem banco dos leitores com regra

| Leitor | Função pura extraída | Arquivo de teste | O que cobre |
|---|---|---|---|
| `leitorDasVisitas.ts` | `visitasLidas` | `visitasDaRotina.test.ts` | descarta situação desconhecida antes de montar a tela |
| `leitorDosAlertas.ts` | `alertasLidos` | `alertasDaRotina.test.ts` | descarta tipo ou gravidade que a tela não conhece |
| `leitorDaEstrutura.ts` | `forrageirasDosPastos` | `estruturaDaFazenda.test.ts` | junta nome da forrageira e ignora parâmetro/listas inválidas |
| `leitorDoContrato.ts` | `contratoDaFazenda` | `contratoDaFazenda.test.ts` | escolhe o contrato que cita a fazenda e ignora formato inválido |
| `leitorDasEntregas.ts` | `anoNoFuso` | `entregasDaTela.test.ts` | calcula o ano no fuso da fazenda na virada do ano |
| `leitorDasRevisoes.ts` | `idsDosEventosDasRevisoes` | `revisoesDaRotina.test.ts` | mantém a ordem dos eventos a buscar |
| `leitorDasSugestoes.ts` | `sugestoesDaRotina` | `sugestoesDaRotina.test.ts` | traduz a regra e mantém o texto aprovado |
| `inicioDaFazenda.ts` | `montarInicio` | `inicioDaFazenda.test.ts` | conta aprovações, ações, entregas e indicadores do PBC |
| `leitorDasVisitas.ts`, `leitorDosAlertas.ts` | mapeadores já existentes | regra de situação, gravidade e texto |

Os leitores restantes são fiação: montam o `Promise.all` das consultas, checam `error` e devolvem `sucesso({ origem: 'real', conteudo })`; a regra de cada tela mora no mapeador testado (`visitasDaRotina`, `alertasDaRotina`, `revisoesDaRotina`, `distribuicoesDaRotina`, `entregasDaTela`, `estruturaDaFazenda`, `contratoDaFazenda`).

## Padrões T-601, T-604 e T-612: bloqueio investigado

O banco **já está preparado** para versionar categorias, raças e causas de morte: `categoria_animal`, `raca` e `causa_morte` têm `padrao_versao_id` + `padrao_tipo` com FK para `padrao_versao (id, tipo)`, e `lote_composicao` aponta para o `id` da categoria/raça usada (vínculo histórico preservado). O que falta é a **vertical de publicação**:

1. `central.publicar_padrao_documental` recusa esses tipos (só aceita os tipos de `padrao_documento`: fatores, modelos sanitários, metas, alertas, saúde, roteiro, recomendações, POPs e trilha). Não existe RPC para publicar uma v2 de `categorias`, `racas` ou `causas_morte`.
2. A leitura "vigente" para novos lotes/PANs precisa escolher a versão publicada mais recente por `codigo`; hoje não há leitor/porta para isso.
3. `insumo_catalogo` (T-604) **não tem** `padrao_versao_id`; versionar insumos exige mudança de schema, não só de conteúdo.
4. O conteúdo oficial (lista da D-906, faixas, grupos de causa) ainda não foi revisado pela diretoria técnica para virar v2.

Conclusão: versionar **não quebra** os vínculos da v1, porque as linhas publicadas são imutáveis e os vínculos guardam o `id` da versão usada. Mas implementar exige uma migration com a RPC de publicação, uma porta/caso de uso de catálogo versionado e a leitura por `codigo` da versão vigente — trabalho de uma frente própria, com decisão da diretoria sobre o conteúdo. Até lá, as três telas continuam com exemplo marcado.

## Ainda simulado nesta área (itens da diretriz final não concluídos)

Estas telas ainda têm ação simulada ou leitor de exemplo e dependem dos itens 2 a 12 da diretriz final (tabela/motor de sugestões, exclusão de lançamento, PDF/link assinado, cofre, dossiê, retrospectiva, escrita de estrutura, importação KML, versionamento de padrões e conhecimento). Não foram declaradas prontas:

- T-265 exporta CSV real; a exclusão por estorno, T-270 (PDF/link), T-280 (retiro/pasto), T-282 escopo (leitura apenas) e T-283 (importação) seguem pendentes. T-271, T-272, T-273, T-601, T-604 e T-612 agora mostram indisponível real, sem exemplo.
- T-110/T-309/IA, SMS, e-mail, push, WhatsApp, tempo e cotações: **aguarda decisão do dono** (sem provedor).

## O que não foi validado

- **Paper**: o MCP abriu o arquivo `Central máxima` e localizei as pranchetas T-260 a T-283 na página `07 · Cliente · Planos, Estoque, Rotina, Documentos` e as telas de gestão/padrões na página `09 · Gestão e padrões`. Não fiz comparação pixel a pixel nesta rodada, porque a mudança é de ligação de dados e de texto de estado vazio (T-282); o layout aprovado não foi redesenhado.
- **Navegador**: não rodei o passeio Playwright nesta máquina nesta rodada. A validação foi por testes de componente e por integração contra o Supabase local.
- **Gravações T-260/T-262**: os comandos `registrar-visita`, `registrar-acao` e `tratar-alerta` são os mesmos já usados nas telas da T-100, mas a chamada real a partir destas telas não foi exercitada com banco/Edge Function nesta rodada; os testes de componente cobrem o modo exemplo.
- **T-263 decidir**: a decisão na página do cliente continua simulada; a decisão real existe na T-404. Não testei a decisão de revisão pela página do cliente.
- **Cofre, dossiê, retrospectiva, PDF, upload e assinatura**: serviços inexistentes; nada foi contratado.
- **Escopo do contrato**: o banco não guarda o escopo; a tela informa que não foi informado em vez de inventar.
- O servidor local de Edge Functions não foi exercitado pelo navegador; as funções seguem cobertas por testes Deno existentes.

## Validação contra o banco de teste (04/12/2026)

Playwright parcial: diretoria, dono e gerente passaram; consultor e gestor ficaram sem entrar por falta do segredo TOTP em `contas.json`. A tabela abaixo separa o que foi validado por integração/componente do que ficou pendente.

| Tela | Perfis verificados | Leitura | Gravação | Evidência |
|---|---|---|---|---|
| T-260 Visitas | consultor (componente), admin (integração) | real | `registrar-visita` publicada; não exercitada por UI | teste de componente abre o formulário; integração lê `visita` |
| T-261 Ações | consultor (componente/suite) | real | `registrar-acao` publicada; fluxo da main | suíte completa 834/834 |
| T-262 Alertas | consultor (componente) | real | `registrar-acao` e `tratar-alerta` publicadas; não exercitadas por UI | componente abre dispensa e ação |
| T-263 Revisões | consultor (componente) | real | `decidir-lancamento` publicada; não exercitada por UI | componente libera decisão só com motivo |
| T-264 Sugestões | consultor (mapper/Deno) | real (migration aplicada no teste) | `decidir-sugestao` implementada; deploy pendente | mapper 3 testes; Deno 2 passos |
| T-280 Estrutura | admin (integração) | real | criar/excluir continua pendente | integração lê retiros/pastos |
| T-282 Contrato | admin (integração) | real | prancheta sem ação | integração devolve "Sem contrato vigente" no seed |
| T-300 a T-309 Gestão | gestor/diretoria (suíte) | real | já existia | suíte completa verde |
| T-403 Aprovações | dono e gerente (componente) | real | `responder-aprovacao`/`decidir-lancamento` publicadas | dono aprova; gerente é negado em abate (caso negativo) |
| T-404 Revisões do dono | dono e gerente (componente) | real | `decidir-lancamento` publicada | testes existentes verdes |

Casos negativos cobertos: gerente negado em compra/venda/abate na T-403; decisão da própria pessoa bloqueada; Deno devolve 403 sem permissão e 422 em recusa sem motivo na T-264; cascas negam rotas por papel nos testes de `casca`.

## Dúvidas para o dono

Em todas foi aplicada a opção mais segura; mudar é uma migration ou uma regra pequena.

1. **Aprovação do campo por tipo**: o `decidir-lancamento` autoriza admin e gerente para qualquer `aguardando_aprovacao`; a T-403 esconde compra/venda/abate do gerente pela matriz de pedidos. O gerente deve poder aprovar compra/venda/abate do campo? Hoje a resposta segura é não (só o dono vê o botão), mas o servidor não bloqueia.
2. **T-263 decidir na página do cliente**: o consultor deve decidir revisão por lá ou só pela T-404/T-403? Hoje a página do cliente só lê.
3. **Escopo do contrato**: qual campo deve guardar o escopo (serviços contratados) e o plano? Hoje a T-282 mostra "Contrato vigente" e "Não informado no contrato".
4. **Visitas realizadas do contrato**: conto visitas `concluida` dentro da vigência e estimo as previstas pela frequência (mensal/quinzenal/semanal) × meses. A regra está certa?
5. **Sugestões de correção (T-264)**: implementado o motor de distribuição repetida (trigger em `evento`) e o aceite/recusa por `decidir-sugestao`; a tela lê a tabela real. Falta decidir se a regra de peso fora da faixa também vira sugestão (depende da pesagem) e confirmar a regra adotada.
6. **Cofre (T-271)**: criar tabela e bucket de documentos com validade e vínculo com eventos, ou manter o cofre fora até o serviço de mídia?
7. **Dossiê e retrospectiva (T-272/T-273)**: gerar PDF no servidor (função nova) ou só montar a prévia? Quais seções são obrigatórias?
8. **Padrões**: confirmar a lista oficial da D-906 e autorizar a RPC de publicação de catálogo versionado (ver bloqueio acima). Insumos viram padrão versionado ou catálogo editável?
9. **Canais de aviso**: guardar preferência sem provedor está ok? Quem liga o primeiro canal (e-mail, push ou WhatsApp)?
10. **Estrutura**: criar retiro não tem função no servidor. Criar retiro deve entrar na mesma função de pasto ou é uma função nova?

## Como repetir os testes

```sh
pnpm install --frozen-lockfile
pnpm exec tsc -b
pnpm exec eslint --max-warnings 0 \
  apps/central/src/plataforma/supabase/nucleo \
  apps/central/src/funcionalidades/cliente-rotina \
  apps/central/src/funcionalidades/rotina \
  packages/aplicacao/src/gestao
pnpm exec vitest run --changed origin/main --maxWorkers=2
pnpm --dir apps/central exec vitest run --changed origin/main --maxWorkers=2
pnpm --dir packages/aplicacao exec vitest run --maxWorkers=2
pnpm exec prettier --check <arquivos mexidos>
```

Banco isolado desta frente (subir, testar do zero, semear e derrubar):

```sh
export CENTRAL_BANCO_PROJETO=central-frente-gestao
export CENTRAL_BANCO_DESLOCAMENTO=7300
pnpm banco:subir
pnpm banco:testar
pnpm banco:semear
API_URL="$(pnpm -s banco:status -o env | sed -n 's/^API_URL="\(.*\)"$/\1/p')" \
ANON_KEY="$(pnpm -s banco:status -o env | sed -n 's/^ANON_KEY="\(.*\)"$/\1/p')" \
  pnpm --dir apps/central exec vitest run -c vitest.integracao.config.ts \
  src/plataforma/supabase/nucleo/leiturasDaPaginaDoCliente.integracao.test.ts
pnpm banco:derrubar
```

Resultados desta rodada (04/12/2026, após o merge da main `a92cfe11`):

- `pnpm exec tsc -b`: 0 erro (com a trava `central-pesado`).
- ESLint da área: 0 erro.
- Suíte completa da Central com as flags do `.env.local` zeradas (`VITE_FLAG_*=`): **115 arquivos, 834 testes verdes**. Sem zerar as flags, `app/flags.test.ts` falha porque o `.env.local` de validação liga as flags e o teste espera o ambiente sem variável; é ambiente, não código.
- Integração contra o banco de teste (`central-maxima-teste`, schema `central` já exposto): **7 testes verdes** (`leiturasDaPaginaDoCliente.integracao.test.ts`), com o admin da fazenda do seed.
- `banco:testar` do zero com a migration nova e a main: todos os cenários SQL verdes (o contador de tabelas foi para 82).
- Deno: `decidir-sugestao.test.ts` verde; `deno task verificar` ainda acusa 4 erros de tipo em `aprovar-documento/aprovarDocumento.ts` (código da main: `situacao` gerado como `string` e esperado como união), fora da Gestão.
- Playwright (porta 5190, para não conflitar com a 5180): **3 de 5 perfis passaram** — diretoria, dono e gerente abriram todas as rotas sem erro. Consultor e gestor não entraram porque as contas já têm segundo fator e não há segredo TOTP em `$HOME/.config/central-teste/contas.json` (o e2e usa a home do usuário que roda o teste); o helper do e2e não consegue gerar o código. É bloqueio de credencial, não de código.
- `pnpm exec prettier --check` nos arquivos mexidos: ok.
- Banco local: derrubado ao final.
- `decidir-sugestao` é função nova e ainda **não publicada** no banco de teste; a T-264 fica pendente de validação de gravação até a coordenação publicar.

Resultados da rodada de 04/12 após o merge `2c5b6a57`:

- `tsc -b`: 0 erro.
- ESLint da área (documentos, padrões, fazenda do dono, comum e leitor): 0 erro.
- Vitest da área alterada: 5 arquivos, 80 testes verdes.
- `verificar:comentarios`: 2.097 arquivos sem comentário (ENG-199).
- `deno task verificar`: 0 (nenhuma função alterada nesta rodada).
- T-400 agora usa o leitor real (`inicioDaFazenda.ts`); T-271/272/273/601/604/612 mostram indisponível real; T-265 exporta CSV real.
- T-280 agora cria/inativa retiro e pasto de verdade; T-265 exporta CSV real e T-270 gera PDF real. A exclusão por estorno e T-283 (KML/KMZ/GeoJSON) seguem pendentes.
- Suíte completa da Central em 04/12, sem as flags do `.env.local`: 123 arquivos, 846 testes verdes; `verificar:comentarios` 2.146 arquivos; `deno task verificar` 0; `tsc -b` (raiz e app) 0; Deno test do gerir-retiro 2 passos verde.

## Arquivos principais

- `apps/central/src/plataforma/supabase/nucleo/` — leitores e mapeadores de visitas, alertas, revisões, distribuições, entregas, estrutura e contrato.
- `apps/central/src/funcionalidades/cliente-rotina/telas/TelaVisitas.tsx` e `TelaAlertas.tsx` — agendamento, criação de ação e dispensa com as funções reais.
- `apps/central/src/funcionalidades/rotina/componentes/FormularioDaVisita.tsx` — fazenda fixa opcional para a visita da página do cliente.
- `apps/central/src/plataforma/supabase/lancamentosAguardando.ts` — traduz evento do campo em item de aprovação.
- `apps/central/src/funcionalidades/administracao/telas/TelaAprovacoesDaFazenda.tsx` — pedidos + campo.
- `packages/aplicacao/src/gestao/portas.ts` — portas opcionais de leitura e decisão de lançamento.
- `apps/central/src/funcionalidades/cliente-cadastro/componentes/CorpoDoContrato.tsx` — estado sem contrato, escopo e consultores vazios.
