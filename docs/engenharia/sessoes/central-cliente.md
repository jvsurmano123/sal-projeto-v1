Você é dona da área CLIENTE E PLANOS. Entregue em ordem, subindo à `main` a cada bloco:

1) NÚCLEO DE VERDADE. Hoje, com a flag `VITE_FLAG_NUCLEO=ligada`, só os leitores de pastagem, padrões, rebanho e nutrição usam Supabase; `apps/central/src/app/composicao*.ts` ainda usa memória em vínculos, cadastro de pastos, documentos da lotação, PAN, planejamento, ajustes, importação, forrageiras e resumo da entrega. Ligue tudo às leituras com RLS e às Edge Functions já prontas (`ajustar-pasto`, `registrar-vedacao`, `corrigir-categoria-lote`, `salvar-rascunho`, `publicar-documento`, `entregar-documento`, `editar/publicar-forrageiras`, `editar/publicar-padrao`, `ajustar-padrao-fazenda`, `concluir-revisao-importacao`). Crie a função que faltar (ex.: cadastrar/alterar/inativar pasto). A tela envia a `revisao` que leu; em conflito avisa, não sobrescreve. O PAN (`usePanDaFazenda`) não deve reler a revisão logo antes de salvar.
2) PÁGINA DO CLIENTE completa em abas (D-841): T-200, T-201, T-210 a T-216, T-220 a T-224, T-230 a T-236, T-240 a T-242, T-250 a T-252, T-260 a T-265, T-270 a T-273, T-280 a T-284 e T-290 a T-294 (inclua paridade, seção 11). PC e, onde houver prancheta, celular. Todas navegáveis; o que tiver back-end pronto ou simples fica real; o resto funciona com dados de exemplo atrás de porta, marcado claramente como "dados de exemplo" e listado no relatório.

Áreas das outras sessões: Campo T-500 a T-592; Consultor/gestão/dono T-001 a T-121, T-300 a T-411, T-600 a T-613 e cascas.
Migrations: versões 20261203100000 a 20261203199999. Banco próprio: crie a rede docker `central-cliente` (subnet 172.29.55.0/24, opção com.docker.network.bridge.host_binding_ipv4=127.0.0.1) e use `CENTRAL_BANCO_PROJETO=central-cliente CENTRAL_BANCO_DESLOCAMENTO=4000` com `pnpm banco:subir --network-id central-cliente` (ver `docs/supabase-local.md`); derrube quando não usar. `banco.gerado.ts` em conflito: regenere com `pnpm banco:tipos`, nunca à mão.

Pronto quando: todas as telas acima abrem por navegação; o fluxo real pasto → lotação → planejamento → PAN → publicar → PDF funciona no navegador contra o banco isolado com consultor, e é negado para gerente e para consultor de outra fazenda; testes verdes; tudo na `main`. Termine com uma tabela tela × (real | dados de exemplo | falta), dúvidas para o dono e o que não validou.

# Contexto e regras

Repo `jvsurmano123/sal-projeto-v1`. Central Máxima (`apps/central`, `packages/*`, `supabase/*`) é a reconstrução do app Sal (`src/`, em produção com 15 fazendas). O dono quer HOJE (03/12/2026) todas as telas navegáveis, tudo codado, e o back-end validado. O modelo antigo (uma issue pequena por PR) foi abandonado: 3 sessões, cada uma dona de uma área inteira, integrando direto na `main`. Toda a base anterior (PRs do Núcleo e do Campo) já está na `main` (f96255ad), com banco, Deno, telas e builds testados.

Leia antes: `AGENTS.md`, `docs/engenharia/manual.md`, ADR 0010, `DESIGN.md`, `GLOSSARY.md`, `docs/produto/central-maxima/inventario-de-telas.md`, as D-xxx citadas em `decisoes-de-produto.md` e o diário da sua área em `docs/produto/central-maxima/prototipos/`. Visual: pranchetas aprovadas no Paper (MCP `paper`, arquivo Central Máxima; carregue `get_guide` primeiro). Se o MCP não abrir, use o diário + DESIGN.md e anote no final quais telas ficaram sem conferência. As issues do GitHub servem só de consulta de regra e critério de aceite; não mova quadro, não abra PR por tarefa.

Regras do repo: camadas domínio/aplicação/adaptador; nenhum comentário no código; sem skip/only; sem relaxar lint; arquivos até 250 linhas; regra de negócio com teste; valores sem base aparecem como "sem pesagem"/"estimado"; R$ só para quem pode ver. Nunca invente regra: se faltar decisão, use a proposta do protótipo e registre a dúvida no relatório final.

Integração: trabalhe na branch do seu worktree e suba à `main` a cada bloco que funcione: `flock /var/lock/central-merge.lock bash -c 'git fetch origin && git merge --no-edit origin/main && pnpm exec tsc -b && git push origin HEAD:main'`. Nunca force, rebase ou squash. O CI está desligado: antes do push rode tsc, eslint do que mexeu, `vitest run --changed origin/main --maxWorkers=2`, prettier; com Edge Function, os testes Deno (`npm i deno@2.1.4` em pasta temporária e `deno task verificar|testar` em `supabase/functions`); com migration, o banco. Commit como `jvsurmano123 <fastdropbrasil+perfect@gmail.com>` com a linha Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>. Para não conflitar com as outras sessões: coloque suas rotas, composição de casos de uso e barrels em arquivos próprios da área, e em `rotas.tsx`, `composicao.ts` e `index.ts` acrescente só uma linha; não mexa na área das outras.

Proibido: tocar produção (Supabase remoto é só leitura e nem é necessário; Vercel não), `src/` do app Sal, dados reais, rodar workflows, containers ou bancos de outros projetos, `docker prune`, `pkill` por nome, bancos fora de 127.0.0.1. Nunca exiba ou commite chaves. A VPS tem 4 vCPU e 15 GB: no máximo 2 subagentes seus ao mesmo tempo (Sonnet para telas; o modelo da sessão para cálculo, permissão e banco), `--maxWorkers=2`, e revise você mesmo o que o subagente entregar.

## Estado na migração (03/12/2026)

Branch `claude/central-cliente-17a72b`. Tudo o que está abaixo como feito já está na `main` (último envio: `10110f78`).

### Feito

- Servidor:
  - funções `guardar-pasto` e `inativar-pastos`;
  - ação `preencher_com_uso_atual` do PAN;
  - `salvar-rascunho` e `publicar-documento` para `calendario_sanitario` e `tratos` (D-353, D-327), com as migrations `20261203100000` e `20261203110000`;
  - testes SQL e Deno das funções novas.
- Permissões novas na matriz: editar o calendário sanitário e os tratos (consultor responsável e secundário); publicar (só o responsável).
- Navegador com a flag `nucleo` ligada: leituras por RLS e gravações por função, em `apps/central/src/plataforma/supabase/nucleo/`.
- Abas do cliente com rotas e a porta `paginaDoCliente`. Cada grupo usa o leitor real quando existe e o de exemplo quando não.
- Telas reais (leitura):
  - Estoque · Saldos;
  - Planos · Calendário sanitário;
  - Pastagem · Tratos culturais;
  - Rotina · Ações do cliente.
- Telas reais (gravação): Calendário sanitário (T-241).
  - Cada célula abre um diálogo com produto, dose, unidade e obrigatório.
  - Salvar manda o rascunho inteiro com a revisão lida.
  - Publicar leva a versão lida.
- Tratos culturais (T-233), leitura e gravação:
  - Lê a versão publicada (`trato_operacao_vigente`), o rascunho do documento e os eventos `trato_executado` da safra, agregados por pasto com data, autor, área e quantidade.
  - Operação nova, edição e pastos com área entram no diálogo; salvar manda o rascunho inteiro com a revisão lida e o gravador gera o id da operação nova.
  - Publicar leva a versão lida; a tela avisa quando a operação do mês passado não terminou.
- Ações do cliente (T-261), leitura real:
  - Lê `acao_do_plano` por RLS e o nome do responsável na RPC `pessoas_da_fazenda`.
  - Atrasada, vence ou aberta sai do prazo no dia da fazenda; feita e validada viram o contador do ano; cancelada não aparece.
  - Concluir e criar ação continuam simulados até a gravação por `registrar-acao` ser ligada na sessão Gestão.
- Configurações da fazenda (T-284), leitura e gravação:
  - Lê `configuracao_da_fazenda` (peso do saco e capacidade do veículo em kg), o nome da `fazenda` e as raças ativas de `raca_fazenda`.
  - A capacidade aparece em sacos (kg ÷ peso do saco) e volta para kg (sacos × peso) ao salvar.
  - Salvar chama `salvar-configuracao-fazenda` com `chave` nova; a recusa por perfil e a validação do servidor aparecem na tela com o caminho de saída.
  - As raças ficam só leitura no modo real: não há função para editá-las ainda.
- As demais abas mostram dados de exemplo, com o aviso "Dados de exemplo", e só simulam a gravação.
- Fluxo real validado no navegador (03/12), `apps/central/tests/nucleo/fluxoDoConsultor.spec.ts`, 5 testes verdes com o banco local semeado:
  - consultor: novo pasto → lotação publicada v1 (com a recomendação geral, D-099) → planejamento publicado v1 (com a recomendação do consultor, D-349) → PAN 2026 editado e publicado v2 → entrega real v2 pela Edge Function `entregar-documento` → "Baixar PDF" com download do arquivo;
  - gerente da fazenda: fica no portão de acesso ("Seu acesso é pelo app atual") e não abre o PAN nem vê ação de publicar;
  - consultora B: "Esta fazenda não está na sua carteira".
- Correções do bloco:
  - o PAN lê custo por kg da view `central.pan_suplemento_custo` (recado da sessão Campo); antes a leitura falhava para quem não pode ver `pan_suplemento.custo_kg`;
  - o link "Entregar vN" do PAN abre a entrega real (`entregar/:versao?ano=…`); a tela provisória `pan/entrega` foi apagada;
  - o PDF da entrega mede texto pela tabela de avanços da própria fonte (fontkit) em vez de `widthOfTextAtSize`; a geração do PAN caiu de ~2,2 s para ~0,5 s de CPU e deixou de estourar o limite do edge runtime local.
- Para repetir o e2e: `pnpm banco:semear` e apagar `auth.mfa_factors`/`auth.mfa_challenges` antes (o seed não limpa esses fatores e o login cai na segunda confirmação).
- Todas as telas da área abrem por navegação de verdade, clicando nas abas do cliente:
  - o teste "T-200 a T-294 · todas as telas da página do cliente abrem por navegação", em `apps/central/tests/nucleo/fluxoDoConsultor.spec.ts` com a varredura em `telasDaPaginaDoCliente.ts`, entra como consultor e aproveita o autenticador já ligado pelo teste do fluxo; abre as 9 abas e percorre as 41 telas pelos links internos, conferindo o título de cada uma e o detalhe do lote L-08 (T-211);
  - o teste marca quais telas ainda mostram o aviso "Dados de exemplo";
  - 30,3 s no total contra o banco local, na rodada final com os 5 testes verdes; a varredura anterior, que recarregava a página inteira por rota, gastava ~25–40 s por tela.

### Tabela final tela × situação (03/12)

| Tela | Situação |
|---|---|
| T-200 PBC | dados de exemplo |
| T-201 Linha do tempo | dados de exemplo |
| T-210 Lotes / T-211 detalhe do lote | dados de exemplo |
| T-212 Projeção de rebanho | dados de exemplo |
| T-213 Lotes encerrados | dados de exemplo |
| T-214 Cadastro de lotes em massa | dados de exemplo |
| T-215 Históricos do rebanho | dados de exemplo |
| T-216 Compras e vendas | dados de exemplo |
| T-220 PAN | **real**: leitura, edição, salvar rascunho, publicar, entrega do PDF e histórico de versões |
| T-221 Fechamento de consumo | dados de exemplo |
| T-222 Fórmulas | dados de exemplo |
| T-223 Dieta planejada | dados de exemplo |
| T-224 Confinamento | dados de exemplo |
| T-230 Mapa / Pastos | mapa de exemplo; cadastro de pastos **real** (guardar-pasto e inativar-pastos) |
| T-232 Carga suporte | **real** (leitura; publicar pela barra do documento) |
| T-233 Tratos culturais | **real**: leitura e gravação (salvar rascunho e publicar) |
| T-234 Planejamento forrageiro | **real**: leitura e gravação (editar e publicar forrageiras) |
| T-235 Áreas integradas e chuva | dados de exemplo |
| T-236 Análise de pastagens | dados de exemplo |
| T-240 Plano Tático | dados de exemplo |
| T-241 Calendário sanitário | **real**: leitura e gravação |
| T-242 Metas | dados de exemplo |
| T-250 Saldos de estoque | **real**: leitura por RLS (R$ só para quem vê) |
| T-251 Projeção de insumos | dados de exemplo |
| T-252 Tabela de preços | dados de exemplo |
| T-260 Visitas | dados de exemplo |
| T-261 Ações do cliente | **real**: leitura; concluir e criar seguem simulados |
| T-262 Alertas | dados de exemplo |
| T-263 Revisões de sincronização | dados de exemplo |
| T-264 Sugestões de correção | dados de exemplo |
| T-265 Histórico de distribuições | dados de exemplo |
| T-270 Entregas | dados de exemplo |
| T-271 Cofre | dados de exemplo |
| T-272 Dossiê de crédito | dados de exemplo |
| T-273 Retrospectiva | dados de exemplo |
| T-280 Estrutura | dados de exemplo |
| T-281 Ajustes locais | **real**: leitura do padrão e ajuste por `ajustar-padrao-fazenda` |
| T-282 Contrato | dados de exemplo |
| T-283 Importar pastos | dados de exemplo |
| T-284 Configurações da fazenda | **real**: leitura e gravação |
| T-290 a T-294 barra do documento | **real no PAN e na lotação/planejamento**: publicar, entregar, histórico; aprovação do consultor marcado segue só desenhada |

Nenhuma das 41 telas das abas está faltando: todas abrem. O que falta é ligar as 31 telas de exemplo (contando o detalhe do lote, que abre pelo link da lista) às tabelas que ainda não têm leitor (Estoque · projeção e preços; Rotina · visitas, alertas, revisões, sugestões, distribuições; Documentos; Cadastro · estrutura, contrato, importação; Rebanho e nutrição de exemplo).

**Não validado nesta rodada:**
- A navegação foi exercitada na densidade de escritório (1440 × 900); a página do cliente no celular não foi conferida no navegador.
- O Paper não foi reconferido tela a tela nesta rodada; vale o diário de protótipos + `DESIGN.md`. Onde o Paper diverge do código já está registrado nas dúvidas abaixo.
- As telas de exemplo não têm gravação real: os botões simulam e nada é enviado ao banco.
- A aprovação do consultor marcado (T-292) está desenhada, mas não ligada a função de servidor.

### Falta

- Ligar as telas que ainda são de exemplo (tabela acima): Estoque · projeção e preços; Rotina · visitas, alertas, revisões, sugestões e distribuições; Documentos; Cadastro · estrutura, contrato e importação; Rebanho e nutrição de exemplo (as tabelas que faltam são da sessão Gestão).
- Aplicar a migration e as funções novas no projeto de teste `central-maxima-teste`, combinando antes com a sessão "Projeto central máxima no Supabase".

### Testes (03/12, depois do merge com a `main`)

- `tsc`, `lint:central`, `verificar:comentarios`, `arquitetura` e `prettier --check`: ok.
- vitest do app: 764 testes, todos passam. O teste do PAN "colar do Excel" falha às vezes por lentidão na suíte inteira e passa sozinho.
- `test:aplicacao`: 459 ok. Deno: 100 ok. Banco do zero + `banco:testar` + `banco:tipos:conferir`: ok.
- `test:dominio`: todos os testes passam, mas a cobertura de ramos fica em 89,26% (mínimo 90%). A queda vem de `packages/dominio/src/campo` (arquivos `aplicar*` e lançamentos), que são da sessão Campo; o domínio está idêntico à `main`. Os arquivos desta sessão ficam entre 94% e 100%.

### Recados das outras sessões

- Campo (issue 439): usuário logado não lê mais `custo_kg` de `insumo_fazenda` nem de `pan_suplemento`; quem vê R$ lê `central.insumo_custo` e `central.pan_suplemento_custo`. Feito: `repositorioDoPan.ts` já lê `pan_suplemento_custo`; os leitores da nutrição foram conferidos.
- Campo: a cobertura de ramos do domínio (acima) precisa de testes nos arquivos do Campo.

### Dúvidas para o dono (adotada a opção segura)

- **Calendário sanitário:**
  - O Paper mostra só o nome do produto na célula, mas o banco precisa de dose e unidade. Adotado: diálogo com produto, dose, unidade e obrigatório.
  - Célula obrigatória fica travada no modo de exemplo; no modo real o consultor pode editar, porque é ele quem marca o obrigatório.
  - No modo real, categoria sem nenhum mês mostra as células (em vez da linha vazia do Paper) para dar como começar o calendário.
  - "Aplicar modelo…" some no modo real porque ainda não há modelos no banco.
- Épocas do calendário fixas: águas de outubro a março, seca de abril a setembro.
- Pasto não tem `revisao`: duas pessoas alterando o mesmo pasto não geram aviso.
- Início das épocas e fuso do ano do plano fixos (novembro, 150 dias; America/Cuiaba).
- O nome de quem publicou aparece como "Equipe Máxima" quando o RLS não deixa ler.
- Tratos aceitam insumo ativo de qualquer tipo e recusam pasto sem área oficial.
- **Tratos culturais:**
  - O ano do plano é o ano da fazenda + 1 e a safra é escrita `2026/27` (outubro a setembro).
  - O insumo é obrigatório mesmo em operação mecânica (roçada, por exemplo); a quantidade planejada é área × dose em kg.
  - Uma operação do mês anterior aparece "Atrasada" enquanto a área executada não fecha a planejada; a execução conta só os pastos do plano.
- **Ações do cliente:**
  - "Vence logo" são os 7 dias antes do prazo; o resto fica "Aberta". Não existe estado "em andamento" no banco.
  - Visitas e alertas ficam de exemplo porque o RLS deles esconde `usuario_fazenda` e `dono_cliente` (tabelas da sessão Gestão).
- **Configurações da fazenda:**
  - Sem configuração gravada, o formulário abre com 30 kg de peso de saco (padrão da Máxima) e capacidade 0, que a validação pede para preencher.
  - A capacidade é editada em sacos e guardada em kg (sacos × peso do saco); o peso do saco é limitado a 100 kg e a capacidade a 100.000 kg pelo servidor.
  - As raças só leem `raca_fazenda`; editar raças ainda não tem função nem Edge Function.
- **Fluxo do PAN:** "Preencher com o uso atual" só vale no primeiro PAN da fazenda (spec 0006, P-02); com o PAN 2026 publicado do seed, o rascunho de 2027 não mostra a prévia. Adotado: o e2e edita uma célula do PAN 2026 e publica a v2.
- **Acesso do gerente:** o gerente da fazenda não entra na Central (portão "Seu acesso é pelo app atual"), então a recusa é total, não só de publicar. Se o dono quiser que ele leia, falta decidir o papel.
- "Registrar nascimento" pede o lote ou abre de dentro dele? "Ver como o cliente" mostra só as entregas recebidas?

### Só existe na VPS

- Banco local `central-cliente` (recriável com `banco:subir`). Nada a guardar.
