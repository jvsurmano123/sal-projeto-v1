# Ambientes e variáveis (Supabase + Vercel)

O app lê duas variáveis na hora do build: `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
Elas **não ficam mais no repositório** (o arquivo `.env` saiu do git). Cada ambiente tem as suas.

## Para quem desenvolve

1. Copie o modelo: `cp .env.example .env.local`.
2. Suba o Supabase local (`pnpm banco:subir` e `pnpm banco:testar`) e use `http://127.0.0.1:54321` com a chave anon do
   `pnpm banco:status` (`Project Settings > API` no painel, quando for um projeto da nuvem). Não há ambiente de
   homologação; o banco de desenvolvimento é o Supabase local, e a produção nunca é usada (D-997, ENG-082).
3. `pnpm install --frozen-lockfile` e `pnpm dev`.
4. Em Ajustes > Perfil o app mostra "Conectado a: <projeto>.supabase.co". Confira antes de testar.

O `pnpm run build` roda antes `scripts/verificar-env.mjs`: se faltar variável, se a URL não for
`https://<projeto>.supabase.co` (ou `localhost`), ou se a chave for de serviço (`service_role`/`sb_secret_`),
o build falha com a explicação. Os testes (`pnpm test:run`) usam valores fictícios e não dependem de `.env`.

## Sem homologação (regra do dono desde 20/12/2026)

O projeto `central-maxima-teste` (ref `znbkwjirbxcnujlgzkfa`) está fora do ar e **não será recuperado**: não existe mais ambiente de homologação, e ninguém cria, semeia ou testa nele.

- **Desenvolvimento e provas de banco:** rodam no Supabase local e no CI (`pnpm banco:subir` + `pnpm banco:testar`), aplicando as sementes apenas ao banco local. A produção (`ayilvxvjutisbaukhmyw`) nunca é usada por agente para teste, leitura ou escrita (D-997, ENG-082). O app antigo (`vyqhrmmhimrrmdufnzdn`) e o `omnbwnwskhckqgekqidx` também nunca são destino de migration, Vault, função ou teste.
- **Produção:** é o único ambiente remoto e só recebe migration pelo `Publicar`, com aprovação explícita do dono.
- **Prova antes do deploy:** como não há rede de segurança depois, o deploy direto exige CI verde no SHA com os jobs de banco e E2E rodados e aprovados naquele código (job pulado por filtro de caminho não conta), QA e Revisor aprovados, e migrations classificadas sem nenhuma fora da lista de permitidos.
- **Pós-deploy:** a Infra confere site, login, Edge Functions e logs de erro da produção e reporta ao Boss com evidência; qualquer regressão vira incidente de risco alto com PR de reversão, e rollback só com OK do dono.
- **Faixa "Ambiente de validação":** fica restrita ao código de `VITE_AMBIENTE=homologacao`; o build de produção não pode conter esse texto (`scripts/verificar-faixa-de-ambiente.mjs`).

## Para o dono: passo obrigatório na Vercel (ANTES de unir o PR do #10)

O deploy de produção lia as variáveis do `.env` do repositório. Sem ele, a Vercel precisa tê-las no painel.

1. Vercel > projeto **rotasmaxima** > Settings > Environment Variables.
2. Cadastre `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` para **Production** (use os valores de produção
   do painel do Supabase: Project Settings > API; a chave é a **anon/publishable**, nunca a `service_role`).
3. Para **Preview** e **Development**, o ideal é um projeto Supabase de teste (staging), para que revisar um
   PR não mexa no banco real. Enquanto não houver staging, é possível repetir os valores de produção, sabendo
   que os previews usarão o banco real.
4. Só então una o PR. Se esquecer o passo 2, o build falha na Vercel ("configuração do Supabase inválida"),
   o deploy não é publicado e **a versão atual continua no ar**. Cadastre as variáveis e use "Redeploy".

## Central Máxima (`apps/central`) e Edge Functions

A Central tem o seu modelo, `apps/central/.env.example` (copie para `apps/central/.env.local`), com
`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` e `VITE_ENDERECO_DO_APP_ATUAL`, obrigatórias, e as flags
`VITE_FLAG_BLOCO_CAMPO` e `VITE_FLAG_NUCLEO`, opcionais. As regras são as mesmas do app atual e ficam em
`@central/contratos` (#211): sem uma variável obrigatória, com URL fora de `https://<projeto>.supabase.co`
(ou local) ou com chave de serviço, o `dev`, o `build` e o `preview` param na partida dizendo o nome da
variável, nunca o valor. No projeto da Vercel da Central, as três obrigatórias entram em **Production** e só nela:
o site sobe pelo pipeline, com `vercel pull --environment=production` (o Preview fica desligado em cada variável). As
Edge Functions validam `SUPABASE_URL` e `SUPABASE_ANON_KEY`, injetadas pelo Supabase, antes de atender
(`supabase/functions/README.md`).

## Central Máxima em produção

A Central publica num **projeto de produção próprio** (D-1002), num endereço da Vercel separado do app atual. A
publicação é **manual**, por `workflow_dispatch` na `main`, quando o dono aprova e o Boss dispara. Desde 20/12/2026
não há homologação: o deploy sai da `main` verde **direto para a produção** (regra v7, D-998, D-1024), com
`pular_homologacao=true` — que já é o padrão do input no workflow.

| Ambiente | Projeto Supabase | Projeto da Vercel |
| --- | --- | --- |
| Produção (D-1005, D-1006) | `ayilvxvjutisbaukhmyw` (`central-maxima-producao`, `us-west-2`) | `central-maxima` (`prj_4VjkuG2AoGiqcdcTy0jx6o1Vu8g4`) |

O antigo projeto de homologação (`znbkwjirbxcnujlgzkfa`, `central-maxima-teste`) e o site `central-maxima-homologacao`
(`prj_obqeOO1AiKKVMJYmyKsjM1yrvEIo`) estão fora do ar e não são mais usados. O projeto do app antigo
(`vyqhrmmhimrrmdufnzdn`) e o `omnbwnwskhckqgekqidx` **nunca** são destino de migration, de Vault nem de função: o
aplicador e os scripts do pipeline recusam os dois pelo ref.

### O workflow de publicação

[`.github/workflows/publicar.yml`](../.github/workflows/publicar.yml) substitui o `migrations-nucleo-producao.yml` e o
`fumaca-central.yml`. Ele **não dispara sozinho**: só roda por `workflow_dispatch` na `main` (D-1024), no environment
do ambiente, em fila (`concurrency: publicar`, `cancel-in-progress: false`). O SHA é o do disparo, e o primeiro job
confere se ele ainda é a ponta da `main`.

Em produção, nesta ordem, e para no primeiro passo que falhar:

1. **Classificar** as migrations pendentes contra a lista de permitidos (abaixo). Se alguma desvia, a execução para
   no job `*-aprovar-destrutivas`, que usa o environment `producao-destrutiva` e espera o dono aprovar.
2. **Aplicar** as migrations (`scripts/aplicar-migrations-nucleo.mjs --aplicar`). O aplicador confere a lista de novo
   antes de gravar: sem a aprovação do passo 1, ele recusa.
3. **Vault do `pg_net`** (`scripts/gravar-vault-do-pg-net.mjs`).
4. **Expor o schema `central`** na API (`scripts/expor-schema-central.mjs`).
5. **Publicar todas as Edge Functions** com a CLI fixada em `2.122.1`.
6. **Build do site no Actions** e `vercel deploy --prebuilt --prod`, com `--meta sha_da_execucao=<sha>`.
7. **Fumaça** (`FUMACA_*`) da produção, quando cadastrada; sem os segredos, o passo é pulado com aviso.
8. **Sonda das funções**: cada função tem de responder 204 ou 401, nunca 404.

Antes de tudo, o pipeline confere se o SHA da execução ainda é a **ponta da `main`** (`git ls-remote`). Se não for
— um "Re-run" de uma execução antiga, por exemplo —, ele emite `::warning::` e termina verde sem publicar nada, para
não devolver funções e site a código velho.

Cada job que tem `needs` traz um `if:` próprio, com `!cancelled()` e o resultado do job anterior. Sem isso o GitHub
propaga o "skipped" pela cadeia de `needs`, mesmo transitivamente (A2.2). Os jobs `*-aprovar-destrutivas` podem ser pulados, e quem depende deles aceita `success` **ou** `skipped`.

**Sem homologação (padrão):** o disparo com `pular_homologacao=true` — que é o default do input — pula os três jobs `homologacao*`; a produção confere a ponta da `main`, a cota, as aprovações e a sonda como sempre. Os jobs de homologação restam no arquivo apenas como legado desativado: não use `pular_homologacao=false`.
**Conferências do checklist (itens 1 e 2):** antes de classificar, `producao-avaliar` roda `scripts/conferir-antes-da-producao.mjs`, só leitura: barra com km duplicado por visita (o índice único do #590 falharia) ou alerta publicado com vigência futura.
O log mostra só a contagem; se a tabela ainda não existe (migration pendente), a conferência passa.

Com o deploy direto, a produção não espera job de homologação. O resumo da execução tem só nomes de passo, códigos e
totais: nenhum nome de fazenda, pessoa ou valor.

A CLI do Supabase é a `2.122.1`, a mesma de `scripts/banco.sh` e do `supabase/functions/README.md`, e a da Vercel é
fixada por versão exata no próprio workflow (`vercel@68.9.0`). Toda action de terceiro é fixada pelo SHA (D-1004).

### Environments e nomes cadastrados

Os environments ativos restritos à `main` são `producao` e `producao-destrutiva`; o antigo `homologacao` está desativado e não deve receber deploy. Pela API do GitHub, **os dois têm `required_reviewers` (a conta do dono)**. Pela regra do dono (manual-maxima v8, §3 item 10), o Boss aprova o environment `producao` automaticamente em nome do dono; `producao-destrutiva` continua exigindo o OK explícito do dono e **nenhum segredo** — é só a trava.

**A aprovação é por job, não por execução.** O `required_reviewers` do environment vale para cada job que o referencia. Em 20/12/2026, na execução `50597964050` (`1b82bb41`), `producao-avaliar` foi aprovado e terminou às 07:45:17 UTC, mas `producao` só começou às 07:55:19 UTC, depois de uma segunda aprovação: o job ficou cerca de 10 minutos em `waiting` porque os dois jobs usavam `environment: producao`. O runbook é aprovar cada job que pedir: o Boss aprova em nome do dono por script, em segundos — na execução `50623159244` (`95f50a57`), as duas aprovações por script levaram menos de 1 minuto e o run terminou `success`.

**Não criar environment `producao-avaliar` sem revisor.** Em 20/12/2026 o Boss decidiu não cadastrar `BANCO_URL` num environment sem revisor: seria a credencial de escrita da produção fora da trava, e o usuário read-only não é compatível com o parser atual (`scripts/importacao-app-atual/destino.mjs` exige `postgres.<ref>` no Session pooler, e o host direto `db.<ref>.supabase.co` só resolve IPv6, que o runner do GitHub não tem). O environment vazio `producao-avaliar` criado durante a avaliação foi apagado; se no futuro houver um usuário read-only compatível, a proposta pode ser reaberta.

Segredos e variáveis do environment `producao`:

| Nome | Tipo | `producao` |
| --- | --- | --- |
| `SUPABASE_ACCESS_TOKEN` | secret | token do projeto de produção |
| `SUPABASE_PROJECT_REF` | variável | `ayilvxvjutisbaukhmyw` |
| `BANCO_URL` | secret (Session pooler) | conexão do projeto de produção |
| `SUPABASE_SECRET_KEY` | secret | chave secreta da produção |
| `VERCEL_TOKEN` | secret | token do time |
| `VERCEL_ORG_ID` | variável | `team_ndhFCg3fEeT54N5OMicQA9rw` |
| `VERCEL_PROJECT_ID` | variável | `prj_4VjkuG2AoGiqcdcTy0jx6o1Vu8g4` |
| `FUMACA_EMAIL`, `FUMACA_SENHA`, `FUMACA_SEGREDO_TOTP` | secret | conta de teste própria (opcional) |
| `FUMACA_FAZENDA` | variável (opcional) | fazenda que a fumaça abre |

O segredo antigo `PRODUCAO_BANCO_URL` foi apagado; o aplicador lê `BANCO_URL`. **Sem os `FUMACA_*`, o passo de fumaça é pulado com um aviso** (`::warning::`) e a publicação segue; quando houver conta de teste, basta cadastrar os três segredos.

Nenhuma função publicada usa segredo próprio hoje: `SUPABASE_URL`, `SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY` são
injetadas pelo runtime do Supabase. O adaptador de e-mail já lê `BREVO_API_KEY` e `EMAIL_REMETENTE` (seção
"E-mail (Brevo)"), e o de push lê `PUSH_VAPID_CHAVE_PUBLICA`, `PUSH_VAPID_CHAVE_PRIVADA` e `PUSH_VAPID_CONTATO` (D5); quando o B1 e o B4 ligarem o envio, os dois segredos entram nos environments e no passo de
publicação das funções. Não há passo vazio esperando por isso.

### Lista de comandos permitidos nas migrations

O classificador (`scripts/classificar-comandos.mjs`) lê cada comando da migration. Só passa o que **acrescenta** e não
altera nem remove o que já existe:

- `CREATE` de tabela, índice, view (inclusive `OR REPLACE`), função (inclusive `OR REPLACE`), política, gatilho,
  schema e tipo;
- `ALTER TABLE ... ADD COLUMN` anulável ou com padrão, `ADD CONSTRAINT`, `ENABLE`/`FORCE ROW LEVEL SECURITY`,
  `ALTER COLUMN ... SET DEFAULT`;
- `GRANT`, `REVOKE`, `INSERT` de semente, `SELECT` (inclusive `cron.schedule`, `set_config`), `COMMENT ON` e
  `NOTIFY`;
- **troca no mesmo arquivo**: `DROP POLICY`/`DROP TRIGGER` (ou `cron.unschedule`) seguido de `CREATE POLICY`/
  `CREATE TRIGGER` (ou `cron.schedule`) com o **mesmo nome e na mesma tabela**.

Desviam: `DROP` sem a recriação correspondente, `UPDATE`, `DELETE`, `TRUNCATE`, `ALTER COLUMN TYPE`, bloco `DO`,
`RENAME`, `SET NOT NULL`, `DROP COLUMN`, `DROP CONSTRAINT`, `DISABLE ROW LEVEL SECURITY` e qualquer comando que o
classificador não reconheça (falha fechada). A regra é a mesma nos dois ambientes.

**O que a classificação não pega.** A lista é conferida por **sintaxe**, comando a comando: ela pega engano, não
má-fé. Uma função criada na própria migration e chamada dentro de um comando permitido — `INSERT ... SELECT f()`,
`DEFAULT f()`, `CHECK (f())` — não é detectada, porque o comando de fora está na lista e o corpo da função não roda
no momento da migration. A barreira contra efeito colateral escondido dentro de função continua sendo a revisão do
PR (D-1004) e o manual (ENG-078, `SECURITY DEFINER` com linha em `supabase/SEGURANCA.md`).

**Primeira publicação.** As 77 migrations que já estão na `main` incluem `UPDATE` de semente, blocos `DO`, `DROP
CONSTRAINT` e `ALTER COLUMN TYPE`. Por isso o primeiro `Publicar` para uma vez em `producao-destrutiva` para o dono
aprovar, em cada ambiente. Dali em diante, só uma migration nova fora da lista volta a pedir aprovação; o
classificador lista no log e no resumo qual arquivo e qual comando desviou.

### Vault do `pg_net`

Depois de aplicar as migrations, o pipeline grava no Vault do projeto, de forma idempotente (`vault.create_secret`
para o que falta e `vault.update_secret` para o que existe, pelo nome):

| Nome no Vault | Valor |
| --- | --- |
| `central_url` | `https://<ref>.supabase.co` |
| `central_chave_secreta` | o `SUPABASE_SECRET_KEY` do environment |

O valor vai por `COPY ... FROM STDIN`, não na instrução SQL, e o script nunca imprime nem devolve o segredo: um erro
do banco não tem como ecoar o valor no log. Nada disso entra em migration — a migration do D1 só lê o Vault.

### Expor o schema `central` na API

O projeto de produção nasce sem o `central` nos schemas expostos. Depois da primeira aplicação das migrations, o
pipeline chama `PATCH /v1/projects/<ref>/postgrest` na Management API com a lista atual mais o `central`, preservando
o que já estava lá (`public`, `graphql_public`). É idempotente: se o `central` já está na lista, não há `PATCH`. Os
schemas `seguranca` e `migracao` **não** são expostos. A resposta da API carrega o `jwt_secret` do projeto: o script
lê só o `db_schema` e nunca imprime o corpo.

### Site sem deploy pelo Git

O deploy pelo Git está desligado no `apps/central/vercel.json` (`git.deploymentEnabled: false`). O site da Central só
sobe pelo passo 6 do workflow, sempre com o SHA do disparo.

O `vercel.json` da raiz é do **app atual** (`rotasmaxima`) e fica como está (`main: true`, com o `ignoreCommand`): o dono
quer o app atual publicando quando ele mudar. O projeto `central-maxima` lê esse arquivo da raiz; por isso a Vercel
criava um deploy automático por merge, **em paralelo** ao deploy do workflow. No projeto pausado, cada um virava
`BLOCKED` e consumia o limite diário do plano gratuito (D-1002). A desconexão do Git desse projeto é feita pelo dono no
painel da Vercel (Settings > Git), não pelo `vercel.json` da raiz. Até lá, o gate do workflow continua pulando o site
quando pausado; depois da desconexão, o workflow é o único publicador e cada ambiente faz no máximo **um**
`vercel deploy` por execução.

### Cota diária de deploys da Vercel

O plano gratuito aceita **100 deploys por dia** no time inteiro, somando todos os projetos e todos os estados
(`READY`, `ERROR`, `BLOCKED`, `CANCELED`). O 101º é recusado com `api-deployments-free-per-day`. Foi isso que derrubou
o `Publicar` de `9e77aec7` em 10/12/2026, na homologação, depois de aplicar banco e funções: das 100 entradas das 24 h
anteriores, 84 vinham da integração Git (`central-maxima` `BLOCKED`, `rotasmaxima` `ERROR` e
`central-maxima-homologacao` `ERROR`/`CANCELED`, uma de cada por merge na `main`) e só 16 do próprio `Publicar`.

Em 15/12/2026, a homologação já não recebe deploy pelo Git, mas cada merge na `main` ainda gasta **dois** deploys:
`central-maxima` (`BLOCKED`) e `rotasmaxima` (`ERROR`). Para parar o gasto, o dono desconecta o Git do
`central-maxima` (Vercel > projeto > Settings > Git > Disconnect). O `rotasmaxima` é do app atual e é decisão do dono.

Por isso, o `Publicar` confere a cota **antes de aplicar as migrations**, em cada ambiente
(`scripts/cota-de-deploys-na-vercel.mjs`): a homologação exige dois deploys livres (o dela e o da produção) e a
produção exige um. Sem cota, nada é publicado e o erro diz a causa. Se mesmo assim a Vercel recusar o deploy, o
passo do site mostra o `api-deployments-free-per-day` no lugar do "não devolveu o endereço".

O primeiro deploy de um projeto novo ainda precisa de um `vercel deploy` manual, feito pelo dono, para criar o
projeto e o domínio; depois disso, só o workflow publica.

### Antes do aceite: o site de produção fica pausado

O projeto `central-maxima` está **pausado** até o aceite (F2). Antes de publicar o site, o pipeline consulta o
projeto na API da Vercel (`GET /v9/projects/<id>`): se ele estiver pausado, `pull`, `build`, `deploy` e a fumaça são
pulados, o resumo mostra `::warning::Site de produção pausado (D-1002): banco e funções publicados, site pulado`, a
sonda continua rodando e a execução termina verde — banco e funções seguem publicados. Os passos do site
só rodam com `success()` e `pausado == 'false'`; se a consulta falhar (token, 401, 5xx) ou o estado não for lido, o
passo falha e **nada do site é tentado** — pausa ou dúvida não viram desculpa para publicar. Ao despausar (Vercel >
Settings > General > Unpause Project), o disparo seguinte publica o site sem mais nada a mudar.

### Fila de execuções

O grupo de `concurrency` é único e não cancela a execução em curso: um segundo disparo espera o primeiro. Como o
disparo é manual (D-1024), não há fila de merges; e se o SHA de um disparo antigo não for mais a ponta da `main`, o
primeiro job desiste sem publicar. Cada execução aplica **todas** as migrations pendentes e publica o site do próprio
SHA.

### Primeira diretoria (uso único)

O workflow `Criar a primeira diretoria` (manual, só na `main`, environment `producao` com a aprovação do dono) recebe `email` e `nome` e roda `scripts/criar-primeira-diretoria.mjs` com as travas do `resolverDestinoDasMigrations`.
Recusa se já houver diretoria ativa em `central.equipe_maxima`: daí em diante a equipe entra por convite (B1).
Cria a conta no Auth e grava `central.usuario` e `central.equipe_maxima` como o aceite do convite da equipe (2FA obrigatório); depois pede ao Auth o e-mail de recuperação, que leva a `/entrar/nova-senha` (modelo acima).
O log público só mostra "diretoria criada" ou o motivo da recusa: o script lê e-mail e nome do evento do disparo (`GITHUB_EVENT_PATH`), nunca do `env:`, e mascara os dois antes de qualquer saída; nenhum link ou token passa pelo script.
Se o runner morrer entre a criação da conta e a gravação, sobra uma conta órfã no Auth: Authentication > Users > o e-mail > Delete user (ela não tem linha em `central.usuario`), e o workflow pode rodar de novo.
É de uso único: depois do primeiro disparo com sucesso, o workflow sai do repositório.
Se o e-mail não chegar (SMTP padrão do Supabase só entrega para membros da organização), cadastre o SMTP do Brevo no Auth e a pessoa usa "Esqueci a senha" na Central; ou o dono, no painel, usa Authentication > Users > Send password recovery.

### Volta atrás

O app atual não depende de nada da Central: projeto da Vercel separado, e os schemas do núcleo não são referenciados
pelo `public` (ENG-077). Em qualquer caso abaixo, **o app atual segue no ar sem mudança**.

| O que deu errado | Como voltar |
| --- | --- |
| Deploy novo da Central com defeito | Vercel > projeto da Central > Deployments > o deploy anterior > **Instant Rollback**. Volta na hora; o próximo merge publica de novo |
| Build do site falhou (variável faltando ou chave errada) | Nada a desfazer: a Vercel não publica e o deploy anterior continua no ar. Corrigir a variável e rodar o `Publicar` de novo |
| Migration falhou no `aplicar` | Ela foi desfeita inteira (transação) e não entrou no histórico; as anteriores ficaram aplicadas. O resumo diz qual falhou. Corrigir com uma **migration nova** (nunca editar a antiga) e mergear |
| Migration aplicada com efeito errado | Só para frente (ENG-070): migration nova que corrige, pelo mesmo pipeline. Migration destrutiva exige a aprovação do dono |
| A fumaça falhou na produção | Corrigir, mergear na `main` e disparar o `Publicar` de novo; se o site já subiu com defeito, avaliar rollback |
| Expor o `central` deixou a API pior | `PATCH` na Management API tirando o `central` da lista; a API deixa de servir o núcleo na hora, sem apagar dado |
| Tirar a Central do ar por completo | Vercel > projeto da Central > Settings > Domains: remover o domínio (ou pausar o projeto). Em seguida, tirar `central` dos schemas expostos |

### Conferir o que está publicado (SAA-255)

O workflow `Conferir o que está publicado` compara as funções e as pastas de arquivos do projeto de produção da Central
com o que o repositório declara. Ele só lê, roda só à mão na `main` e fica vermelho quando algo sobra, falta ou tem
exigência de login ou acesso público diferente. O log mostra só os totais. Para ver os nomes, rode
`node scripts/conferir-publicado.mjs` no seu computador com `SUPABASE_PROJECT_REF` e `SUPABASE_ACCESS_TOKEN`.
Função sem login precisa de um motivo em `FUNCOES_SEM_LOGIN`, no próprio script; o teste do CI cobra isso.

### Backup diário cifrado (A4, D-1005, D-1034)

O plano gratuito não tem backup. O workflow `Backup diário` copia todo dia o banco (`pg_dump`, com os logins) e todos os buckets
da produção, cifra com a chave pública `age` do dono e grava na VPS; um cron do dono na VPS guarda e rotaciona as
cópias (30 diárias + 12 mensais). Todo dia 1, o `Teste de restauração do backup` decifra a cópia mais recente num
Postgres temporário e confere as contagens por tabela, com aprovação do dono no environment `backup-restauracao`.
Os dois nascem **desligados**: só rodam com a variável de repositório `BACKUP_DIARIO_LIGADO` = `true`.

O passo a passo está em [`docs/backup-diario.md`](backup-diario.md):

- **gerar e guardar o par de chaves `age`** (seção "1. Gerar o par de chaves `age`"): a chave privada fica fora da
  VPS e do repositório, no cofre do dono e numa cópia offline;
- preparar a VPS (usuários `backup-escrita` com `rrsync -wo -no-del` e `backup-leitura` com `rrsync -ro`, pastas e
  cron), os segredos dos environments `producao` e `backup-restauracao`, e como ligar;
- **restaurar a produção a partir do backup** (seção "Restaurar a produção a partir do backup").

### O que o dono faz uma vez

1. Os environments ativos (`producao` e `producao-destrutiva`) e os nomes da tabela acima — já feitos em 08/12/2026; o antigo `homologacao` está desativado.
2. O primeiro `vercel deploy` manual do projeto de produção, para criar o projeto e o domínio — já feito.
3. Disparar o `Publicar` à mão, na `main`, quando o dono aprovar; o Boss dispara com `pular_homologacao=true` (padrão). O primeiro disparo pede a aprovação de `producao-destrutiva` uma vez, se houver migration fora da lista.

## E-mail (Brevo) e recuperação de senha

O e-mail transacional da Central sai pelo **Brevo no plano gratuito** (300 por dia): até 200 por dia vão para o app,
medidos em `central.servico_externo` (serviço `email`), e os outros 100 ficam reservados ao Auth, que não passa pelo
medidor. O convite tem prioridade; perto do limite, o resumo diário é descartado, nunca acumulado. Nenhum envio sai
para o domínio interno das pessoas sem e-mail (D-986).

O fornecedor fica atrás da porta `EnviadorDeEmail` (`@central/aplicacao`). O adaptador do Brevo está em
`supabase/functions/_compartilhado/adaptadores/enviadorDeEmailBrevo.ts` e lê dois segredos das Edge Functions. Sem
eles, o envio é recusado com `email_nao_configurado` e a tela mantém o "Copiar link" — nada é simulado.

### O que o dono cadastra (uma vez por ambiente)

| Onde | O que | Observação |
| --- | --- | --- |
| Brevo | Conta gratuita e o domínio do remetente | O Brevo mostra os registros de DNS de DKIM e SPF; cadastre-os no provedor do domínio e espere a verificação |
| Brevo > SMTP & API > API keys | Chave de API transacional | É o valor de `BREVO_API_KEY`; **nunca** entra no repositório nem no front-end |
| Segredos das Edge Functions (homologação e produção) | `BREVO_API_KEY` | Chave acima, uma por projeto |
| Segredos das Edge Functions (homologação e produção) | `EMAIL_REMETENTE` | O remetente verificado, no formato `Nome da Máxima <endereco@dominio>` ou só o endereço |
| Segredos das Edge Functions (homologação e produção) | `URL_DA_CENTRAL` | Endereço `https` do app daquele ambiente (sem caminho nem parâmetros); monta o link `/convite/<token>` do e-mail de convite da equipe (B1). Sem ele, o convite não sai por e-mail e o link continua para copiar na tela |
| Segredos das Edge Functions (homologação e produção) | `PUSH_VAPID_CHAVE_PUBLICA` e `PUSH_VAPID_CHAVE_PRIVADA` (D5) | Um par P-256 por projeto, gerado na máquina do dono (por exemplo `npx web-push generate-vapid-keys`); a pública em base64url também vai na Vercel como `VITE_PUSH_CHAVE_PUBLICA`; a privada **nunca** entra no repositório nem no front-end |
| Segredos das Edge Functions (homologação e produção) | `PUSH_VAPID_CONTATO` (D5) | O e-mail de contato da Máxima para os serviços de push (Google, Apple, Mozilla) |
| Supabase > Authentication > Emails > SMTP Settings (os dois projetos) | Host, porta, usuário e senha do SMTP do Brevo | Use as credenciais de SMTP do painel do Brevo, não a chave de API |
| Supabase > Authentication > Rate Limits | Limite de e-mails por hora do Auth | O padrão é 30 por hora; aumente para o necessário à redefinição de senha, lembrando que o Brevo ainda limita a 100 por dia reservados ao Auth |

Nenhum valor de chave, senha ou remetente real fica neste documento. Quem cadastra é o dono, no painel de cada
projeto.

### Domínio interno das pessoas sem e-mail (D-986)

O endereço interno é `<usuario>@DOMINIO_INTERNO`, com o domínio vindo de **uma constante só**:
`DOMINIO_INTERNO`, em `packages/dominio/src/acesso/emailInterno.ts`. O B3 usa a mesma constante e a mesma função
`emailInternoDoUsuario`, então trocar o domínio quando o dono decidir é uma edição só. O adaptador de e-mail recusa
qualquer destinatário desse domínio com `destinatario_interno`, antes de chamar o Brevo.

### Código provisório do primeiro acesso (B3)

O hash do código provisório e o hash da rede usam a `SUPABASE_SERVICE_ROLE_KEY` como pimenta. Trocar essa chave
invalida os códigos provisórios em aberto e as esperas por rede; o dono gera um código novo pela T-406. A chave é
estável e a rotação não é obrigatória.

### Modelo de e-mail de recuperação de senha (PKCE)

O cliente Supabase usa `flowType: 'pkce'`. Com PKCE, o link padrão (`{{ .ConfirmationURL }}` com `?code=`) falha
quando a pessoa pede no computador e abre o e-mail no celular, porque o verificador fica no navegador onde o pedido
nasceu. Por isso o modelo de **recuperação** usa o `token_hash`, que a tela troca por sessão com
`verifyOtp({ type: 'recovery', token_hash })`:

- **Assunto:** `Criar uma senha nova na Central Máxima`
- **Corpo (HTML):**

```html
<p>Olá!</p>
<p>Recebemos um pedido para criar uma senha nova na Central Máxima.</p>
<p><a href="{{ .SiteURL }}/entrar/nova-senha?token_hash={{ .TokenHash }}&type=recovery">Criar a senha nova</a></p>
<p>Se não foi você, ignore este e-mail. O link vale uma vez só e por pouco tempo.</p>
```

O `SiteURL` do Auth em cada projeto precisa ser a origem do app (sem caminho e sem barra no fim); o caminho
`/entrar/nova-senha` já vai no modelo. A tela de nova senha aceita os dois caminhos: `token_hash` (modelo acima) e
`?code=` (links antigos), e só troca o código ou o token quando ainda não há sessão. Os demais modelos do Auth ficam
em pt-BR, mas só a recuperação de senha é usada hoje.

## Erros (Sentry)

O rastreio de erros é o Sentry (D-1000, ENG-152), atrás de uma porta com dois adaptadores: o do Sentry, que só
liga quando há DSN, e o nulo, que não carrega o SDK e não envia nada. Sem DSN nada quebra: a tela de erro com
"Tentar de novo" continua aparecendo e o erro só vai para o log.

### Variáveis

| Onde | Variável | Valor |
| --- | --- | --- |
| Vercel da Central de homologação (`central-maxima-homologacao`, **Production**) | `VITE_SENTRY_DSN` | DSN do **mesmo** projeto do Sentry, com `VITE_AMBIENTE=homologacao` |
| Vercel da Central de produção (`central-maxima`, **Production**) | `VITE_SENTRY_DSN` | DSN público do projeto do Sentry |
| Vercel da Central de produção (`central-maxima`, **Production**) | `VITE_AMBIENTE` | `producao` |
| Segredos das Edge Functions | `SENTRY_DSN` | o mesmo DSN; sem ele, as funções não enviam nada |
| Segredos das Edge Functions | `SENTRY_ENVIRONMENT` | `producao` (ou `homologacao` no projeto de teste) |
| Segredos das Edge Functions | `SENTRY_RELEASE` | SHA do commit implantado |

A `release` do app sai sozinha do build (`VERCEL_GIT_COMMIT_SHA`); localmente fica `local`. O `VITE_SENTRY_DSN`
é público por desenho (só permite enviar evento para o projeto); nenhuma chave de API do Sentry entra no
front-end.

### O que é enviado

- **App:** erro de renderização (o `ErrorBoundary` da raiz das rotas), erro de carregamento de rota e
  `unhandledrejection`, com `environment`, `release` e as tags `prancheta` (da casca/rota) e `fazenda_id`, e o
  usuário só pelo `id`.
- **Funções:** só o caminho do 500 (`defeito_interno`), com as tags `funcao` e `requisicao_id`. Erro de regra
  (`Resultado` com falha) **não** vai para o Sentry.
- **Privacidade (ENG-151):** `sendDefaultPii: false` e o `beforeSend` remove e-mail, nome, cookies, cabeçalhos e
  corpo de requisição; ficam só o id do usuário e a URL. Nome e e-mail nunca saem.

### Alertas (configuração no painel do Sentry)

Criar no projeto, uma vez, com o filtro `environment:producao` (e o equivalente para homologação):

1. **Novo problema** — Alerts > Create Alert > **Issues** > "When: A new issue is created", ação de e-mail/Slack
   para o time. É o alerta de "apareceu coisa nova".
2. **Pico de erros** — Alerts > Create Alert > **Issues** > "When: The issue is seen more than `20` times in
   `1h`" (ajustar depois de ver o volume real), mesma ação. É o alerta de "erro em massa" (D-733, ENG-153).

Separar por ambiente é o que permite homologação ser barulhenta sem acordar ninguém em produção. Sem os dois
alertas cadastrados, o ticket A5 não fecha o critério de "alertas no Sentry" (a configuração é do dono; o
repositório só entrega as tags e o DSN).

### CSP

O `connect-src` do `apps/central/vercel.json` já permite `https://*.ingest.sentry.io` e
`https://*.ingest.us.sentry.io` (região padrão e US). Se o projeto do Sentry estiver em outra região de
ingestão, acrescente só o domínio dela; nada além dos domínios de ingestão entra no CSP.

## Observações

- A chave anon é pública por desenho (a proteção do banco é o RLS) e continua no histórico antigo do git.
  Trocar a chave não é obrigatório; se o repositório virar público, vale rotacionar.
- CI: o pipeline está em [`.github/workflows/ci.yml`](../.github/workflows/ci.yml).
