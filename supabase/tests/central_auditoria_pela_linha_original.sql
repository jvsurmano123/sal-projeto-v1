-- A auditoria de uma linha só é lida por quem lê a linha original.
BEGIN;

\set dir   'c5a00000-0000-0000-0000-0000000000d1'
\set tec   'c5a00000-0000-0000-0000-0000000000d2'
\set ges   'c5a00000-0000-0000-0000-0000000000d3'
\set cons  'c5a00000-0000-0000-0000-0000000000d4'
\set fora  'c5a00000-0000-0000-0000-0000000000d5'
\set dono  'c5a00000-0000-0000-0000-0000000000a1'
\set cap   'c5a00000-0000-0000-0000-0000000000a2'
\set vaq   'c5a00000-0000-0000-0000-0000000000a3'
\set reg   'c5a01000-0000-0000-0000-0000000000a1'
\set reg_o 'c5a01000-0000-0000-0000-0000000000a2'
\set cli   'c5a02000-0000-0000-0000-0000000000a1'
\set faz   'c5a03000-0000-0000-0000-0000000000a1'
\set ret   'c5a04000-0000-0000-0000-0000000000a1'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;
CREATE TEMP TABLE alvo (tabela text, registro uuid) ON COMMIT DROP;
GRANT SELECT ON alvo TO authenticated;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;

CREATE FUNCTION pg_temp.como(p_uid text, p_nivel text DEFAULT 'aal2') RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'session_id', p_uid, 'role', 'authenticated', 'aal', p_nivel)::text, true);
$$;

CREATE FUNCTION pg_temp.tabelas_lidas() RETURNS text LANGUAGE sql AS $$
  SELECT coalesce(string_agg(DISTINCT x.tabela, ',' ORDER BY x.tabela), 'nenhuma')
  FROM central.auditoria a JOIN alvo x ON x.tabela = a.tabela AND x.registro = a.registro_id;
$$;

INSERT INTO auth.users (id, email) SELECT id::uuid, left(md5(id), 8) || '@auditoria.test'
FROM unnest(ARRAY[:'dir', :'tec', :'ges', :'cons', :'fora', :'dono', :'cap', :'vaq']) id;
INSERT INTO central.usuario (id, nome, tipo, ativo) VALUES
  (:'dir', 'Diretoria', 'maxima', true), (:'tec', 'Diretoria técnica', 'maxima', true), (:'ges', 'Gestor', 'maxima', true),
  (:'cons', 'Consultor da carteira', 'maxima', true), (:'fora', 'Consultor de fora', 'maxima', true),
  (:'dono', 'Dono', 'fazenda', true), (:'cap', 'Capataz', 'fazenda', true), (:'vaq', 'Vaqueiro', 'fazenda', true);
INSERT INTO central.regiao (id, nome) VALUES (:'reg', 'Região da auditoria'), (:'reg_o', 'Outra região da auditoria');
INSERT INTO central.cliente (id, nome, provisorio) VALUES (:'cli', 'Cliente da auditoria', true);
INSERT INTO central.fazenda (id, cliente_id, nome, uf, fuso, regiao_id) VALUES (:'faz', :'cli', 'Fazenda da auditoria', 'MT', 'America/Cuiaba', :'reg');
INSERT INTO central.retiro (id, fazenda_id, nome) VALUES (:'ret', :'faz', 'Retiro');
INSERT INTO central.equipe_maxima (id, usuario_id, papel, regiao_id) VALUES
  (gen_random_uuid(), :'dir', 'diretoria', NULL), (gen_random_uuid(), :'tec', 'diretoria_tecnica', NULL),
  (gen_random_uuid(), :'ges', 'gestor', :'reg'), (gen_random_uuid(), :'cons', 'consultor', :'reg'),
  (gen_random_uuid(), :'fora', 'consultor', :'reg_o');
INSERT INTO central.atribuicao_cliente (id, cliente_id, consultor_id, tipo, inicio) VALUES
  (gen_random_uuid(), :'cli', :'cons', 'responsavel', '2026-01-01');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem) VALUES
  (gen_random_uuid(), :'dono', :'faz', 'dono_cliente', 'cliente_socio'),
  (gen_random_uuid(), :'cap', :'faz', 'usuario_fazenda', 'usuario_fazenda'),
  (gen_random_uuid(), :'vaq', :'faz', 'usuario_fazenda', 'usuario_fazenda');
INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil, retiros, ativo) VALUES
  (gen_random_uuid(), :'dono', :'faz', 'admin', '{}', true), (gen_random_uuid(), :'cap', :'faz', 'capataz', ARRAY[:'ret']::uuid[], true),
  (gen_random_uuid(), :'vaq', :'faz', 'vaqueiro', '{}', true);

WITH x AS (INSERT INTO central.contrato (id, cliente_id, versao, inicio, fim, renovacao, fazendas, situacao)
  VALUES (gen_random_uuid(), :'cli', 1, '2026-01-01', '2026-12-31', 'manual', jsonb_build_array(:'faz'), 'vigente') RETURNING id)
INSERT INTO alvo SELECT 'contrato', id FROM x;
WITH x AS (INSERT INTO central.despesa_do_consultor (id, consultor_id, versao, dia, categoria, valor, detalhe, situacao, foto_ref)
  VALUES (gen_random_uuid(), :'cons', 1, '2026-12-01', 'pedagio', 10, 'Pedágio', 'lancada', 'foto') RETURNING id)
INSERT INTO alvo SELECT 'despesa_do_consultor', id FROM x;
WITH x AS (INSERT INTO central.insumo_fazenda (id, fazenda_id, nome, tipo, custo_kg)
  VALUES (gen_random_uuid(), :'faz', 'Núcleo', 'nucleo', 3.2) RETURNING id)
INSERT INTO alvo SELECT 'insumo_fazenda', id FROM x;
WITH x AS (INSERT INTO central.convite (id, alvo, fazenda_id, perfil, email, nome, criado_por, expira_em)
  VALUES (gen_random_uuid(), 'fazenda', :'faz', 'vaqueiro', 'novo@auditoria.test', 'Novo', :'dono', now() + interval '7 days') RETURNING id)
INSERT INTO alvo SELECT 'convite', id FROM x;
WITH x AS (INSERT INTO central.pedido_lgpd (id, fazenda_id, titular_id, pedido_por_id, tipo, pedido_em, prazo_em)
  VALUES (gen_random_uuid(), :'faz', :'vaq', :'vaq', 'copia', now(), now() + interval '15 days') RETURNING id)
INSERT INTO alvo SELECT 'pedido_lgpd', id FROM x;
WITH x AS (INSERT INTO central.resposta_de_satisfacao (id, fazenda_id, cliente_id, versao, nota, comentario, respondente_id, respondido_em, trimestre)
  VALUES (gen_random_uuid(), :'faz', :'cli', 1, 9, 'Bom', :'dono', now(), '2026-T4') RETURNING id)
INSERT INTO alvo SELECT 'resposta_de_satisfacao', id FROM x;
INSERT INTO central.auditoria (tabela, registro_id, operacao, antes, depois, autor_id, via) VALUES
  ('codigo_de_reserva', :'cons', 'update', '{}', '{"evento":"uso_codigo_de_reserva"}', :'cons', 'app');
INSERT INTO alvo VALUES ('codigo_de_reserva', :'cons');

SELECT pg_temp.confere('cada linha de teste gerou auditoria', '7',
  (SELECT count(DISTINCT x.tabela)::text FROM alvo x JOIN central.auditoria a ON a.tabela = x.tabela AND a.registro_id = x.registro));

SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'dir');
SELECT pg_temp.confere('diretoria',
  'codigo_de_reserva,contrato,convite,despesa_do_consultor,insumo_fazenda,resposta_de_satisfacao', pg_temp.tabelas_lidas());
SELECT pg_temp.como(:'tec');
SELECT pg_temp.confere('diretoria técnica lê o que as linhas originais permitem', 'contrato,despesa_do_consultor', pg_temp.tabelas_lidas());
SELECT pg_temp.como(:'ges');
SELECT pg_temp.confere('gestor da região', 'contrato,despesa_do_consultor,resposta_de_satisfacao', pg_temp.tabelas_lidas());
SELECT pg_temp.como(:'cons');
SELECT pg_temp.confere('consultor da carteira lê a própria despesa e o próprio acesso',
  'codigo_de_reserva,contrato,convite,despesa_do_consultor', pg_temp.tabelas_lidas());
SELECT pg_temp.como(:'fora');
SELECT pg_temp.confere('consultor de fora da carteira', 'nenhuma', pg_temp.tabelas_lidas());
SELECT pg_temp.como(:'dono');
SELECT pg_temp.confere('dono não lê a auditoria', 'nenhuma', pg_temp.tabelas_lidas());
SELECT pg_temp.como(:'cap');
SELECT pg_temp.confere('capataz não lê a auditoria', 'nenhuma', pg_temp.tabelas_lidas());
SELECT pg_temp.como(:'vaq');
SELECT pg_temp.confere('vaqueiro não lê a auditoria', 'nenhuma', pg_temp.tabelas_lidas());
SELECT pg_temp.como(:'dir', 'aal1');
SELECT pg_temp.confere('diretoria sem o segundo fator não lê a auditoria', 'nenhuma', pg_temp.tabelas_lidas());
RESET ROLE;

SET LOCAL session_replication_role = replica;
DELETE FROM central.contrato WHERE cliente_id = :'cli';
SET LOCAL session_replication_role = origin;
DELETE FROM alvo WHERE tabela <> 'contrato';
SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'dir');
SELECT pg_temp.confere('linha apagada: a diretoria lê', 'contrato', pg_temp.tabelas_lidas());
SELECT pg_temp.como(:'tec');
SELECT pg_temp.confere('linha apagada: a diretoria técnica não lê', 'nenhuma', pg_temp.tabelas_lidas());
SELECT pg_temp.como(:'cons');
SELECT pg_temp.confere('linha apagada: o consultor da carteira não lê', 'nenhuma', pg_temp.tabelas_lidas());
RESET ROLE;

WITH auditada AS (
  SELECT DISTINCT c.oid, c.relname::text AS nome FROM pg_trigger t
  JOIN pg_class c ON c.oid = t.tgrelid JOIN pg_proc p ON p.oid = t.tgfoid
  WHERE p.proname = 'auditar_escrita' AND NOT t.tgisinternal
  UNION
  SELECT coalesce(to_regclass('central.' || m[1]), to_regclass('migracao.' || m[1])), m[1]
  FROM pg_proc p, regexp_matches(p.prosrc, 'INSERT INTO central\.auditoria[^;]*?(?:VALUES\s*\(|SELECT\s+)\s*''(\w+)''', 'g') m
  WHERE p.pronamespace IN ('central'::regnamespace, 'migracao'::regnamespace)
)
SELECT pg_temp.confere('toda tabela auditada tem regra de leitura', '',
  (SELECT coalesce(string_agg(a.nome, ', ' ORDER BY a.nome), '') FROM auditada a
   WHERE a.nome NOT IN ('codigo_de_reserva', 'codigo_provisorio')
     AND (a.oid IS NULL
       OR NOT (SELECT relrowsecurity FROM pg_class WHERE oid = a.oid)
       OR NOT EXISTS (SELECT 1 FROM pg_policy p WHERE p.polrelid = a.oid AND p.polpermissive AND p.polcmd IN ('r', '*')))));

\ir replica_local/fim.sql
