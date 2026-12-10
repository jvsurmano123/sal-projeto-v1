BEGIN;

\set autor 'e9200000-0000-0000-0000-000000000001'
\set cliente 'e9200000-0000-0000-0000-000000000002'
\set fazenda 'e9200000-0000-0000-0000-000000000003'
\set retiro 'e9200000-0000-0000-0000-000000000004'
\set pasto 'e9200000-0000-0000-0000-000000000005'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (:'autor', 'autor@area.teste', now());
INSERT INTO central.usuario (id, nome, tipo, ativo) VALUES (:'autor', 'Autor da área', 'maxima', true);
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cliente', 'Cliente da área', '11222333000181', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso) VALUES
  (:'fazenda', :'cliente', 'Fazenda da área', 'Cáceres', 'MT', 'America/Cuiaba');
INSERT INTO central.retiro (id, fazenda_id, nome) VALUES (:'retiro', :'fazenda', 'Sede');

SELECT central.guardar_pasto_com_area(:'pasto', :'fazenda', :'retiro', 'Pasto do polígono', 118.5, 118.5, true, true, :'autor');

SELECT pg_temp.confere('D-204 · o pasto do polígono grava a oficial, a calculada e a marca', '118.5000|118.5000|true',
  (SELECT area_oficial_ha::text || '|' || area_calculada_ha::text || '|' || vale_a_calculada::text
   FROM central.pasto WHERE id = :'pasto'));

SELECT central.guardar_pasto_com_area(:'pasto', :'fazenda', :'retiro', 'Pasto do polígono', 120, null, false, false, :'autor');

SELECT pg_temp.confere('D-204 · a área oficial informada passa a valer e a calculada continua guardada',
  '120.0000|118.5000|false',
  (SELECT area_oficial_ha::text || '|' || area_calculada_ha::text || '|' || vale_a_calculada::text
   FROM central.pasto WHERE id = :'pasto'));

\ir replica_local/fim.sql
