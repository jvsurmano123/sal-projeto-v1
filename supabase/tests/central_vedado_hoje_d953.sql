BEGIN;

\set autor 'd9530000-0000-0000-0000-000000000001'
\set cliente 'd9530000-0000-0000-0000-000000000002'
\set fazenda 'd9530000-0000-0000-0000-000000000003'
\set retiro 'd9530000-0000-0000-0000-000000000004'
\set pasto 'd9530000-0000-0000-0000-000000000005'
\set evento 'd9530000-0000-0000-0000-000000000006'
\set planejada 'd9530000-0000-0000-0000-000000000007'
\set antiga 'd9530000-0000-0000-0000-000000000008'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (:'autor', 'capataz@vedado.teste', now());
INSERT INTO central.usuario (id, nome, tipo, ativo) VALUES (:'autor', 'Capataz do vedado', 'fazenda', true);
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cliente', 'Cliente do vedado', '11222333000181', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso) VALUES
  (:'fazenda', :'cliente', 'Fazenda do vedado', 'Cáceres', 'MT', 'America/Cuiaba');
INSERT INTO central.retiro (id, fazenda_id, nome) VALUES (:'retiro', :'fazenda', 'Sede');
INSERT INTO central.pasto (id, fazenda_id, retiro_id, nome, area_oficial_ha) VALUES
  (:'pasto', :'fazenda', :'retiro', 'Pasto do Buriti', 40);
INSERT INTO central.vedacao_planejada (id, fazenda_id, pasto_id, inicio, fim, motivo) VALUES
  (:'planejada', :'fazenda', :'pasto', (now() AT TIME ZONE 'America/Cuiaba')::date - 2,
   (now() AT TIME ZONE 'America/Cuiaba')::date + 60, 'vedacao'),
  (:'antiga', :'fazenda', :'pasto', (now() AT TIME ZONE 'America/Cuiaba')::date - 200,
   (now() AT TIME ZONE 'America/Cuiaba')::date - 100, 'vedacao');
INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao,
  situacao, regra_versao) VALUES
  (:'evento', :'fazenda', 'vedacao', (now() AT TIME ZONE 'America/Cuiaba')::date, now(), :'autor', 'api',
   jsonb_build_object('pastoId', :'pasto', 'realizado', true), 3, 'aceito', '2');

SELECT central.aplicar_efeitos_do_campo(:'evento', :'fazenda', :'autor', (now() AT TIME ZONE 'America/Cuiaba')::date,
  jsonb_build_object('vedacoes', jsonb_build_array(
    jsonb_build_object('pastoId', :'pasto', 'inicio', (now() AT TIME ZONE 'America/Cuiaba')::date,
      'fim', (now() AT TIME ZONE 'America/Cuiaba')::date + 60, 'motivo', 'vedacao',
      'realizadoEm', (now() AT TIME ZONE 'America/Cuiaba')::date))));

SELECT pg_temp.confere('D-953 · aplicar_efeitos_do_campo grava o dia em que o pasto foi vedado', 'true',
  (SELECT (v.realizado_em = (now() AT TIME ZONE 'America/Cuiaba')::date)::text
   FROM central.periodo_vedacao v WHERE v.evento_id = :'evento'));

SELECT pg_temp.confere('D-953 · o pacote do campo leva o realizadoEm da vedação', 'true',
  ((central.pacote_do_campo(:'fazenda') -> 'vedacoes' -> 0 ->> 'realizadoEm')::date
    = (now() AT TIME ZONE 'America/Cuiaba')::date)::text);

SELECT pg_temp.confere('D-953 · o pacote do campo leva só as vedações planejadas ativas e recentes', '1|' || :'planejada',
  jsonb_array_length(central.pacote_do_campo(:'fazenda') -> 'vedacoesPlanejadas')::text || '|' ||
  (central.pacote_do_campo(:'fazenda') -> 'vedacoesPlanejadas' -> 0 ->> 'id'));

\ir replica_local/fim.sql
