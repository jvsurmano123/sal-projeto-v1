# supabase/functions

As Edge Functions da Central Máxima (Deno). Cada função fica numa pasta própria (`kebab-case`, verbo) e é um **adaptador de entrada** (ADR 0010): valida a entrada com `@central/contratos`, autentica, chama o caso de uso de `@central/aplicacao` e responde. Nada de regra de negócio aqui.

## Decisões

D-704, D-718, D-740, D-910 · ADR 0010 (seções 4 e 9) · ENG-011, ENG-103, ENG-150, ENG-151, ENG-156, ENG-171, ENG-214. Tarefas: issues #208 e #400.

## Como é uma função

```ts
import { servirFuncao } from '../_compartilhado/servir.ts';

servirFuncao({
  nome: 'publicar-documento',
  entrada: esquemaDePublicarDocumento,
  executar: (entrada, { usuario, log }) => casoDeUso(entrada, usuario),
});
```

`servirFuncao` cuida de tudo o que é comum, nesta ordem:

1. `OPTIONS` responde o preflight do navegador (204, CORS); outro método que não `POST` recebe 405.
2. Sem `Authorization: Bearer <jwt>` válido no Auth do Supabase: 401, antes de ler o corpo (ENG-171).
3. Sessão sem o segundo fator (`aal` do JWT diferente de `aal2`) de quem é da equipe Máxima: 403 com `segundo_fator_pendente`, também antes de ler o corpo (D-740, ENG-178). Quem precisa do segundo fator vem do banco (`central.exige_segundo_fator`, a mesma regra do RLS); usuário da fazenda segue normalmente. A função grava com `service_role`, que passa por cima do RLS, por isso a conferência fica aqui.
4. Corpo que não é JSON ou não passa no esquema Zod: 400, um erro por campo.
5. `executar` devolve `Resultado` do domínio: `sucesso(dados)` vira 200; `falha(falhaNaFuncao(tipo, erro))` vira o status do tipo.
6. Exceção vira 500 com `defeito_interno`, sem pilha nem mensagem na resposta.
7. Uma linha de log JSON por requisição, com status, duração e o cabeçalho `x-requisicao-id` na resposta.

Para a autorização, a função chama `autorizar` do domínio (pelo caso de uso) e devolve `sem_permissao` (403) na recusa.

### Resposta padrão (ENG-156)

`{ ok: true, dados }` ou `{ ok: false, erros: [{ codigo, campo?, detalhe? }] }`. O esquema Zod é `esquemaDeRespostaDaFuncao` de `@central/contratos`, e o app usa o mesmo esquema para ler a resposta.

| Tipo de falha          | Status | Exemplo de código                                     |
| ---------------------- | ------ | ----------------------------------------------------- |
| `entrada_invalida`     | 400    | `corpo_invalido`, `campo_invalido` (com `campo`)      |
| `nao_autenticado`      | 401    | `nao_autenticado`                                     |
| `sem_permissao`        | 403    | `sem_vinculo_com_a_fazenda`, `segundo_fator_pendente` |
| `metodo_nao_permitido` | 405    | `metodo_nao_permitido`                                |
| `conflito_de_versao`   | 409    | `versao_desatualizada`                                |
| `regra`                | 422    | código do erro do domínio                             |
| `defeito`              | 500    | `defeito_interno`                                     |
| `sem_permissao`        | 403    | `sem_vinculo_com_a_fazenda`                           |
| `conflito_de_versao`   | 409    | `versao_desatualizada`, `chave_reutilizada`           |

### Log (ENG-150, ENG-151)

Cada linha tem `nivel` (`debug`, `info`, `aviso`, `erro`), `mensagem`, `funcao`, `requisicao_id`, `usuario_id`, `fazenda_id`, `evento_id`, `origem`, `versao_app`, `aparelho_id`, `duracao_ms`, `status` e `erro_tipo` (`null` quando não há). O app manda `x-central-origem`, `x-central-versao-app` e `x-central-aparelho-id`. A função registra pelo `log` do contexto (`log.com({ fazendaId }).informar('…')`); `console` é proibido aqui fora do escritor de log (ESLint `no-console`). Nada de nome, e-mail, token ou localização no log: só ids.

## Funções

| Função                        | Caso de uso (`@central/aplicacao`)                                                                                                                                                                                                                  | Entrada (`@central/contratos`)                                                              | Quem pode                                                                                                                                               | Decisões                                 |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| `editar-padrao`               | `editarPadraoDeManejo`                                                                                                                                                                                                                              | `esquemaDeEditarPadrao`                                                                     | só a diretoria técnica                                                                                                                                  | D-046, D-047, D-216                      |
| `publicar-padrao`             | `publicarPadrao`                                                                                                                                                                                                                                    | `esquemaDePublicarPadrao` (`fuso` IANA de quem publica)                                     | só a diretoria técnica                                                                                                                                  | D-046, D-047, D-216                      |
| `editar-forrageiras`          | `editarForrageiras`                                                                                                                                                                                                                                 | `esquemaDeEditarForrageiras`                                                                | só a diretoria técnica                                                                                                                                  | D-046, D-047, D-216                      |
| `publicar-forrageiras`        | `publicarForrageiras`                                                                                                                                                                                                                               | `esquemaDePublicarForrageiras` (`fuso` IANA)                                                | só a diretoria técnica                                                                                                                                  | D-046, D-047, D-216                      |
| `ajustar-padrao-fazenda`      | `ajustarPadraoDaFazenda`                                                                                                                                                                                                                            | `esquemaDeAjustarPadraoDaFazenda`                                                           | quem tem vínculo com a fazenda e pode planejar (consultor responsável e secundário, pela matriz)                                                        | D-048, D-216                             |
| `concluir-revisao-importacao` | `concluirRevisaoDaImportacao`                                                                                                                                                                                                                       | `esquemaDeConcluirRevisaoDaImportacao`                                                      | quem revisa a importação da fazenda (`corrigir_categoria_do_lote`: consultor da carteira); recusa com pendências e repetir devolve a primeira conclusão | D-830, D-714, D-216                      |
| `ajustar-pasto`               | `ajustarParametrosDoPasto`                                                                                                                                                                                                                          | `esquemaDeAjustarPasto`                                                                     | quem tem vínculo com a fazenda e pode planejar (consultor responsável e secundário, pela matriz)                                                        | D-913, D-048, D-216                      |
| `guardar-pasto`               | por `modo`: `cadastrarPasto`, `alterarCadastroDoPasto`                                                                                                                                                                                              | `esquemaDeGuardarPasto`                                                                     | quem pode cadastrar pasto na fazenda (matriz)                                                                                                           | D-820, D-216, ENG-090                    |
| `registrar-despesa`           | `decidirDespesa` (`lancar`, `corrigir`, `anular`)                                                                                                                                                                                                   | `esquemaDoPedidoDaDespesa`                                                                  | equipe Máxima; só o próprio consultor corrige ou anula                                                                                                  | T-108, ENG-090                           |
| `guardar-anexo`               | grava o JPEG no bucket privado `anexos` e na tabela `central.anexo`                                                                                                                                                                                 | `esquemaDeGuardarAnexo`                                                                     | dono tipado: despesa lançada do próprio consultor; o dono `chamado` fica para o E15                                                                      | D-976, D-634, D-635                      |
| `enviar-despesas`             | `enviar_despesas_do_mes`                                                                                                                                                                                                                            | `esquemaDoPedidoDeEnvioDasDespesas`                                                         | o próprio consultor; o mês enviado fica travado                                                                                                         | D-976, D-977                             |
| `decidir-despesa`             | `decidir_despesa` (`aprovar`, `recusar` com motivo)                                                                                                                                                                                                 | `esquemaDoPedidoDaDecisaoDaDespesa`                                                         | só o gestor da região decide; a recusa exige motivo                                                                                                     | D-636, D-977                             |
| `gerar-documento-de-despesas` | PDF do reembolso do mês ou do extrato do cliente                                                                                                                                                                                                    | `esquemaDoPedidoDoDocumentoDeDespesas`                                                      | reembolso: o próprio consultor; extrato: quem vê R$ na fazenda do cliente                                                                                | D-054, D-980, D-981                      |
| `extrato-de-despesas`         | `ler_extrato_do_cliente` e o último PDF assinado do extrato                                                                                                                                                                                         | `esquemaDoPedidoDoExtratoDeDespesas`                                                        | quem vê R$ na fazenda do cliente (D-054); mês sem parte repassada vem vazio                                                                              | D-054, D-980                             |
| `cadastrar-cliente`           | `decidirClienteNovo` (`cadastrar`): cliente provisório, fazendas e responsável                                                                                                                                                                      | `esquemaDoPedidoDoClienteNovo`                                                              | consultor, gestor ou diretoria; CPF/CNPJ repetido é recusado                                                                                            | T-120, ENG-090                           |
| `implantar-fazenda`           | `decidirImplantacao` (`criar_retiro`, `criar_lote`)                                                                                                                                                                                                 | `esquemaDoPedidoDaImplantacao`                                                              | consultor da fazenda                                                                                                                                    | T-121, ENG-090                           |
| `inativar-pastos`             | `inativarPastos`                                                                                                                                                                                                                                    | `esquemaDeInativarPastos`                                                                   | quem pode cadastrar pasto na fazenda; recusa pasto com animais                                                                                          | D-820, D-216                             |
| `registrar-vedacao`           | `registrarVedacao`                                                                                                                                                                                                                                  | `esquemaDeRegistrarVedacao`                                                                 | quem tem vínculo com a fazenda e pode planejar (consultor responsável e secundário, pela matriz)                                                        | D-917, D-331, D-216                      |
| `corrigir-categoria-lote`     | `corrigirCategoriaDoLote`                                                                                                                                                                                                                           | `esquemaDeCorrigirCategoriaDoLote`                                                          | quem tem vínculo com a fazenda e pode planejar (consultor responsável e secundário, pela matriz)                                                        | D-830, D-216                             |
| `salvar-rascunho`             | por `tipo`: `salvarRecomendacaoDaLotacao`, `salvarRascunhoDoPlanejamentoForrageiro`, `criarRascunhoDoPan`, `preencherComUsoAtual`, `editarCelulaDoPan`, `editarCabecasPlanejadas`, `salvarRascunhoDoCalendarioSanitario`, `salvarRascunhoDosTratos` | `esquemaDeSalvarRascunhoDoDocumento`                                                        | consultor responsável e secundário da fazenda (matriz)                                                                                                  | D-099, D-300, D-327, D-349, D-353, D-724 |
| `publicar-documento`          | por `tipo`: `publicarLotacao`, `publicarPlanejamentoForrageiro`, `publicarPan`, `publicarCalendarioSanitario`, `publicarTratos`                                                                                                                     | `esquemaDePublicarDocumento` (com `versaoEsperada`)                                         | só o consultor responsável                                                                                                                              | D-302, D-303, D-722, D-724               |
| `entregar-documento`          | `entregarDocumento`                                                                                                                                                                                                                                 | `esquemaDeEntregarDocumento` (`versao`, `modo`)                                             | prévia: consultor responsável e secundário; entrega: só o responsável                                                                                   | D-172, D-175, D-724, D-859, D-921, D-922 |
| `registrar-visita`            | `executarVisita`                                                                                                                                                                                                                                    | `esquemaDoPedidoDaVisita`                                                                   | consultor da fazenda; só o dono da visita                                                                                                               | D-183                                    |
| `registrar-acao`              | `executarAcao`                                                                                                                                                                                                                                      | `esquemaDoPedidoDaAcao`                                                                     | consultor cria e valida; responsável ou gerente marca feita                                                                                             | D-612                                    |
| `tratar-alerta`               | `executarAlerta`                                                                                                                                                                                                                                    | `esquemaDoPedidoDoAlerta`                                                                   | consultor da fazenda, com justificativa                                                                                                                 | D-151                                    |
| `responder-aprovacao`         | `executarPedido`                                                                                                                                                                                                                                    | `esquemaDoPedidoDeAprovacao`                                                                | compra/venda e abate: dono; transferência e estoque: dono e gerente; nunca quem pediu                                                                   | D-055, D-058                             |
| `gerir-equipe-fazenda`        | `executarEquipe`                                                                                                                                                                                                                                    | `esquemaDoPedidoDaEquipe`                                                                   | dono ou admin da fazenda, nunca sobre si mesmo                                                                                                          | D-058, D-716                             |
| `gerir-contrato`              | `executarContrato`                                                                                                                                                                                                                                  | `esquemaDoPedidoDoContrato`                                                                 | gestor da região e diretoria                                                                                                                            | D-622, D-625                             |
| `registrar-eventos`           | `registrarLancamentos`                                                                                                                                                                                                                              | `esquemaDeRegistrarEventos` (lote de até 50; cada evento pelo `esquemaDoLancamentoDoCampo`) | por lançamento, pela matriz D-058                                                                                                                       | D-206, D-209, D-713, D-956, D-987, D-995 |
| `registrar-aparelho`          | `registrarAparelho` (porta `AutoresDoCampo`)                                                                                                                                                                                                        | `esquemaDeRegistrarAparelho`                                                                | qualquer sessão autenticada; grava o par aparelho × pessoa nas fazendas da pessoa                                                                       | D-956, D-987                             |
| `decidir-lancamento`          | `decidirLancamento`                                                                                                                                                                                                                                 | `esquemaDeDecidirLancamento`                                                                | aprovação: ação `aprovar`, nunca o próprio pedido; revisão: admin ou consultor                                                                          | D-055, D-207                             |
| `recalcular-derivados`        | `recalcularDerivados`                                                                                                                                                                                                                               | `z.strictObject({ fazendaId })`                                                             | só o `service_role`, com a chave que o `pg_net` lê do Vault; recusa sessão de usuário                                                                   | D-993, D-969, D-964                      |

`recalcular-derivados` é a exceção de serviço: não recebe sessão de usuário, confere a chave de serviço no cabeçalho e usa o cliente de serviço; o `pg_cron` chama uma vez por fazenda ativa pelo `pg_net`, e a publicação de documento também dispara o mesmo caso de uso. Cada uma das demais é dividida em `index.ts` (só `servirFuncao(definir…(comporPadroesMaxima()))`) e no arquivo da definição (`editarPadrao.ts`…), que recebe o `ServidorDosPadroesMaxima` (`_compartilhado/padroesMaxima.ts`) e é testado com os repositórios em memória de `@central/aplicacao/testes`. A definição lê o usuário para autorizar (vínculos, perfil, retiros e papéis ativos na equipe Máxima) pelo `lerUsuarioParaAutorizar`, chama o caso de uso e converte o erro com `falhaDoCasoDeUso`: recusa de autorização é 403, falha do banco é 500 `defeito_interno`, o resto é regra (422) com `campo` e `detalhe` quando houver.

**Escrita**: só pelo cliente `service_role` (`SUPABASE_SERVICE_ROLE_KEY`, injetada pelo runtime), depois de autorizar, pelas funções `central.salvar_rascunho_do_padrao`, `central.publicar_padrao_de_manejo`, `central.publicar_tabela_de_forrageiras` e `central.registrar_ajuste_do_padrao_da_fazenda`. Cada uma grava numa transação e escreve a linha de `central.auditoria` com o autor e `via = 'api'` (D-216, ENG-080). Por isso o repositório do padrão é criado **por requisição**, com o id de quem chamou (`casosDeUsoDoAutor(autorId)`).

### Documentos do núcleo (issue 343)

`salvar-rascunho` e `publicar-documento` cobrem a lotação (`carga_suporte`), o planejamento forrageiro (`planejamento_alimentar`), o PAN (`pan`), o calendário sanitário (`calendario_sanitario`) e o plano de tratos (`tratos`). O calendário e os tratos são salvos inteiros a cada gravação (`itens` ou `operacoes`, com a `revisao` lida) e validados contra o cadastro da fazenda: categoria não técnica da versão vigente do padrão de categorias, produto sanitário ativo, insumo ativo, pasto ativo com área oficial e área até a oficial. A definição lê a fazenda (fuso) e quem chama; fazenda que não existe é `sem_vinculo_com_a_fazenda` (403). Os casos de uso vêm ligados em `_compartilhado/documentosDoNucleo.ts`.

- **O servidor recalcula (D-722).** Os esquemas não aceitam nenhum número calculado (campo a mais é 400). Ao salvar, a lotação e o balanço são calculados pelo domínio com os dados do banco; ao publicar, `publicarLotacao` e `publicarPlanejamentoForrageiro` **recalculam de novo** com o rebanho e os padrões de hoje e gravam o resultado e as versões de padrão usadas. O PAN congela o R$/kg da fórmula vigente e o peso do saco (R-08).
- **Conflito de versão (D-724).** `publicar-documento` recebe `versaoEsperada` (a versão vigente que a tela mostrava, ou `null`). Diferente da vigente no banco: 409 `versao_desatualizada`, sem gravar nada. Se outra publicação entrar entre a leitura e a gravação, `central.publicar_documento` recusa com `40001` e a função também responde 409.
- **Publicar de novo é idempotente (ENG-090).** Se a vigente já é a `versaoEsperada + 1`, foi publicada por quem está pedindo e não há rascunho novo, a função devolve 200 com essa versão sem gravar (o caso da resposta perdida na rede).
- **Concorrência otimista nos três documentos (D-724).** `documento.revisao` sobe a cada gravação. Salvar o rascunho da lotação e do planejamento e editar o PAN (`editar_celula`, `editar_cabecas`) levam a `revisao` que a tela leu; a resposta devolve a nova. Revisão diferente da do banco: 409 `rascunho_desatualizado`, sem sobrescrever (duas gravações simultâneas: a segunda recebe 409 e a tela recarrega). A porta `RepositorioDeDocumentos`/`RepositorioDoPan` grava com `revisaoEsperada`, e a publicação confere a revisão lida na mesma requisição, então nada some no meio da publicação.
- **Trava e aprovação (D-171, D-208).** `central.publicar_documento` recusa documento com `requer_aprovacao` (ainda sem fluxo de aprovação: 422 `documento_requer_aprovacao`) e documento travado por outra pessoa (409 `documento_travado`); documento que não existe é `documento_nao_encontrado` (422).
- **Gravação.** `central.salvar_rascunho_de_documento` guarda só a entrada do consultor em `documento_versao.entrada`; `central.publicar_documento` insere as linhas filhas (recomendação, premissas, células, resultado) e só depois marca a versão como publicada, numa transação. As duas marcam `central.autor_id` e `via = 'api'`, e os gatilhos de auditoria gravam cada linha com o autor (D-216).
- **Leitura do documento no servidor.** O conteúdo calculado (`ConteudoDaLotacao`, `ConteudoDoPlanejamentoForrageiro`) não volta do banco inteiro. O repositório do servidor (`repositorioDaLotacaoSupabase.ts`, `repositorioDoPlanejamentoForrageiroSupabase.ts`) lê a entrada guardada de cada versão e **recalcula** o conteúdo pelo domínio (`lerLotacao`, `lerPlanejamentoForrageiro`, ligados em `composicao.ts`). Do lado do servidor, das versões publicadas só se usam o número, a vigência e as versões usadas; o resultado publicado de verdade são as linhas de `carga_suporte_resultado` e `planejamento_alimentar_resultado`. O PAN volta inteiro: a vigente das linhas `pan_*` e o rascunho da entrada.
- **Exceções do repositório.** `RepositorioDeDocumentos.buscar` devolve `Promise` sem `Resultado`: falha do banco vira exceção e 500 `defeito_interno`; recálculo recusado pelo domínio vira `RecalculoRecusado` e 422 com o código do domínio (`_compartilhado/errosDaGravacao.ts`).

### PDF de entrega (issue 355, T-293)

`entregar-documento` gera o PDF de **uma versão publicada** da lotação, do planejamento forrageiro ou do PAN. Rascunho é recusado com 422 `versao_nao_publicada`, nem como prévia.

- **Os números são os gravados na publicação.** O leitor (`leitorDaVersaoParaEntregaSupabase.ts`) lê `carga_suporte_resultado`, `planejamento_alimentar_resultado` e as linhas `pan_*` da versão pedida, sem recalcular; o PAN passa só pelo `calcularPan` do domínio, com o R$/kg e o peso do saco congelados na versão. "sem preço" e "sem peso do saco" aparecem no lugar do número (D-921); o custo em R$ vai no PDF (D-922).
- **Sem navegador.** O PDF é desenhado com `pdf-lib` 1.17.1 em `_compartilhado/adaptadores/pdf-da-entrega/`, com as fontes da marca embutidas em subconjunto pelo `@pdf-lib/fontkit` 1.1.1: Inter 400 e 600 e Newsreader 600, do subconjunto latino OFL do fontsource 5.3.0, convertidas para TTF em `pdf-da-entrega/fontes/` (licenças ao lado). O runtime recebe os arquivos pelo `static_files` da função no `config.toml`. O "≈" e os ícones de faixa são vetores, porque o "≈" não está no subconjunto. O logo é o desenho original de `src/assets/logo.svg` (D-859), e as cores são as do tema claro de `packages/ui/src/tema.css`; os dois são conferidos por teste.
- **Capa e rodapé.** Capa com logo, cliente, fazenda, quem publicou e o comentário da entrega; rodapé em todas as páginas com a versão, a data e o autor da publicação, a data e a hora da geração no fuso da fazenda e "Página N de M".
- **Modos.** `previa` devolve o PDF em base64 e não grava nada. `entrega` guarda o arquivo no bucket privado `entrega` (`<fazenda>/<entrega>.pdf`), calcula o SHA-256 e registra a linha de `central.entrega`; se o registro falhar, o arquivo é apagado. O download é pelo Storage com a sessão de quem tem vínculo com a fazenda (política `entrega_pdf_le_por_vinculo`); não há link com validade nem ciência do cliente (fora do núcleo).
- **Testes.** `textoDoPdf.ts` extrai o texto real das páginas do PDF gerado, e os testes comparam com as linhas publicadas (PostgREST falso). O `textoDoPdf.ts` lê o texto pelo `ToUnicode` das fontes embutidas. O `deno task testar` lê só `src/assets/logo.svg`, `packages/ui/src/tema.css` e a pasta das fontes.

**Idempotência** (ENG-090): editar com o mesmo conteúdo não muda nada nem gera auditoria; repetir a publicação não cria outra versão (o domínio responde `sem_rascunho`, 422, e o banco devolve a versão já criada se o número repetir); repetir o mesmo ajuste devolve o mesmo registro, sem gravar de novo.

### Cadastro do núcleo (issue 342)

As três funções do cadastro seguem o mesmo molde, com o `ServidorDoCadastroDoNucleo` (`_compartilhado/cadastroDoNucleo.ts`). Todo comando traz a **`chave`** (uuid gerado pelo app uma vez e reenviado igual em cada nova tentativa, ENG-090), e o repositório `RepositorioDeCadastroDoNucleo` é criado **por comando** com essa chave (`casosDeUsoDoComando(chave)`).

- **`ajustar-pasto`**: forrageira (pelo **código** do padrão, ex. `braquiarao`, o mesmo que a leitura do núcleo devolve), fração da área efetiva e, opcionalmente, produção potencial, diferimento e oferta de forragem, sempre com justificativa. Responde o suporte novo do pasto para a tela conferir. Grava por `central.guardar_parametros_do_pasto`: a chave vira o `id` do `pasto_parametro`, a linha ativa anterior é inativada, e o gatilho `central.auditar_escrita()` audita a inativação e a linha nova.
- **`registrar-vedacao`**: início, fim e motivo (`vedacao` ou `reforma`). Grava por `central.registrar_vedacao_do_pasto`: a chave vira o `id` do evento `vedacao` e o `periodo_vedacao` aponta para ele.
- **`corrigir-categoria-lote`**: só para lote importado com a linha técnica `a_revisar` e revisão de categoria pendente (D-830). Grava por `central.corrigir_categoria_do_lote_importado`: a chave vira o `id` do evento `mudanca_categoria`, a linha `a_revisar` da composição recebe a categoria e o sexo dela, a versão do lote sobe e a `migracao.revisao_categoria_lote` fecha com categoria, sexo, era, revisor e hora. Repetir a chave devolve a mesma resposta (a função lê a correção já aplicada pelo evento).

Nas três, a função do banco marca o autor e `via = 'api'` na transação (`central.autor_id`, `central.via`) para o gatilho de auditoria, e repetir a mesma chave com o mesmo conteúdo devolve o instante já gravado sem gravar nem auditar de novo; a mesma chave com **outro conteúdo** (outro pasto, lote, período, fração, ajuste ou categoria) é recusada no banco (`unique_violation`) e a função responde **409 `chave_reutilizada`**, nunca 200 com valores que não foram gravados (D-924). A vedação que se sobrepõe a outra ativa do mesmo pasto é recusada (trava por pasto + `exclusion_violation`) e a função responde **422 `vedacao_sobreposta`** (D-331, D-924); a regra é `vedacoesSeSobrepoem` do domínio. As leituras do servidor são `central.ler_lote_para_revisar` (categoria do lote e situação da revisão da importação), o `pasto` ativo com área oficial (sem área, o pasto não serve para o ajuste) e o leitor do padrão do pasto (forrageira na última versão publicada e o padrão de manejo vigente com o ajuste da fazenda).

## Pastas

- `_compartilhado/servir.ts`: a entrada de toda função.
- `_compartilhado/manipulador.ts`, `resposta.ts`, `log.ts` e `autenticacao.ts`: o que é comum, sem plataforma, testado com dependências em memória (`_compartilhado/testes/`).
- `_compartilhado/composicao.ts`: o **único** lugar que cria os adaptadores do servidor (ENG-214).
- `_compartilhado/adaptadores/`: Auth do Supabase (sessão e nível `aal`), consulta do segundo fator (`central.exige_segundo_fator`), escritor de log, relógio, ids, ambiente, cliente `service_role` (`clienteDoServidor.ts`), leitor do usuário para autorizar e os repositórios do padrão de manejo e dos ajustes da fazenda no Supabase.
- `_compartilhado/padroesMaxima.ts`: liga os casos de uso dos padrões às portas (usado pela composição e pelos testes).
- `_compartilhado/testes/`: dependências em memória, cenário dos padrões e um PostgREST falso para testar os adaptadores sem banco.
- `_compartilhado/adaptadores/`: Auth do Supabase, escritor de log, relógio, ids, ambiente, cliente `service_role` (`clienteDoServidor.ts`), leitor do usuário para autorizar, os repositórios do padrão de manejo e dos ajustes da fazenda, o repositório do cadastro do núcleo e o leitor do padrão do pasto no Supabase.
- `_compartilhado/padroesMaxima.ts` e `_compartilhado/cadastroDoNucleo.ts`: ligam os casos de uso dos padrões e do cadastro às portas (usados pela composição e pelos testes).
- `_compartilhado/testes/`: dependências em memória, cenários dos padrões e do cadastro e um PostgREST falso para testar os adaptadores sem banco. Os testes importam os adaptadores em memória direto do arquivo (`@central/aplicacao/testes/cadastroDoNucleoEmMemoria.ts`), nunca pelo índice, que importa o `vitest`.

## Ambiente (D-731, ENG-170)

`_compartilhado/adaptadores/ambiente.ts` valida, com as regras Zod de `@central/contratos`, as variáveis que o runtime do Supabase injeta. `servirFuncao` e a composição dos padrões leem o ambiente antes do `Deno.serve`: com algo errado, a função para na partida com um `ErroInterno` que diz o nome de cada variável com problema, nunca o valor.

| Variável                    | Regra                                                                                                    |
| --------------------------- | -------------------------------------------------------------------------------------------------------- |
| `SUPABASE_URL`              | `https://<projeto>.supabase.co`, ou local (`localhost`, `127.0.0.1` e `kong`, o host do Supabase local)  |
| `SUPABASE_ANON_KEY`         | Obrigatória; chave de serviço (`sb_secret_…` ou JWT `service_role`) no lugar dela é recusada             |
| `SUPABASE_SERVICE_ROLE_KEY` | Obrigatória (ENG-072): só ela grava, depois de autorizar                                                 |
| `SENTRY_DSN`                | Opcional (ENG-152): sem ela, o rastreio fica desligado e nenhum erro é enviado                           |
| `SENTRY_ENVIRONMENT`        | Opcional: `homologacao` ou `producao` (padrão `producao`); separa os ambientes no Sentry                 |
| `SENTRY_RELEASE`            | Opcional: versão mostrada no erro (o ideal é o SHA do commit)                                            |
| `BREVO_API_KEY`             | Opcional (D-1000): chave da API transacional do Brevo; sem ela, o envio responde `email_nao_configurado` |
| `EMAIL_REMETENTE`           | Opcional (D-1000): remetente verificado, `Nome <endereco>` ou só o endereço; sem ele, o envio não sai    |

Só o caminho do 500 (`defeito_interno`) e a exceção não tratada vão para o Sentry, com as tags `funcao` e `requisicao_id`; erro de regra (`Resultado` com falha) não é enviado. O `beforeSend` limpa e-mail, nome e corpo de requisição (ENG-151).

- `_compartilhado/adaptadores/`: Auth do Supabase, escritor de log, relógio, ids, ambiente, cliente `service_role` (`clienteDoServidor.ts`), leitor do usuário para autorizar, os repositórios do padrão de manejo e dos ajustes da fazenda, os leitores do núcleo (pastagem, padrões, rebanho, nutrição; as conversões `linhas*.ts` são as mesmas do app, PR 422) e os repositórios dos documentos do núcleo no Supabase.
- `_compartilhado/padroesMaxima.ts` e `_compartilhado/documentosDoNucleo.ts`: ligam os casos de uso às portas (usados pela composição e pelos testes).
- `_compartilhado/testes/`: dependências em memória, cenários dos padrões e dos documentos do núcleo e um PostgREST falso para testar os adaptadores sem banco. Os testes importam os arquivos em memória de `@central/aplicacao/testes/<arquivo>.ts` direto, nunca o índice (que traz o vitest).

## O que pode e o que não pode importar

- Pode: `@central/aplicacao`, `@central/contratos` e `@central/dominio`, só pelo `index.ts` (ENG-014).
- Não pode: o legado `src/`; e nada fora de `_compartilhado/composicao.ts` importa `_compartilhado/adaptadores/` (regra `function-usa-composicao` do `pnpm arquitetura`).

## Deno e mapa de importações

- O Deno é o **2.1.4**, o mesmo do edge-runtime v1.77.8 da CLI 2.122.1 fixada em `scripts/banco.sh`. Ao subir a CLI, confira o Deno do novo edge-runtime e atualize o CI e o teste `src/__tests__/edgeFunctionsBase.test.ts`.
- `deno.json` mapeia cada `@central/*` para o `index.ts` do pacote e também para a pasta (`@central/dominio/`): sem a entrada de pasta, a CLI do Supabase monta só o `index.ts` no edge-runtime e o resto do pacote some.
- `zod` e `@supabase/supabase-js` têm a mesma versão exata do pnpm; o `deno.lock` é congelado.
- Toda função nova entra no `supabase/config.toml` apontando para este mapa:

```toml
[functions.publicar-documento]
import_map = "./functions/deno.json"
```

### Imports com extensão `.ts`

O edge-runtime **não aceita** import relativo sem extensão (ignora o `sloppy-imports` do Deno). Por isso todo import relativo de `packages/dominio`, `packages/aplicacao` e `packages/contratos` termina em `.ts`. O `deno check` do CI recusa import sem extensão, e o teste `edgeFunctionsBase` roda `node scripts/adicionar-extensoes-ts.mjs --conferir`. Para converter os arquivos de um PR aberto depois de integrar a `main`:

```bash
pnpm extensoes:ts
```

## Rodar localmente

Com o Deno 2.1.4 instalado, dentro de `supabase/functions`:

```bash
deno task verificar
deno task testar
```

Sem o Deno instalado:

```bash
docker run --rm -v "$PWD":/repo -w /repo/supabase/functions denoland/deno:alpine-2.1.4 deno task testar
```

## Testes

Job `edge-functions` do CI, bloqueante: `deno check` do domínio, da aplicação, dos contratos e do `_compartilhado` (ENG-011), e os testes de contrato (`*.test.ts`, com `Deno.test` e a decisão no nome, ENG-005 e ENG-103). Cada função nova traz os seus testes de contrato: entrada válida, inválida (400), sem autenticação (401), sem permissão (403), idempotência e o formato da resposta.

## Métricas e alertas

As linhas de log alimentam a duração e as falhas por função (ENG-153). O envio de erros ao Sentry (ENG-152) entra numa tarefa própria, como adaptador do `_compartilhado`.
