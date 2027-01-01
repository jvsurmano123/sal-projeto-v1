BEGIN;

\set adm    'c1300000-0000-0000-0000-0000000000a1'
\set cons   'c1300000-0000-0000-0000-0000000000c1'
\set gest   'c1300000-0000-0000-0000-0000000000c2'
\set dire   'c1300000-0000-0000-0000-0000000000c3'
\set gest_o 'c1300000-0000-0000-0000-0000000000c4'
\set dtec   'c1300000-0000-0000-0000-0000000000c5'
\set dire_eq 'c1300000-0000-0000-0000-0000000000c6'
\set dire_us 'c1300000-0000-0000-0000-0000000000c7'
\set sem_valor 'c1340000-0000-0000-0000-0000000000b3'
\set dtec_con 'c1340000-0000-0000-0000-0000000000e1'
\set reg    'c1310000-0000-0000-0000-000000000001'
\set reg_o  'c1310000-0000-0000-0000-000000000002'
\set cli_a  'c1320000-0000-0000-0000-0000000000a1'
\set cli_o  'c1320000-0000-0000-0000-0000000000b1'
\set faz_a  'c1330000-0000-0000-0000-0000000000a1'
\set faz_o  'c1330000-0000-0000-0000-0000000000b1'
\set faz_a2 'c1330000-0000-0000-0000-0000000000a2'
\set con    'c1340000-0000-0000-0000-000000000001'
\set arq    'c1350000-0000-0000-0000-000000000001'
\set k1     'c1360000-0000-0000-0000-000000000001'
\set k2     'c1360000-0000-0000-0000-000000000002'
\set k3     'c1360000-0000-0000-0000-000000000003'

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
CREATE FUNCTION pg_temp.como(p_uid text, p_nivel text DEFAULT 'aal2') RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'session_id', p_uid, 'role', 'authenticated', 'aal', p_nivel)::text, true);
$$;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'k' || right(u, 4) || '@contrato.teste', now()
FROM unnest(ARRAY[:'adm', :'cons', :'gest', :'dire', :'gest_o', :'dtec', :'dire_eq', :'dire_us']) AS u;
INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'adm', 'Dono A', 'fazenda', false), (:'cons', 'Consultor', 'maxima', true), (:'gest', 'Gestor', 'maxima', true),
  (:'dire', 'Diretoria', 'maxima', true), (:'gest_o', 'Gestor de outra região', 'maxima', true),
  (:'dtec', 'Diretoria técnica', 'maxima', true),
  (:'dire_eq', 'Diretoria com equipe inativa', 'maxima', true), (:'dire_us', 'Diretoria com usuário inativo', 'maxima', true);
INSERT INTO central.regiao (id, nome) VALUES (:'reg', 'Região do contrato'), (:'reg_o', 'Outra região do contrato');
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli_a', 'Cliente do contrato', '11222333000181', 'juridica'),
  (:'cli_o', 'Cliente de outra região', '11444777000161', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, uf, fuso, regiao_id) VALUES
  (:'faz_a', :'cli_a', 'Fazenda do contrato', 'MT', 'America/Cuiaba', :'reg'),
  (:'faz_o', :'cli_o', 'Fazenda de outra região', 'MT', 'America/Cuiaba', :'reg_o'),
  (:'faz_a2', :'cli_a', 'Fazenda do mesmo cliente na outra região', 'GO', 'America/Sao_Paulo', :'reg_o');
INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil) VALUES (gen_random_uuid(), :'adm', :'faz_a', 'admin');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
SELECT gen_random_uuid(), uf.usuario_id, uf.fazenda_id, 'usuario_fazenda', 'usuario_fazenda'
FROM central.usuario_fazenda uf WHERE uf.fazenda_id = :'faz_a';
INSERT INTO central.equipe_maxima (id, usuario_id, papel, regiao_id) VALUES
  (gen_random_uuid(), :'cons', 'consultor', :'reg'), (gen_random_uuid(), :'gest', 'gestor', :'reg'),
  (gen_random_uuid(), :'dire', 'diretoria', NULL), (gen_random_uuid(), :'gest_o', 'gestor', :'reg_o'),
  (gen_random_uuid(), :'dtec', 'diretoria_tecnica', NULL),
  (gen_random_uuid(), :'dire_eq', 'diretoria', NULL), (gen_random_uuid(), :'dire_us', 'diretoria', NULL);
UPDATE central.equipe_maxima SET ativo = false WHERE usuario_id = :'dire_eq';
UPDATE central.usuario SET ativo = false WHERE id = :'dire_us';
INSERT INTO central.atribuicao_cliente (id, cliente_id, consultor_id, tipo, inicio) VALUES
  (gen_random_uuid(), :'cli_a', :'cons', 'responsavel', '2026-01-01');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
VALUES (gen_random_uuid(), :'dtec', :'faz_a', 'diretoria', 'equipe_maxima');

CREATE FUNCTION pg_temp.linha_do(p_id text, p_versao int, p_valor numeric) RETURNS text LANGUAGE sql AS $$
  SELECT jsonb_build_object('id', p_id, 'cliente_id', 'c1320000-0000-0000-0000-0000000000a1',
    'versao', p_versao, 'inicio', '2026-01-15', 'fim', '2027-01-15', 'renovacao', 'manual', 'situacao', 'vigente',
    'mensalidade', p_valor,
    'fazendas', jsonb_build_array(jsonb_build_object('fazendaId', 'c1330000-0000-0000-0000-0000000000a1', 'frequencia', 'mensal')))::text
$$;
CREATE FUNCTION pg_temp.linha(p_versao int, p_valor numeric) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.linha_do('c1340000-0000-0000-0000-000000000001', p_versao, p_valor)
$$;
CREATE FUNCTION pg_temp.guardar_em(p_chave text, p_autor text, p_esperada int, p_conteudo text, p_id text, p_versao int, p_valor numeric)
RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.tenta(format('SELECT central.guardar_contrato(%L, %L, %s, %L, %L)',
    p_chave, p_autor, p_esperada, p_conteudo, pg_temp.linha_do(p_id, p_versao, p_valor)))
$$;
CREATE FUNCTION pg_temp.guardar(p_chave text, p_autor text, p_esperada int, p_conteudo text, p_versao int, p_valor numeric)
RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.guardar_em(p_chave, p_autor, p_esperada, p_conteudo, 'c1340000-0000-0000-0000-000000000001', p_versao, p_valor)
$$;
CREATE FUNCTION pg_temp.guardar_sem_valor(p_autor text, p_esperada int, p_conteudo text, p_versao int, p_valor numeric)
RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.tenta(format('SELECT central.guardar_contrato(%L, %L, %s, %L, %L)', gen_random_uuid(), p_autor, p_esperada, p_conteudo,
    replace(replace(pg_temp.linha_do('c1340000-0000-0000-0000-0000000000b3', p_versao, p_valor),
      'c1330000-0000-0000-0000-0000000000a1', 'c1330000-0000-0000-0000-0000000000b1'),
      'c1320000-0000-0000-0000-0000000000a1', 'c1320000-0000-0000-0000-0000000000b1')))
$$;
CREATE FUNCTION pg_temp.historico() RETURNS text LANGUAGE sql AS $$
  SELECT string_agg(contrato_versao || ':' || mensalidade || ':' || coalesce(vigente_desde::text, '-'), '|' ORDER BY contrato_versao)
  FROM central.contrato_valor WHERE contrato_id = 'c1340000-0000-0000-0000-000000000001'
$$;
CREATE FUNCTION pg_temp.arquivo(p_id text, p_autor text, p_sha text, p_caminho text DEFAULT NULL) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.tenta(format('SELECT central.registrar_contrato_arquivo(%L, %L, %L, %L, 2048, %L)',
    p_id, 'c1340000-0000-0000-0000-000000000001',
    coalesce(p_caminho, 'c1320000-0000-0000-0000-0000000000a1/c1340000-0000-0000-0000-000000000001/' || p_id || '.pdf'),
    p_sha, p_autor))
$$;
CREATE FUNCTION pg_temp.o_que_le() RETURNS text LANGUAGE sql AS $$
  SELECT concat_ws('|', (SELECT count(*) FROM central.contrato_arquivo),
    (SELECT count(*) FROM storage.objects WHERE bucket_id = 'contrato'))
$$;

SELECT pg_temp.confere('D-622 · consultor não cadastra contrato nem no banco', '42501',
  pg_temp.guardar(gen_random_uuid()::text, :'cons', 0, '{"tipo":"criar"}', 1, 1000));
SELECT pg_temp.confere('D-622 · gestor de outra região não cadastra o contrato da região', '42501',
  pg_temp.guardar(gen_random_uuid()::text, :'gest_o', 0, '{"tipo":"criar"}', 1, 1000));
SELECT pg_temp.confere('D-1038 · o gestor da região não cadastra o contrato com mensalidade', '42501',
  pg_temp.guardar(gen_random_uuid()::text, :'gest', 0, '{"tipo":"criar"}', 1, 1000));
SELECT pg_temp.confere('D-1038 · a diretoria técnica não cadastra contrato com mensalidade e nada é gravado', '42501|0|0',
  pg_temp.guardar_em(gen_random_uuid()::text, :'dtec', 0, '{"tipo":"criar"}', :'dtec_con', 1, 1000)
  || '|' || (SELECT count(*) FROM central.contrato WHERE id = :'dtec_con')
  || '|' || (SELECT count(*) FROM central.contrato_valor WHERE contrato_id = :'dtec_con'));
SELECT pg_temp.confere('D-1038 · o dono da fazenda não cadastra contrato com mensalidade', '42501',
  pg_temp.guardar_em(gen_random_uuid()::text, :'adm', 0, '{"tipo":"criar"}', :'dtec_con', 1, 1000));
SELECT pg_temp.confere('D-1038 · o gestor da região cadastra o contrato sem mensalidade e nenhum valor é gravado', 'ok|0',
  pg_temp.tenta(format('SELECT central.guardar_contrato(%L, %L, 0, %L, %L)', gen_random_uuid(), :'gest', '{"tipo":"criar"}',
    replace(replace(pg_temp.linha(1, NULL), 'c1340000-0000-0000-0000-000000000001', 'c1340000-0000-0000-0000-0000000000b2'),
      '"vigente"', '"encerrado"')))
  || '|' || (SELECT count(*) FROM central.contrato_valor WHERE contrato_id = 'c1340000-0000-0000-0000-0000000000b2'));
SELECT pg_temp.confere('D-1038 · a diretoria cadastra o contrato com a mensalidade', 'ok',
  pg_temp.guardar(:'k1', :'dire', 0, '{"tipo":"criar"}', 1, 1000));
SELECT pg_temp.confere('D-623 · o primeiro valor vale desde o início do contrato', '1:1000.00:2026-01-15', pg_temp.historico());

SELECT pg_temp.confere('D-622 · consultor não reajusta', '42501', pg_temp.guardar(gen_random_uuid()::text, :'cons', 1,
  '{"tipo":"reajustar","mensalidade":1100,"vigenteDesde":"2026-07-01"}', 2, 1100));
SELECT pg_temp.confere('D-622 · gestor de outra região não reajusta', '42501', pg_temp.guardar(gen_random_uuid()::text,
  :'gest_o', 1, '{"tipo":"reajustar","mensalidade":1100,"vigenteDesde":"2026-07-01"}', 2, 1100));
SELECT pg_temp.confere('D-623 · reajuste fora da vigência do contrato é recusado', '23514',
  pg_temp.guardar(gen_random_uuid()::text, :'dire', 1, '{"tipo":"reajustar","mensalidade":1100,"vigenteDesde":"2027-01-15"}', 2, 1100));
SELECT pg_temp.confere('D-623 · reajuste de contrato que não existe é recusado', '23514',
  pg_temp.tenta(format('SELECT central.guardar_contrato(%L, %L, 0, %L, %L)', gen_random_uuid(), :'dire',
    '{"tipo":"reajustar","mensalidade":1100,"vigenteDesde":"2026-07-01"}',
    replace(pg_temp.linha(1, 1100), 'c1340000-0000-0000-0000-000000000001', gen_random_uuid()::text))));
SELECT pg_temp.confere('D-622 · a diretoria reajusta', 'ok', pg_temp.guardar(:'k2', :'dire', 1,
  '{"tipo":"reajustar","mensalidade":1100,"vigenteDesde":"2026-07-01"}', 2, 1100));
SELECT pg_temp.confere('D-623 · o reajuste gera versão nova com a data de vigência e a anterior fica no histórico',
  '1:1000.00:2026-01-15|2:1100.00:2026-07-01', pg_temp.historico());
SELECT pg_temp.confere('D-1038 · a diretoria técnica não reajusta contrato, mesmo com vínculo legado de diretoria', '42501',
  pg_temp.guardar(gen_random_uuid()::text, :'dtec', 2, '{"tipo":"reajustar","mensalidade":1200,"vigenteDesde":"2026-08-01"}', 3, 1200));
SELECT pg_temp.confere('D-1038 · a tentativa de reajuste da diretoria técnica não cria versão nem valor', '2|1:1000.00:2026-01-15|2:1100.00:2026-07-01',
  (SELECT versao FROM central.contrato WHERE id = :'con') || '|' || pg_temp.historico());
SELECT pg_temp.confere('D-622 · gestor da região edita o contrato', 'ok',
  pg_temp.guardar(:'k3', :'gest', 2, '{"tipo":"editar"}', 3, 1100));
SELECT pg_temp.confere('D-623 · editar sem mudar o valor mantém a data do reajuste',
  '1:1000.00:2026-01-15|2:1100.00:2026-07-01|3:1100.00:2026-07-01', pg_temp.historico());
SELECT pg_temp.confere('D-623 · o contrato segue com a mesma vigência depois do reajuste', '3|2026-01-15|2027-01-15',
  (SELECT versao || '|' || inicio || '|' || fim FROM central.contrato WHERE id = :'con'));
SELECT pg_temp.confere('D-623 · reajuste com data antes do último reajuste é recusado', '23514',
  pg_temp.guardar(gen_random_uuid()::text, :'dire', 3, '{"tipo":"reajustar","mensalidade":1150,"vigenteDesde":"2026-03-01"}', 4, 1150));
SELECT pg_temp.confere('D-622 · editar o contrato com outro valor é aceito, mas o valor não muda', 'ok',
  pg_temp.guardar(gen_random_uuid()::text, :'gest', 3, '{"tipo":"editar"}', 4, 1120));
SELECT pg_temp.confere('D-623 · o valor só muda por reajuste: a edição mantém o valor e a vigência da versão anterior',
  '1:1000.00:2026-01-15|2:1100.00:2026-07-01|3:1100.00:2026-07-01|4:1100.00:2026-07-01', pg_temp.historico());
SELECT pg_temp.confere('D-1038 · o gestor da região não reajusta, nem repetindo o valor', '42501',
  pg_temp.guardar(gen_random_uuid()::text, :'gest', 4, '{"tipo":"reajustar","mensalidade":1100,"vigenteDesde":"2026-08-01"}', 5, 1100));
SELECT pg_temp.confere('D-1038 · o gestor da região não renova com outra mensalidade', '42501',
  pg_temp.guardar(gen_random_uuid()::text, :'gest', 4, '{"tipo":"renovar","fim":"2028-01-15","mensalidade":1200}', 5, 1200));
SELECT pg_temp.confere('D-1038 · o gestor da região renova e a mensalidade vigente se mantém', 'ok',
  pg_temp.guardar(gen_random_uuid()::text, :'gest', 4, '{"tipo":"renovar","fim":"2028-01-15"}', 5, 1100));
SELECT pg_temp.confere('D-1038 · a renovação do gestor repete o valor vigente na versão nova',
  '1:1000.00:2026-01-15|2:1100.00:2026-07-01|3:1100.00:2026-07-01|4:1100.00:2026-07-01|5:1100.00:2026-07-01',
  pg_temp.historico());
SELECT pg_temp.confere('D-1038 · a diretoria técnica não renova com nova mensalidade', '42501',
  pg_temp.guardar(gen_random_uuid()::text, :'dtec', 5, '{"tipo":"renovar","fim":"2028-01-15","mensalidade":1200}', 6, 1200));
SELECT pg_temp.confere('D-1038 · a tentativa de renovação da diretoria técnica não altera o contrato nem o histórico', '5|5',
  (SELECT versao FROM central.contrato WHERE id = :'con') || '|' || (SELECT count(*) FROM central.contrato_valor WHERE contrato_id = :'con'));
SELECT pg_temp.confere('D-1038 · o gestor renova sem mandar a mensalidade e a versão nova mantém o valor vigente', 'ok',
  pg_temp.guardar(gen_random_uuid()::text, :'gest', 5, '{"tipo":"renovar","fim":"2028-01-15"}', 6, NULL));
SELECT pg_temp.confere('D-1038 · a diretoria renova com nova mensalidade', 'ok',
  pg_temp.guardar(gen_random_uuid()::text, :'dire', 6, '{"tipo":"renovar","fim":"2028-01-15","mensalidade":1300}', 7, 1300));
SELECT pg_temp.confere('D-1038 · as renovações guardam o valor mantido e o valor novo da diretoria',
  '1:1000.00:2026-01-15|2:1100.00:2026-07-01|3:1100.00:2026-07-01|4:1100.00:2026-07-01|5:1100.00:2026-07-01|6:1100.00:2026-07-01|7:1300.00:2026-07-01',
  pg_temp.historico());
SELECT pg_temp.confere('D-1038 · diretoria com equipe inativa não reajusta nem renova com nova mensalidade', '42501|42501',
  pg_temp.guardar(gen_random_uuid()::text, :'dire_eq', 7, '{"tipo":"reajustar","mensalidade":1400,"vigenteDesde":"2026-08-01"}', 8, 1400)
  || '|' || pg_temp.guardar(gen_random_uuid()::text, :'dire_eq', 7, '{"tipo":"renovar","fim":"2028-01-15","mensalidade":1400}', 8, 1400));
SELECT pg_temp.confere('D-1038 · diretoria com usuário inativo não reajusta nem renova com nova mensalidade', '42501|42501',
  pg_temp.guardar(gen_random_uuid()::text, :'dire_us', 7, '{"tipo":"reajustar","mensalidade":1400,"vigenteDesde":"2026-08-01"}', 8, 1400)
  || '|' || pg_temp.guardar(gen_random_uuid()::text, :'dire_us', 7, '{"tipo":"renovar","fim":"2028-01-15","mensalidade":1400}', 8, 1400));
SELECT pg_temp.confere('D-1038 · as tentativas da diretoria inativa não criam versão nem valor', '7|7',
  (SELECT versao FROM central.contrato WHERE id = :'con') || '|' || (SELECT count(*) FROM central.contrato_valor WHERE contrato_id = :'con'));
SELECT pg_temp.confere('D-1038 · o gestor da outra região cadastra um contrato sem mensalidade', 'ok',
  pg_temp.guardar_sem_valor(:'gest_o', 0, '{"tipo":"criar"}', 1, NULL));
SELECT pg_temp.confere('D-1038 · a diretoria técnica não edita contrato sem valor de outro cliente', '42501',
  pg_temp.guardar_sem_valor(:'dtec', 1, '{"tipo":"editar"}', 2, 1500));
SELECT pg_temp.confere('D-1038 · o gestor edita e encerra mandando mensalidade em contrato sem valor', 'ok|ok',
  pg_temp.guardar_sem_valor(:'gest_o', 1, '{"tipo":"editar"}', 2, 1500)
  || '|' || pg_temp.guardar_sem_valor(:'gest_o', 2, '{"tipo":"encerrar"}', 3, 1500));
SELECT pg_temp.confere('D-1038 · editar ou encerrar sem ser diretoria não grava mensalidade em contrato sem valor', '3|0',
  (SELECT versao FROM central.contrato WHERE id = :'sem_valor')
  || '|' || (SELECT count(*) FROM central.contrato_valor WHERE contrato_id = :'sem_valor'));
SELECT pg_temp.confere('D-625 · o valor do reajuste não entra na auditoria', '0',
  (SELECT count(*)::text FROM central.auditoria WHERE coalesce(depois, antes) ? 'mensalidade'));

SELECT pg_temp.confere('D-622 · consultor não registra o PDF do contrato', '42501',
  pg_temp.arquivo(gen_random_uuid()::text, :'cons', repeat('a', 64)));
SELECT pg_temp.confere('D-622 · gestor de outra região não registra o PDF do contrato', '42501',
  pg_temp.arquivo(gen_random_uuid()::text, :'gest_o', repeat('a', 64)));
SELECT pg_temp.confere('D-622 · caminho fora do formato cliente/contrato/arquivo é recusado', '23514',
  pg_temp.arquivo(gen_random_uuid()::text, :'gest', repeat('a', 64), 'solto.pdf'));
SELECT pg_temp.confere('D-622 · gestor da região registra o PDF assinado', 'ok', pg_temp.arquivo(:'arq', :'gest', repeat('a', 64)));
SELECT pg_temp.confere('ENG-090 · repetir o mesmo arquivo não duplica', 'ok|1',
  pg_temp.arquivo(:'arq', :'gest', repeat('a', 64)) || '|' || (SELECT count(*) FROM central.contrato_arquivo));
SELECT pg_temp.confere('ENG-090 · o mesmo id com outro conteúdo é recusado', '23505', pg_temp.arquivo(:'arq', :'dire', repeat('b', 64)));
SELECT pg_temp.confere('D-216 · o registro do PDF entra na auditoria com o autor', '1|api',
  (SELECT count(*) || '|' || min(via) FROM central.auditoria WHERE registro_id = :'arq' AND autor_id = :'gest'));
SELECT pg_temp.confere('D-826 · ninguém apaga o registro do PDF', '23001', pg_temp.tenta('DELETE FROM central.contrato_arquivo'));
SELECT pg_temp.confere('D-622 · o bucket do contrato é privado, só aceita PDF e até 10 MB', 'false|{application/pdf}|10485760',
  (SELECT public::text || '|' || allowed_mime_types::text || '|' || file_size_limit FROM storage.buckets WHERE id = 'contrato'));

INSERT INTO storage.objects (bucket_id, name) VALUES
  ('contrato', :'cli_a' || '/' || :'con' || '/' || :'arq' || '.pdf'),
  ('contrato', :'cli_a' || '/arquivo-solto.pdf');

SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'gest');
SELECT pg_temp.confere('D-1038 · o gestor da região não lê nenhuma mensalidade', '0',
  (SELECT count(*)::text FROM central.contrato_valor));
SELECT pg_temp.como(:'dire');
SELECT pg_temp.confere('D-1038 · a diretoria lê as mensalidades do contrato', '1300.00',
  (SELECT mensalidade::text FROM central.contrato_valor WHERE contrato_id = :'con' ORDER BY contrato_versao DESC LIMIT 1));
SELECT pg_temp.como(:'dire', 'aal1');
SELECT pg_temp.confere('D-740 · sem segundo fator nem a diretoria lê a mensalidade', '0',
  (SELECT count(*)::text FROM central.contrato_valor));
SELECT pg_temp.como(:'dire_eq');
SELECT pg_temp.confere('D-1038 · diretoria com equipe inativa não lê mensalidade', '0',
  (SELECT count(*)::text FROM central.contrato_valor));
SELECT pg_temp.como(:'dire_us');
SELECT pg_temp.confere('D-1038 · diretoria com usuário inativo não lê mensalidade', '0',
  (SELECT count(*)::text FROM central.contrato_valor));
SELECT pg_temp.como(:'dtec');
SELECT pg_temp.confere('D-1038 · a diretoria técnica não lê mensalidade, mesmo com vínculo legado de diretoria', '0',
  (SELECT count(*)::text FROM central.contrato_valor));
SELECT pg_temp.como(:'adm');
SELECT pg_temp.confere('D-1038 · o dono da fazenda não lê mensalidade', '0',
  (SELECT count(*)::text FROM central.contrato_valor));
SELECT pg_temp.como(:'cons');
SELECT pg_temp.confere('D-1038 · o consultor não lê mensalidade', '0',
  (SELECT count(*)::text FROM central.contrato_valor));
SELECT pg_temp.como(:'gest');
SELECT pg_temp.confere('D-622 · gestor da região lê o registro e o PDF, e só o PDF registrado', '1|1', pg_temp.o_que_le());
SELECT pg_temp.como(:'dire');
SELECT pg_temp.confere('D-622 · diretoria lê o registro e o PDF', '1|1', pg_temp.o_que_le());
SELECT pg_temp.como(:'gest_o');
SELECT pg_temp.confere('D-622 · gestor de outra região não lê, nem quando o cliente tem fazenda na região dele fora do contrato', '0|0',
  pg_temp.o_que_le());
SELECT pg_temp.como(:'cons');
SELECT pg_temp.confere('D-625 · consultor não lê o PDF do contrato', '0|0', pg_temp.o_que_le());
SELECT pg_temp.como(:'adm');
SELECT pg_temp.confere('D-625 · dono não lê o PDF do contrato', '0|0', pg_temp.o_que_le());
SELECT pg_temp.como(:'gest', 'aal1');
SELECT pg_temp.confere('D-740 · gestor sem segundo fator não lê', '0|0', pg_temp.o_que_le());
SELECT pg_temp.como(:'gest');
SELECT pg_temp.confere('D-825 · ninguém escreve direto nem chama as funções de gravar', '42501|42501|42501',
  pg_temp.tenta(format('INSERT INTO central.contrato_arquivo (id, contrato_id, cliente_id, caminho, sha256, bytes, enviado_por)
    VALUES (gen_random_uuid(), %L, %L, %L, %L, 1, %L)', :'con', :'cli_a', 'x', repeat('a', 64), :'gest')) || '|' ||
  pg_temp.arquivo(gen_random_uuid()::text, :'gest', repeat('a', 64)) || '|' ||
  pg_temp.guardar(gen_random_uuid()::text, :'gest', 5, '{"tipo":"reajustar","mensalidade":1,"vigenteDesde":"2026-08-01"}', 6, 1));
RESET ROLE;

\ir replica_local/fim.sql
