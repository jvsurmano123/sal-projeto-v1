BEGIN;

\set sup     'd0000000-0000-0000-0000-0000000000e1'
\set sup_x   'd0000000-0000-0000-0000-0000000000e2'
\set cons    'd0000000-0000-0000-0000-0000000000c1'
\set cons_b  'd0000000-0000-0000-0000-0000000000c2'
\set dt      'd0000000-0000-0000-0000-0000000000d1'
\set vaq     'd0000000-0000-0000-0000-0000000000a1'
\set inativo 'd0000000-0000-0000-0000-0000000000a2'
\set reg     'd1000000-0000-0000-0000-0000000000a1'
\set ch_1    'd2000000-0000-0000-0000-000000000001'
\set ch_2    'd2000000-0000-0000-0000-000000000002'
\set ch_3    'd2000000-0000-0000-0000-000000000003'
\set k_1     'd3000000-0000-0000-0000-000000000001'
\set k_2     'd3000000-0000-0000-0000-000000000002'
\set k_3     'd3000000-0000-0000-0000-000000000003'
\set k_4     'd3000000-0000-0000-0000-000000000004'
\set k_5     'd3000000-0000-0000-0000-000000000005'
\set k_6     'd3000000-0000-0000-0000-000000000006'
\set k_7     'd3000000-0000-0000-0000-000000000007'
\set k_8     'd3000000-0000-0000-0000-000000000008'
\set k_9     'd3000000-0000-0000-0000-000000000009'
\set anx_1   'd4000000-0000-0000-0000-000000000001'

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
CREATE FUNCTION pg_temp.abrir(p_chave text, p_autor text, p_id text, p_dados jsonb DEFAULT
  '{"versao":"abc","aparelho":"Android","tela":"360x800","conexao":"online","ultimoErro":null}'::jsonb)
RETURNS text
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM central.abrir_chamado(p_chave::uuid, p_autor::uuid, p_id::uuid, '/despesas', 'A tela travou.', p_dados);
  RETURN 'ok';
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;
CREATE FUNCTION pg_temp.responder(p_chave text, p_autor text, p_id text, p_resposta text) RETURNS text
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM central.responder_chamado(p_chave::uuid, p_autor::uuid, p_id::uuid, p_resposta);
  RETURN 'ok';
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'e15' || right(u, 4) || '@chamado.teste', now()
FROM unnest(ARRAY[:'sup', :'sup_x', :'cons', :'cons_b', :'dt', :'vaq', :'inativo']) AS u;

INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio, ativo) VALUES
  (:'sup', 'Pessoa do suporte', 'maxima', true, true),
  (:'sup_x', 'Suporte desativado no papel', 'maxima', true, true),
  (:'cons', 'Consultor', 'maxima', true, true),
  (:'cons_b', 'Outro consultor', 'maxima', true, true),
  (:'dt', 'Diretoria técnica', 'maxima', true, true),
  (:'vaq', 'Vaqueiro', 'fazenda', false, true),
  (:'inativo', 'Pessoa inativa', 'fazenda', false, false);

INSERT INTO central.regiao (id, nome) VALUES (:'reg', 'Região do chamado');

INSERT INTO central.equipe_maxima (id, usuario_id, papel, regiao_id, ativo) VALUES
  (gen_random_uuid(), :'sup', 'suporte', NULL, true),
  (gen_random_uuid(), :'sup_x', 'suporte', NULL, false),
  (gen_random_uuid(), :'cons', 'consultor', :'reg', true),
  (gen_random_uuid(), :'cons_b', 'consultor', :'reg', true),
  (gen_random_uuid(), :'dt', 'diretoria_tecnica', NULL, true);

SELECT pg_temp.confere('D-962 · o consultor abre um chamado', 'ok', pg_temp.abrir(:'k_1', :'cons', :'ch_1'));
SELECT pg_temp.confere('D-962 · a mesma chave repetida não duplica', 'ok', pg_temp.abrir(:'k_1', :'cons', :'ch_1'));
SELECT pg_temp.confere('D-962 · o vaqueiro abre um chamado', 'ok', pg_temp.abrir(:'k_2', :'vaq', :'ch_2'));
SELECT pg_temp.confere('D-962 · o chamado nasce aberto com o nome do autor', 'aberto|Consultor|1',
  (SELECT situacao || '|' || autor_nome || '|' || count(*) OVER ()::text FROM central.chamado WHERE id = :'ch_1'));
SELECT pg_temp.confere('D-962 · pessoa inativa não abre chamado', '42501', pg_temp.abrir(:'k_3', :'inativo', :'ch_3'));
SELECT pg_temp.confere('D-962 · dado técnico fora da lista (token) é recusado', '23514',
  pg_temp.abrir(:'k_4', :'cons', :'ch_3', '{"versao":"abc","token":"qualquer"}'::jsonb));
SELECT pg_temp.confere('D-962 · outro id com o mesmo chamado é recusado', '23505', pg_temp.abrir(:'k_5', :'cons_b', :'ch_1'));

INSERT INTO central.anexo (id, dono_tipo, dono_id, caminho, bytes, enviado_por) VALUES
  (:'anx_1', 'chamado', :'ch_2', 'chamado/' || :'ch_2' || '/' || :'anx_1' || '.jpg', 1024, :'vaq');
INSERT INTO storage.objects (bucket_id, name) VALUES ('anexos', 'chamado/' || :'ch_2' || '/' || :'anx_1' || '.jpg');

SET ROLE authenticated;
SELECT pg_temp.como(:'cons');
SELECT pg_temp.confere('E15 · quem reporta lê só os próprios chamados', :'ch_1',
  (SELECT string_agg(id::text, ',') FROM central.chamado));
SELECT pg_temp.como(:'vaq');
SELECT pg_temp.confere('E15 · o vaqueiro lê só o próprio chamado e a própria captura', :'ch_2' || '|1',
  (SELECT string_agg(id::text, ',') FROM central.chamado) || '|' || (SELECT count(*)::text FROM central.anexo));
SELECT pg_temp.como(:'cons_b');
SELECT pg_temp.confere('E15 · outro consultor não lê chamado nem captura alheia', '0|0|0',
  (SELECT count(*)::text FROM central.chamado) || '|' || (SELECT count(*)::text FROM central.anexo)
  || '|' || (SELECT count(*)::text FROM storage.objects WHERE bucket_id = 'anexos' AND name LIKE 'chamado/%'));
SELECT pg_temp.confere('E15 · o chamado não aparece na auditoria lida pela equipe', '0',
  (SELECT count(*)::text FROM central.auditoria WHERE tabela = 'chamado'));
SELECT pg_temp.como(:'dt');
SELECT pg_temp.confere('D-999 · a diretoria técnica sem o papel suporte não lê a fila', '0',
  (SELECT count(*)::text FROM central.chamado));
SELECT pg_temp.como(:'sup');
SELECT pg_temp.confere('D-999 · o suporte lê todos os chamados', '2', (SELECT count(*)::text FROM central.chamado));
SELECT pg_temp.confere('D-999 · o suporte lê a captura do chamado e o arquivo no bucket', '1|1',
  (SELECT count(*)::text FROM central.anexo WHERE dono_tipo = 'chamado') || '|' ||
  (SELECT count(*)::text FROM storage.objects WHERE bucket_id = 'anexos' AND name LIKE 'chamado/%'));
SELECT pg_temp.como(:'sup', 'aal1');
SELECT pg_temp.confere('D-740 · sem segundo fator o suporte não lê a fila', '0', (SELECT count(*)::text FROM central.chamado));
SELECT pg_temp.como(:'sup_x');
SELECT pg_temp.confere('D-999 · papel suporte desativado não lê a fila', '0', (SELECT count(*)::text FROM central.chamado));
SELECT pg_temp.como(:'cons');
SELECT pg_temp.confere('E15 · ninguém grava chamado direto pela API', '42501', pg_temp.tenta(format(
  'INSERT INTO central.chamado (id, autor_id, autor_nome, rota, descricao, dados_tecnicos) VALUES (%L, %L, %L, %L, %L, %L)',
  :'ch_3', :'cons', 'x', '/x', 'x', '{}')));
SELECT pg_temp.confere('E15 · ninguém muda chamado direto pela API', '42501', pg_temp.tenta(format(
  'UPDATE central.chamado SET situacao = %L WHERE id = %L', 'respondido', :'ch_1')));
SELECT pg_temp.confere('E15 · ninguém apaga chamado pela API', '42501',
  pg_temp.tenta(format('DELETE FROM central.chamado WHERE id = %L', :'ch_1')));
RESET ROLE;

SELECT pg_temp.confere('E15 · ninguém apaga chamado, nem o serviço', '23001',
  pg_temp.tenta(format('DELETE FROM central.chamado WHERE id = %L', :'ch_1')));

SELECT pg_temp.confere('D-999 · quem não é suporte não responde', '42501',
  pg_temp.responder(:'k_6', :'dt', :'ch_1', 'Vou ver.'));
SELECT pg_temp.confere('D-999 · o suporte responde o chamado', 'ok',
  pg_temp.responder(:'k_7', :'sup', :'ch_1', 'Corrigimos. Atualize o app.'));
SELECT pg_temp.confere('D-999 · o chamado fica respondido com quem e quando', 'respondido|Corrigimos. Atualize o app.|true',
  (SELECT situacao || '|' || resposta || '|' || (respondido_por = :'sup' AND respondido_em IS NOT NULL)::text
   FROM central.chamado WHERE id = :'ch_1'));
SELECT pg_temp.confere('D-999 · a resposta gera um aviso para o autor, que abre o chamado', '1|info|chamado:' || :'ch_1',
  (SELECT count(*)::text || '|' || min(gravidade) || '|' || min(assunto) FROM central.aviso_do_usuario
   WHERE usuario_id = :'cons' AND origem = 'resposta_do_suporte' AND origem_id = :'ch_1'));
SELECT pg_temp.confere('D-999 · ninguém mais é avisado da resposta', '0',
  (SELECT count(*)::text FROM central.aviso_do_usuario
   WHERE usuario_id <> :'cons' AND origem = 'resposta_do_suporte' AND origem_id = :'ch_1'));
SELECT pg_temp.confere('D-999 · a mesma chave repetida não responde de novo', 'ok',
  pg_temp.responder(:'k_7', :'sup', :'ch_1', 'Corrigimos. Atualize o app.'));
SELECT pg_temp.confere('D-999 · chamado já respondido não aceita outra resposta', '23514',
  pg_temp.responder(:'k_8', :'sup', :'ch_1', 'Outra resposta.'));
SELECT pg_temp.confere('D-999 · chamado que não existe', '23503',
  pg_temp.responder(:'k_9', :'sup', :'ch_3', 'Resposta.'));

SET ROLE authenticated;
SELECT pg_temp.como(:'cons');
SELECT pg_temp.confere('D-999 · o autor lê a resposta e o aviso', 'respondido|1',
  (SELECT situacao FROM central.chamado WHERE id = :'ch_1') || '|' ||
  (SELECT count(*)::text FROM central.aviso_do_usuario WHERE origem = 'resposta_do_suporte'));
RESET ROLE;

\ir replica_local/fim.sql
