BEGIN;

\set adm_a 'e1650000-0000-0000-0000-0000000000a1'
\set adm_b 'e1650000-0000-0000-0000-0000000000a2'
\set dona  'e1650000-0000-0000-0000-0000000000b1'
\set livre 'e1650000-0000-0000-0000-0000000000b2'
\set cli   'e1650000-0000-0000-0000-0000000000c1'
\set faz_a 'e1650000-0000-0000-0000-0000000000f1'
\set faz_b 'e1650000-0000-0000-0000-0000000000f2'
\set faz_c 'e1650000-0000-0000-0000-0000000000f3'
\set ped   'e1650000-0000-0000-0000-0000000000e1'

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
CREATE FUNCTION pg_temp.acesso(p_usuario text, p_fazenda text) RETURNS text LANGUAGE sql AS $$
  SELECT coalesce((SELECT perfil || ':' || ativo::text FROM central.usuario_fazenda
      WHERE usuario_id = p_usuario::uuid AND fazenda_id = p_fazenda::uuid), 'sem')
    || '/' || coalesce((SELECT string_agg(papel_vinculo, ',' ORDER BY papel_vinculo) FROM central.vinculo_fazenda
      WHERE usuario_id = p_usuario::uuid AND fazenda_id = p_fazenda::uuid), 'nenhum')
$$;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'e165' || right(u, 2) || '@nao-devolve.teste', now()
FROM unnest(ARRAY[:'adm_a', :'adm_b', :'dona', :'livre']) AS u;
INSERT INTO central.usuario (id, nome, email, tipo, dois_fatores_obrigatorio, ativo) VALUES
  (:'adm_a', 'Admin A', 'e165a1@nao-devolve.teste', 'fazenda', false, true),
  (:'adm_b', 'Admin B', 'e165a2@nao-devolve.teste', 'fazenda', false, true),
  (:'dona', 'Dona Sócia', 'e165b1@nao-devolve.teste', 'fazenda', false, true),
  (:'livre', 'Vaqueiro Livre', 'e165b2@nao-devolve.teste', 'fazenda', false, true);
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES (:'cli', 'Cliente E16.4.1', '27865757000102', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, fuso) VALUES
  (:'faz_a', :'cli', 'Fazenda A', 'America/Cuiaba'),
  (:'faz_b', :'cli', 'Fazenda B', 'America/Cuiaba');
INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil) VALUES
  (gen_random_uuid(), :'adm_a', :'faz_a', 'admin'),
  (gen_random_uuid(), :'adm_b', :'faz_b', 'admin'),
  (gen_random_uuid(), :'dona', :'faz_a', 'admin'),
  (gen_random_uuid(), :'dona', :'faz_b', 'admin'),
  (gen_random_uuid(), :'livre', :'faz_a', 'vaqueiro');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
SELECT gen_random_uuid(), uf.usuario_id, uf.fazenda_id, 'usuario_fazenda', 'usuario_fazenda'
FROM central.usuario_fazenda uf WHERE uf.fazenda_id IN (:'faz_a', :'faz_b')
ON CONFLICT ON CONSTRAINT vinculo_fazenda_usuario_id_fazenda_id_papel_vinculo_uq DO NOTHING;
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
SELECT gen_random_uuid(), uf.usuario_id, uf.fazenda_id, 'dono_cliente', 'cliente_socio'
FROM central.usuario_fazenda uf WHERE uf.fazenda_id IN (:'faz_a', :'faz_b') AND uf.perfil = 'admin'
ON CONFLICT ON CONSTRAINT vinculo_fazenda_usuario_id_fazenda_id_papel_vinculo_uq DO NOTHING;
INSERT INTO central.pedido_lgpd (id, fazenda_id, titular_id, pedido_por_id, tipo)
  VALUES (:'ped', :'faz_a', :'dona', :'dona', 'exclusao');

SET LOCAL ROLE service_role;
SELECT set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
SELECT pg_temp.confere('E16.4.1 · a sócia pede a exclusão na fazenda A e o admin atende', 'ok|ok',
  pg_temp.tenta(format('SELECT central.anonimizar_titular_na_sessao(%L, %L, %L)', :'ped', :'adm_a', 'aal1'))
  || '|' || pg_temp.tenta(format('SELECT central.concluir_pedido_lgpd_na_sessao(%L, %L, %L)', :'ped', :'adm_a', 'aal1')));
RESET ROLE;

SELECT pg_temp.confere('E16.4.1 · D-1044 · ponto de partida: sem acesso em A, dona em B', 'admin:false/nenhum|admin:true/dono_cliente,usuario_fazenda',
  pg_temp.acesso(:'dona', :'faz_a') || '|' || pg_temp.acesso(:'dona', :'faz_b'));

SELECT pg_temp.confere('E16.4.1 · reativar o perfil em A (gatilhos do vínculo e do dono) é recusado', 'LG005|admin:false/nenhum',
  pg_temp.tenta(format('UPDATE central.usuario_fazenda SET ativo = true WHERE usuario_id = %L AND fazenda_id = %L', :'dona', :'faz_a'))
  || '|' || pg_temp.acesso(:'dona', :'faz_a'));
SELECT pg_temp.confere('E16.4.1 · rebaixar e reativar em A também é recusado', 'LG005|admin:false/nenhum',
  pg_temp.tenta(format('UPDATE central.usuario_fazenda SET ativo = true, perfil = %L WHERE usuario_id = %L AND fazenda_id = %L', 'vaqueiro', :'dona', :'faz_a'))
  || '|' || pg_temp.acesso(:'dona', :'faz_a'));
SELECT pg_temp.confere('E16.4.1 · regravar a sócia (dono_cliente de cliente_socio) em A é recusado', 'LG005|LG005|admin:false/nenhum',
  pg_temp.tenta(format('INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem) VALUES (gen_random_uuid(), %L, %L, %L, %L) ON CONFLICT ON CONSTRAINT vinculo_fazenda_usuario_id_fazenda_id_papel_vinculo_uq DO NOTHING', :'dona', :'faz_a', 'dono_cliente', 'cliente_socio'))
  || '|' || pg_temp.tenta(format('INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem) VALUES (gen_random_uuid(), %L, %L, %L, %L)', :'dona', :'faz_a', 'usuario_fazenda', 'usuario_fazenda'))
  || '|' || pg_temp.acesso(:'dona', :'faz_a'));
SELECT pg_temp.confere('E16.4.1 · mover o vínculo de B para A é recusado', 'LG005|admin:true/dono_cliente,usuario_fazenda',
  pg_temp.tenta(format('UPDATE central.vinculo_fazenda SET fazenda_id = %L WHERE usuario_id = %L AND fazenda_id = %L AND papel_vinculo = %L', :'faz_a', :'dona', :'faz_b', 'dono_cliente'))
  || '|' || pg_temp.acesso(:'dona', :'faz_b'));

SELECT pg_temp.confere('E16.4.1 · fazenda nova do cliente e recálculo da equipe não devolvem o acesso a A', 'ok|ok|admin:false/nenhum',
  pg_temp.tenta(format('INSERT INTO central.fazenda (id, cliente_id, nome, fuso) VALUES (%L, %L, %L, %L)', :'faz_c', :'cli', 'Fazenda C', 'America/Cuiaba'))
  || '|' || pg_temp.tenta('SELECT central.recalcular_vinculos_da_equipe_maxima()')
  || '|' || pg_temp.acesso(:'dona', :'faz_a'));

SELECT pg_temp.confere('E16.4.1 · em B, onde não houve pedido, a sócia segue sendo regravada normalmente', 'ok|ok|admin:true/dono_cliente,usuario_fazenda',
  pg_temp.tenta(format('UPDATE central.usuario_fazenda SET ativo = false WHERE usuario_id = %L AND fazenda_id = %L', :'dona', :'faz_b'))
  || '|' || pg_temp.tenta(format('UPDATE central.usuario_fazenda SET ativo = true WHERE usuario_id = %L AND fazenda_id = %L', :'dona', :'faz_b'))
  || '|' || pg_temp.acesso(:'dona', :'faz_b'));
SELECT pg_temp.confere('E16.4.1 · em A, quem não pediu exclusão é desativado e reativado normalmente', 'ok|ok|vaqueiro:true/usuario_fazenda',
  pg_temp.tenta(format('UPDATE central.usuario_fazenda SET ativo = false WHERE usuario_id = %L AND fazenda_id = %L', :'livre', :'faz_a'))
  || '|' || pg_temp.tenta(format('UPDATE central.usuario_fazenda SET ativo = true WHERE usuario_id = %L AND fazenda_id = %L', :'livre', :'faz_a'))
  || '|' || pg_temp.acesso(:'livre', :'faz_a'));

SELECT pg_temp.confere('E16.4.1 · a regra e o gatilho não são chamáveis pelo app', 'false|false|false|false',
  has_function_privilege('authenticated', 'central.vinculo_excluido_por_lgpd(uuid, uuid)', 'EXECUTE')::text
  || '|' || has_function_privilege('service_role', 'central.vinculo_excluido_por_lgpd(uuid, uuid)', 'EXECUTE')::text
  || '|' || has_function_privilege('authenticated', 'central.recusar_acesso_excluido_por_lgpd()', 'EXECUTE')::text
  || '|' || has_function_privilege('anon', 'central.vinculo_excluido_por_lgpd(uuid, uuid)', 'EXECUTE')::text);

\ir replica_local/fim.sql
