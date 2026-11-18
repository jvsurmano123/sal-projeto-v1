-- ============================================================================
-- NUNCA aplicar como migration.
-- Runbook MANUAL, destrutivo e de execução única (issue #48).
-- Este arquivo fica fora de supabase/migrations/ de propósito, para que
-- nenhuma ferramenta o aplique automaticamente. Executar somente com
-- aprovação explícita do responsável pelo projeto, passo a passo, em sessão
-- psql / SQL editor com a conexão de produção (vyqhrmmhimrrmdufnzdn).
-- ============================================================================
--
-- Objetivo: remover os schemas de backup deixados em produção, que contêm
-- cópia integral (de todas as fazendas, com dados pessoais, sem RLS) de:
--   backup_20261117             (11 tabelas)
--   backup_agrochapada_20261117 (5 tabelas)
--
-- ATENÇÃO (achado de 18/11/2026): em várias tabelas o backup tem MAIS linhas
-- do que a tabela viva, ou seja, o backup é a ÚNICA cópia de linhas que a
-- migration 0032a removeu/limpou. Por isso o passo 2 (cópia externa) é
-- OBRIGATÓRIO e o passo 3 só pode rodar depois dele.
--
-- ----------------------------------------------------------------------------
-- PASSO 1: conferência de contagens (somente SELECT, pode rodar à vontade)
-- ----------------------------------------------------------------------------
-- Números medidos em 18/11/2026 (sem dados pessoais):
--
--   tabela                                  backup  viva
--   backup_20261117.births                       0     0
--   backup_20261117.lots                       324   303   (backup > viva)
--   backup_20261117.notificacoes                88    25   (backup > viva)
--   backup_20261117.profiles                    51    52   (viva ganhou 1 usuário desde o backup)
--   backup_20261117.retiro_capatazes            24    12   (backup > viva)
--   backup_20261117.supplement_ingredients      27    27
--   backup_20261117.transferencias             242    87   (backup > viva)
--   backup_20261117.transferencias_aprovacoes   28     0   (backup > viva)
--   backup_20261117.funcoes                     28    -    (snapshot de pg_proc)
--   backup_20261117.politicas                  100    -    (snapshot de pg_policies)
--   backup_20261117.privilegios_profiles        96    -    (snapshot)
--   backup_agrochapada_20261117.distributions         289  1699
--   backup_agrochapada_20261117.lots                   60   303
--   backup_agrochapada_20261117.notificacoes           63    25  (backup > viva)
--   backup_agrochapada_20261117.transferencias        155    87  (backup > viva)
--   backup_agrochapada_20261117.transferencias_aprovacoes 28 0   (backup > viva)
--
-- Reconferido em 18/11/2026 (somente leitura, após as migrations 0042-0046):
--   * 2 schemas, 16 tabelas, ~0,6 MB no total; nenhuma view/função/policy/trigger/FK/
--     publicação/job do pg_cron depende deles (os 2 jobs de cron são keepalive);
--     sem GRANT para anon/authenticated/PUBLIC e sem RLS (acesso só via service_role/postgres).
--   * Linhas do backup que NÃO existem mais (por id) na tabela viva: b1.lots 60,
--     b1.transferencias 155, b1.notificacoes 63, b1.retiro_capatazes 12,
--     b1.transferencias_aprovacoes 28, b2.distributions 289 (TODAS), b2.lots 60.
--     Ou seja, nesses casos o backup é a única cópia: o passo 2 é obrigatório.
--   * Colunas com dados pessoais (nomes de pessoas/retiros/lotes, geolocalização):
--     profiles.full_name, births.registered_by_name, transferencias.usuario_nome/
--     retiro_*_nome/pasture_origem_nome/lote_origem_nome, lots.name,
--     distributions.latitude (geolocalização; demais colunas não inspecionadas), além de politicas/funcoes
--     (retrato do modelo de segurança).
--
-- Nota: a issue cita 1.988 entregas em backup_agrochapada; a contagem exata
-- encontrada foi 289 (viva: 1699). Os números acima são os medidos.
-- (As estimativas de pg_class.reltuples eram -1/defasadas; use count(*).)
--
-- Refaça a conferência imediatamente antes do DROP:

SELECT 'b1.births' AS tabela,
       (SELECT count(*) FROM backup_20261117.births) AS backup,
       (SELECT count(*) FROM public.births) AS viva
UNION ALL SELECT 'b1.lots',
       (SELECT count(*) FROM backup_20261117.lots), (SELECT count(*) FROM public.lots)
UNION ALL SELECT 'b1.notificacoes',
       (SELECT count(*) FROM backup_20261117.notificacoes), (SELECT count(*) FROM public.notificacoes)
UNION ALL SELECT 'b1.profiles',
       (SELECT count(*) FROM backup_20261117.profiles), (SELECT count(*) FROM public.profiles)
UNION ALL SELECT 'b1.retiro_capatazes',
       (SELECT count(*) FROM backup_20261117.retiro_capatazes), (SELECT count(*) FROM public.retiro_capatazes)
UNION ALL SELECT 'b1.supplement_ingredients',
       (SELECT count(*) FROM backup_20261117.supplement_ingredients), (SELECT count(*) FROM public.supplement_ingredients)
UNION ALL SELECT 'b1.transferencias',
       (SELECT count(*) FROM backup_20261117.transferencias), (SELECT count(*) FROM public.transferencias)
UNION ALL SELECT 'b1.transferencias_aprovacoes',
       (SELECT count(*) FROM backup_20261117.transferencias_aprovacoes), (SELECT count(*) FROM public.transferencias_aprovacoes)
UNION ALL SELECT 'b2.distributions',
       (SELECT count(*) FROM backup_agrochapada_20261117.distributions), (SELECT count(*) FROM public.distributions)
UNION ALL SELECT 'b2.lots',
       (SELECT count(*) FROM backup_agrochapada_20261117.lots), (SELECT count(*) FROM public.lots)
UNION ALL SELECT 'b2.notificacoes',
       (SELECT count(*) FROM backup_agrochapada_20261117.notificacoes), (SELECT count(*) FROM public.notificacoes)
UNION ALL SELECT 'b2.transferencias',
       (SELECT count(*) FROM backup_agrochapada_20261117.transferencias), (SELECT count(*) FROM public.transferencias)
UNION ALL SELECT 'b2.transferencias_aprovacoes',
       (SELECT count(*) FROM backup_agrochapada_20261117.transferencias_aprovacoes), (SELECT count(*) FROM public.transferencias_aprovacoes);

-- Linhas do backup que não existem mais na tabela viva (ajuda a decidir se
-- algo precisa ser recuperado antes de descartar). Exemplos por id:
-- SELECT count(*) FROM backup_20261117.lots b
--  WHERE NOT EXISTS (SELECT 1 FROM public.lots l WHERE l.id = b.id);
-- SELECT count(*) FROM backup_20261117.transferencias b
--  WHERE NOT EXISTS (SELECT 1 FROM public.transferencias t WHERE t.id = b.id);
-- SELECT count(*) FROM backup_agrochapada_20261117.distributions b
--  WHERE NOT EXISTS (SELECT 1 FROM public.distributions d WHERE d.id = b.id);

-- Confirme também que nada depende dos schemas (views, funções, FKs):
SELECT DISTINCT d.classid::regclass, d.objid, d.refobjid::regclass
  FROM pg_depend d
  JOIN pg_class c ON c.oid = d.refobjid
  JOIN pg_namespace n ON n.oid = c.relnamespace
 WHERE n.nspname IN ('backup_20261117', 'backup_agrochapada_20261117')
   AND d.deptype = 'n';

-- ----------------------------------------------------------------------------
-- PASSO 2: cópia externa OBRIGATÓRIA (executar no shell, NÃO neste SQL)
-- ----------------------------------------------------------------------------
-- Dump completo (estrutura + dados) dos dois schemas, em formato custom:
--
--   pg_dump "$DATABASE_URL" \
--     --schema=backup_20261117 --schema=backup_agrochapada_20261117 \
--     --no-owner --no-privileges --format=custom \
--     --file=backup_schemas_20261117.dump
--
--   sha256sum backup_schemas_20261117.dump > backup_schemas_20261117.dump.sha256
--
-- Guarde o arquivo FORA do banco e do repositório (armazenamento privado e
-- criptografado, acesso restrito: contém dados pessoais de todos os usuários e
-- retrato do modelo de segurança). NÃO commitar. Valide a cópia:
--
--   pg_restore --list backup_schemas_20261117.dump | head
--
-- Defina um prazo de retenção (sugestão: o mínimo necessário, ex. 90 dias) e
-- registre quem é o responsável por descartar a cópia depois (LGPD).
-- Só prossiga quando o dump estiver gravado, validado e o sha256 anotado.
--
-- ----------------------------------------------------------------------------
-- PASSO 3: remoção (DESCOMENTE apenas após os passos 1 e 2 e aprovação)
-- ----------------------------------------------------------------------------
-- Executa em transação; confira o resultado da verificação antes do COMMIT.
-- Se algo parecer errado, rode ROLLBACK.

-- BEGIN;
--
-- DROP SCHEMA IF EXISTS backup_20261117             CASCADE;
-- DROP SCHEMA IF EXISTS backup_agrochapada_20261117 CASCADE;
--
-- -- Verificação final: deve retornar ZERO linhas.
-- SELECT nspname FROM pg_namespace WHERE nspname LIKE 'backup%';
--
-- -- As tabelas vivas devem manter as mesmas contagens do passo 1 (ex.):
-- SELECT (SELECT count(*) FROM public.lots)          AS lots,
--        (SELECT count(*) FROM public.distributions) AS distributions,
--        (SELECT count(*) FROM public.profiles)      AS profiles;
--
-- COMMIT;   -- ou ROLLBACK;
--
-- ----------------------------------------------------------------------------
-- PASSO 4 (depois do COMMIT)
-- ----------------------------------------------------------------------------
-- Rodar de novo: SELECT nspname FROM pg_namespace WHERE nspname LIKE 'backup%';
-- (esperado vazio) e marcar o critério de aceite na issue #48.
-- O registro `backup_20261117_antes_correcoes` em list_migrations permanece
-- no histórico (documentado em supabase/migrations/README.md); não apagar.
