BEGIN;

\set adm    'ad000000-0000-0000-0000-0000000000a1'
\set cons   'ad000000-0000-0000-0000-0000000000c1'
\set cons_o 'ad000000-0000-0000-0000-0000000000c2'
\set gest   'ad000000-0000-0000-0000-0000000000c3'
\set gest_o 'ad000000-0000-0000-0000-0000000000c4'
\set dir    'ad000000-0000-0000-0000-0000000000c5'
\set reg    'ad100000-0000-0000-0000-000000000001'
\set reg_o  'ad100000-0000-0000-0000-000000000002'
\set cli    'ad200000-0000-0000-0000-0000000000a1'
\set faz    'ad300000-0000-0000-0000-0000000000a1'
\set trilha 'ad400000-0000-0000-0000-000000000001'
\set antiga 'ad400000-0000-0000-0000-000000000002'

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
CREATE FUNCTION pg_temp.progresso_que_le() RETURNS text LANGUAGE sql AS $$
  SELECT count(*)::text FROM central.progresso_da_trilha WHERE usuario_id = 'ad000000-0000-0000-0000-0000000000c1'
$$;
CREATE FUNCTION pg_temp.conclui(p_versao text, p_artigo text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE v_gravou boolean;
BEGIN
  v_gravou := central.concluir_artigo_da_trilha(p_versao::uuid, p_artigo);
  RETURN v_gravou::text;
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 't' || right(u, 4) || '@trilha.teste', now()
FROM unnest(ARRAY[:'adm', :'cons', :'cons_o', :'gest', :'gest_o', :'dir']) AS u;
INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'adm', 'Dono', 'fazenda', false), (:'cons', 'Consultor', 'maxima', true),
  (:'cons_o', 'Consultor de outra região', 'maxima', true), (:'gest', 'Gestor', 'maxima', true),
  (:'gest_o', 'Gestor de outra região', 'maxima', true), (:'dir', 'Diretoria técnica', 'maxima', true);
INSERT INTO central.regiao (id, nome) VALUES (:'reg', 'Região do consultor'), (:'reg_o', 'Outra região');
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES (:'cli', 'Cliente', '48291736000108', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, uf, fuso, regiao_id) VALUES
  (:'faz', :'cli', 'Fazenda', 'MT', 'America/Cuiaba', :'reg');
INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil) VALUES (gen_random_uuid(), :'adm', :'faz', 'admin');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
VALUES (gen_random_uuid(), :'adm', :'faz', 'usuario_fazenda', 'usuario_fazenda');
INSERT INTO central.equipe_maxima (id, usuario_id, papel, regiao_id) VALUES
  (gen_random_uuid(), :'cons', 'consultor', :'reg'), (gen_random_uuid(), :'cons_o', 'consultor', :'reg_o'),
  (gen_random_uuid(), :'gest', 'gestor', :'reg'), (gen_random_uuid(), :'gest_o', 'gestor', :'reg_o'),
  (gen_random_uuid(), :'dir', 'diretoria_tecnica', NULL);

SELECT central.publicar_padrao_documental('trilha',
  (SELECT max(numero) + 1 FROM central.padrao_versao WHERE tipo = 'trilha'),
  '{"tipo": "trilha", "artigos": [{"id": "ler-pbc", "titulo": "Como ler o PBC", "trilha": "Primeiro mês", "publico": "Consultor novo"}, {"id": "pan-seca", "titulo": "Montar o PAN da seca", "trilha": "Primeiro mês", "publico": "Consultor novo"}]}',
  '2026-01-01', :'dir') AS trilha \gset
SELECT id AS antiga FROM central.padrao_versao WHERE tipo = 'trilha' AND id <> :'trilha' ORDER BY numero DESC LIMIT 1 \gset

SET ROLE authenticated;
SELECT pg_temp.como(:'cons');
SELECT pg_temp.confere('T-109 · o consultor conclui um artigo da trilha vigente', 'true', pg_temp.conclui(:'trilha', 'ler-pbc'));
SELECT pg_temp.confere('T-109 · concluir de novo não duplica o progresso', 'false', pg_temp.conclui(:'trilha', 'ler-pbc'));
SELECT pg_temp.confere('T-109 · artigo fora da trilha é recusado', '23503', pg_temp.conclui(:'trilha', 'nao-existe'));
SELECT pg_temp.confere('T-109 · versão antiga da trilha é recusada', '40001', pg_temp.conclui(:'antiga', 'ler-pbc'));
SELECT pg_temp.confere('T-109 · o consultor não grava o progresso direto na tabela', '42501', pg_temp.tenta(format(
  'INSERT INTO central.progresso_da_trilha (usuario_id, padrao_versao_id, artigo_id) VALUES (%L, %L, %L)',
  :'cons', :'trilha', 'pan-seca')));
SELECT pg_temp.confere('T-109 · o consultor lê o próprio progresso', '1', pg_temp.progresso_que_le());
SELECT pg_temp.como(:'cons', 'aal1');
SELECT pg_temp.confere('D-740 · sem segundo fator o consultor não conclui artigo', '42501', pg_temp.conclui(:'trilha', 'pan-seca'));
SELECT pg_temp.confere('D-740 · sem segundo fator o consultor não lê o progresso', '0', pg_temp.progresso_que_le());
SELECT pg_temp.como(:'adm');
SELECT pg_temp.confere('T-109 · o dono da fazenda não segue a trilha', '42501', pg_temp.conclui(:'trilha', 'pan-seca'));
SELECT pg_temp.confere('T-109 · o dono da fazenda não lê o progresso do consultor', '0', pg_temp.progresso_que_le());
SELECT pg_temp.como(:'cons_o');
SELECT pg_temp.confere('T-109 · outro consultor não lê o progresso do colega', '0', pg_temp.progresso_que_le());
SELECT pg_temp.como(:'gest');
SELECT pg_temp.confere('T-109 · o gestor da região lê o progresso da equipe', '1', pg_temp.progresso_que_le());
SELECT pg_temp.como(:'gest_o');
SELECT pg_temp.confere('T-109 · o gestor de outra região não lê o progresso', '0', pg_temp.progresso_que_le());
SELECT pg_temp.como(:'dir');
SELECT pg_temp.confere('T-109 · a diretoria lê o progresso da equipe', '1', pg_temp.progresso_que_le());
RESET ROLE;

SELECT pg_temp.confere('D-216 · concluir o artigo deixa a auditoria com o autor', '1', (
  SELECT count(*)::text FROM central.auditoria a
  WHERE a.tabela = 'progresso_da_trilha' AND a.autor_id = :'cons' AND a.operacao = 'insert'));

\ir replica_local/fim.sql
