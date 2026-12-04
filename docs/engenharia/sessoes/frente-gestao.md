# Frente Gestão · estado atual (04/12/2026)

> Branch: `feat/frente-gestao` (worktree da frente GESTÃO). Base: `main` em `b1921c16`.
> Área: gestão regional, diretoria, dono, administração da página do cliente, padrões Máxima e aprovações.
> Commits desta rodada: `00829104` (rotina/entregas/cadastro reais), `f5e75199` (aprovações do campo na T-403), `de41927b` e `69062a15` (testes de integração).

## O que ficou real nesta rodada

- **Rotina do cliente**: T-260 (visitas), T-262 (alertas), T-263 (revisões de sincronização) e T-265 (histórico de distribuições) passaram a ler as tabelas `visita`, `alerta_da_fazenda`, `evento_revisao`/`evento` e `evento` de distribuição com RLS. T-261 (ações) já era real.
- **Documentos do cliente**: T-270 (entregas) lê `entrega`, `documento`, `documento_versao` e `entrega_leitura` com RLS, conta visualizações e marca entrega substituída ou que mudou depois da entrega.
- **Cadastro do cliente**: T-280 (estrutura) lê `retiro`, `pasto`, `cocho`, `pluviometro`, `usuario_fazenda` (capataz), `pasto_parametro`/`forrageira` e `raca_fazenda`; T-282 (contrato) lê `contrato` e `visita` concluída. T-284 (configurações) já lia e gravava.
- **Aprovações**: a T-403 agora lista também os eventos `aguardando_aprovacao` do campo e decide por `decidir-lancamento`; `pedido_de_aprovacao` continua para os pedidos que não vêm do campo. A T-404 (fazenda do dono) já era real.
- Nenhuma migration nova foi necessária: as tabelas e funções da área já existiam.

## Tela × situação

"Real" = busca do banco com a flag `nucleo` ligada; com a flag desligada mostra o exemplo com o selo. "Exemplo" = porta com dados de demonstração e aviso "Dados de exemplo".

| Tela | Situação agora | Observação |
|---|---|---|
| T-260 Visitas | real (leitura) | agendar visita continua simulado |
| T-261 Ações | real | já existia |
| T-262 Alertas | real (leitura) | criar ação e dispensar continuam simulados |
| T-263 Revisões | real (leitura) | decidir na página do cliente continua simulado; a decisão real é a T-404 (dono/gerente) |
| T-264 Sugestões | exemplo | não há tabela nem motor de regras/IA para sugestões |
| T-265 Distribuições | real (leitura) | excluir lançamento e exportar continuam simulados |
| T-270 Entregas | real (leitura) | gerar PDF e compartilhar link continuam simulados |
| T-271 Cofre | exemplo | não há tabela nem bucket de documentos do cofre (licença, CAR, GTA) |
| T-272 Dossiê de crédito | exemplo | depende de geração de PDF e de agregação que não existem |
| T-273 Retrospectiva | exemplo | depende de rascunho automático e PDF que não existem |
| T-280 Estrutura | real (leitura) | criar retiro/pasto e excluir retiro continuam simulados |
| T-282 Contrato | real (leitura) | escopo do contrato não está no banco; a tela diz "Não informado no contrato" |
| T-283 Importar pastos | exemplo | não há leitura de KML/KMZ/GeoJSON no cliente; a revisão do servidor é outra tela |
| T-284 Configurações | real (leitura e gravação) | já existia |
| T-300 a T-308 Gestão | real | já existia |
| T-309 Custo de IA | exemplo | selo "Dados de exemplo" no casco; não há medição de uso de IA |
| T-110 Assistente | exemplo | selo próprio; não há serviço de IA (tela da frente Consultor) |
| T-401 a T-409, T-411 Fazenda | real | já existia |
| T-403 Aprovações | real (pedidos + campo) | decide por `responder-aprovacao` ou `decidir-lancamento` |
| T-404 Revisões do dono | real | já existia |
| T-600, T-602, T-603, T-605 a T-611, T-613 Padrões | real | já existia |
| T-601 Categorias, T-604 Insumos, T-612 Causas e raças | exemplo | bloqueio detalhado abaixo |
| T-410 Ajuda | conteúdo fixo | — |
| Avisos por e-mail/push/WhatsApp | só preferência | o canal é guardado; não há provedor de envio |

## Aprovações: o que mudou e o que ficou garantido

- A T-403 junta `pedido_de_aprovacao` e `evento` com `situacao = 'aguardando_aprovacao'`. Compra, venda, abate, transferência e ajuste de estoque são traduzidos para o tipo de pedido equivalente só na tela; o cartão mostra "lançamento do campo".
- Decisão de pedido continua em `responder-aprovacao`; decisão de lançamento chama `decidir-lancamento` com `fazendaId`, `eventoId`, `decisao` e `motivo`.
- Quem pediu não decide o próprio pedido (`pedido_da_propria_pessoa` na gestão e `nao_pode_decidir_o_proprio_lancamento` no campo).
- Compra, venda e abate só aparecem com botão para o dono; gerente decide transferência e ajuste de estoque. O servidor do campo ainda autoriza `aprovar` para admin e gerente em qualquer tipo — a trava por tipo hoje é da tela; ver dúvida 2.

## Padrões T-601, T-604 e T-612: bloqueio investigado

O banco **já está preparado** para versionar categorias, raças e causas de morte: `categoria_animal`, `raca` e `causa_morte` têm `padrao_versao_id` + `padrao_tipo` com FK para `padrao_versao (id, tipo)`, e `lote_composicao` aponta para o `id` da categoria/raça usada (vínculo histórico preservado). O que falta é a **vertical de publicação**:

1. `central.publicar_padrao_documental` recusa esses tipos (só aceita os tipos de `padrao_documento`: fatores, modelos sanitários, metas, alertas, saúde, roteiro, recomendações, POPs e trilha). Não existe RPC para publicar uma v2 de `categorias`, `racas` ou `causas_morte`.
2. A leitura "vigente" para novos lotes/PANs precisa escolher a versão publicada mais recente por `codigo`; hoje não há leitor/porta para isso.
3. `insumo_catalogo` (T-604) **não tem** `padrao_versao_id`; versionar insumos exige mudança de schema, não só de conteúdo.
4. O conteúdo oficial (lista da D-906, faixas, grupos de causa) ainda não foi revisado pela diretoria técnica para virar v2.

Conclusão: versionar **não quebra** os vínculos da v1, porque as linhas publicadas são imutáveis e os vínculos guardam o `id` da versão usada. Mas implementar exige uma migration com a RPC de publicação, uma porta/caso de uso de catálogo versionado e a leitura por `codigo` da versão vigente — trabalho de uma frente própria, com decisão da diretoria sobre o conteúdo. Até lá, as três telas continuam com exemplo marcado.

## O que não foi validado

- **Paper**: o MCP abriu o arquivo `Central máxima` e localizei as pranchetas T-260 a T-283 na página `07 · Cliente · Planos, Estoque, Rotina, Documentos` e as telas de gestão/padrões na página `09 · Gestão e padrões`. Não fiz comparação pixel a pixel nesta rodada, porque a mudança é de ligação de dados e de texto de estado vazio (T-282); o layout aprovado não foi redesenhado.
- **Navegador**: não rodei o passeio Playwright nesta máquina nesta rodada. A validação foi por testes de componente e por integração contra o Supabase local.
- **T-263 decidir**: a decisão na página do cliente continua simulada; a decisão real existe na T-404. Não testei a decisão de revisão pela página do cliente.
- **Cofre, dossiê, retrospectiva, PDF, upload e assinatura**: serviços inexistentes; nada foi contratado.
- **Escopo do contrato**: o banco não guarda o escopo; a tela informa que não foi informado em vez de inventar.
- O servidor local de Edge Functions não foi exercitado pelo navegador; as funções seguem cobertas por testes Deno existentes.

## Dúvidas para o dono

Em todas foi aplicada a opção mais segura; mudar é uma migration ou uma regra pequena.

1. **Aprovação do campo por tipo**: o `decidir-lancamento` autoriza admin e gerente para qualquer `aguardando_aprovacao`; a T-403 esconde compra/venda/abate do gerente pela matriz de pedidos. O gerente deve poder aprovar compra/venda/abate do campo? Hoje a resposta segura é não (só o dono vê o botão), mas o servidor não bloqueia.
2. **T-263 decidir na página do cliente**: o consultor deve decidir revisão por lá ou só pela T-404/T-403? Hoje a página do cliente só lê.
3. **Escopo do contrato**: qual campo deve guardar o escopo (serviços contratados) e o plano? Hoje a T-282 mostra "Contrato vigente" e "Não informado no contrato".
4. **Visitas realizadas do contrato**: conto visitas `concluida` dentro da vigência e estimo as previstas pela frequência (mensal/quinzenal/semanal) × meses. A regra está certa?
5. **Sugestões de correção (T-264)**: quais regras geram sugestão hoje e quem pode aceitar? Não há tabela nem motor; a tela segue exemplo.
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
  apps/central/src/plataforma/supabase/lancamentosAguardando.ts \
  apps/central/src/funcionalidades/administracao \
  apps/central/src/funcionalidades/cliente-cadastro \
  packages/aplicacao/src/gestao
pnpm --dir apps/central exec vitest run --maxWorkers=2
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

Resultados desta rodada:

- `pnpm exec tsc -b`: 0 erro.
- ESLint da área: 0 erro (depois de dividir `ListaDePedidos`, `retiroDaTela` e `leitorDaEstrutura`).
- Vitest da área (núcleo, administração, gestão regional, cliente-rotina/documentos/cadastro): 126 testes verdes.
- Integração no Supabase local, como admin da fazenda do seed: 7 testes verdes (visitas, alertas, revisões, distribuições, estrutura, entregas, contrato e lançamentos aguardando aprovação).
- `banco:testar` do zero: todos os cenários SQL verdes (6 + 9 + 54 + 23 + 39 + 3 de concorrência).
- `banco:derrubar`: banco parado ao final.

## Arquivos principais

- `apps/central/src/plataforma/supabase/nucleo/` — leitores e mapeadores de visitas, alertas, revisões, distribuições, entregas, estrutura e contrato.
- `apps/central/src/plataforma/supabase/lancamentosAguardando.ts` — traduz evento do campo em item de aprovação.
- `apps/central/src/funcionalidades/administracao/telas/TelaAprovacoesDaFazenda.tsx` — pedidos + campo.
- `packages/aplicacao/src/gestao/portas.ts` — portas opcionais de leitura e decisão de lançamento.
- `apps/central/src/funcionalidades/cliente-cadastro/componentes/CorpoDoContrato.tsx` — estado sem contrato, escopo e consultores vazios.
