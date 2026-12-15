BEGIN;

\set dono    'a9a00000-0000-0000-0000-000000000001'
\set adm1    'a9a00000-0000-0000-0000-000000000002'
\set adm2    'a9a00000-0000-0000-0000-000000000003'
\set adm3    'a9a00000-0000-0000-0000-000000000004'
\set pessoa  'a9a00000-0000-0000-0000-000000000005'
\set dono_in 'a9a00000-0000-0000-0000-000000000006'
\set cli     'a9a00000-0000-0000-0000-0000000000c1'
\set faz     'a9a00000-0000-0000-0000-0000000000f1'
\set faz2    'a9a00000-0000-0000-0000-0000000000f2'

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

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'codigo-' || right(u, 4) || '@aviso.teste', now()
FROM unnest(ARRAY[:'dono', :'adm1', :'adm2', :'adm3', :'pessoa', :'dono_in']) AS u;

INSERT INTO central.usuario (id, nome, email, tipo, ativo) VALUES
  (:'dono', 'Dono da fazenda', 'codigo-0001@aviso.teste', 'fazenda', true),
  (:'adm1', 'Admin um', 'codigo-0002@aviso.teste', 'fazenda', true),
  (:'adm2', 'Admin dois', 'codigo-0003@aviso.teste', 'fazenda', true),
  (:'adm3', 'Admin inativo', 'codigo-0004@aviso.teste', 'fazenda', false),
  (:'pessoa', 'Maria Sem Email', 'codigo-0005@aviso.teste', 'fazenda', true),
  (:'dono_in', 'Dono inativo', 'codigo-0006@aviso.teste', 'fazenda', false);

INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli', 'Cliente do aviso', '48370521000191', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, uf, fuso) VALUES
  (:'faz', :'cli', 'Fazenda do aviso', 'MT', 'America/Cuiaba'),
  (:'faz2', :'cli', 'Fazenda sem admin', 'MT', 'America/Cuiaba');

INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem) VALUES
  (gen_random_uuid(), :'dono', :'faz', 'dono_cliente', 'atribuicao_cliente'),
  (gen_random_uuid(), :'dono_in', :'faz2', 'dono_cliente', 'atribuicao_cliente');

INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil, retiros, ativo) VALUES
  (gen_random_uuid(), :'adm1', :'faz', 'admin', '{}', true),
  (gen_random_uuid(), :'adm2', :'faz', 'admin', '{}', true),
  (gen_random_uuid(), :'adm3', :'faz', 'admin', '{}', false);

SET LOCAL ROLE service_role;
SELECT central.avisar_dono_do_codigo(:'dono', :'faz', :'pessoa', 'oc-1', 'Maria Sem Email');
RESET ROLE;

SELECT pg_temp.confere('cada dono ou admin ativo da fazenda recebe um aviso, o inativo não',
  '1|1|1|0',
  (SELECT format('%s|%s|%s|%s',
    (SELECT count(*) FROM central.aviso_do_usuario WHERE usuario_id = :'dono'),
    (SELECT count(*) FROM central.aviso_do_usuario WHERE usuario_id = :'adm1'),
    (SELECT count(*) FROM central.aviso_do_usuario WHERE usuario_id = :'adm2'),
    (SELECT count(*) FROM central.aviso_do_usuario WHERE usuario_id = :'adm3'))));

SELECT pg_temp.confere('o aviso é do código provisório, da fazenda e da pessoa, com a ocorrência de cinco erros',
  'codigo_provisorio|' || :'faz' || '|' || :'pessoa' || '|oc-1:erro5|warning|true',
  (SELECT origem || '|' || fazenda_id || '|' || origem_id || '|' || ocorrencia || '|' || gravidade || '|' ||
     (texto LIKE '%Maria Sem Email%')::text
   FROM central.aviso_do_usuario WHERE usuario_id = :'dono'));

SET LOCAL ROLE service_role;
SELECT central.avisar_dono_do_codigo(:'dono', :'faz', :'pessoa', 'oc-1', 'Maria Sem Email');
RESET ROLE;

SELECT pg_temp.confere('chamar de novo para a mesma ocorrência não duplica o aviso de ninguém',
  '3',
  (SELECT count(*)::text FROM central.aviso_do_usuario WHERE fazenda_id = :'faz'));

SET LOCAL ROLE service_role;
SELECT pg_temp.confere('a fazenda sem dono ou admin ativo falha com no_data_found',
  'P0002|0',
  pg_temp.tenta(format('SELECT central.avisar_dono_do_codigo(%L, %L, %L, %L, %L)', :'dono_in', :'faz2', :'pessoa', 'oc-2', 'Maria')) || '|' ||
  (SELECT count(*)::text FROM central.aviso_do_usuario WHERE fazenda_id = :'faz2'));

SELECT pg_temp.confere('a chamada sem dono falha com no_data_found e não grava nada',
  'P0002|0',
  pg_temp.tenta(format('SELECT central.avisar_dono_do_codigo(NULL, %L, %L, %L, %L)', :'faz', :'pessoa', 'oc-3', 'Maria')) || '|' ||
  (SELECT count(*)::text FROM central.aviso_do_usuario WHERE fazenda_id = :'faz' AND ocorrencia = 'oc-3:erro5'));
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('authenticated não executa a função',
  '42501',
  pg_temp.tenta(format('SELECT central.avisar_dono_do_codigo(%L, %L, %L, %L, %L)', :'dono', :'faz', :'pessoa', 'oc-4', 'Maria')));
RESET ROLE;

\ir replica_local/fim.sql
