BEGIN;

\set diretor   'e0000000-0000-0000-0000-0000000000c1'
\set v_forr    '5a000001-0000-4000-8000-000000000002'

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

CREATE TEMP TABLE tabela_editada (conteudo jsonb) ON COMMIT DROP;
GRANT SELECT ON tabela_editada TO service_role;
INSERT INTO tabela_editada VALUES ('{
  "forrageiras": [
    {"codigo": "braquiarao", "nome": "Braquiarão (Marandu)", "sigla": "Bra", "parametros": {
      "producaoPotencial": 11000, "diferimento": 6500, "densidadeEmKgMsPorCm": 90, "diasDeSafra": 150,
      "alturas": {"entradaEmCm": 45, "saidaEmCm": 25}}},
    {"codigo": "mombaca", "nome": "Mombaça", "sigla": "Mom", "parametros": {
      "producaoPotencial": 14000, "diferimento": 6500, "densidadeEmKgMsPorCm": 80, "diasDeSafra": 150,
      "alturas": {"entradaEmCm": 80, "saidaEmCm": 40}}},
    {"codigo": "angola", "nome": "Angola", "sigla": "Ang", "parametros": {
      "producaoPotencial": 9000, "diferimento": 3000, "densidadeEmKgMsPorCm": 70, "diasDeSafra": 150,
      "alturas": "sem_altura"}},
    {"codigo": "tifton_85", "nome": "Tifton 85", "sigla": "Tif", "parametros": {
      "producaoPotencial": 15000, "diferimento": 5000, "densidadeEmKgMsPorCm": 100, "diasDeSafra": 160,
      "alturas": {"entradaEmCm": 25, "saidaEmCm": 10}}}
  ]
}');

CREATE TEMP TABLE foto_da_v1 (foto text) ON COMMIT DROP;
INSERT INTO foto_da_v1
SELECT md5(
  (SELECT to_jsonb(v) FROM central.padrao_versao v WHERE v.id = :'v_forr')::text
  || (SELECT jsonb_agg(to_jsonb(f) ORDER BY f.ordem) FROM central.forrageira f WHERE f.padrao_versao_id = :'v_forr')::text);
GRANT SELECT ON foto_da_v1 TO service_role;

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (:'diretor', 'diretor@forrageiras.teste', now());
INSERT INTO central.usuario (id, nome, tipo, ativo) VALUES (:'diretor', 'Diretora Técnica', 'maxima', true);

SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'diretor');
SELECT pg_temp.confere('ENG-072 · sessão de usuário não publica as forrageiras, só a Edge Function', '42501',
  pg_temp.tenta(format('SELECT central.publicar_tabela_de_forrageiras(2, %L, %L, %L)', '{}', '2027-01-10', :'diretor')));

RESET ROLE;
SET LOCAL ROLE service_role;

SELECT pg_temp.confere('D-047 · editar grava o rascunho das forrageiras, baseado na versão vigente', 'ok',
  pg_temp.tenta(format('SELECT central.salvar_rascunho_do_padrao(%L, %L, %L, 1)',
    'forrageiras', (SELECT conteudo FROM tabela_editada), :'diretor')));
SELECT pg_temp.confere('D-047 · publicar fora da ordem é recusado', '40001',
  pg_temp.tenta(format('SELECT central.publicar_tabela_de_forrageiras(3, %L, %L, %L)',
    (SELECT conteudo FROM tabela_editada), '2027-01-10', :'diretor')));
SELECT pg_temp.confere('D-913 · o banco recusa diferimento acima da produção mesmo vindo da função', '23514',
  pg_temp.tenta(format('SELECT central.publicar_tabela_de_forrageiras(2, %L, %L, %L)',
    jsonb_set((SELECT conteudo FROM tabela_editada), '{forrageiras,0,parametros,diferimento}', '12000'),
    '2027-01-10', :'diretor')));
SELECT pg_temp.confere('D-047 · publicar cria a versão 2 das forrageiras', 'ok',
  pg_temp.tenta(format('SELECT central.publicar_tabela_de_forrageiras(2, %L, %L, %L)',
    (SELECT conteudo FROM tabela_editada), '2027-01-10', :'diretor')));
SELECT pg_temp.confere('D-047 · a versão 2 fica publicada, com quem publicou e a vigência',
  '1:publicada:2026-12-01:false,2:publicada:2027-01-10:true',
  (SELECT string_agg(numero || ':' || estado || ':' || vigente_desde || ':' || (publicado_por IS NOT DISTINCT FROM :'diretor'), ','
   ORDER BY numero) FROM central.padrao_versao WHERE tipo = 'forrageiras'));
SELECT pg_temp.confere('D-913 · linhas da versão 2 vêm do rascunho, na ordem, com altura nula quando não há',
  'braquiarao:Bra:Braquiarão (Marandu):11000.00:6500.00:90.00:150:45.00:25.00:1,'
  'mombaca:Mom:Mombaça:14000.00:6500.00:80.00:150:80.00:40.00:2,'
  'angola:Ang:Angola:9000.00:3000.00:70.00:150:-:-:3,'
  'tifton_85:Tif:Tifton 85:15000.00:5000.00:100.00:160:25.00:10.00:4',
  (SELECT string_agg(concat_ws(':', f.codigo, f.sigla, f.nome, f.producao_potencial_kg_ms_ha, f.diferimento_kg_ms_ha,
     f.densidade_kg_ms_cm, f.dias_safra, coalesce(f.altura_entrada_cm::text, '-'), coalesce(f.altura_saida_cm::text, '-'),
     f.ordem), ',' ORDER BY f.ordem)
   FROM central.forrageira f JOIN central.padrao_versao v ON v.id = f.padrao_versao_id
   WHERE v.tipo = 'forrageiras' AND v.numero = 2));
SELECT pg_temp.confere('D-913 · continua provisória só a linha que a diretoria não mudou',
  'braquiarao:true,mombaca:false,angola:false,tifton_85:false',
  (SELECT string_agg(f.codigo || ':' || f.provisorio, ',' ORDER BY f.ordem)
   FROM central.forrageira f JOIN central.padrao_versao v ON v.id = f.padrao_versao_id
   WHERE v.tipo = 'forrageiras' AND v.numero = 2));
SELECT pg_temp.confere('D-047 · a versão 1 fica igual depois da publicação', 'true',
  (SELECT (md5(
     (SELECT to_jsonb(v) FROM central.padrao_versao v WHERE v.id = :'v_forr')::text
     || (SELECT jsonb_agg(to_jsonb(f) ORDER BY f.ordem) FROM central.forrageira f WHERE f.padrao_versao_id = :'v_forr')::text
   ) = (SELECT foto FROM foto_da_v1))::text));
SELECT pg_temp.confere('D-047 · publicar esvazia o rascunho das forrageiras', 'null|null',
  (SELECT coalesce(conteudo::text, 'null') || '|' || coalesce(baseado_na::text, 'null') FROM central.padrao_rascunho
   WHERE tipo = 'forrageiras'));
SELECT pg_temp.confere('D-216 · publicar audita a versão nova, com o conteúdo, e o rascunho esvaziado',
  'padrao_rascunho:insert:1,padrao_rascunho:update:1,padrao_versao:insert:1|2:4',
  (SELECT string_agg(tabela || ':' || operacao || ':' || count, ',' ORDER BY tabela, operacao)
   FROM (SELECT tabela, operacao, count(*) FROM central.auditoria
     WHERE tabela LIKE 'padrao%' AND depois ->> 'tipo' = 'forrageiras' GROUP BY tabela, operacao) t)
  || '|' || (SELECT (depois ->> 'numero') || ':' || jsonb_array_length(depois -> 'conteudo' -> 'forrageiras')
             FROM central.auditoria WHERE tabela = 'padrao_versao'
              AND depois ->> 'tipo' = 'forrageiras'));
SELECT pg_temp.confere('ENG-090 · repetir a publicação da versão 2 não cria outra versão nem outra auditoria', 'true|2|3',
  ((SELECT central.publicar_tabela_de_forrageiras(2, (SELECT conteudo FROM tabela_editada), '2027-01-10', :'diretor'))
     = (SELECT id FROM central.padrao_versao WHERE tipo = 'forrageiras' AND numero = 2))::text
  || '|' || (SELECT count(*) FROM central.padrao_versao WHERE tipo = 'forrageiras')
  || '|' || (SELECT count(*) FROM central.auditoria
    WHERE tabela LIKE 'padrao%' AND depois ->> 'tipo' = 'forrageiras'));
SELECT pg_temp.confere('D-047 · a versão 2 publicada não muda', '23001',
  pg_temp.tenta('UPDATE central.forrageira f SET nome = ''Outro'' FROM central.padrao_versao v
    WHERE v.id = f.padrao_versao_id AND v.tipo = ''forrageiras'' AND v.numero = 2'));

\ir replica_local/fim.sql
