BEGIN;

\set adm     'b4100000-0000-0000-0000-0000000001a1'
\set adm2    'b4100000-0000-0000-0000-0000000001a2'
\set socio   'b4100000-0000-0000-0000-0000000001a3'
\set cons    'b4100000-0000-0000-0000-0000000001a4'
\set reg     'b4110000-0000-0000-0000-000000000001'
\set cli     'b4120000-0000-0000-0000-000000000001'
\set faz     'b4130000-0000-0000-0000-000000000001'
\set insumo  'b4140000-0000-0000-0000-000000000001'
\set docPre  'b4150000-0000-0000-0000-000000000001'
\set verPre  'b4150000-0000-0000-0000-000000000002'
\set ped     'b4160000-0000-0000-0000-000000000001'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;
CREATE FUNCTION pg_temp.tenta(p_sql text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE p_sql;
  RETURN 'ok';
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;
CREATE FUNCTION pg_temp.como(p_uid text) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'session_id', p_uid, 'role', 'authenticated', 'aal', 'aal2')::text, true);
$$;
CREATE FUNCTION pg_temp.o_que_le_pela_api() RETURNS text LANGUAGE sql AS $$
  SELECT concat_ws('|',
    central.ve_valores_em_reais('b4130000-0000-0000-0000-000000000001')::text,
    central.ve_valores_em_reais_do_cliente('b4120000-0000-0000-0000-000000000001')::text,
    (SELECT count(*) FROM central.custos_dos_insumos_que_posso_ver()
     WHERE id = 'b4140000-0000-0000-0000-000000000001'),
    (SELECT count(*) FROM central.documento_versao WHERE id = 'b4150000-0000-0000-0000-000000000002'),
    coalesce(central.pbc_da_fazenda('b4130000-0000-0000-0000-000000000001') ->> 'reais', 'sem pbc'))
$$;
CREATE FUNCTION pg_temp.pbc_e_fila() RETURNS text LANGUAGE sql AS $$
  SELECT concat_ws('|',
    central.ve_pbc_e_entregas('b4130000-0000-0000-0000-000000000001')::text,
    (central.pbc_da_fazenda('b4130000-0000-0000-0000-000000000001') IS NOT NULL)::text,
    (SELECT count(*) FROM central.pedido_de_aprovacao WHERE id = 'b4160000-0000-0000-0000-000000000001'),
    central.ve_valores_em_reais('b4130000-0000-0000-0000-000000000001')::text)
$$;
CREATE FUNCTION pg_temp.o_que_o_servidor_le(p_usuario text) RETURNS text LANGUAGE sql AS $$
  SELECT concat_ws('|',
    central.ve_valores_em_reais_da_pessoa(p_usuario::uuid, 'b4130000-0000-0000-0000-000000000001')::text,
    pg_temp.tenta(format('SELECT * FROM central.ler_extrato_do_cliente(%L, %L, %L)',
      p_usuario, 'b4120000-0000-0000-0000-000000000001', date_trunc('month', current_date)::date)))
$$;
GRANT EXECUTE ON FUNCTION pg_temp.tenta(text) TO service_role;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'b41' || right(u, 4) || '@admin-sem-reais.teste', now()
FROM unnest(ARRAY[:'adm', :'adm2', :'socio', :'cons']) AS u;
INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'adm', 'Admin que deixa de ver R$', 'fazenda', false),
  (:'adm2', 'Admin que continua vendo R$', 'fazenda', false),
  (:'socio', 'Sócio sem usuário na fazenda', 'fazenda', false),
  (:'cons', 'Consultora B4.1', 'maxima', true);
INSERT INTO central.regiao (id, nome) VALUES (:'reg', 'Região B4.1');
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES (:'cli', 'Cliente B4.1', '41410000000141', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, uf, fuso, regiao_id) VALUES
  (:'faz', :'cli', 'Fazenda B4.1', 'MT', 'America/Cuiaba', :'reg');
INSERT INTO central.equipe_maxima (id, usuario_id, papel, regiao_id) VALUES
  (gen_random_uuid(), :'cons', 'consultor', :'reg');
INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil, retiros, excecoes) VALUES
  (gen_random_uuid(), :'adm', :'faz', 'admin', '{}', '[]'),
  (gen_random_uuid(), :'adm2', :'faz', 'admin', '{}', '[]');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
SELECT gen_random_uuid(), v.usuario::uuid, :'faz', v.papel, v.origem
FROM (VALUES
  (:'adm', 'usuario_fazenda', 'usuario_fazenda'), (:'adm', 'dono_cliente', 'cliente_socio'),
  (:'adm2', 'usuario_fazenda', 'usuario_fazenda'), (:'adm2', 'dono_cliente', 'cliente_socio'),
  (:'socio', 'dono_cliente', 'cliente_socio'),
  (:'cons', 'consultor_responsavel', 'atribuicao_cliente')) AS v(usuario, papel, origem)
ON CONFLICT ON CONSTRAINT vinculo_fazenda_usuario_id_fazenda_id_papel_vinculo_uq DO NOTHING;
INSERT INTO central.insumo_fazenda (id, fazenda_id, nome, tipo, custo_kg) VALUES
  (:'insumo', :'faz', 'Núcleo proteico B4.1', 'nucleo', 3.2);
INSERT INTO central.documento (id, fazenda_id, tipo, ano) VALUES (:'docPre', :'faz', 'tabela_precos', NULL);
INSERT INTO central.documento_versao (id, fazenda_id, documento_id, numero, entrada) VALUES
  (:'verPre', :'faz', :'docPre', 1,
   '{"precos":[{"id":"ins-1","insumo":"Ureia pecuária","unidade":"t","preco":3020,"valeDesdeIso":"2026-11-01","historico":[]}]}'::jsonb);
INSERT INTO central.pedido_de_aprovacao (id, fazenda_id, versao, tipo, titulo, detalhe, solicitante_id, solicitado_em, situacao)
VALUES (:'ped', :'faz', 1, 'compra_venda', 'Compra de sal', 'Pedido do outro admin', :'adm2', now(), 'pendente');

SELECT pg_temp.confere('B4.1 · D-1037 · o admin é dono do cliente pelos dois vínculos', '2',
  (SELECT count(*)::text FROM central.vinculo_fazenda
   WHERE usuario_id = :'adm' AND fazenda_id = :'faz' AND papel_vinculo IN ('usuario_fazenda', 'dono_cliente')));

SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'adm');
SELECT pg_temp.confere('B4.1 · D-054 · antes da exceção, o admin vê R$, custo, preço e os R$ do PBC', 'true|true|1|1|true',
  pg_temp.o_que_le_pela_api());
RESET ROLE;
SET LOCAL ROLE service_role;
SELECT pg_temp.confere('B4.1 · D-054 · antes da exceção, o servidor libera R$ e a despesa do cliente ao admin', 'true|ok',
  pg_temp.o_que_o_servidor_le(:'adm'));
RESET ROLE;

UPDATE central.usuario_fazenda SET excecoes = '[{"permissao":"ver_valores","estado":"desliga"}]'::jsonb
WHERE usuario_id = :'adm' AND fazenda_id = :'faz';

SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'adm');
SELECT pg_temp.confere('B4.1 · D-716 · D-1037 · com "ver valores" desligado, o admin dono não lê R$, custo, preço nem os R$ do PBC',
  'false|false|0|0|false', pg_temp.o_que_le_pela_api());
SELECT pg_temp.confere('B4.1 · D-054 · o admin sem R$ ainda vê o PBC sem os valores', 'Fazenda B4.1',
  central.pbc_da_fazenda(:'faz') -> 'fazenda' ->> 'nome');
SELECT pg_temp.como(:'adm2');
SELECT pg_temp.confere('B4.1 · D-054 · o outro admin, sem a exceção, continua vendo R$', 'true|true|1|1|true',
  pg_temp.o_que_le_pela_api());
SELECT pg_temp.como(:'socio');
SELECT pg_temp.confere('B4.1 · D-054 · o sócio dono sem usuário na fazenda continua vendo R$', 'true|true',
  concat_ws('|', central.ve_valores_em_reais(:'faz')::text, central.ve_valores_em_reais_do_cliente(:'cli')::text));
SELECT pg_temp.como(:'cons');
SELECT pg_temp.confere('B4.1 · D-054 · a equipe Máxima não muda: a consultora continua vendo R$', 'true|true',
  concat_ws('|', central.ve_valores_em_reais(:'faz')::text, central.ve_valores_em_reais_do_cliente(:'cli')::text));
SELECT set_config('request.jwt.claims', json_build_object('sub', :'cons', 'session_id', :'cons', 'role', 'authenticated', 'aal', 'aal1')::text, true);
SELECT pg_temp.confere('D-740 · sem segundo fator a consultora não vê R$', 'false',
  central.ve_valores_em_reais(:'faz')::text);
RESET ROLE;

SET LOCAL ROLE service_role;
SELECT pg_temp.confere('B4.1 · D-716 · o servidor nega R$ e a despesa do cliente ao admin com a exceção', 'false|42501',
  pg_temp.o_que_o_servidor_le(:'adm'));
SELECT pg_temp.confere('B4.1 · D-054 · o servidor continua liberando R$ ao outro admin', 'true|ok',
  pg_temp.o_que_o_servidor_le(:'adm2'));
RESET ROLE;

UPDATE central.usuario_fazenda SET excecoes = '[]'::jsonb WHERE usuario_id = :'adm' AND fazenda_id = :'faz';
SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'adm');
SELECT pg_temp.confere('B4.1 · D-716 · religando "ver valores", o admin volta a ver R$', 'true|true|1|1|true',
  pg_temp.o_que_le_pela_api());
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'adm');
SELECT pg_temp.confere('B4.1 · D-716 · antes das exceções, o admin dono vê o PBC, o pedido da fila e R$', 'true|true|1|true',
  pg_temp.pbc_e_fila());
RESET ROLE;

UPDATE central.usuario_fazenda
SET excecoes = '[{"permissao":"ver_pbc","estado":"desliga"},{"permissao":"aprovar","estado":"desliga"}]'::jsonb
WHERE usuario_id = :'adm' AND fazenda_id = :'faz';

SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'adm');
SELECT pg_temp.confere('B4.1 · D-716 · com "ver PBC" e "aprovar" desligados, o admin dono não vê o PBC nem o pedido, e segue com R$',
  'false|false|0|true', pg_temp.pbc_e_fila());
SELECT pg_temp.como(:'adm2');
SELECT pg_temp.confere('B4.1 · D-716 · o outro admin, sem as exceções, segue vendo o PBC e o pedido', 'true|true|1|true',
  pg_temp.pbc_e_fila());
SELECT pg_temp.como(:'socio');
SELECT pg_temp.confere('B4.1 · o sócio dono sem usuário na fazenda segue vendo o PBC e o pedido', 'true|true|1|true',
  pg_temp.pbc_e_fila());
RESET ROLE;

UPDATE central.usuario_fazenda SET excecoes = '[]'::jsonb WHERE usuario_id = :'adm' AND fazenda_id = :'faz';
SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'adm');
SELECT pg_temp.confere('B4.1 · D-716 · religando as permissões, o admin volta a ver o PBC e o pedido', 'true|true|1|true',
  pg_temp.pbc_e_fila());
RESET ROLE;

SELECT pg_temp.confere('B4.1 · as regras de exceção seguem com search_path vazio', 'true|true|true|true',
  (SELECT string_agg((p.proconfig @> ARRAY['search_path=""'])::text, '|' ORDER BY p.proname)
   FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'central'
     AND p.proname IN ('pessoa_desligou_na_fazenda', 've_pbc_e_entregas', 've_valores_em_reais', 've_valores_em_reais_da_pessoa')));

\ir replica_local/fim.sql
