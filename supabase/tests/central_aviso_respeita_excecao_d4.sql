BEGIN;

\set sol   'd4e10000-0000-0000-0000-0000000000a1'
\set dono  'd4e10000-0000-0000-0000-0000000000a2'
\set dono2 'd4e10000-0000-0000-0000-0000000000a3'
\set adm   'd4e10000-0000-0000-0000-0000000000a4'
\set adm2  'd4e10000-0000-0000-0000-0000000000a5'
\set ger   'd4e10000-0000-0000-0000-0000000000a6'
\set cons  'd4e10000-0000-0000-0000-0000000000a7'
\set reg   'd4e20000-0000-0000-0000-000000000001'
\set cli   'd4e30000-0000-0000-0000-000000000001'
\set faz   'd4e40000-0000-0000-0000-000000000001'
\set doc   'd4e50000-0000-0000-0000-000000000001'
\set ver   'd4e60000-0000-0000-0000-000000000001'
\set ped   'd4e70000-0000-0000-0000-000000000001'
\set ped2  'd4e70000-0000-0000-0000-000000000002'
\set ent   'd4e80000-0000-0000-0000-000000000001'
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
CREATE FUNCTION pg_temp.quem_recebeu(p_origem text, p_origem_id text) RETURNS text LANGUAGE sql AS $$
  SELECT coalesce(string_agg(u.nome, ',' ORDER BY u.nome), '')
  FROM central.aviso_do_usuario a JOIN central.usuario u ON u.id = a.usuario_id
  WHERE a.origem = p_origem AND a.origem_id = p_origem_id::uuid
$$;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'd4e' || right(u, 2) || '@excecao.teste', now()
FROM unnest(ARRAY[:'sol', :'dono', :'dono2', :'adm', :'adm2', :'ger', :'cons']) AS u;
INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'sol', 'g_solicitante', 'fazenda', false),
  (:'dono', 'b_dono', 'fazenda', false),
  (:'dono2', 'c_dono_sem_aprovar', 'fazenda', false),
  (:'adm', 'd_admin', 'fazenda', false),
  (:'adm2', 'e_admin_sem_aprovar', 'fazenda', false),
  (:'ger', 'f_gerente_sem_pbc', 'fazenda', false),
  (:'cons', 'a_consultora', 'maxima', true);
INSERT INTO central.regiao (id, nome) VALUES (:'reg', 'Região D4 exceção');
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES (:'cli', 'Cliente D4 exceção', '42420000000304', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, uf, fuso, regiao_id) VALUES
  (:'faz', :'cli', 'Fazenda D4 exceção', 'MT', 'America/Cuiaba', :'reg');
INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil, retiros, excecoes) VALUES
  (gen_random_uuid(), :'sol', :'faz', 'gerente', '{}', '[]'),
  (gen_random_uuid(), :'dono2', :'faz', 'leitura', '{}', '[{"permissao":"aprovar","estado":"desliga"}]'),
  (gen_random_uuid(), :'adm', :'faz', 'admin', '{}', '[]'),
  (gen_random_uuid(), :'adm2', :'faz', 'admin', '{}', '[{"permissao":"aprovar","estado":"desliga"}]'),
  (gen_random_uuid(), :'ger', :'faz', 'gerente', '{}', '[{"permissao":"ver_pbc","estado":"desliga"}]');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
SELECT gen_random_uuid(), v.usuario::uuid, :'faz', v.papel, v.origem
FROM (VALUES
  (:'dono', 'dono_cliente', 'cliente_socio'), (:'dono2', 'dono_cliente', 'cliente_socio'),
  (:'sol', 'usuario_fazenda', 'usuario_fazenda'), (:'dono2', 'usuario_fazenda', 'usuario_fazenda'),
  (:'adm', 'usuario_fazenda', 'usuario_fazenda'), (:'adm2', 'usuario_fazenda', 'usuario_fazenda'),
  (:'ger', 'usuario_fazenda', 'usuario_fazenda')) AS v(usuario, papel, origem)
ON CONFLICT ON CONSTRAINT vinculo_fazenda_usuario_id_fazenda_id_papel_vinculo_uq DO NOTHING;
INSERT INTO central.documento (id, fazenda_id, tipo, ano) VALUES (:'doc', :'faz', 'carga_suporte', 2027);
INSERT INTO central.documento_versao (id, fazenda_id, documento_id, numero) VALUES (:'ver', :'faz', :'doc', 1);

SELECT pg_temp.como(:'sol');
INSERT INTO central.pedido_de_aprovacao (id, fazenda_id, versao, tipo, titulo, detalhe, solicitante_id, solicitado_em, situacao)
VALUES (:'ped', :'faz', 1, 'transferencia', 'Transferir garrotes', 'Pedido com sessão do solicitante', :'sol', now(), 'pendente');
SELECT pg_temp.confere('D4 · D-716 · o pedido avisa quem aprova, menos quem desligou "aprovar" (sócio e admin)',
  'b_dono,d_admin,f_gerente_sem_pbc', pg_temp.quem_recebeu('pedido_de_aprovacao', :'ped'));

INSERT INTO central.pedido_de_aprovacao (id, fazenda_id, versao, tipo, titulo, detalhe, solicitante_id, solicitado_em, situacao)
VALUES (:'ped2', :'faz', 1, 'compra_venda', 'Venda de bezerros', 'Só o admin aprova', :'sol', now(), 'pendente');
SELECT pg_temp.confere('D4 · D-716 · na compra e venda o admin que desligou "aprovar" fica de fora, e o gerente que vê na fila recebe',
  'b_dono,d_admin,f_gerente_sem_pbc', pg_temp.quem_recebeu('pedido_de_aprovacao', :'ped2'));

UPDATE central.pedido_de_aprovacao SET situacao = 'aprovado', versao = versao + 1, decidido_por = :'adm', decidido_em = now()
WHERE id = :'ped';
SELECT pg_temp.confere('D4 · a decisão do pedido segue indo para quem pediu', 'g_solicitante',
  pg_temp.quem_recebeu('decisao_do_pedido', :'ped'));

SELECT pg_temp.como(:'cons');
INSERT INTO central.entrega (id, fazenda_id, documento_versao_id, arquivo_caminho, arquivo_sha256, arquivo_bytes, entregue_por)
VALUES (:'ent', :'faz', :'ver', :'faz' || '/' || :'ent' || '.pdf', :'sha', 184320, :'cons');
SELECT pg_temp.confere('D4 · D-716 · a entrega avisa quem vê o PBC, menos quem desligou "ver PBC"',
  'b_dono,c_dono_sem_aprovar,d_admin,e_admin_sem_aprovar,g_solicitante', pg_temp.quem_recebeu('entrega', :'ent'));

SELECT pg_temp.confere('D4 · a regra de quem recebe vale para todo canal: quem desligou não entra na fila do distribuidor', '0',
  (SELECT count(*)::text FROM central.aviso_do_usuario
   WHERE usuario_id IN (:'dono2', :'adm2') AND origem = 'pedido_de_aprovacao'
      OR usuario_id = :'ger' AND origem = 'entrega'));

SELECT pg_temp.confere('D4 · os auxiliares sem a trava da sessão não são chamáveis pelo app', 'false|false|false|false',
  concat_ws('|',
    has_function_privilege('authenticated', 'central.excecao_desliga_na_fazenda(uuid, uuid, text)', 'EXECUTE')::text,
    has_function_privilege('service_role', 'central.excecao_desliga_na_fazenda(uuid, uuid, text)', 'EXECUTE')::text,
    has_function_privilege('authenticated', 'central.sem_quem_desligou(uuid[], uuid, text)', 'EXECUTE')::text,
    has_function_privilege('anon', 'central.sem_quem_desligou(uuid[], uuid, text)', 'EXECUTE')::text));

SELECT pg_temp.confere('D4 · RLS · há avisos de outras pessoas na fazenda para a RLS esconder', 'true',
  (SELECT (count(*) >= 8)::text FROM central.aviso_do_usuario WHERE usuario_id <> :'dono' AND fazenda_id = :'faz'));

SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'dono');
SELECT pg_temp.confere('D4 · RLS · o sócio vê os próprios avisos e nenhum dos outros', '3|0',
  concat_ws('|',
    (SELECT count(*)::text FROM central.aviso_do_usuario WHERE usuario_id = :'dono'),
    (SELECT count(*)::text FROM central.aviso_do_usuario WHERE usuario_id <> :'dono')));
SELECT pg_temp.confere('B4.1 · pela sessão, a pergunta sobre outra pessoa segue fechada', 'true|false',
  concat_ws('|', central.pessoa_desligou_na_fazenda(:'adm', :'faz', 'aprovar')::text,
    central.pessoa_desligou_na_fazenda(:'dono', :'faz', 'aprovar')::text));
RESET ROLE;

\ir replica_local/fim.sql
