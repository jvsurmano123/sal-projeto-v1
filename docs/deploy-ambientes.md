# Ambientes e variáveis (Supabase + Vercel)

O app lê duas variáveis na hora do build: `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
Elas **não ficam mais no repositório** (o arquivo `.env` saiu do git). Cada ambiente tem as suas.

## Para quem desenvolve

1. Copie o modelo: `cp .env.example .env.local`.
2. Preencha com um projeto Supabase de **teste** (painel do Supabase > Project Settings > API).
   Rodar contra o projeto de produção grava dados de teste no banco real.
3. `pnpm install --frozen-lockfile` e `pnpm dev`.
4. Em Ajustes > Perfil o app mostra "Conectado a: <projeto>.supabase.co". Confira antes de testar.

O `pnpm run build` roda antes `scripts/verificar-env.mjs`: se faltar variável, se a URL não for
`https://<projeto>.supabase.co` (ou `localhost`), ou se a chave for de serviço (`service_role`/`sb_secret_`),
o build falha com a explicação. Os testes (`pnpm test:run`) usam valores fictícios e não dependem de `.env`.

## Banco de teste oficial da Central Máxima

Projeto Supabase `central-maxima-teste` (ref `znbkwjirbxcnujlgzkfa`, região `sa-east-1`, organização JvsurmanoIA),
criado em 03/12/2026 para desenvolvimento e testes. URL: `https://znbkwjirbxcnujlgzkfa.supabase.co`.

- Use-o em `.env.local` e em `apps/central/.env.local` (`VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`, esta última a chave
  anon/publishable pega no painel: Project Settings > API). As chaves não são versionadas.
- Nasce vazio. O esquema entra só por migration versionada, revisada e aplicada pelo pipeline (D-731, ENG-070).
- Não é produção: `vyqhrmmhimrrmdufnzdn` (app atual) e `omnbwnwskhckqgekqidx` não servem para testes.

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
variável, nunca o valor. No projeto da Vercel da Central, as três obrigatórias entram em Production,
Preview e Development (`VITE_ENDERECO_DO_APP_ATUAL` é o link do app atual em produção). As Edge Functions
validam `SUPABASE_URL` e `SUPABASE_ANON_KEY`, injetadas pelo Supabase, antes de atender
(`supabase/functions/README.md`).

## Central Máxima em produção (issue 356)

A Central entra em produção num **endereço próprio**, num projeto da Vercel separado do app atual. O app
atual continua com o mesmo projeto (**rotasmaxima**), o mesmo `vercel.json` da raiz, o mesmo build e as mesmas
rotas. As migrations do núcleo (schemas `central`, `seguranca` e `migracao`) chegam ao banco de produção **só
pelo pipeline** (D-731, ENG-070), com a aprovação do dono a cada execução.

Tudo o que está nesta seção fica pronto no repositório. **Quem cria os segredos, aprova e executa é o dono.**
Nenhum agente acessa o banco de produção, cria segredo ou mexe na Vercel.

### O que já está no repositório

| Peça | Onde | O que faz |
| --- | --- | --- |
| Aplicador das migrations do núcleo | `scripts/aplicar-migrations-nucleo.mjs` | Lê `supabase_migrations.schema_migrations` e aplica, em ordem, só as migrations `AAAAMMDDHHMMSS_central_*.sql` e `AAAAMMDDHHMMSS_migracao_*.sql` que faltam. Cada uma roda numa transação junto com o registro da versão no histórico: ou entra inteira e registrada, ou não entra. Recusa migration com versão anterior à última do núcleo já aplicada (só para frente). Em produção, só roda dentro do GitHub Actions, na `main`, com o endereço da execução do workflow |
| Workflow das migrations | `.github/workflows/migrations-nucleo-producao.yml` | Manual (`workflow_dispatch`), só na `main`, no runner `ubuntu-24.04`, no environment protegido `producao`. Modo `plano` lista as pendentes sem gravar (transação somente leitura); modo `aplicar` grava. O resultado vai para o resumo da execução |
| Projeto da Vercel da Central | `apps/central/vercel.json` | Build do `apps/central` (`vite build`, saída `dist`), deploy só da `main`, rotas do PWA, cache e cabeçalhos de segurança (CSP só com o próprio endereço, o Supabase e as fontes do Google). O build é pulado quando o commit não mexe no `apps/central`, nos `packages` nem no lockfile |
| Validação na partida | `apps/central/src/app/ambiente.ts` (issue 211) | Sem variável obrigatória, com URL fora do Supabase ou com chave de serviço, o build da Vercel para e o deploy anterior continua no ar |
| Teste de fumaça | `apps/central/fumaca/` e `.github/workflows/fumaca-central.yml` | Contra a URL informada: entra com e-mail, senha e o código do app autenticador (2FA), vê a carteira e abre uma fazenda na aba Pastos. Só lê; não grava nada |

Por que um aplicador próprio e não `supabase db push`: o histórico de migrations de produção foi copiado de
outro projeto e diverge do repositório (`supabase/migrations/README.md`). O `db push` tentaria aplicar as
migrations antigas do app atual (`0000`…`0048`). O aplicador olha só as do núcleo e registra cada uma no mesmo
histórico que a CLI usa.

### O que o dono cria (uma vez)

**No GitHub** (Settings > Environments > New environment):

1. Environment `producao`, com **Required reviewers** = o dono e **Deployment branches** = só `main`.
2. Segredos do environment `producao` (os nomes são estes; os valores, só o dono vê):

| Segredo | Valor |
| --- | --- |
| `PRODUCAO_BANCO_URL` | Conexão do **Session pooler** do projeto de produção (painel do Supabase > Connect): `postgresql://postgres.<ref>:<senha>@aws-0-<região>.pooler.supabase.com:5432/postgres`. Os runners do GitHub não têm IPv6; por isso o Session pooler |
| `FUMACA_EMAIL` | E-mail de uma conta da equipe Máxima usada só para o teste de fumaça, com ao menos uma fazenda na carteira |
| `FUMACA_SENHA` | Senha dessa conta |
| `FUMACA_SEGREDO_TOTP` | A chave do app autenticador dessa conta (o texto de "Não consegue ler? Digite esta chave no app", em base32), guardada no momento de ligar o 2FA |

3. Variável opcional do environment: `FUMACA_FAZENDA`, o nome da fazenda que a fumaça abre (sem ela, abre a
   primeira da carteira).

**No Supabase de produção** (painel, depois das migrations aplicadas):

1. Settings > API > **Exposed schemas**: acrescentar `central` (o `migracao` e o `seguranca` **não** entram).
2. Authentication > Multi-Factor: **TOTP** ligado (cadastro e verificação), como no `supabase/config.toml`.

**Na Vercel** (novo projeto, sem tocar no **rotasmaxima**):

1. Add New > Project > o mesmo repositório, nome sugerido `central-maxima`, **Root Directory** `apps/central`
   (o framework, o build e a saída vêm do `apps/central/vercel.json`).
2. Settings > Environment Variables, em **Production**: `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (as
   mesmas do app atual: a chave é a **anon/publishable**, nunca a `service_role`), `VITE_ENDERECO_DO_APP_ATUAL`
   (o link do app atual em produção) e `VITE_FLAG_NUCLEO=ligada` (liga a casca com a carteira).
3. Settings > Domains: o domínio próprio da Central (ex.: `central.<domínio da Máxima>`).

### Ordem da publicação

1. Unir o PR com as migrations na `main` (CI verde: o job `banco` aplica tudo numa réplica limpa).
2. Actions > **Migrations do núcleo em produção** > Run workflow > modo `plano`. Aprovar a execução (o GitHub
   pede a aprovação do environment `producao`). Conferir no resumo a lista de pendentes.
3. Run workflow de novo com modo `aplicar` e aprovar. O resumo lista cada migration aplicada. Rodar `plano` de
   novo deve mostrar `0 migration(s) pendente(s)`.
4. Expor o schema `central` na API (acima).
5. Criar o projeto da Vercel e o domínio (acima). O primeiro deploy sai da `main`.
6. Actions > **Fumaça da Central** > Run workflow com a URL da Central (`https://…`, sem caminho) e aprovar.
   Verde = entrou com 2FA, viu a carteira e abriu uma fazenda.

Para rodar a fumaça de outra máquina: `FUMACA_URL=… FUMACA_EMAIL=… FUMACA_SENHA=… FUMACA_SEGREDO_TOTP=…
pnpm --filter @central/app test:fumaca` (o Chromium do Playwright precisa estar instalado). A configuração
recusa URL sem `https` (salvo `localhost`) e diz qual variável falta, nunca o valor.

### Volta atrás

O app atual não depende de nada da Central: projeto da Vercel separado, e os schemas do núcleo não são
referenciados pelo `public` (ENG-077). Em qualquer caso abaixo, **o app atual segue no ar sem mudança**.

| O que deu errado | Como voltar |
| --- | --- |
| Deploy novo da Central com defeito | Vercel > projeto da Central > Deployments > o deploy anterior > **Instant Rollback**. Volta na hora; o próximo push na `main` publica de novo |
| Build da Central falhou (variável faltando ou chave errada) | Nada a desfazer: a Vercel não publica e o deploy anterior continua no ar. Corrigir a variável e usar **Redeploy** |
| Tirar a Central do ar por completo | Vercel > projeto da Central > Settings > Domains: remover o domínio (ou pausar o projeto). Em seguida, tirar `central` dos **Exposed schemas**: a API deixa de servir o núcleo na hora, sem apagar dado |
| Uma migration falhou no `aplicar` | Ela foi desfeita inteira (transação) e não entrou no histórico; as anteriores ficaram aplicadas e registradas. O resumo da execução diz qual falhou. Corrigir com uma **migration nova** (nunca editar a antiga), passar pelo CI e rodar o workflow de novo |
| Migration aplicada com efeito errado | Só para frente (ENG-070): migration nova que corrige, pelo mesmo workflow. Migration destrutiva (apagar tabela ou schema do núcleo) exige o plano de volta no PR e a aprovação do dono |
| Desistir do núcleo antes de ter dado real | Migration nova que apaga os schemas `central`, `seguranca` e `migracao` e remove as versões do núcleo de `supabase_migrations.schema_migrations`, aprovada pelo dono e aplicada pelo workflow. Antes dela, dump dos três schemas (`pg_dump --schema=central --schema=seguranca --schema=migracao`, pelo Session pooler, com a conexão como em `PRODUCAO_BANCO_URL` e a senha só por variável de ambiente, nunca em argumento) |

## Erros (Sentry)

O rastreio de erros é o Sentry (D-1000, ENG-152), atrás de uma porta com dois adaptadores: o do Sentry, que só
liga quando há DSN, e o nulo, que não carrega o SDK e não envia nada. Sem DSN nada quebra: a tela de erro com
"Tentar de novo" continua aparecendo e o erro só vai para o log.

### Variáveis

| Onde | Variável | Valor |
| --- | --- | --- |
| Vercel da Central (Production) | `VITE_SENTRY_DSN` | DSN público do projeto do Sentry |
| Vercel da Central (Production) | `VITE_AMBIENTE` | `producao` |
| Vercel da Central (Preview) | `VITE_SENTRY_DSN` | DSN do **mesmo** projeto (o Sentry separa por ambiente) e `VITE_AMBIENTE=homologacao` |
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
- CI: o pipeline está em [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) e o desenho dos jobs,
  runners e o passo final de proteção da `main` em [`docs/ci/README.md`](ci/README.md).
