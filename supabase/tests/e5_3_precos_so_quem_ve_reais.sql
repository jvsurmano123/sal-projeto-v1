BEGIN;

\set adm     'e5300000-0000-0000-0000-0000000000a1'
\set ger     'e5300000-0000-0000-0000-0000000000a2'
\set lei     'e5300000-0000-0000-0000-0000000000a3'
\set dono    'e5300000-0000-0000-0000-0000000000a4'
\set cap     'e5300000-0000-0000-0000-0000000000a5'
\set cli     'e5310000-0000-0000-0000-0000000000a1'
\set faz     'e5320000-0000-0000-0000-0000000000a1'
\set docPre  'e5330000-0000-0000-0000-0000000000a1'
\set verPre  'e5330000-0000-0000-0000-0000000000a2'
\set docPan  'e5330000-0000-0000-0000-0000000000b1'
\set verPan  'e5330000-0000-0000-0000-0000000000b2'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;

CREATE FUNCTION pg_temp.como(p_uid text) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'session_id', p_uid, 'role', 'authenticated', 'aal', 'aal2')::text, true);
$$;

CREATE FUNCTION pg_temp.versoes_lidas(p_documento uuid) RETURNS text LANGUAGE sql AS $$
  SELECT count(*)::text FROM central.documento_versao WHERE documento_id = p_documento
$$;

CREATE FUNCTION pg_temp.o_que_le() RETURNS text LANGUAGE sql AS $$
  SELECT central.ve_valores_em_reais('e5320000-0000-0000-0000-0000000000a1')::text || '|' ||
         pg_temp.versoes_lidas('e5330000-0000-0000-0000-0000000000a1') || '|' ||
         pg_temp.versoes_lidas('e5330000-0000-0000-0000-0000000000b1')
$$;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'u' || right(u, 4) || '@e53.teste', now()
FROM unnest(ARRAY[:'adm', :'ger', :'lei', :'dono', :'cap']) AS u;

INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'adm', 'Helena Admin', 'fazenda', false),
  (:'ger', 'Marcos Gerente', 'fazenda', false),
  (:'lei', 'Cláudia Leitura', 'fazenda', false),
  (:'dono', 'Dono do Cliente', 'fazenda', false),
  (:'cap', 'Joaquim Capataz', 'fazenda', false);

INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES (:'cli', 'Cliente E5.3', '53530000000100', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, fuso) VALUES (:'faz', :'cli', 'Fazenda E5.3', 'America/Cuiaba');

INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil, excecoes)
SELECT gen_random_uuid(), u.id::uuid, :'faz', u.perfil, u.excecoes::jsonb
FROM (VALUES (:'adm', 'admin', '[]'),
             (:'ger', 'gerente', '[{"permissao":"ver_valores","estado":"desliga"}]'),
             (:'lei', 'leitura', '[]'),
             (:'cap', 'capataz', '[{"permissao":"ver_valores","estado":"liga"},{"permissao":"ver_pbc","estado":"liga"}]'))
  AS u(id, perfil, excecoes);

INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
SELECT gen_random_uuid(), u.id::uuid, :'faz', u.papel, u.origem
FROM (VALUES (:'adm', 'usuario_fazenda', 'usuario_fazenda'), (:'ger', 'usuario_fazenda', 'usuario_fazenda'),
             (:'lei', 'usuario_fazenda', 'usuario_fazenda'), (:'cap', 'usuario_fazenda', 'usuario_fazenda'),
             (:'dono', 'dono_cliente', 'cliente_socio')) AS u(id, papel, origem);

INSERT INTO central.documento (id, fazenda_id, tipo, ano) VALUES
  (:'docPre', :'faz', 'tabela_precos', NULL),
  (:'docPan', :'faz', 'pan', 2027);
INSERT INTO central.documento_versao (id, fazenda_id, documento_id, numero, entrada) VALUES
  (:'verPre', :'faz', :'docPre', 1,
   '{"precos":[{"id":"ins-1","insumo":"Ureia pecuária","unidade":"t","preco":3020,"valeDesdeIso":"2026-11-01","historico":[]}]}'::jsonb),
  (:'verPan', :'faz', :'docPan', 1, '{}'::jsonb);

SELECT pg_temp.confere('D-054 · a política nova da tabela de preços é RESTRICTIVE e só de leitura',
  'RESTRICTIVE|SELECT',
  (SELECT permissive || '|' || cmd FROM pg_policies
   WHERE schemaname = 'central' AND tablename = 'documento_versao' AND policyname = 'tabela_de_precos_so_quem_ve_reais'));

SET LOCAL ROLE authenticated;

SELECT pg_temp.como(:'lei');
SELECT pg_temp.confere('D-054 · perfil leitura vê o PAN, mas a versão da tabela de preços não chega pela API', 'false|0|1',
  pg_temp.o_que_le());

SELECT pg_temp.como(:'ger');
SELECT pg_temp.confere('D-716 · D-054 · gerente com ver_valores desligada não lê a tabela de preços', 'false|0|1',
  pg_temp.o_que_le());

SELECT pg_temp.como(:'adm');
SELECT pg_temp.confere('D-054 · admin da fazenda vê R$ e lê a tabela de preços', 'true|1|1', pg_temp.o_que_le());

SELECT pg_temp.como(:'cap');
SELECT pg_temp.confere('D-716 · D-054 · capataz com ver_valores e ver_pbc ligadas lê a tabela de preços', 'true|1|1',
  pg_temp.o_que_le());

SELECT pg_temp.como(:'dono');
SELECT pg_temp.confere('D-054 · o dono do cliente vê R$ e lê a tabela de preços', 'true|1|1', pg_temp.o_que_le());

RESET ROLE;

\ir replica_local/fim.sql
