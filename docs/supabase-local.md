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
