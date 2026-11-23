# Tasks 0001 · Remover os schemas `backup_*` e alinhar o histórico de migrations

> Autor: Tech Lead · 23/11/2026 · Hotfix de segurança #48 (dispensa spec, decisão do dono em 23/11/2026) · Design: [design.md](design.md) (PR #123)

| # | Task | Dono | Depende de | Critério de pronto | Issue | Status |
|---|---|---|---|---|---|---|
| T1 | Réplica local `postgres:17` + job de CI para `supabase/tests/` | Dev Back | — | job verde no PR, todos os cenários `OK` | #124 | feita (PR #129, 8171402) |
| T2 | Migration que remove os `backup_*` + testes + README + remover o runbook antigo | Dev Back | T1 | testes do §1 verdes no CI | #125 | em revisão (PRs #131, #132; QA aprovou) |
| R1 | Release da T2: dump → aplicar → conferir → registrar | Dev Back | merge do Aprovador na T2 **e** resposta do dono à escalada (manual 10: migration destrutiva) | `backup%` vazio em produção; contagens iguais | #125 | bloqueado |
| T3 | `supabase init` + mover `0000…0048` + `montar.sh` da baseline + teste do README | Dev Back | R1 | CI verde | #126 | bloqueado |
| T4 | Baseline gerada + prova de `diff` vazio (exceção de tamanho: ver Regras) | Dev Back | T3 | `diff` vazio; `supabase/tests/` verdes | #127 | bloqueado |
| R2 | Release da T4: `migration repair` → `migration list --remote` alinhado | Dev Back | merge do Aprovador na T4 (o repair só escreve em `supabase_migrations.schema_migrations` e não apaga dados do app, então não entra na escalada do manual 10) | sem divergência; registro no PR | #127 | bloqueado |
| T5 | Atualizar `docs/arquitetura.md` §7/§7.1 | Arquiteto | R2 | doc confere com o banco | #128 | bloqueado |

Regras: cada task ≤250 linhas. **Exceção da T4 (pendente de decisão do Aprovador no PR da T4):** o Tech Lead aceita revisar a baseline gerada pela prova do diff vazio, não linha a linha. O dono respondeu "Aceito" a essa proposta no chat do OpenBot com o Tech Lead em 23/11/2026, mas esse registro não está no GitHub; por isso o Aprovador decide no PR da T4.
Congelamento de migrations da T3 até o fim da R2.
Plano Free: não há backup do Supabase, então o dump da R1 é o plano de volta.
