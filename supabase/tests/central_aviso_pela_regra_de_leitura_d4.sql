BEGIN;

\set dono  'd4f10000-0000-0000-0000-0000000000b1'
\set dono2 'd4f10000-0000-0000-0000-0000000000b2'
\set adm   'd4f10000-0000-0000-0000-0000000000b3'
\set ger   'd4f10000-0000-0000-0000-0000000000b4'
\set leit  'd4f10000-0000-0000-0000-0000000000b5'
\set leit2 'd4f10000-0000-0000-0000-0000000000b6'
\set cap   'd4f10000-0000-0000-0000-0000000000b7'
\set cap2  'd4f10000-0000-0000-0000-0000000000b8'
\set sol   'd4f10000-0000-0000-0000-0000000000b9'
\set semv  'd4f10000-0000-0000-0000-0000000000c3'
\set cons  'd4f10000-0000-0000-0000-0000000000c1'
\set cons2 'd4f10000-0000-0000-0000-0000000000c2'
\set reg   'd4f20000-0000-0000-0000-000000000001'
\set cli   'd4f30000-0000-0000-0000-000000000001'
\set faz   'd4f40000-0000-0000-0000-000000000001'
\set doc   'd4f50000-0000-0000-0000-000000000001'
\set ver   'd4f60000-0000-0000-0000-000000000001'
\set ped   'd4f70000-0000-0000-0000-000000000001'
\set pcv   'd4f70000-0000-0000-0000-000000000002'
\set pent  'd4f70000-0000-0000-0000-000000000003'
\set ent   'd4f80000-0000-0000-0000-000000000001'
\set sha   'a3f1c2d4e5b6a7980123456789abcdef0123456789abcdef0123456789abcdef'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;
CREATE FUNCTION pg_temp.como(p_uid text) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'session_id', p_uid, 'role', 'authenticated', 'aal', 'aal2')::text, true);
$$;
CREATE FUNCTION pg_temp.ve_e_recebe(p_uid text, p_origem text, p_id text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE
  v_ve boolean;
  v_recebe boolean;
BEGIN
  PERFORM set_config('request.jwt.claims', json_build_object('sub', p_uid, 'session_id', p_uid, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  IF p_origem = 'entrega' THEN
    SELECT EXISTS (SELECT 1 FROM central.entrega WHERE id = p_id::uuid) INTO v_ve;
  ELSE
    SELECT EXISTS (SELECT 1 FROM central.pedido_de_aprovacao WHERE id = p_id::uuid) INTO v_ve;
  END IF;
  SELECT EXISTS (
    SELECT 1 FROM central.aviso_do_usuario WHERE origem = p_origem AND origem_id = p_id::uuid AND usuario_id = p_uid::uuid
  ) INTO v_recebe;
  RETURN left(v_ve::text, 1) || left(v_recebe::text, 1);
END
$$;
CREATE FUNCTION pg_temp.todos(p_origem text, p_id text, p_pessoas text[]) RETURNS text LANGUAGE sql AS $$
  SELECT string_agg(pg_temp.ve_e_recebe(p, p_origem, p_id), ' ' ORDER BY i)
  FROM unnest(p_pessoas) WITH ORDINALITY AS t(p, i)
$$;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'd4f' || right(u, 2) || '@leitura.teste', now()
FROM unnest(ARRAY[:'dono', :'dono2', :'adm', :'ger', :'leit', :'leit2', :'cap', :'cap2', :'sol', :'semv', :'cons', :'cons2']) AS u;
INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio)
SELECT u::uuid, 'Pessoa ' || right(u, 2), CASE WHEN u IN (:'cons', :'cons2') THEN 'maxima' ELSE 'fazenda' END,
  u IN (:'cons', :'cons2')
FROM unnest(ARRAY[:'dono', :'dono2', :'adm', :'ger', :'leit', :'leit2', :'cap', :'cap2', :'sol', :'semv', :'cons', :'cons2']) AS u;
INSERT INTO central.regiao (id, nome) VALUES (:'reg', 'Região D4 regra de leitura');
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES (:'cli', 'Cliente D4 regra de leitura', '42420000000495', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, uf, fuso, regiao_id) VALUES
  (:'faz', :'cli', 'Fazenda D4 regra de leitura', 'MT', 'America/Cuiaba', :'reg');
INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil, retiros, excecoes) VALUES
  (gen_random_uuid(), :'dono2', :'faz', 'leitura', '{}', '[{"permissao":"aprovar","estado":"desliga"}]'),
  (gen_random_uuid(), :'adm', :'faz', 'admin', '{}', '[]'),
  (gen_random_uuid(), :'ger', :'faz', 'gerente', '{}', '[]'),
  (gen_random_uuid(), :'leit', :'faz', 'leitura', '{}', '[]'),
  (gen_random_uuid(), :'leit2', :'faz', 'leitura', '{}', '[{"permissao":"ver_pbc","estado":"desliga"}]'),
  (gen_random_uuid(), :'cap', :'faz', 'capataz', '{}',
    '[{"permissao":"aprovar","estado":"liga"},{"permissao":"ver_pbc","estado":"liga"}]'),
  (gen_random_uuid(), :'cap2', :'faz', 'capataz', '{}', '[]'),
  (gen_random_uuid(), :'sol', :'faz', 'vaqueiro', '{}', '[]'),
  (gen_random_uuid(), :'semv', :'faz', 'admin', '{}', '[]');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
SELECT gen_random_uuid(), v.usuario::uuid, :'faz', v.papel, v.origem
FROM (VALUES
  (:'dono', 'dono_cliente', 'cliente_socio'), (:'dono2', 'dono_cliente', 'cliente_socio'),
  (:'dono2', 'usuario_fazenda', 'usuario_fazenda'), (:'adm', 'usuario_fazenda', 'usuario_fazenda'),
  (:'ger', 'usuario_fazenda', 'usuario_fazenda'), (:'leit', 'usuario_fazenda', 'usuario_fazenda'),
  (:'leit2', 'usuario_fazenda', 'usuario_fazenda'), (:'cap', 'usuario_fazenda', 'usuario_fazenda'),
  (:'cap2', 'usuario_fazenda', 'usuario_fazenda'), (:'sol', 'usuario_fazenda', 'usuario_fazenda'),
  (:'cons', 'consultor_responsavel', 'equipe_maxima')) AS v(usuario, papel, origem)
ON CONFLICT ON CONSTRAINT vinculo_fazenda_usuario_id_fazenda_id_papel_vinculo_uq DO NOTHING;
INSERT INTO central.documento (id, fazenda_id, tipo, ano) VALUES (:'doc', :'faz', 'carga_suporte', 2027);
INSERT INTO central.documento_versao (id, fazenda_id, documento_id, numero) VALUES (:'ver', :'faz', :'doc', 1);

SELECT pg_temp.como(:'sol');
INSERT INTO central.pedido_de_aprovacao (id, fazenda_id, versao, tipo, titulo, detalhe, solicitante_id, solicitado_em, situacao) VALUES
  (:'ped', :'faz', 1, 'transferencia', 'Transferir garrotes', 'Pedido do vaqueiro', :'sol', now(), 'pendente'),
  (:'pcv', :'faz', 1, 'compra_venda', 'Venda de bezerros', 'Pedido do vaqueiro', :'sol', now(), 'pendente'),
  (:'pent', :'faz', 1, 'entrega', 'Aprovar a entrega', 'Pedido de entrega', :'sol', now(), 'pendente');
SELECT pg_temp.como(:'cons2');
INSERT INTO central.entrega (id, fazenda_id, documento_versao_id, arquivo_caminho, arquivo_sha256, arquivo_bytes, entregue_por)
VALUES (:'ent', :'faz', :'ver', :'faz' || '/' || :'ent' || '.pdf', :'sha', 184320, :'cons2');

SELECT pg_temp.confere('D4 · os auxiliares por pessoa não são chamáveis pelo app; as perguntas da sessão são',
  'false|false|true|true',
  concat_ws('|',
    has_function_privilege('authenticated', 'central.ve_pbc_da_pessoa(uuid, uuid)', 'EXECUTE')::text,
    has_function_privilege('authenticated', 'central.ve_pedido_da_pessoa(uuid, uuid, text)', 'EXECUTE')::text,
    has_function_privilege('authenticated', 'central.ve_pbc_e_entregas(uuid)', 'EXECUTE')::text,
    has_function_privilege('authenticated', 'central.ve_pedido_de_aprovacao(uuid, text)', 'EXECUTE')::text));

SET LOCAL ROLE authenticated;
SELECT pg_temp.confere(
  'D4 · D-716 · entrega: no lado da fazenda quem vê recebe e quem não vê não recebe; a consultora vê e não recebe '
  || '(sócio, sócio sem aprovar, admin, gerente, leitura, leitura sem PBC, capataz com PBC, capataz, vaqueiro, consultora, admin sem vínculo)',
  'tt tt tt tt tt ff tt ff ff tf ff',
  pg_temp.todos('entrega', :'ent',
    ARRAY[:'dono', :'dono2', :'adm', :'ger', :'leit', :'leit2', :'cap', :'cap2', :'sol', :'cons', :'semv']));
SELECT pg_temp.confere(
  'D4 · D-716 · pedido: quem vê na fila recebe, inclusive o capataz com aprovar ligado; quem pediu vê e não recebe; sem vínculo não vê nem recebe',
  'tt ff tt tt ff ff tt ff tf tf ff',
  pg_temp.todos('pedido_de_aprovacao', :'ped',
    ARRAY[:'dono', :'dono2', :'adm', :'ger', :'leit', :'leit2', :'cap', :'cap2', :'sol', :'cons', :'semv']));
SELECT pg_temp.confere('D4 · compra e venda: o gerente vê na fila e passa a receber o aviso',
  'tt tt tt tf',
  pg_temp.todos('pedido_de_aprovacao', :'pcv', ARRAY[:'dono', :'adm', :'ger', :'sol']));
SELECT pg_temp.confere('D4 · D-338 · pedido de entrega: ninguém do lado da fazenda vê, então ninguém da fazenda recebe',
  'ff ff ff tf tf',
  pg_temp.todos('pedido_de_aprovacao', :'pent', ARRAY[:'dono', :'adm', :'cap', :'sol', :'cons']));
RESET ROLE;

\ir replica_local/fim.sql
