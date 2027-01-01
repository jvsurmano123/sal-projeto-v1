# Réplica local do banco (testes das migrations 0031+)

Postgres descartável com o schema `public` de produção (projeto `vyqhrmmhimrrmdufnzdn`,
lido em 17/11/2026 só com SELECTs) e um `auth` mínimo. Serve para aplicar as migrations
novas e rodar os testes de `supabase/tests/` sem tocar em produção.

## Rodar

```bash
pnpm banco:subir      # Supabase local enxuto (banco, Auth, REST e Edge Functions); só precisa de Docker e pnpm
pnpm banco:testar     # réplica + migrations 0031+ + supabase/tests/ dentro do Supabase local
pnpm banco:derrubar   # derruba tudo e apaga os volumes

supabase/tests/replica_local/docker.sh            # Postgres puro (postgres:17), sem Supabase
supabase/tests/replica_local/montar.sh            # Postgres 17 instalado na máquina
MANTER=1 supabase/tests/replica_local/montar.sh   # deixa o servidor no ar para inspecionar
```

O job `banco` do CI (`.github/workflows/ci.yml`) roda `pnpm banco:subir`, `pnpm banco:testar` e
`pnpm banco:derrubar` em todo PR e push na `main`. Detalhes do Supabase local em `docs/supabase-local.md`.

O `banco:testar` copia `supabase/` para dentro do container do banco e roda o `montar.sh` com
`CONEXAO=postgresql://postgres:postgres@127.0.0.1:5432/postgres`. Com `CONEXAO`, o script não cria cluster,
pula o `00_bootstrap.sql` (o Supabase já tem os papéis, o schema `auth` e `auth.uid()` de verdade) e grava os
dados comitados no próprio banco, depois dos testes de estado final (que fazem ROLLBACK). Para repetir,
derrube e suba de novo: o banco precisa estar limpo.

Sem `CONEXAO`, o `montar.sh` usa os binários de `PGBIN`; sem `PGBIN`, usa os do `initdb` que estiver no PATH e, se não
houver, `/opt/homebrew/opt/postgresql@17/bin`. Porta padrão `54329` (`PORTA=...`). O cluster fica num
diretório temporário novo e é apagado no fim.

Todo `supabase/tests/*.sql` precisa estar em `TESTES_ESTADO_FINAL` ou `TESTES_COM_DADOS` no `montar.sh`;
se não estiver, o script falha antes de montar o banco (para nenhum teste ficar fora do CI).

As políticas da Central conferem se a sessão existe em `auth.sessions`. Por isso o JWT de mentira dos testes leva
`session_id` igual ao `sub`, e o `sessoes_de_teste.sql` cria essa sessão junto com cada pessoa de teste. O `montar.sh`
aplica esse gatilho só durante os testes e o remove no fim.

## O que o script faz

1. `00_bootstrap.sql`: roles `anon`/`authenticated`/`service_role`, `pgcrypto`, `uuid-ossp`,
   `auth.users` e `auth.uid()` (lê o `sub` de `request.jwt.claims`).
2. `01_tabelas.sql`: tabelas, constraints e índices do `public` (copiados do catálogo).
3. `02_funcoes_producao.sql` e `02b_funcoes_producao_revisao2.sql`: funções de produção usadas por policies,
   triggers e testes que não estão na 0031 (conferidas por md5 em `md5_producao*.txt`).
4. `03_rls_grants_triggers.sql`: RLS, policies, privilégios de tabela e triggers.
5. `0031` (linha de base) e `04_pos_baseline.sql` (privilégios das funções da 0031 e o
   trigger de `auth.users`).
6. Confere por md5 que as funções da 0031 e as de mortes (referência da 0037) são idênticas
   às de produção (`md5_producao.txt`) e que reaplicar a 0031 não muda nada.
7. Confere que a 0033 aborta, listando o pasto, quando há dois lotes ativos no mesmo pasto.
8. Aplica 0032 → 0032a → 0033 … 0037 → 0038 → 0039 (mesma ordem de produção) → 0040 (RPC `pacote_de_campo`,
   aplicada em produção em 17/11/2026) → 0041 (fabricação e estoque no pacote) → 0042 (fecha o anon: policies TO authenticated, REVOKE das 4 funções-guarda, `_contexto_privilegiado` só service_role) → 0043 (fecha DELETE direto em retiros, issue #40; teste `fecha_delete_retiros.sql`) → 0044 (estoque só por RPC, aplicada duas vezes para provar idempotência) → 0045 (farms: admin salva configurações) → 0046 (autor da batida; `batida_autor.sql`) → 0047 (ajuste de quantidade versionado e idempotente, issue #34; aplicada duas vezes; `ajuste_quantidade_versionado.sql`) → 20261127120000_plano_tatico (Plano tático, issue #135; aplicada duas vezes; `plano_tatico.sql`) e roda todos os testes no estado final (inclusive `pacote_de_campo.sql`).
9. Clona o banco com dados comitados (`dados_comitados.sql`) para rodar `arquivamento_de_lotes.sql` e os cenários de
   concorrência (dois envios simultâneos do mesmo id/chave e deadlock), que precisam de duas sessões.

## Testes

Cada arquivo em `supabase/tests/` abre uma transação, carrega `fixtures.sql` (duas fazendas,
usuários de cada cargo, retiros, pastos, raças, ingredientes), simula usuários pelo JWT
(`SET LOCAL ROLE authenticated` + `request.jwt.claims`) e termina com `fim.sql`, que mostra
`teste | esperado | obtido | ok`, falha se algum cenário não bateu e faz ROLLBACK.

Para atualizar a réplica depois de mudanças em produção, refaça as consultas de catálogo
descritas no cabeçalho de cada arquivo (sempre só leitura).
