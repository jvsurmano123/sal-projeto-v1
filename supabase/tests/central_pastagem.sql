BEGIN;

\set cons_a  'e0000000-0000-0000-0000-0000000000a1'
\set adm_b   'e0000000-0000-0000-0000-0000000000b1'
\set cli_a   'e1000000-0000-0000-0000-0000000000a1'
\set cli_b   'e1000000-0000-0000-0000-0000000000b1'
\set faz_a   'e2000000-0000-0000-0000-0000000000a1'
\set faz_b   'e2000000-0000-0000-0000-0000000000b1'
\set ret_a   'e3000000-0000-0000-0000-0000000000a1'
\set ret_b   'e3000000-0000-0000-0000-0000000000b1'
\set pas_a1  'e4000000-0000-0000-0000-0000000000a1'
\set pas_b   'e4000000-0000-0000-0000-0000000000b1'
\set plu_a   'e5000000-0000-0000-0000-0000000000a1'
\set plu_b   'e5000000-0000-0000-0000-0000000000b1'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;

CREATE FUNCTION pg_temp.como(p_uid text) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'session_id', p_uid, 'role', 'authenticated', 'aal', 'aal2')::text, true);
$$;

CREATE FUNCTION pg_temp.tenta(p_sql text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE p_sql;
  RETURN 'ok';
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;

CREATE FUNCTION pg_temp.area(p_chave text, p_fazenda text, p_nome text, p_area text, p_kg text, p_meses text, p_autor text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.tenta(format(
    $s$SELECT central.guardar_area_integrada(%L::uuid, %L::uuid, %L, 'palhada de soja', 'capim safrinha', %s, %s, %L::jsonb, %L::uuid)$s$,
    p_chave, p_fazenda, p_nome, p_area, p_kg, p_meses, p_autor));
$$;

CREATE FUNCTION pg_temp.chuva(p_chave text, p_fazenda text, p_dia text, p_leituras text, p_autor text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.tenta(format(
    $s$SELECT central.registrar_chuva(%L::uuid, %L::uuid, %L::date, %L::jsonb, %L::uuid)$s$,
    p_chave, p_fazenda, p_dia, p_leituras, p_autor));
$$;

CREATE FUNCTION pg_temp.vedacao_planejada(p_chave text, p_fazenda text, p_pasto text, p_inicio text, p_fim text, p_autor text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.tenta(format(
    $s$SELECT central.guardar_vedacao_planejada(%L::uuid, %L::uuid, %L::uuid, %L::date, %L::date, 'vedacao', %L::uuid)$s$,
    p_chave, p_fazenda, p_pasto, p_inicio, p_fim, p_autor));
$$;

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES
  (:'cons_a', 'cons_pastagem@pasto.teste', now()),
  (:'adm_b', 'adm_pastagem@pasto.teste', now());

INSERT INTO central.usuario (id, nome, tipo, ativo) VALUES
  (:'cons_a', 'Consultora Responsável', 'maxima', true),
  (:'adm_b', 'Gerente da Fazenda B', 'fazenda', true);

INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli_a', 'Agropecuária Pastagem Ltda', '11222333000181', 'juridica'),
  (:'cli_b', 'Rita da Silva', '12345678909', 'fisica');

INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso) VALUES
  (:'faz_a', :'cli_a', 'Fazenda Pastagem', 'Cáceres', 'MT', 'America/Cuiaba'),
  (:'faz_b', :'cli_b', 'Fazenda Retiro', 'Rio Verde', 'GO', 'America/Sao_Paulo');

INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem) VALUES
  ('e6000000-0000-0000-0000-0000000000a1', :'cons_a', :'faz_a', 'consultor_responsavel', 'atribuicao_cliente'),
  ('e6000000-0000-0000-0000-0000000000b1', :'adm_b', :'faz_b', 'usuario_fazenda', 'usuario_fazenda');

INSERT INTO central.retiro (id, fazenda_id, nome) VALUES
  (:'ret_a', :'faz_a', 'Único'),
  (:'ret_b', :'faz_b', 'Retiro do Córrego');

INSERT INTO central.pasto (id, fazenda_id, retiro_id, nome, area_oficial_ha) VALUES
  (:'pas_a1', :'faz_a', :'ret_a', 'Pasto da Aroeira', NULL),
  (:'pas_b', :'faz_b', :'ret_b', 'Pasto do Buriti', 62.25);

INSERT INTO central.pluviometro (id, fazenda_id, retiro_id, nome) VALUES
  (:'plu_a', :'faz_a', :'ret_a', 'Pluviômetro do curral'),
  (:'plu_b', :'faz_b', :'ret_b', 'Pluviômetro do retiro');

SET LOCAL ROLE service_role;

SELECT pg_temp.area('e7000000-0000-0000-0000-0000000000a1', :'faz_a', 'Área do pivô', '30', '3200',
  '["pastejo","lavoura","livre","livre","livre","livre","livre","livre","livre","livre","livre","livre"]', :'cons_a')
  AS r_area \gset

SELECT pg_temp.confere(
  'D-104 · área integrada grava com hectares, tipo, meses e produção',
  'ok|30.00|3200.00|["pastejo", "lavoura", "livre", "livre", "livre", "livre", "livre", "livre", "livre", "livre", "livre", "livre"]',
  :'r_area'
  || '|' ||
  (SELECT area_ha || '|' || kg_ms_por_ha || '|' || meses::text FROM central.area_integrada
   WHERE id = 'e7000000-0000-0000-0000-0000000000a1'));

SELECT pg_temp.confere('D-104 · área zero ou negativa é recusada com o motivo',
  '23514|23514',
  pg_temp.area('e7000000-0000-0000-0000-0000000000a2', :'faz_a', 'Área vazia', '0', '3200',
    '["livre","livre","livre","livre","livre","livre","livre","livre","livre","livre","livre","livre"]', :'cons_a')
  || '|' ||
  pg_temp.area('e7000000-0000-0000-0000-0000000000a3', :'faz_a', 'Área negativa', '-1', '3200',
    '["livre","livre","livre","livre","livre","livre","livre","livre","livre","livre","livre","livre"]', :'cons_a'));

SELECT pg_temp.confere('D-104 · produção negativa é recusada com o motivo',
  '23514',
  pg_temp.area('e7000000-0000-0000-0000-0000000000a4', :'faz_a', 'Produção negativa', '10', '-5',
    '["livre","livre","livre","livre","livre","livre","livre","livre","livre","livre","livre","livre"]', :'cons_a'));

SELECT pg_temp.confere('D-104 · mês fora da faixa é recusado, seja por quantidade ou por valor',
  '23514|23514',
  pg_temp.area('e7000000-0000-0000-0000-0000000000a5', :'faz_a', 'Meses curtos', '10', '3200',
    '["livre","livre"]', :'cons_a')
  || '|' ||
  pg_temp.area('e7000000-0000-0000-0000-0000000000a6', :'faz_a', 'Mês desconhecido', '10', '3200',
    '["pasto","livre","livre","livre","livre","livre","livre","livre","livre","livre","livre","livre"]', :'cons_a'));

SELECT pg_temp.confere('ENG-090 · a mesma chave com o mesmo conteúdo não duplica a área integrada',
  'ok|1',
  pg_temp.area('e7000000-0000-0000-0000-0000000000a1', :'faz_a', 'Área do pivô', '30', '3200',
    '["pastejo","lavoura","livre","livre","livre","livre","livre","livre","livre","livre","livre","livre"]', :'cons_a')
  || '|' ||
  (SELECT count(*)::text FROM central.area_integrada WHERE id = 'e7000000-0000-0000-0000-0000000000a1'));

SELECT pg_temp.confere('ENG-090 · a mesma chave com outro conteúdo é recusada',
  '23505',
  pg_temp.area('e7000000-0000-0000-0000-0000000000a1', :'faz_a', 'Outra área', '45', '3200',
    '["pastejo","lavoura","livre","livre","livre","livre","livre","livre","livre","livre","livre","livre"]', :'cons_a'));

SELECT pg_temp.chuva('e8000000-0000-0000-0000-0000000000a1', :'faz_a', '2026-12-03',
  format('[{"pluviometroId":"%s","milimetros":4.5}]', :'plu_a'), :'cons_a') AS r_chuva \gset

SELECT pg_temp.confere(
  'D-096 · a chuva grava por pluviômetro e vira um evento do livro',
  'ok|chuva|4.5',
  :'r_chuva'
  || '|' ||
  (SELECT tipo FROM central.evento WHERE id = 'e8000000-0000-0000-0000-0000000000a1')
  || '|' ||
  (SELECT payload -> 'leituras' -> 0 ->> 'milimetros' FROM central.evento WHERE id = 'e8000000-0000-0000-0000-0000000000a1'));

SELECT pg_temp.confere('D-096 · chuva negativa é recusada',
  '23514',
  pg_temp.chuva('e8000000-0000-0000-0000-0000000000a2', :'faz_a', '2026-12-03',
    format('[{"pluviometroId":"%s","milimetros":-1}]', :'plu_a'), :'cons_a'));

SELECT pg_temp.confere('D-715 · chuva de pluviômetro de outra fazenda é recusada',
  '23514',
  pg_temp.chuva('e8000000-0000-0000-0000-0000000000a3', :'faz_a', '2026-12-03',
    format('[{"pluviometroId":"%s","milimetros":2}]', :'plu_b'), :'cons_a'));

SELECT pg_temp.confere('revisão do E7 · chuva em dia futuro da fazenda é recusada',
  '22008',
  pg_temp.chuva('e8000000-0000-0000-0000-0000000000a4', :'faz_a', '2099-01-01',
    format('[{"pluviometroId":"%s","milimetros":3}]', :'plu_a'), :'cons_a'));

SELECT pg_temp.confere('revisão do E7 · chuva acima de 500 mm no dia é recusada',
  '23514',
  pg_temp.chuva('e8000000-0000-0000-0000-0000000000a5', :'faz_a', '2026-12-03',
    format('[{"pluviometroId":"%s","milimetros":501}]', :'plu_a'), :'cons_a'));

SELECT pg_temp.confere('ENG-090 · a mesma chave de chuva não duplica o evento',
  'ok|1',
  pg_temp.chuva('e8000000-0000-0000-0000-0000000000a1', :'faz_a', '2026-12-03',
    format('[{"pluviometroId":"%s","milimetros":4.5}]', :'plu_a'), :'cons_a')
  || '|' ||
  (SELECT count(*)::text FROM central.evento WHERE id = 'e8000000-0000-0000-0000-0000000000a1'));

SELECT pg_temp.vedacao_planejada('e9000000-0000-0000-0000-0000000000a1', :'faz_a', :'pas_a1', '2026-12-01', '2027-03-31',
  :'cons_a') AS r_vedacao \gset

SELECT pg_temp.confere('D-953 · o consultor grava a vedação planejada do pasto',
  'ok|2026-12-01|2027-03-31|vedacao',
  :'r_vedacao'
  || '|' ||
  (SELECT inicio || '|' || fim || '|' || motivo FROM central.vedacao_planejada
   WHERE id = 'e9000000-0000-0000-0000-0000000000a1'));

SELECT pg_temp.confere('D-953 · vedação planejada com o fim antes do início é recusada',
  '23514',
  pg_temp.vedacao_planejada('e9000000-0000-0000-0000-0000000000a2', :'faz_a', :'pas_a1', '2027-03-31', '2026-12-01', :'cons_a'));

SELECT pg_temp.confere('D-715 · vedação planejada em pasto de outra fazenda é recusada',
  'P0002',
  pg_temp.vedacao_planejada('e9000000-0000-0000-0000-0000000000a3', :'faz_a', :'pas_b', '2026-12-01', '2027-03-31', :'cons_a'));

SELECT pg_temp.confere('revisão do E7 · vedação planejada que sobrepõe outra no mesmo pasto é recusada',
  '23P01',
  pg_temp.vedacao_planejada('e9000000-0000-0000-0000-0000000000a4', :'faz_a', :'pas_a1', '2027-03-31', '2027-05-31', :'cons_a'));

SELECT pg_temp.confere('ENG-090 · repetir a mesma vedação planejada pela chave não conta como sobreposição',
  'ok',
  pg_temp.vedacao_planejada('e9000000-0000-0000-0000-0000000000a1', :'faz_a', :'pas_a1', '2026-12-01', '2027-03-31', :'cons_a'));


RESET ROLE;
SET LOCAL ROLE authenticated;

SELECT pg_temp.como(:'cons_a');
SELECT pg_temp.confere('D-715 · o consultor lê a área e a vedação planejada da sua fazenda',
  '1|1|0|0',
  (SELECT count(*)::text FROM central.area_integrada WHERE fazenda_id = :'faz_a')
  || '|' ||
  (SELECT count(*)::text FROM central.vedacao_planejada WHERE fazenda_id = :'faz_a')
  || '|' ||
  (SELECT count(*)::text FROM central.area_integrada WHERE fazenda_id = :'faz_b')
  || '|' ||
  (SELECT count(*)::text FROM central.vedacao_planejada WHERE fazenda_id = :'faz_b'));

SELECT pg_temp.confere('D-825 · o consultor não grava direto na área integrada nem na vedação planejada',
  '42501|42501',
  pg_temp.tenta(format($s$INSERT INTO central.area_integrada (id, fazenda_id, nome, origem, tipo, area_ha, kg_ms_por_ha, meses)
    VALUES (gen_random_uuid(), %L, 'x', 'y', 'z', 1, 1, '[]'::jsonb)$s$, :'faz_a'))
  || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.vedacao_planejada (id, fazenda_id, pasto_id, inicio, fim)
    VALUES (gen_random_uuid(), %L, %L, '2027-01-01', '2027-02-01')$s$, :'faz_a', :'pas_a1')));

SELECT pg_temp.como(:'adm_b');
SELECT pg_temp.confere('D-715 · o gerente da fazenda B não vê a área nem a vedação planejada da A',
  '0|0|0|0',
  (SELECT count(*)::text FROM central.area_integrada WHERE fazenda_id = :'faz_a')
  || '|' ||
  (SELECT count(*)::text FROM central.vedacao_planejada WHERE fazenda_id = :'faz_a')
  || '|' ||
  (SELECT count(*)::text FROM central.area_integrada WHERE fazenda_id = :'faz_b')
  || '|' ||
  (SELECT count(*)::text FROM central.vedacao_planejada WHERE fazenda_id = :'faz_b'));

RESET ROLE;
SET LOCAL ROLE anon;
SELECT pg_temp.confere('D-825 · anônimo não lê área integrada nem vedação planejada',
  '42501|42501',
  pg_temp.tenta('SELECT 1 FROM central.area_integrada') || '|' ||
  pg_temp.tenta('SELECT 1 FROM central.vedacao_planejada'));

RESET ROLE;
SELECT pg_temp.confere('D-826 · o trigger recusa DELETE da vedação planejada',
  '23001',
  pg_temp.tenta('DELETE FROM central.vedacao_planejada'));

\ir replica_local/fim.sql
