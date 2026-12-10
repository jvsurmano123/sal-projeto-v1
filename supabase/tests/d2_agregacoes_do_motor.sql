BEGIN;

\set autor 'c9200000-0000-0000-0000-000000000001'
\set cliente 'c9200000-0000-0000-0000-000000000002'
\set fazenda 'c9200000-0000-0000-0000-000000000003'
\set suplemento 'c9200000-0000-0000-0000-000000000004'
\set lote 'c9200000-0000-0000-0000-000000000005'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (:'autor', 'autor@agregacoes.teste', now());
INSERT INTO central.usuario (id, nome, tipo, ativo) VALUES (:'autor', 'Autor do motor', 'maxima', true);
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cliente', 'Cliente das agregações', '11222333000181', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso) VALUES
  (:'fazenda', :'cliente', 'Fazenda das agregações', 'Cáceres', 'MT', 'America/Cuiaba');
INSERT INTO central.suplemento (id, fazenda_id, nome, tipo, consumo_referencia_g) VALUES
  (:'suplemento', :'fazenda', 'Proteinado', 'proteinado', 100);

INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao,
  situacao, regra_versao)
SELECT gen_random_uuid(), :'fazenda', 'distribuicao', current_date - 10, now(), :'autor', 'api',
  jsonb_build_object('suplementoId', :'suplemento', 'sacos', 1), 1, 'aceito', '1'
FROM generate_series(1, 1001);

INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao,
  situacao, regra_versao)
SELECT gen_random_uuid(), :'fazenda', 'morte', current_date - 10, now(), :'autor', 'api',
  jsonb_build_object('cabecas', 1), 1, 'aceito', '1'
FROM generate_series(1, 1001);

CREATE TEMP TABLE aplicacoes_sanitarias ON COMMIT DROP AS
  SELECT gen_random_uuid() AS item_id, gen_random_uuid() AS produto_id, n
  FROM generate_series(1, 1001) AS n;
INSERT INTO central.insumo_fazenda (id, fazenda_id, nome, tipo)
SELECT produto_id, :'fazenda', 'Vacina ' || n, 'sanidade' FROM aplicacoes_sanitarias;
INSERT INTO central.documento (id, fazenda_id, tipo, ano, estado)
VALUES ('c9200000-0000-0000-0000-000000000006', :'fazenda', 'calendario_sanitario',
  extract(year FROM current_date)::int, 'rascunho');
INSERT INTO central.documento_versao (id, fazenda_id, documento_id, numero, estado, regra_versao)
VALUES ('c9200000-0000-0000-0000-000000000007', :'fazenda', 'c9200000-0000-0000-0000-000000000006', 1, 'rascunho', '1');
INSERT INTO central.calendario_sanitario_item (id, fazenda_id, documento_versao_id, categoria_id, mes, produto_id,
  dose, unidade_dose, obrigatorio)
SELECT a.item_id, :'fazenda', 'c9200000-0000-0000-0000-000000000007',
  (SELECT id FROM central.categoria_animal WHERE tecnica = false LIMIT 1), 11, a.produto_id, 5, 'ml', true
FROM aplicacoes_sanitarias a;
INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao,
  situacao, regra_versao)
SELECT gen_random_uuid(), :'fazenda', 'aplicacao_sanitaria', current_date - 10, now(), :'autor', 'api',
  jsonb_build_object('itemId', item_id), 1, 'aceito', '1'
FROM aplicacoes_sanitarias;

INSERT INTO central.lote (id, fazenda_id, codigo, nome, local_tipo, local_id, criado_por_evento_id)
VALUES (:'lote', :'fazenda', 'L-9999', 'Lote das agregações', 'pasto', gen_random_uuid(),
  (SELECT id FROM central.evento WHERE fazenda_id = :'fazenda' AND tipo = 'distribuicao' LIMIT 1));

INSERT INTO central.lote_composicao (id, fazenda_id, lote_id, categoria_id, sexo, era, cabecas)
SELECT gen_random_uuid(), :'fazenda', :'lote', c.id, 'macho', (date '1900-01-01' + (n || ' months')::interval)::date, 1
FROM (SELECT id FROM central.categoria_animal WHERE tecnica = false LIMIT 1) c
CROSS JOIN generate_series(0, 1000) AS n;

SELECT pg_temp.confere('D2 · o consumo soma mais de 1000 distribuições sem truncar', '1001',
  (SELECT sacos::text FROM central.consumo_de_suplementos_no_periodo(:'fazenda', current_date - 30)
   WHERE suplemento_id = :'suplemento'));

SELECT pg_temp.confere('D2 · as mortes somam mais de 1000 eventos no período', '1001',
  (SELECT sum(cabecas)::text FROM central.mortes_por_dia_no_periodo(:'fazenda', current_date - 365)));

SELECT pg_temp.confere('D2 · o rebanho ativo soma mais de 1000 linhas de composição', '1001',
  (SELECT central.total_de_cabecas_ativas(:'fazenda')::text));

SELECT pg_temp.confere('D2 · as categorias do rebanho vêm sem duplicar', '1',
  (SELECT count(*)::text FROM central.categorias_do_rebanho_ativo(:'fazenda')));

SELECT pg_temp.confere('D2 · as aplicações sanitárias vêm sem truncar', '1001',
  (SELECT count(*)::text FROM central.chaves_sanitarias_aplicadas(:'fazenda', extract(year FROM current_date)::int)));

\ir replica_local/fim.sql
