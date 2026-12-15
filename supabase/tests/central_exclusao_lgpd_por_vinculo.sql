BEGIN;

\set adm_a  'e1640000-0000-0000-0000-0000000000a1'
\set adm_b  'e1640000-0000-0000-0000-0000000000a2'
\set dupla  'e1640000-0000-0000-0000-0000000000b1'
\set socia  'e1640000-0000-0000-0000-0000000000b2'
\set so_a   'e1640000-0000-0000-0000-0000000000b3'
\set cli    'e1640000-0000-0000-0000-0000000000c1'
\set faz_a  'e1640000-0000-0000-0000-0000000000f1'
\set faz_b  'e1640000-0000-0000-0000-0000000000f2'
\set p_dupla_a 'e1640000-0000-0000-0000-0000000000e1'
\set p_dupla_b 'e1640000-0000-0000-0000-0000000000e2'
\set p_socia_a 'e1640000-0000-0000-0000-0000000000e3'
\set p_so_a    'e1640000-0000-0000-0000-0000000000e4'
\set conv_a 'e1640000-0000-0000-0000-0000000000d1'
\set conv_b 'e1640000-0000-0000-0000-0000000000d2'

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
CREATE FUNCTION pg_temp.atende(p_pedido text, p_atendente text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.tenta(format('SELECT central.anonimizar_titular_na_sessao(%L, %L, %L)', p_pedido, p_atendente, 'aal1'))
    || '|' || pg_temp.tenta(format('SELECT central.concluir_pedido_lgpd_na_sessao(%L, %L, %L)', p_pedido, p_atendente, 'aal1'))
$$;
CREATE FUNCTION pg_temp.acesso(p_usuario text, p_fazenda text) RETURNS text LANGUAGE sql AS $$
  SELECT coalesce((SELECT ativo::text FROM central.usuario_fazenda WHERE usuario_id = p_usuario::uuid AND fazenda_id = p_fazenda::uuid), 'sem')
    || '/' || (SELECT count(*)::text FROM central.vinculo_fazenda WHERE usuario_id = p_usuario::uuid AND fazenda_id = p_fazenda::uuid)
$$;
CREATE FUNCTION pg_temp.cadastro(p_usuario text) RETURNS text LANGUAGE sql AS $$
  SELECT nome || '|' || ativo::text || '|' || coalesce(email, 'nulo') || '|' || coalesce(telefone, 'nulo')
  FROM central.usuario WHERE id = p_usuario::uuid
$$;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'e164' || right(u, 2) || '@por-vinculo.teste', now()
FROM unnest(ARRAY[:'adm_a', :'adm_b', :'dupla', :'socia', :'so_a']) AS u;
INSERT INTO central.usuario (id, nome, email, telefone, tipo, dois_fatores_obrigatorio, ativo) VALUES
  (:'adm_a', 'Admin A', 'e164a1@por-vinculo.teste', NULL, 'fazenda', false, true),
  (:'adm_b', 'Admin B', 'e164a2@por-vinculo.teste', NULL, 'fazenda', false, true),
  (:'dupla', 'Vaqueira Dupla', 'e164b1@por-vinculo.teste', '+5565999990001', 'fazenda', false, true),
  (:'socia', 'Sócia de B', 'e164b2@por-vinculo.teste', NULL, 'fazenda', false, true),
  (:'so_a', 'Vaqueiro Só A', 'e164b3@por-vinculo.teste', '+5565999990003', 'fazenda', false, true);
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES (:'cli', 'Cliente E16.4', '27865757000102', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, fuso) VALUES
  (:'faz_a', :'cli', 'Fazenda A', 'America/Cuiaba'),
  (:'faz_b', :'cli', 'Fazenda B', 'America/Cuiaba');
INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil) VALUES
  (gen_random_uuid(), :'adm_a', :'faz_a', 'admin'),
  (gen_random_uuid(), :'adm_b', :'faz_b', 'admin'),
  (gen_random_uuid(), :'dupla', :'faz_a', 'vaqueiro'),
  (gen_random_uuid(), :'dupla', :'faz_b', 'vaqueiro'),
  (gen_random_uuid(), :'socia', :'faz_a', 'gerente'),
  (gen_random_uuid(), :'so_a', :'faz_a', 'vaqueiro');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
SELECT gen_random_uuid(), uf.usuario_id, uf.fazenda_id, 'usuario_fazenda', 'usuario_fazenda'
FROM central.usuario_fazenda uf WHERE uf.fazenda_id IN (:'faz_a', :'faz_b')
ON CONFLICT ON CONSTRAINT vinculo_fazenda_usuario_id_fazenda_id_papel_vinculo_uq DO NOTHING;
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
VALUES (gen_random_uuid(), :'socia', :'faz_b', 'dono_cliente', 'cliente_socio')
ON CONFLICT ON CONSTRAINT vinculo_fazenda_usuario_id_fazenda_id_papel_vinculo_uq DO NOTHING;
INSERT INTO central.convite (id, alvo, fazenda_id, perfil, email, nome, criado_por, expira_em) VALUES
  (:'conv_a', 'fazenda', :'faz_a', 'vaqueiro', 'e164b1@por-vinculo.teste', 'Vaqueira Dupla', :'adm_a', now() + interval '7 days'),
  (:'conv_b', 'fazenda', :'faz_b', 'vaqueiro', 'e164b1@por-vinculo.teste', 'Vaqueira Dupla', :'adm_b', now() + interval '7 days');
INSERT INTO central.pedido_lgpd (id, fazenda_id, titular_id, pedido_por_id, tipo) VALUES
  (:'p_dupla_a', :'faz_a', :'dupla', :'dupla', 'exclusao'),
  (:'p_socia_a', :'faz_a', :'socia', :'socia', 'exclusao'),
  (:'p_so_a', :'faz_a', :'so_a', :'so_a', 'exclusao');

SET LOCAL ROLE service_role;
SELECT set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);

SELECT pg_temp.confere('E16.4 · D-1044 · com vínculo em outra fazenda, o admin atende as duas etapas', 'ok|ok',
  pg_temp.atende(:'p_dupla_a', :'adm_a'));

RESET ROLE;

SELECT pg_temp.confere('E16.4 · D-1044 · perde o acesso só na fazenda do pedido', 'false/0|true/1',
  pg_temp.acesso(:'dupla', :'faz_a') || '|' || pg_temp.acesso(:'dupla', :'faz_b'));
SELECT pg_temp.confere('E16.4 · D-1044 · o cadastro não é anonimizado nem desativado',
  'Vaqueira Dupla|true|e164b1@por-vinculo.teste|+5565999990001|0',
  pg_temp.cadastro(:'dupla')
  || '|' || (SELECT count(*)::text FROM central.auditoria WHERE tabela = 'usuario' AND registro_id = :'dupla' AND operacao = 'update'));
SELECT pg_temp.confere('E16.4 · D-1044 · o convite da fazenda do pedido é revogado e anonimizado; o da outra fica',
  'revogado|anonimizado+e1640000-0000-0000-0000-0000000000b1@invalido.local|pendente|e164b1@por-vinculo.teste',
  (SELECT situacao || '|' || email FROM central.convite WHERE id = :'conv_a')
  || '|' || (SELECT situacao || '|' || email FROM central.convite WHERE id = :'conv_b'));
SELECT pg_temp.confere('E16.4 · D-1044 · o pedido fica atendido nessa fazenda, com o resumo do vínculo', 'atendido|false|true|false',
  (SELECT situacao || '|' || cadastro_anonimizado::text || '|' || (resumo LIKE '%vínculo ativo em outra fazenda%')::text
     || '|' || (resumo LIKE '%conta do Auth desativada%')::text
   FROM central.pedido_lgpd WHERE id = :'p_dupla_a'));
SELECT pg_temp.confere('E16.4 · D-1044 · nada da outra fazenda muda', 'true/1|true/1|2',
  pg_temp.acesso(:'adm_b', :'faz_b') || '|' || pg_temp.acesso(:'dupla', :'faz_b')
  || '|' || (SELECT count(*)::text FROM central.usuario_fazenda WHERE fazenda_id = :'faz_b' AND ativo));

SET LOCAL ROLE service_role;
SELECT set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
SELECT pg_temp.confere('E16.4 · D-1044 · dono_cliente em outra fazenda também é vínculo ativo', 'ok|ok',
  pg_temp.atende(:'p_socia_a', :'adm_a'));
RESET ROLE;
SELECT pg_temp.confere('E16.4 · D-1044 · a sócia sai da fazenda A e continua dona da B, com o cadastro intacto',
  'false/0|sem/1|Sócia de B|true|e164b2@por-vinculo.teste|nulo|false',
  pg_temp.acesso(:'socia', :'faz_a') || '|' || pg_temp.acesso(:'socia', :'faz_b')
  || '|' || pg_temp.cadastro(:'socia')
  || '|' || (SELECT cadastro_anonimizado::text FROM central.pedido_lgpd WHERE id = :'p_socia_a'));

SET LOCAL ROLE service_role;
SELECT set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
SELECT pg_temp.confere('E16.4 · D-738 · com vínculo só numa fazenda, a anonimização segue a de hoje', 'ok|ok',
  pg_temp.atende(:'p_so_a', :'adm_a'));
RESET ROLE;
SELECT pg_temp.confere('E16.4 · D-738 · o titular sem outro vínculo é anonimizado e desativado',
  'Pessoa anonimizada|false|nulo|nulo|false/0|true|true',
  pg_temp.cadastro(:'so_a') || '|' || pg_temp.acesso(:'so_a', :'faz_a')
  || '|' || (SELECT cadastro_anonimizado::text || '|' || (resumo LIKE '%conta do Auth desativada%')::text
     FROM central.pedido_lgpd WHERE id = :'p_so_a'));

INSERT INTO central.pedido_lgpd (id, fazenda_id, titular_id, pedido_por_id, tipo)
  VALUES (:'p_dupla_b', :'faz_b', :'dupla', :'dupla', 'exclusao');
SET LOCAL ROLE service_role;
SELECT set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
SELECT pg_temp.confere('E16.4 · D-1044 · o pedido na última fazenda que sobrou é atendido', 'ok|ok',
  pg_temp.atende(:'p_dupla_b', :'adm_b'));
RESET ROLE;
SELECT pg_temp.confere('E16.4 · D-1044 · sem vínculo ativo restante, o cadastro é anonimizado e todos os convites também',
  'Pessoa anonimizada|false|nulo|nulo|false/0|true|anonimizado+e1640000-0000-0000-0000-0000000000b1@invalido.local',
  pg_temp.cadastro(:'dupla') || '|' || pg_temp.acesso(:'dupla', :'faz_b')
  || '|' || (SELECT cadastro_anonimizado::text FROM central.pedido_lgpd WHERE id = :'p_dupla_b')
  || '|' || (SELECT email FROM central.convite WHERE id = :'conv_b'));
SELECT pg_temp.confere('E16.4 · o admin das fazendas não é tocado por nenhuma exclusão', 'Admin A|true|Admin B|true|true/1|true/1',
  (SELECT nome || '|' || ativo::text FROM central.usuario WHERE id = :'adm_a')
  || '|' || (SELECT nome || '|' || ativo::text FROM central.usuario WHERE id = :'adm_b')
  || '|' || pg_temp.acesso(:'adm_a', :'faz_a') || '|' || pg_temp.acesso(:'adm_b', :'faz_b'));
SELECT pg_temp.confere('E16.4 · a regra do outro vínculo não é chamável pelo app', 'false|false|false',
  has_function_privilege('anon', 'central.tem_outro_vinculo_ativo_de_fazenda(uuid, uuid)', 'EXECUTE')::text
  || '|' || has_function_privilege('authenticated', 'central.tem_outro_vinculo_ativo_de_fazenda(uuid, uuid)', 'EXECUTE')::text
  || '|' || has_function_privilege('service_role', 'central.tem_outro_vinculo_ativo_de_fazenda(uuid, uuid)', 'EXECUTE')::text);

\ir replica_local/fim.sql
