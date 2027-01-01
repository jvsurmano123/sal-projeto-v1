BEGIN;

\set cons_a  'f0000000-0000-0000-0000-0000000000a1'
\set sup_a   'f0000000-0000-0000-0000-0000000000a2'
\set adm_b   'f0000000-0000-0000-0000-0000000000b1'
\set cli_a   'f1000000-0000-0000-0000-0000000000a1'
\set cli_b   'f1000000-0000-0000-0000-0000000000b1'
\set faz_a   'f2000000-0000-0000-0000-0000000000a1'
\set faz_b   'f2000000-0000-0000-0000-0000000000b1'
\set ret_a   'f3000000-0000-0000-0000-0000000000a1'
\set ret_b   'f3000000-0000-0000-0000-0000000000b1'
\set pas_a1  'f4000000-0000-0000-0000-0000000000a1'
\set pas_a2  'f4000000-0000-0000-0000-0000000000a2'
\set pas_b   'f4000000-0000-0000-0000-0000000000b1'
\set ved_a   'f6000000-0000-0000-0000-0000000000a1'
\set ved_b   'f6000000-0000-0000-0000-0000000000b1'
\set braq    '5a000003-0000-4000-8000-000000000001'
\set par_a1  'f7000000-0000-0000-0000-0000000000a1'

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

CREATE FUNCTION pg_temp.grava_parametro(
  p_id text, p_fazenda text, p_pasto text, p_forrageira text, p_aee text, p_ajustes text, p_justificativa text, p_autor text
) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.tenta(format(
    $s$INSERT INTO central.pasto_parametro (id, fazenda_id, pasto_id, forrageira_id, aee_fracao, producao_potencial_kg_ms_ha,
      diferimento_kg_ms_ha, oferta_forragem_aguas, oferta_forragem_seca, justificativa, autor_id)
      SELECT %L, %L, %L, %L, %s, a.producao, a.diferimento, a.of_aguas, a.of_seca, %L, %L
      FROM jsonb_to_record(%L::jsonb) AS a(producao numeric, diferimento numeric, of_aguas numeric, of_seca numeric)$s$,
    p_id, p_fazenda, p_pasto, p_forrageira, p_aee, p_justificativa, p_autor, p_ajustes));
$$;

CREATE FUNCTION pg_temp.grava_vedacao(
  p_id text, p_fazenda text, p_pasto text, p_inicio text, p_fim text, p_motivo text, p_evento text
) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.tenta(format(
    $s$INSERT INTO central.periodo_vedacao (id, fazenda_id, pasto_id, inicio, fim, motivo, evento_id)
      VALUES (%L, %L, %L, %L, %L, %L, %L)$s$, p_id, p_fazenda, p_pasto, p_inicio, p_fim, p_motivo, p_evento));
$$;

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES
  (:'cons_a', 'cons_a@pasto.teste', now()),
  (:'sup_a', 'sup_a@pasto.teste', now()),
  (:'adm_b', 'adm_b@pasto.teste', now());

INSERT INTO central.usuario (id, nome, tipo, ativo) VALUES
  (:'cons_a', 'Consultora Responsável', 'maxima', true),
  (:'sup_a', 'Suplementador da Fazenda Boa Vista', 'fazenda', true),
  (:'adm_b', 'Gerente da Fazenda Santa Rita', 'fazenda', true);

INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli_a', 'Agropecuária Boa Vista Ltda', '11222333000181', 'juridica'),
  (:'cli_b', 'João da Silva', '12345678909', 'fisica');

INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso) VALUES
  (:'faz_a', :'cli_a', 'Fazenda Boa Vista', 'Cáceres', 'MT', 'America/Cuiaba'),
  (:'faz_b', :'cli_b', 'Fazenda Santa Rita', 'Rio Verde', 'GO', 'America/Sao_Paulo');

INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem) VALUES
  ('f5000000-0000-0000-0000-0000000000a1', :'cons_a', :'faz_a', 'consultor_responsavel', 'atribuicao_cliente'),
  ('f5000000-0000-0000-0000-0000000000a2', :'sup_a', :'faz_a', 'usuario_fazenda', 'usuario_fazenda'),
  ('f5000000-0000-0000-0000-0000000000b1', :'adm_b', :'faz_b', 'usuario_fazenda', 'usuario_fazenda');

INSERT INTO central.retiro (id, fazenda_id, nome) VALUES
  (:'ret_a', :'faz_a', 'Único'),
  (:'ret_b', :'faz_b', 'Retiro do Córrego');

INSERT INTO central.pasto (id, fazenda_id, retiro_id, nome, area_oficial_ha) VALUES
  (:'pas_a1', :'faz_a', :'ret_a', 'Pasto da Aroeira', 48.5),
  (:'pas_a2', :'faz_a', :'ret_a', 'Pasto do Angico', 61.2),
  (:'pas_b', :'faz_b', :'ret_b', 'Pasto do Buriti', 62.25);

INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao, situacao, regra_versao) VALUES
  (:'ved_a', :'faz_a', 'vedacao', '2026-11-28', '2026-11-28 10:15:00+00', :'cons_a', 'central',
   '{"motivo":"vedacao","inicio":"2026-12-01","fim":"2027-03-31"}', 1, 'aceito', '1.0.0'),
  (:'ved_b', :'faz_b', 'vedacao', '2026-11-28', '2026-11-28 11:40:00+00', :'adm_b', 'central',
   '{"motivo":"reforma","inicio":"2026-12-01","fim":"2027-05-31"}', 1, 'aceito', '1.0.0');

SET LOCAL ROLE service_role;

SELECT pg_temp.confere('D-913 · pasto com a forrageira do padrão e AEE, sem ajuste, é gravado sem justificativa', 'ok',
  pg_temp.grava_parametro(:'par_a1', :'faz_a', :'pas_a1', :'braq', '0.9', '{}', NULL, :'cons_a'));
SELECT pg_temp.confere('spec 0005 §7.4 · AEE zero é recusada', '23514',
  pg_temp.grava_parametro('f7000000-0000-0000-0000-000000000001', :'faz_a', :'pas_a2', :'braq', '0', '{}', NULL, :'cons_a'));
SELECT pg_temp.confere('spec 0005 §7.4 · AEE negativa é recusada', '23514',
  pg_temp.grava_parametro('f7000000-0000-0000-0000-000000000002', :'faz_a', :'pas_a2', :'braq', '-0.1', '{}', NULL, :'cons_a'));
SELECT pg_temp.confere('spec 0005 §7.4 · AEE acima de 1 (mais de 100% da área) é recusada', '23514',
  pg_temp.grava_parametro('f7000000-0000-0000-0000-000000000003', :'faz_a', :'pas_a2', :'braq', '1.01', '{}', NULL, :'cons_a'));
SELECT pg_temp.confere('spec 0005 §7.4 · AEE é obrigatória', '23502',
  pg_temp.grava_parametro('f7000000-0000-0000-0000-000000000004', :'faz_a', :'pas_a2', :'braq', 'NULL', '{}', NULL, :'cons_a'));
SELECT pg_temp.confere('D-913 · ajuste de ' || a.campo || ' sem justificativa é recusado', '23514',
  pg_temp.grava_parametro('f7000000-0000-0000-0000-000000000005', :'faz_a', :'pas_a2', :'braq', '1', a.ajuste, NULL, :'cons_a'))
FROM (VALUES ('produção potencial', '{"producao":9000}'), ('diferimento', '{"diferimento":5000}'),
             ('OF nas águas', '{"of_aguas":0.06}'), ('OF na seca', '{"of_seca":0.06}')) a(campo, ajuste);
SELECT pg_temp.confere('D-913 · ajuste com justificativa em branco é recusado', '23514',
  pg_temp.grava_parametro('f7000000-0000-0000-0000-000000000006', :'faz_a', :'pas_a2', :'braq', '1', '{"producao":9000}', '   ', :'cons_a'));
SELECT pg_temp.confere('D-913 · justificativa sem nenhum ajuste é recusada', '23514',
  pg_temp.grava_parametro('f7000000-0000-0000-0000-000000000007', :'faz_a', :'pas_a2', :'braq', '1', '{}', 'Pasto bom', :'cons_a'));
SELECT pg_temp.confere('D-913 · diferimento ajustado acima da produção ajustada é recusado', '23514',
  pg_temp.grava_parametro('f7000000-0000-0000-0000-000000000008', :'faz_a', :'pas_a2', :'braq', '1',
    '{"producao":6000,"diferimento":6500}', 'Solo arenoso', :'cons_a'));
SELECT pg_temp.confere('D-913 · produção ajustada zero é recusada', '23514',
  pg_temp.grava_parametro('f7000000-0000-0000-0000-000000000009', :'faz_a', :'pas_a2', :'braq', '1', '{"producao":0}', 'Degradado', :'cons_a'));
SELECT pg_temp.confere('D-916 · OF ajustada acima de 1 é recusada', '23514|23514',
  pg_temp.grava_parametro('f7000000-0000-0000-0000-00000000000a', :'faz_a', :'pas_a2', :'braq', '1', '{"of_aguas":5}', 'Digitou 5%', :'cons_a')
  || '|' ||
  pg_temp.grava_parametro('f7000000-0000-0000-0000-00000000000a', :'faz_a', :'pas_a2', :'braq', '1', '{"of_seca":0}', 'Sem oferta', :'cons_a'));
SELECT pg_temp.confere('D-913 · parâmetro sem autor é recusado', '23502',
  pg_temp.grava_parametro('f7000000-0000-0000-0000-00000000000b', :'faz_a', :'pas_a2', :'braq', '1', '{}', NULL, NULL));
SELECT pg_temp.confere('D-913 · forrageira que não existe no padrão é recusada', '23503',
  pg_temp.grava_parametro('f7000000-0000-0000-0000-00000000000c', :'faz_a', :'pas_a2', 'ca000000-0000-0000-0000-000000000001', '1',
    '{}', NULL, :'cons_a'));
SELECT pg_temp.confere('D-715 · parâmetro não aponta para pasto de outra fazenda', '23503',
  pg_temp.grava_parametro('f7000000-0000-0000-0000-00000000000d', :'faz_a', :'pas_b', :'braq', '1', '{}', NULL, :'cons_a'));
SELECT pg_temp.confere('D-913 · ajuste dos quatro campos com justificativa e autor é gravado', 'ok',
  pg_temp.grava_parametro('f7000000-0000-0000-0000-00000000000e', :'faz_a', :'pas_a2', :'braq', '0.85',
    '{"producao":9000,"diferimento":5000,"of_aguas":0.06,"of_seca":0.045}', 'Pasto com cupim e solo arenoso', :'cons_a'));
SELECT pg_temp.confere('D-913 · o parâmetro guarda forrageira, AEE, ajustes, justificativa, autor e data',
  'Bra|0.8500|9000.00|5000.00|0.0600|0.0450|Pasto com cupim e solo arenoso|' || :'cons_a' || '|true',
  (SELECT f.sigla || '|' || p.aee_fracao || '|' || p.producao_potencial_kg_ms_ha || '|' || p.diferimento_kg_ms_ha || '|'
          || p.oferta_forragem_aguas || '|' || p.oferta_forragem_seca || '|' || p.justificativa || '|' || p.autor_id || '|'
          || (p.criado_em IS NOT NULL)
   FROM central.pasto_parametro p JOIN central.forrageira f ON f.id = p.forrageira_id
   WHERE p.id = 'f7000000-0000-0000-0000-00000000000e'));
SELECT pg_temp.confere('D-913 · só um parâmetro ativo por pasto', '23505',
  pg_temp.grava_parametro('f7000000-0000-0000-0000-00000000000f', :'faz_a', :'pas_a1', :'braq', '0.8', '{}', NULL, :'cons_a'));
SELECT pg_temp.confere('D-216 · parâmetro não é editado: a Edge Function inativa o antigo e grava um novo', '42501|ok|ok',
  pg_temp.tenta(format('UPDATE central.pasto_parametro SET aee_fracao = 0.8 WHERE id = %L', :'par_a1')) || '|' ||
  pg_temp.tenta(format('UPDATE central.pasto_parametro SET ativo = false WHERE id = %L', :'par_a1')) || '|' ||
  pg_temp.grava_parametro('f7000000-0000-0000-0000-00000000000f', :'faz_a', :'pas_a1', :'braq', '0.8', '{}', NULL, :'cons_a'));
SELECT pg_temp.confere('D-216 · o histórico do pasto fica: o antigo inativo e o novo ativo', '0.9000:false,0.8000:true',
  (SELECT string_agg(aee_fracao || ':' || ativo, ',' ORDER BY ativo) FROM central.pasto_parametro WHERE pasto_id = :'pas_a1'));

SELECT pg_temp.confere('D-331 · vedação com fim depois do início é gravada', 'ok',
  pg_temp.grava_vedacao('f8000000-0000-0000-0000-000000000001', :'faz_a', :'pas_a1', '2026-12-01', '2027-03-31', 'vedacao', :'ved_a'));
SELECT pg_temp.confere('D-331 · reforma de um dia só (fim igual ao início) é gravada', 'ok',
  pg_temp.grava_vedacao('f8000000-0000-0000-0000-000000000002', :'faz_a', :'pas_a2', '2026-12-10', '2026-12-10', 'reforma', :'ved_a'));
SELECT pg_temp.confere('D-331 · fim antes do início é recusado', '23514',
  pg_temp.grava_vedacao('f8000000-0000-0000-0000-000000000003', :'faz_a', :'pas_a1', '2027-03-31', '2026-12-01', 'vedacao', :'ved_a'));
SELECT pg_temp.confere('D-331 · motivo fora de vedacao e reforma é recusado', '23514',
  pg_temp.grava_vedacao('f8000000-0000-0000-0000-000000000004', :'faz_a', :'pas_a1', '2026-12-01', '2027-03-31', 'pousio', :'ved_a'));
SELECT pg_temp.confere('D-917 · período sem data de fim é recusado (sai da conta até a data de fim)', '23502',
  pg_temp.grava_vedacao('f8000000-0000-0000-0000-000000000005', :'faz_a', :'pas_a1', '2026-12-01', NULL, 'vedacao', :'ved_a'));
SELECT pg_temp.confere('D-715 · vedação não aponta para pasto de outra fazenda', '23503',
  pg_temp.grava_vedacao('f8000000-0000-0000-0000-000000000006', :'faz_a', :'pas_b', '2026-12-01', '2027-03-31', 'vedacao', :'ved_a'));
SELECT pg_temp.confere('D-707 · vedação não aponta para evento de outra fazenda', '23503',
  pg_temp.grava_vedacao('f8000000-0000-0000-0000-000000000007', :'faz_a', :'pas_a1', '2026-12-01', '2027-03-31', 'vedacao', :'ved_b'));
SELECT pg_temp.confere('D-709 · vedação anulada é inativada, não apagada', 'ok|42501',
  pg_temp.tenta($s$UPDATE central.periodo_vedacao SET ativo = false WHERE id = 'f8000000-0000-0000-0000-000000000002'$s$) || '|' ||
  pg_temp.tenta($s$DELETE FROM central.periodo_vedacao WHERE id = 'f8000000-0000-0000-0000-000000000002'$s$));
SELECT pg_temp.grava_vedacao('f8000000-0000-0000-0000-000000000008', :'faz_b', :'pas_b', '2026-12-01', '2027-05-31', 'reforma', :'ved_b');
SELECT pg_temp.grava_parametro('f7000000-0000-0000-0000-0000000000b1', :'faz_b', :'pas_b', :'braq', '1', '{}', NULL, :'adm_b');

RESET ROLE;
SET LOCAL ROLE authenticated;

SELECT pg_temp.como(:'cons_a');
SELECT pg_temp.confere('D-715 · consultor da fazenda A lê os parâmetros e as vedações da A e não os da B', '3:0|2:0',
  (SELECT count(*) FILTER (WHERE fazenda_id = :'faz_a') || ':' || count(*) FILTER (WHERE fazenda_id = :'faz_b') FROM central.pasto_parametro)
  || '|' ||
  (SELECT count(*) FILTER (WHERE fazenda_id = :'faz_a') || ':' || count(*) FILTER (WHERE fazenda_id = :'faz_b') FROM central.periodo_vedacao));
SELECT pg_temp.confere('D-825 · consultor não grava parâmetro do pasto direto (só pela Edge Function)', '42501',
  pg_temp.grava_parametro('f7000000-0000-0000-0000-000000000010', :'faz_a', :'pas_a2', :'braq', '1', '{}', NULL, :'cons_a'));
SELECT pg_temp.confere('D-825 · consultor não grava vedação direto (só pela Edge Function)', '42501',
  pg_temp.grava_vedacao('f8000000-0000-0000-0000-000000000010', :'faz_a', :'pas_a1', '2027-04-01', '2027-04-30', 'vedacao', :'ved_a'));

SELECT pg_temp.como(:'sup_a');
SELECT pg_temp.confere('D-715 · suplementador da fazenda A lê os parâmetros e as vedações da A e não os da B', '3:0|2:0',
  (SELECT count(*) FILTER (WHERE fazenda_id = :'faz_a') || ':' || count(*) FILTER (WHERE fazenda_id = :'faz_b') FROM central.pasto_parametro)
  || '|' ||
  (SELECT count(*) FILTER (WHERE fazenda_id = :'faz_a') || ':' || count(*) FILTER (WHERE fazenda_id = :'faz_b') FROM central.periodo_vedacao));
SELECT pg_temp.confere('D-825 · suplementador não altera nem apaga parâmetro e vedação', '42501|42501|42501|42501',
  pg_temp.tenta(format('UPDATE central.pasto_parametro SET ativo = false WHERE id = %L', :'par_a1')) || '|' ||
  pg_temp.tenta('DELETE FROM central.pasto_parametro') || '|' ||
  pg_temp.tenta($s$UPDATE central.periodo_vedacao SET fim = '2027-12-31'$s$) || '|' ||
  pg_temp.tenta('DELETE FROM central.periodo_vedacao'));

SELECT pg_temp.como(:'adm_b');
SELECT pg_temp.confere('D-715 · gerente da fazenda B lê os parâmetros e as vedações da B e não os da A', '0:1|0:1',
  (SELECT count(*) FILTER (WHERE fazenda_id = :'faz_a') || ':' || count(*) FILTER (WHERE fazenda_id = :'faz_b') FROM central.pasto_parametro)
  || '|' ||
  (SELECT count(*) FILTER (WHERE fazenda_id = :'faz_a') || ':' || count(*) FILTER (WHERE fazenda_id = :'faz_b') FROM central.periodo_vedacao));

RESET ROLE;
SET LOCAL ROLE anon;
SELECT pg_temp.confere('D-825 · anônimo não lê parâmetro nem vedação', '42501|42501',
  pg_temp.tenta('SELECT 1 FROM central.pasto_parametro') || '|' || pg_temp.tenta('SELECT 1 FROM central.periodo_vedacao'));

RESET ROLE;
SELECT pg_temp.confere('D-826 · trigger recusa DELETE até para o dono das tabelas', '23001|23001',
  pg_temp.tenta('DELETE FROM central.pasto_parametro') || '|' || pg_temp.tenta('DELETE FROM central.periodo_vedacao'));

\ir replica_local/fim.sql
