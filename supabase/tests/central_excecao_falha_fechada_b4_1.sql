BEGIN;

\set adm  'b4200000-0000-0000-0000-0000000002a1'
\set mx   'b4200000-0000-0000-0000-0000000002a2'
\set reg  'b4210000-0000-0000-0000-000000000001'
\set cli  'b4220000-0000-0000-0000-000000000001'
\set faz  'b4230000-0000-0000-0000-000000000001'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;
CREATE FUNCTION pg_temp.como(p_uid text, p_nivel text DEFAULT 'aal2') RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'session_id', p_uid, 'role', 'authenticated', 'aal', p_nivel)::text, true);
$$;
CREATE FUNCTION pg_temp.desligou(p_usuario text) RETURNS text LANGUAGE sql AS $$
  SELECT central.pessoa_desligou_na_fazenda(p_usuario::uuid, 'b4230000-0000-0000-0000-000000000001', 'ver_pbc')::text
$$;
CREATE FUNCTION pg_temp.linhas_visiveis(p_usuario text) RETURNS text LANGUAGE sql AS $$
  SELECT count(*)::text FROM central.usuario_fazenda
  WHERE usuario_id = p_usuario::uuid AND fazenda_id = 'b4230000-0000-0000-0000-000000000001'
$$;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'b42' || right(u, 4) || '@desligou.teste', now() FROM unnest(ARRAY[:'adm', :'mx']) AS u;
INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'adm', 'Admin sem exceção', 'fazenda', false),
  (:'mx', 'Sócio que também é da Máxima', 'maxima', true);
INSERT INTO central.regiao (id, nome) VALUES (:'reg', 'Região B4.1 falha fechada');
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES (:'cli', 'Cliente falha fechada', '42420000000142', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, uf, fuso, regiao_id) VALUES
  (:'faz', :'cli', 'Fazenda falha fechada', 'MT', 'America/Cuiaba', :'reg');
INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil, retiros, excecoes) VALUES
  (gen_random_uuid(), :'adm', :'faz', 'admin', '{}', '[]'),
  (gen_random_uuid(), :'mx', :'faz', 'gerente', '{}', '[{"permissao":"ver_pbc","estado":"desliga"}]');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
SELECT gen_random_uuid(), v.usuario::uuid, :'faz', v.papel, v.origem
FROM (VALUES
  (:'adm', 'usuario_fazenda', 'usuario_fazenda'), (:'adm', 'dono_cliente', 'cliente_socio'),
  (:'mx', 'usuario_fazenda', 'usuario_fazenda'), (:'mx', 'dono_cliente', 'cliente_socio')) AS v(usuario, papel, origem)
ON CONFLICT ON CONSTRAINT vinculo_fazenda_usuario_id_fazenda_id_papel_vinculo_uq DO NOTHING;

SELECT pg_temp.confere('B4.1 · o auxiliar de exceção é SECURITY DEFINER com search_path vazio', 'true|true',
  (SELECT p.prosecdef::text || '|' || (p.proconfig @> ARRAY['search_path=""'])::text
   FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'central' AND p.proname = 'pessoa_desligou_na_fazenda'));

SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'mx', 'aal1');
SELECT pg_temp.confere('D-740 · D-716 · sem segundo fator a RLS esconde a própria linha, e a exceção desligada ainda vale (falha fechada)',
  '0|true|false', concat_ws('|', pg_temp.linhas_visiveis(:'mx'), pg_temp.desligou(:'mx'),
    central.ve_pbc_e_entregas(:'faz')::text));
SELECT pg_temp.como(:'mx');
SELECT pg_temp.confere('D-716 · com segundo fator a linha aparece e o resultado é o mesmo', '1|true|false',
  concat_ws('|', pg_temp.linhas_visiveis(:'mx'), pg_temp.desligou(:'mx'), central.ve_pbc_e_entregas(:'faz')::text));
SELECT pg_temp.como(:'adm');
SELECT pg_temp.confere('B4.1 · o admin sem exceção segue vendo o PBC: o resultado não muda', 'false|true',
  concat_ws('|', pg_temp.desligou(:'adm'), central.ve_pbc_e_entregas(:'faz')::text));
SELECT pg_temp.confere('B4.1 · a sessão só pergunta sobre si: sobre outra pessoa a resposta é desligada', 'true|true',
  concat_ws('|', pg_temp.desligou(:'mx'),
    central.pessoa_desligou_na_fazenda(:'mx', :'faz', 'permissao_que_ninguem_desligou')::text));
RESET ROLE;

SET LOCAL ROLE service_role;
SELECT set_config('request.jwt.claims', '{"role":"service_role"}', true);
SELECT pg_temp.confere('B4.1 · sem sessão de pessoa, o servidor pergunta sobre qualquer um', 'true|false',
  concat_ws('|', pg_temp.desligou(:'mx'), pg_temp.desligou(:'adm')));
SELECT pg_temp.confere('B4.1 · o servidor segue liberando R$ ao admin e ao sócio sem exceção de R$', 'true|true',
  concat_ws('|', central.ve_valores_em_reais_da_pessoa(:'adm', :'faz')::text,
    central.ve_valores_em_reais_da_pessoa(:'mx', :'faz')::text));
RESET ROLE;

\ir replica_local/fim.sql
