# Supabase local enxuto

Supabase de verdade na sua máquina, só com o que os testes usam: **banco (Postgres 17), Auth, API (REST) e Edge Functions**. Nada aqui fala com o projeto de produção (ENG-082, ENG-112). Tarefa: issue #199 (épico #146), decisão D-731.

## O que precisa

- Docker no ar.
- pnpm (a CLI do Supabase roda com `pnpm dlx`, na versão fixa do `scripts/banco.sh`; não entra no `package.json`, para não pesar no build da Vercel).

## Comandos

| Comando | O que faz |
|---|---|
| `pnpm banco:subir` | Sobe o Supabase local enxuto. Na primeira vez baixa as imagens (≈ 2,3 GB) |
| `pnpm banco:testar` | Monta a réplica de produção, aplica as migrations 0031+, roda todos os testes de `supabase/tests/` dentro do Supabase local e expõe o schema `central` na API (REST) local |
| `pnpm banco:tipos` | Gera `packages/contratos/src/banco.gerado.ts` a partir do schema `central` do banco local (`supabase gen types`, formatado pelo Prettier). Precisa do banco montado com `banco:testar` (ENG-038) |
| `pnpm banco:tipos:conferir` | Regenera os tipos e compara com o arquivo commitado; diferença falha. É o que o job `banco` do CI roda (ENG-076) |
| `pnpm banco:semear` | Apaga os dados do schema `central` e recria a **fazenda típica** sintética (ver abaixo). Só roda em banco local |
| `pnpm banco:semear-app-atual` | Apaga só as linhas do seed (prefixo `a7a1`) e recria os **dados sintéticos do app atual** no schema `public` (ver abaixo). Só roda em banco local |
| `pnpm banco:status` | Mostra URLs e as chaves locais (chaves de demonstração do Supabase, iguais em toda máquina; não são segredo) |
| `pnpm banco:derrubar` | Derruba tudo e apaga os volumes (`--no-backup`) |

Endereços: API em `http://127.0.0.1:54321` (REST em `/rest/v1`, Auth em `/auth/v1`, Edge Functions em `/functions/v1`) e banco em `postgresql://postgres:postgres@127.0.0.1:54322/postgres`.

O schema `central` só existe depois do `banco:testar`, por isso ele não entra em `schemas` do `supabase/config.toml` (o PostgREST não subiria). No fim do `banco:testar`, o script grava `pgrst.db_schemas = 'public, graphql_public, central'` no papel `authenticator` e manda o PostgREST recarregar: a partir daí o `apps/central` lê o `central` pela API local, com RLS (#345). No projeto de homologação e no de produção, o `central` entra em **Settings > API > Exposed schemas** do painel.

Mudou uma migration do `central`? Rode `pnpm banco:tipos` com o banco montado e faça commit do `banco.gerado.ts` junto. O arquivo não é editado à mão e fica fora do verificador de comentários e do ESLint por configuração (ENG-124).

O `banco:testar` espera um banco limpo. Para repetir: `pnpm banco:derrubar && pnpm banco:subir && pnpm banco:testar`.

Argumentos extras vão para a CLI. Exemplo, numa máquina em que a rede padrão do Docker conflita com outra:

```bash
docker network create --subnet 172.29.0.0/16 sal-local
pnpm banco:subir --network-id sal-local
```

## Um banco por dono: CI e agentes na mesma máquina

O CI roda no `ubuntu-24.04` do GitHub (cada job numa máquina limpa); os agentes rodam na VPS. Quando o CI volta para o runner `vps-central` (fallback), os dois passam a dividir a máquina. Para um não derrubar nem sujar o banco do outro, o `scripts/banco.sh` aceita duas variáveis:

| Variável | Padrão | Efeito |
|---|---|---|
| `CENTRAL_BANCO_PROJETO` | `project_id` do `supabase/config.toml` (`sal-projeto-v1`) | Nome do projeto: containers (`supabase_db_<projeto>`…) e volumes próprios |
| `CENTRAL_BANCO_DESLOCAMENTO` | `0` | Soma a todas as portas do `config.toml` (API, banco, shadow, pooler, studio, inbucket, analytics, inspetor das Edge Functions) |

O script repassa os valores à CLI do Supabase (`SUPABASE_PROJECT_ID`, `SUPABASE_API_PORT`, `SUPABASE_DB_PORT`…), sem copiar nem alterar o `config.toml`. `pnpm banco:status` já mostra os endereços certos; `bash scripts/banco.sh url` imprime a URL do banco e `bash scripts/banco.sh portas` as portas em uso. Os scripts de seed, importação e conferência (`banco:semear`, `banco:semear-app-atual`, `banco:testar-importacao`, `importar:*`, `equipe:*`) seguem o deslocamento quando não há `BANCO_URL`.

No CI, o job `banco` usa `sal-ci-banco` com deslocamento `1000` (API 55321, banco 55322) e o `central-acesso` usa `sal-ci-acesso` com `2000` (API 56321, banco 56322). O campo e o passeio rodam divididos em partes no job `central-e2e`, cada uma com projeto `sal-ci-<parte>` e deslocamento próprio a partir de `3000`; o `central-campo` só fica verde quando todas passam. Arquivo novo em `tests/campo/` ou `tests/passeio/` precisa entrar em uma parte no `ci.yml`: o `partesDosE2e.test.ts` acusa o que faltar. Cada job derruba sobra de execução anterior antes de subir e derruba o banco no fim, mesmo com falha (`if: always()`). Sem variáveis, nada muda para quem roda local.

## Prova pesada no GitHub Actions

E2E, navegador e banco local de teste não rodam na VPS. O `testes-sob-demanda.yml` roda uma suíte (`banco`, `integracao`, `acesso`, `nucleo`, `passeio`, `campo`, `push` ou `tudo`) num SHA, com Supabase próprio, sem segredo e só com os dados falsos do seed:

```bash
git push origin <SHA>:refs/heads/teste-remoto/passeio/saa-123  # ou .../passeio/<arquivo>/saa-123, nas suítes de navegador
```

O commit precisa conter o workflow. Confira no resumo da execução o SHA e as contagens (teste pulado não é prova). O validador só aceita execução com os hashes do workflow e do script iguais aos da `main`; se forem diferentes, o resumo diz "não vale como prova". Apague a branch ao terminar.

## Fazenda típica sintética (`pnpm banco:semear`)

Dado de desenvolvimento e de e2e (ENG-081, ENG-108; issue #207). Fica em `supabase/seed/fazenda_tipica.sql` e é **fictício**: nenhum nome, CNPJ ou e-mail de cliente real (ENG-176).

| O quê | Valor |
|---|---|
| Fazenda | Fazenda Serra Dourada (Nova Xavantina, MT), do cliente fictício Agropecuária Serra Dourada Ltda (CNPJ com dígito verificador inválido) |
| Retiros | Sede, Retiro da Mata e Retiro do Brejão |
| Pastos | 24 (8 por retiro), de 38,5 a 392,2 ha, ≈ 4.470 ha no total |
| Lotes | 18, com **4.800 cabeças** em 16 categorias da D-906, lidas da versão publicada do padrão Máxima (cria, recria e terminação), pesos dentro da faixa de referência; os touros ficam **sem pesagem** (D-043) |
| Cochos | 30: um por pasto e um a mais nos 6 lotes grandes (dois deles de creep para os bezerros ao pé) |
| PAN | Publicado para o **ano corrente**, versão 1 vigente desde 1º de janeiro: sal mineral nas águas, proteinado na seca, creep e proteico-energético de terminação. Cada cocho usa o suplemento que o PAN manda para o mês |
| Lotação | ≈ 0,86 UA/ha, perto do suporte dos casos dourados da spec 0005 |
| Segunda fazenda | Fazenda Santa Luzia (Paraíso do Tocantins, TO), do cliente fictício Pecuária Santa Luzia Ltda: retiro Único, 4 pastos com cocho e ainda sem lote. Existe para provar que um consultor não lê a fazenda do outro |
| Equipe Máxima | Regiões Centro-Oeste (Serra Dourada) e Norte (Santa Luzia); consultor A responsável pela Serra Dourada, consultora B responsável pela Santa Luzia, gestor do Centro-Oeste e diretoria técnica. Os vínculos deles com as fazendas **não são gravados à mão**: saem da `atribuicao_cliente` e da `equipe_maxima` (D-715) |

Usuários, todos com a senha local `semente-local-207` (só existe no banco local):

| Perfil | E-mail |
|---|---|
| admin (e dono do cliente) | `admin@serradourada.test` |
| gerente | `gerente@serradourada.test` |
| capataz (Retiro da Mata, D-057) | `capataz@serradourada.test` |
| vaqueiro | `vaqueiro@serradourada.test` |
| suplementador | `suplementador@serradourada.test` |
| só leitura | `leitura@serradourada.test` |
| consultor A, responsável pela Serra Dourada (Máxima) | `consultor@maxima.test` |
| consultora B, responsável pela Santa Luzia (Máxima) | `consultora-b@maxima.test` |
| gestor do Centro-Oeste: lê a Serra Dourada, não edita (Máxima) | `gestor@maxima.test` |
| diretoria técnica: lê as duas fazendas (Máxima) | `diretoria-tecnica@maxima.test` |

Como usar:

```bash
pnpm banco:subir && pnpm banco:testar   # o seed precisa do schema central, que o banco:testar aplica
pnpm banco:semear                       # pode repetir: apaga e recria com os mesmos ids
```

- O alvo padrão é `postgresql://postgres:postgres@127.0.0.1:54322/postgres`; outro banco local vai em `BANCO_URL`. O comando **recusa** qualquer host que não seja `localhost`, `127.0.0.1` ou `[::1]`, e também URL que troque o servidor por parâmetro (`host`, `hostaddr`, `service`); as variáveis `PG*` do ambiente são ignoradas.
- Usa o `psql` da máquina; sem ele, roda o `psql` da imagem `postgres:17` com `--network host`.
- Os ids são fixos (prefixo `5eed`), menos os do `vinculo_fazenda` da equipe Máxima, que a função de recálculo cria, as datas são relativas a hoje no fuso da fazenda (o PAN é sempre do ano corrente).
- O e2e importa os usuários e a senha de `scripts/semear-banco.mjs` (`USUARIOS_DO_SEED`, `SENHA_LOCAL_DO_SEED`). `node scripts/semear-banco.mjs --conferir-login` (com `API_URL` e `ANON_KEY` de `pnpm banco:status -o env`) confere o login de cada um no Auth local; o job `banco` do CI semeia duas vezes e roda essa conferência.
- O teste `supabase/tests/seed_fazenda_tipica.sql` (no `banco:testar`) confere cada critério: contagens, PAN, perfis, valores plausíveis, recriação e leitura pelo RLS.

## Dados sintéticos do app atual (`pnpm banco:semear-app-atual`)

Massa de teste da **importação** das fazendas do app atual para a Central (épico #303, issue #313; spec 0004, seção 1). Fica em `supabase/seed/app_atual.sql`, no formato do schema `public` de hoje (`farms`, `retiros`, `pastures`, `lots`, `profiles`, `supplements`…), e é **fictícia** (ENG-176): a Fazenda Exemplo só usa os números já anonimizados dos casos dourados da spec 0005.

| Fazenda | O que tem |
|---|---|
| **Fazenda Exemplo** (consultora `controller` Renata) | 3 retiros, **36 pastos** com AEE total de **323,695 ha** (`total_area_ha × effective_area_pct`), **447 cabeças em 7 lotes ativos**, 145.314 kg de PV e peso médio de **325,087 kg** (CD-07). Dá 0,997606 UA/ha (CD-15) e 448,92 kg PV/ha AEE (CD-16). Os pesos dos lotes repetem os módulos do CD-07 |
| **Sítio Boa Vista** (consultor `controller` Fábio) | 1 retiro, 4 pastos, 49 cabeças ativas, um lote arquivado e um lote sem pasto |

Casos difíceis que a importação precisa tratar:

| Caso | Onde |
|---|---|
| Lote sem categoria | "Rebanho misto" (Exemplo) |
| Categoria em texto livre | "Garrote", "vaca c/ bez", "Boi" (Exemplo); "VACA PARIDA", "garrote " com espaço, "Bois gordos" (Boa Vista) |
| Lote arquivado | "Lote vendido": 0 cabeças, 12 ao arquivar, motivo e quem arquivou |
| Lote sem peso | "Vacas paridas" e "Touro emprestado" (só na Boa Vista, para não mexer nos números do CD-07) |
| Lote sem pasto | "Touro emprestado" |
| Pasto sem polígono | "Barreiro" (Exemplo) e "Pasto do Rio" (Boa Vista) |
| `grass_type` desconhecido | `capim_do_vizinho`, "Braquiarão", "capim gordura" |
| Pasto sem capim | "Estrada" (com lote ativo) e "Pasto Novo" |
| Pasto sem AEE % | "Pasto do Rio" e "Manga dos Bezerros" (Boa Vista) |
| Insumo com unidade `ton` e valor em kg | "Milho grão": `unit = 'ton'`, `current_stock = 1250` (kg) |
| Suplemento sem fórmula | "Sal pronto da loja" |
| Fazenda sem `bag_weight_kg` | Sítio Boa Vista |
| Perfil sem fazenda | `sem.fazenda@sitioboavista.test` |

Usuários, todos com a senha local `semente-local-313` (só existe no banco local):

| Papel no app atual | E-mail | Fazenda |
|---|---|---|
| `controller` | `consultora.exemplo@maxima.test` | Fazenda Exemplo |
| `admin` | `admin@fazendaexemplo.test` | Fazenda Exemplo |
| `foreman` (Retiro Córrego Fundo) | `capataz@fazendaexemplo.test` | Fazenda Exemplo |
| `cowboy` | `vaqueiro@fazendaexemplo.test` | Fazenda Exemplo |
| `controller` | `consultor.boavista@maxima.test` | Sítio Boa Vista |
| `admin` | `admin@sitioboavista.test` | Sítio Boa Vista |
| `cowboy`, sem fazenda | `sem.fazenda@sitioboavista.test` | — |

Como usar:

```bash
pnpm banco:subir && pnpm banco:testar   # o seed precisa do schema public da réplica
pnpm banco:semear-app-atual             # pode repetir: apaga e recria com os mesmos ids
```

- Mesma trava do `banco:semear`: só `localhost`, `127.0.0.1` ou `[::1]` (ENG-082), `BANCO_URL` para outro banco local.
- Apaga **só** o que é do seed (fazendas e usuários com id `a7a1…`, o resto vai em cascata); fazendas, usuários e o `central` da fazenda típica ficam intactos, e os dois seeds convivem.
- Datas fixas (2026), ids fixos: rodar de novo dá o mesmo resultado.
- O teste `supabase/tests/seed_app_atual.sql` (no `banco:testar`) confere cada critério da #313; o job `banco` do CI semeia duas vezes.
- Depois do `pnpm importar:app-atual`, os consultores `controller` viram usuários do `central` (#321) e o seed do app atual não se recria mais nesse banco: para repetir, monte um banco limpo (`banco:derrubar`, `banco:subir`, `banco:testar`, seeds).
- `pnpm equipe:definir lista.json` põe gestores e diretoria na equipe Máxima a partir de uma lista do dono; a lista é um array JSON com `email`, `papel` (`gestor`, `diretoria` ou `diretoria_tecnica`) e `regiao` (obrigatória para `gestor` e proibida nos outros papéis), por exemplo `[{ "email": "gestora@exemplo.com", "papel": "gestor", "regiao": "Centro-Oeste" }]`. A pessoa precisa já ter login. Consultores não entram por esta lista. As regras estão em `scripts/definir-equipe.mjs`. O `pnpm banco:testar-importacao` exercita o comando.

## O que fica desligado e por quê

| Serviço | Onde se desliga | Motivo |
|---|---|---|
| Studio e postgres-meta | `[studio]` e `-x` no `scripts/banco.sh` | Interface gráfica; os testes não usam |
| Logs e analytics (logflare, vector) | `[analytics]` e `-x` | Só observabilidade local |
| Storage e imgproxy | `[storage]` e `-x` | Fotos entram depois (D-729), com a tarefa que as usar |
| Realtime | `[realtime]` e `-x` | A Fase 0 não usa |
| E-mail de teste (mailpit) | `[local_smtp]` e `-x` | Confirmação de e-mail desligada no local |
| Pooler (supavisor) | `[db.pooler]` e `-x` | Os testes conectam direto no banco |
| Migrations e seed na subida | `[db.migrations]` e `[db.seed]` | As migrations 0000 a 0030 não reaplicam do zero; quem aplica é a réplica no `banco:testar` (ver #126) |

Ficam ligados: `db`, `auth` (gotrue), `rest` (PostgREST), `kong` (o gateway que publica a API em 54321) e `edge_runtime`.

## Memória medida

Na VPS de desenvolvimento, com `docker stats --no-stream` logo depois de `pnpm banco:testar` (01/12/2026, CLI 2.122.1):

| Container | Memória |
|---|---|
| `supabase_db` | 75,7 MiB |
| `supabase_kong` | 93,1 MiB |
| `supabase_edge_runtime` | 77,7 MiB |
| `supabase_rest` | 21,8 MiB |
| `supabase_auth` | 10,6 MiB |
| **Total** | **≈ 279 MiB** |

## Versão da CLI

Fixada em `2.122.1` (tag `v2.stable` do npm), que ainda usa `supabase/config.toml`. A linha 3.x troca o arquivo por `config.jsonc`; a troca fica para uma tarefa própria, junto com o `supabase init` do hotfix #48 (#126). A versão da CLI fixa as imagens (Postgres `17.11.0.006`), o que resolve a variação de imagem apontada em #130 para o job `banco`.

## Diferenças da réplica no Supabase real

Ao rodar a réplica dentro do Supabase, três ajustes deixaram os testes mais fiéis a produção:

- `auth.users` real não confirma e-mail por padrão: os testes que criam usuário confirmado agora dizem `email_confirmed_at = now()`.
- O Supabase dá `GRANT ALL` em tabela nova de `public` e `EXECUTE` em função nova para `anon`, `authenticated` e `service_role`. A réplica copia o `relacl`/`proacl` de produção, então o `03` e o `04` primeiro revogam esse padrão e depois aplicam os privilégios de produção.
- As extensões ficam no schema `extensions`, como em produção: o `01_tabelas.sql` usa `search_path = public, extensions`.
