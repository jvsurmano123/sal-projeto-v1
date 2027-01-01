BEGIN;

\set cons_a   'f8000000-0000-0000-0000-0000000000a1'
\set sup_a    'f8000000-0000-0000-0000-0000000000a2'
\set cli_a    'f8100000-0000-0000-0000-0000000000a1'
\set faz_a    'f8200000-0000-0000-0000-0000000000a1'
\set ret_a    'f8300000-0000-0000-0000-0000000000a1'
\set pas_a1   'f8400000-0000-0000-0000-0000000000a1'
\set pas_a2   'f8400000-0000-0000-0000-0000000000a2'
\set exe      'f8500000-0000-0000-0000-0000000000a1'
\set ev_lote  'f8600000-0000-0000-0000-0000000000a1'
\set ev_lote2 'f8600000-0000-0000-0000-0000000000a2'
\set lote_imp 'f8700000-0000-0000-0000-0000000000a1'
\set lote_gar 'f8700000-0000-0000-0000-0000000000a2'
\set comp_imp 'f8800000-0000-0000-0000-0000000000a1'
\set comp_gar 'f8800000-0000-0000-0000-0000000000a2'
\set origem   'f8900000-0000-0000-0000-0000000000a1'
\set rev_imp  'f8a00000-0000-0000-0000-0000000000a1'
\set ch_par1  'f8b00000-0000-0000-0000-0000000000a1'
\set ch_par2  'f8b00000-0000-0000-0000-0000000000a2'
\set ch_ved   'f8b00000-0000-0000-0000-0000000000a3'
\set ch_cat   'f8b00000-0000-0000-0000-0000000000a4'
\set ch_cat2  'f8b00000-0000-0000-0000-0000000000a5'
\set a_rev    '5a000002-0000-4000-8000-000000000099'
\set garrote  '5a000002-0000-4000-8000-000000000005'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;

CREATE FUNCTION pg_temp.como(p_uid text) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'session_id', p_uid, 'role', 'authenticated')::text, true);
$$;

CREATE FUNCTION pg_temp.tenta(p_sql text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE p_sql;
  RETURN 'ok';
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;

CREATE TEMP TABLE instante (nome text PRIMARY KEY, em timestamptz) ON COMMIT DROP;
GRANT ALL ON instante TO service_role;

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES
  (:'cons_a', 'cons_a@cadastro.teste', now()),
  (:'sup_a', 'sup_a@cadastro.teste', now());

INSERT INTO central.usuario (id, nome, tipo, ativo) VALUES
  (:'cons_a', 'Consultora Responsável', 'maxima', true),
  (:'sup_a', 'Suplementador da Fazenda Boa Vista', 'fazenda', true);

INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli_a', 'Agropecuária Boa Vista Ltda', '11222333000181', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso) VALUES
  (:'faz_a', :'cli_a', 'Fazenda Boa Vista', 'Cáceres', 'MT', 'America/Cuiaba');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem) VALUES
  ('f8c00000-0000-0000-0000-0000000000a1', :'cons_a', :'faz_a', 'consultor_responsavel', 'atribuicao_cliente'),
  ('f8c00000-0000-0000-0000-0000000000a2', :'sup_a', :'faz_a', 'usuario_fazenda', 'usuario_fazenda');

INSERT INTO central.retiro (id, fazenda_id, nome) VALUES (:'ret_a', :'faz_a', 'Único');
INSERT INTO central.pasto (id, fazenda_id, retiro_id, nome, area_oficial_ha) VALUES
  (:'pas_a1', :'faz_a', :'ret_a', 'Pasto da Aroeira', 48.5),
  (:'pas_a2', :'faz_a', :'ret_a', 'Pasto do Angico', 61.2);

INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao,
  situacao, regra_versao) VALUES
  (:'ev_lote', :'faz_a', 'lote_criado', '2026-11-20', '2026-11-20 12:00:00+00', :'cons_a', 'migracao', '{}', 1, 'aceito',
   '1.0.0'),
  (:'ev_lote2', :'faz_a', 'lote_criado', '2026-11-20', '2026-11-20 12:00:00+00', :'cons_a', 'migracao', '{}', 1, 'aceito',
   '1.0.0');
INSERT INTO central.lote (id, fazenda_id, codigo, nome, local_tipo, local_id, criado_por_evento_id) VALUES
  (:'lote_imp', :'faz_a', 'L-0001', 'Lote do app atual', 'pasto', :'pas_a1', :'ev_lote'),
  (:'lote_gar', :'faz_a', 'L-0002', 'Garrotes', 'pasto', :'pas_a2', :'ev_lote2');
INSERT INTO central.lote_composicao (id, fazenda_id, lote_id, categoria_id, sexo, era, era_estimada, cabecas) VALUES
  (:'comp_imp', :'faz_a', :'lote_imp', :'a_rev', NULL, '2024-11-01', true, 20),
  (:'comp_gar', :'faz_a', :'lote_gar', :'garrote', 'macho', '2025-07-01', true, 7);

INSERT INTO migracao.execucao (id, ambiente, executada_por, versao_script) VALUES (:'exe', 'local', 'teste', '1');
INSERT INTO migracao.de_para (id, tabela_origem, id_origem, tabela_destino, id_destino, execucao_id) VALUES
  ('f8d00000-0000-0000-0000-0000000000a1', 'lots', :'origem', 'lote', :'lote_imp', :'exe');
INSERT INTO migracao.revisao_categoria_lote (id, fazenda_id, lote_origem_id, linha, cabecas, motivo, texto_origem,
  revisado_em) VALUES
  (:'rev_imp', :'faz_a', :'origem', 1, 20, 'categoria', 'bezerro', NULL);

SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'cons_a');
SELECT pg_temp.confere('ENG-072 · sessão de usuário não chama as gravações do cadastro, só a Edge Function',
  '42501|42501|42501|42501',
  pg_temp.tenta(format('SELECT central.guardar_parametros_do_pasto(%L, %L, %L, %L, 0.9, %L)',
    :'ch_par1', :'faz_a', :'pas_a1', 'braquiarao', :'cons_a'))
  || '|' || pg_temp.tenta(format('SELECT central.registrar_vedacao_do_pasto(%L, %L, %L, %L, %L, %L, %L, now())',
    :'ch_ved', :'faz_a', :'pas_a1', '2027-01-01', '2027-03-31', 'vedacao', :'cons_a'))
  || '|' || pg_temp.tenta(format('SELECT central.corrigir_categoria_do_lote_importado(%L, %L, %L, %L, %L, now())',
    :'ch_cat', :'faz_a', :'lote_imp', 'garrote', :'cons_a'))
  || '|' || pg_temp.tenta(format('SELECT central.ler_lote_para_revisar(%L, %L)', :'faz_a', :'lote_imp')));

RESET ROLE;
SET LOCAL ROLE service_role;

SELECT pg_temp.confere('D-830 · o lote importado sem categoria aparece a_revisar com a revisão pendente; o outro, sem revisão',
  'a_revisar|pendente,garrote|sem_revisao,0',
  (SELECT categoria || '|' || revisao FROM central.ler_lote_para_revisar(:'faz_a', :'lote_imp'))
  || ',' || (SELECT categoria || '|' || revisao FROM central.ler_lote_para_revisar(:'faz_a', :'lote_gar'))
  || ',' || (SELECT count(*) FROM central.ler_lote_para_revisar(:'faz_a', 'f8700000-0000-0000-0000-0000000000ff')));

INSERT INTO instante SELECT 'par1', central.guardar_parametros_do_pasto(:'ch_par1', :'faz_a', :'pas_a1', 'braquiarao', 0.9,
  :'cons_a');
SELECT pg_temp.confere('D-913 · forrageira e AEE sem ajuste gravam pela chave, sem justificativa, com o autor',
  'true|braquiarao|0.9000|true|',
  (SELECT p.ativo || '|' || f.codigo || '|' || p.aee_fracao || '|' || (p.autor_id = :'cons_a') || '|'
     || coalesce(p.justificativa, '')
   FROM central.pasto_parametro p JOIN central.forrageira f ON f.id = p.forrageira_id WHERE p.id = :'ch_par1'));

INSERT INTO instante SELECT 'par2', central.guardar_parametros_do_pasto(:'ch_par2', :'faz_a', :'pas_a1', 'braquiarao', 0.8,
  :'cons_a', p_producao_potencial_kg_ms_ha => 9500, p_diferimento_kg_ms_ha => 4000,
  p_justificativa => 'Baixada úmida produz menos');
SELECT pg_temp.confere('D-048 · o ajuste novo inativa o anterior e fica o único ativo do pasto, com justificativa',
  'false|true|9500.00|4000.00|Baixada úmida produz menos|1',
  (SELECT ativo FROM central.pasto_parametro WHERE id = :'ch_par1') || '|'
  || (SELECT ativo || '|' || producao_potencial_kg_ms_ha || '|' || diferimento_kg_ms_ha || '|' || justificativa
      FROM central.pasto_parametro WHERE id = :'ch_par2') || '|'
  || (SELECT count(*) FROM central.pasto_parametro WHERE pasto_id = :'pas_a1' AND ativo));

SELECT pg_temp.confere('D-216 · ENG-080 · cada gravação do pasto entra na auditoria com antes, depois, autor e via api',
  'insert:2:2|update:1:1',
  (SELECT string_agg(operacao || ':' || total || ':' || coerentes, '|' ORDER BY operacao) FROM (
     SELECT operacao, count(*) AS total,
       count(*) FILTER (WHERE autor_id = :'cons_a' AND via = 'api' AND (
         (operacao = 'insert' AND antes IS NULL AND depois ->> 'id' IN (:'ch_par1', :'ch_par2'))
         OR (operacao = 'update' AND (antes ->> 'ativo')::boolean AND NOT (depois ->> 'ativo')::boolean
             AND antes ->> 'id' = :'ch_par1'))) AS coerentes
     FROM central.auditoria WHERE tabela = 'pasto_parametro' AND registro_id IN (:'ch_par1', :'ch_par2')
     GROUP BY operacao) t));

SELECT pg_temp.confere('ENG-090 · repetir a chave do pasto devolve o mesmo instante e não grava nem audita de novo',
  'true|1|3',
  (central.guardar_parametros_do_pasto(:'ch_par2', :'faz_a', :'pas_a1', 'braquiarao', 0.8, :'cons_a',
     p_producao_potencial_kg_ms_ha => 9500, p_diferimento_kg_ms_ha => 4000,
     p_justificativa => 'Baixada úmida produz menos') = (SELECT em FROM instante WHERE nome = 'par2'))::text
  || '|' || (SELECT count(*) FROM central.pasto_parametro WHERE id = :'ch_par2')
  || '|' || (SELECT count(*) FROM central.auditoria WHERE tabela = 'pasto_parametro'
             AND registro_id IN (:'ch_par1', :'ch_par2')));

SELECT pg_temp.confere('ENG-090 · D-924 · a mesma chave em outro pasto ou com outro conteúdo é recusada; forrageira fora do padrão também',
  '23505|23505|23503',
  pg_temp.tenta(format('SELECT central.guardar_parametros_do_pasto(%L, %L, %L, %L, 0.8, %L)',
    :'ch_par2', :'faz_a', :'pas_a2', 'braquiarao', :'cons_a'))
  || '|' || pg_temp.tenta(format('SELECT central.guardar_parametros_do_pasto(%L, %L, %L, %L, 0.7, %L)',
    :'ch_par2', :'faz_a', :'pas_a1', 'braquiarao', :'cons_a'))
  || '|' || pg_temp.tenta(format('SELECT central.guardar_parametros_do_pasto(%L, %L, %L, %L, 0.8, %L)',
    'f8b00000-0000-0000-0000-0000000000ff', :'faz_a', :'pas_a2', 'capim_inexistente', :'cons_a')));

INSERT INTO instante SELECT 'ved', central.registrar_vedacao_do_pasto(:'ch_ved', :'faz_a', :'pas_a1', '2027-01-01',
  '2027-03-31', 'vedacao', :'cons_a', '2026-12-02 13:30:00+00');
SELECT pg_temp.confere('D-917 · a vedação grava o evento pela chave e o período ligado a ele',
  'vedacao|2027-01-01|central|2027-01-01|2027-03-31|vedacao|1',
  (SELECT e.tipo || '|' || e.dia_fato || '|' || e.origem || '|' || v.inicio || '|' || v.fim || '|' || v.motivo
   FROM central.evento e JOIN central.periodo_vedacao v ON v.evento_id = e.id WHERE e.id = :'ch_ved')
  || '|' || (SELECT count(*) FROM central.periodo_vedacao WHERE evento_id = :'ch_ved'));

SELECT pg_temp.confere('D-216 · a vedação entra na auditoria com o autor e via api',
  'insert|true|true',
  (SELECT a.operacao || '|' || (a.autor_id = :'cons_a') || '|' || (a.via = 'api' AND a.antes IS NULL)
   FROM central.auditoria a JOIN central.periodo_vedacao v ON v.id = a.registro_id
   WHERE a.tabela = 'periodo_vedacao' AND v.evento_id = :'ch_ved'));

SELECT pg_temp.confere('ENG-090 · repetir a vedação com a mesma chave devolve o mesmo instante e não grava de novo',
  'true|1|1',
  (central.registrar_vedacao_do_pasto(:'ch_ved', :'faz_a', :'pas_a1', '2027-01-01', '2027-03-31', 'vedacao', :'cons_a',
     '2026-12-02 14:00:00+00') = (SELECT em FROM instante WHERE nome = 'ved'))::text
  || '|' || (SELECT count(*) FROM central.periodo_vedacao WHERE evento_id = :'ch_ved')
  || '|' || (SELECT count(*) FROM central.auditoria a JOIN central.periodo_vedacao v ON v.id = a.registro_id
             WHERE a.tabela = 'periodo_vedacao' AND v.evento_id = :'ch_ved'));

SELECT pg_temp.confere('ENG-090 · D-924 · a chave de uma vedação não serve para outro pasto nem para outro período',
  '23505|23505',
  pg_temp.tenta(format('SELECT central.registrar_vedacao_do_pasto(%L, %L, %L, %L, %L, %L, %L, now())',
    :'ch_ved', :'faz_a', :'pas_a2', '2027-01-01', '2027-03-31', 'reforma', :'cons_a'))
  || '|' || pg_temp.tenta(format('SELECT central.registrar_vedacao_do_pasto(%L, %L, %L, %L, %L, %L, %L, now())',
    :'ch_ved', :'faz_a', :'pas_a1', '2027-01-01', '2027-04-30', 'vedacao', :'cons_a')));

SELECT pg_temp.confere('D-331 · D-924 · vedação que se sobrepõe a outra do mesmo pasto é recusada; a seguinte e a de outro pasto entram',
  '23P01|ok|ok',
  pg_temp.tenta(format('SELECT central.registrar_vedacao_do_pasto(%L, %L, %L, %L, %L, %L, %L, now())',
    'f8b00000-0000-0000-0000-0000000000b1', :'faz_a', :'pas_a1', '2027-03-31', '2027-05-31', 'reforma', :'cons_a'))
  || '|' || pg_temp.tenta(format('SELECT central.registrar_vedacao_do_pasto(%L, %L, %L, %L, %L, %L, %L, now())',
    'f8b00000-0000-0000-0000-0000000000b2', :'faz_a', :'pas_a1', '2027-04-01', '2027-05-31', 'reforma', :'cons_a'))
  || '|' || pg_temp.tenta(format('SELECT central.registrar_vedacao_do_pasto(%L, %L, %L, %L, %L, %L, %L, now())',
    'f8b00000-0000-0000-0000-0000000000b3', :'faz_a', :'pas_a2', '2027-01-01', '2027-03-31', 'vedacao', :'cons_a')));
SELECT pg_temp.confere('D-331 · o pasto fica com as duas vedações que não se sobrepõem', '2027-01-01..2027-03-31,2027-04-01..2027-05-31',
  (SELECT string_agg(inicio || '..' || fim, ',' ORDER BY inicio) FROM central.periodo_vedacao WHERE pasto_id = :'pas_a1'));

INSERT INTO instante SELECT 'cat', central.corrigir_categoria_do_lote_importado(:'ch_cat', :'faz_a', :'lote_imp',
  'garrote', :'cons_a', '2026-12-02 13:30:00+00');
SELECT pg_temp.confere('D-830 · corrigir troca a linha a_revisar pela categoria e o sexo dela e sobe a versão do lote',
  'garrote|macho|2|garrote|fechada',
  (SELECT k.codigo || '|' || c.sexo FROM central.lote_composicao c JOIN central.categoria_animal k ON k.id = c.categoria_id
   WHERE c.id = :'comp_imp')
  || '|' || (SELECT versao FROM central.lote WHERE id = :'lote_imp')
  || '|' || (SELECT categoria || '|' || revisao FROM central.ler_lote_para_revisar(:'faz_a', :'lote_imp')));

SELECT pg_temp.confere('D-830 · a revisão fecha com a categoria, o sexo, a era, o revisor e a hora',
  'garrote|macho|2024-11-01|true|2026-12-02 13:30:00+00',
  (SELECT categoria_codigo || '|' || sexo || '|' || era || '|' || (revisor_id = :'cons_a') || '|'
     || to_char(revisado_em AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS') || '+00'
   FROM migracao.revisao_categoria_lote WHERE id = :'rev_imp'));

SELECT pg_temp.confere('ENG-090 · a correção vira o evento mudanca_categoria com a chave, no dia da fazenda',
  'mudanca_categoria|2026-12-02|garrote|true',
  (SELECT tipo || '|' || dia_fato || '|' || (payload ->> 'categoria') || '|' || (autor_id = :'cons_a')
   FROM central.evento WHERE id = :'ch_cat'));

SELECT pg_temp.confere('D-216 · a revisão fechada entra na auditoria com antes pendente, depois revisada, autor e via api',
  'update|true|true|true',
  (SELECT string_agg(operacao || '|' || (autor_id = :'cons_a' AND via = 'api') || '|'
     || (antes ->> 'revisor_id' IS NULL AND antes ->> 'categoria_codigo' IS NULL) || '|'
     || (depois ->> 'revisor_id' = :'cons_a' AND depois ->> 'categoria_codigo' = 'garrote'), ',')
   FROM central.auditoria WHERE tabela = 'revisao_categoria_lote' AND registro_id = :'rev_imp' AND operacao = 'update'));

SELECT pg_temp.confere('D-707 · a composição muda pelo evento, que guarda o autor e a categoria anterior e a nova',
  'true|true|true',
  (SELECT (autor_id = :'cons_a') || '|' || (payload ->> 'categoria_anterior_id' = :'a_rev') || '|'
     || (payload ->> 'categoria_id' = :'garrote')
   FROM central.evento WHERE id = :'ch_cat'));

SELECT pg_temp.confere('ENG-090 · repetir a correção com a mesma chave devolve o mesmo instante e não grava nem audita',
  'true|1|1',
  (central.corrigir_categoria_do_lote_importado(:'ch_cat', :'faz_a', :'lote_imp', 'garrote', :'cons_a',
     '2026-12-02 14:00:00+00') = (SELECT em FROM instante WHERE nome = 'cat'))::text
  || '|' || (SELECT count(*) FROM central.evento WHERE id = :'ch_cat')
  || '|' || (SELECT count(*) FROM central.auditoria WHERE tabela = 'revisao_categoria_lote' AND registro_id = :'rev_imp'
             AND via = 'api'));

SELECT pg_temp.confere('ENG-090 · D-924 · a mesma chave da correção com outra categoria é recusada', '23505',
  pg_temp.tenta(format('SELECT central.corrigir_categoria_do_lote_importado(%L, %L, %L, %L, %L, now())',
    :'ch_cat', :'faz_a', :'lote_imp', 'novilha', :'cons_a')));

SELECT pg_temp.confere('D-830 · outra chave no lote já revisado ou num lote sem revisão é recusada',
  '23514|23514',
  pg_temp.tenta(format('SELECT central.corrigir_categoria_do_lote_importado(%L, %L, %L, %L, %L, now())',
    :'ch_cat2', :'faz_a', :'lote_imp', 'novilha', :'cons_a'))
  || '|' || pg_temp.tenta(format('SELECT central.corrigir_categoria_do_lote_importado(%L, %L, %L, %L, %L, now())',
    :'ch_cat2', :'faz_a', :'lote_gar', 'novilha', :'cons_a')));

RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'sup_a');
SELECT pg_temp.confere('ENG-071 · usuário da fazenda não lê a auditoria do cadastro', '0',
  (SELECT count(*) FROM central.auditoria)::text);

\ir replica_local/fim.sql
