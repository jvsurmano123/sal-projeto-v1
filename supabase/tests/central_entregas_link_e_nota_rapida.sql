BEGIN;

\set cons    'e2000000-0000-0000-0000-0000000000c1'
\set dono    'e2000000-0000-0000-0000-0000000000d1'
\set ger     'e2000000-0000-0000-0000-0000000000a2'
\set vaq     'e2000000-0000-0000-0000-0000000000a3'
\set gest    'e2000000-0000-0000-0000-0000000000c2'
\set dire    'e2000000-0000-0000-0000-0000000000c3'
\set sem     'e2000000-0000-0000-0000-0000000000f1'
\set lei     'e2000000-0000-0000-0000-0000000000a4'
\set sec     'e2000000-0000-0000-0000-0000000000c4'
\set reg     'e2100000-0000-0000-0000-000000000001'
\set cli     'e2200000-0000-0000-0000-000000000001'
\set faz     'e2300000-0000-0000-0000-000000000001'
\set vis     'e2400000-0000-0000-0000-000000000001'
\set vis_ag  'e2400000-0000-0000-0000-000000000002'
\set doc     'e2500000-0000-0000-0000-000000000001'
\set ver_1   'e2600000-0000-0000-0000-000000000001'
\set ver_2   'e2600000-0000-0000-0000-000000000002'
\set ver_x   'e2600000-0000-0000-0000-000000000009'
\set ent_1   'e2700000-0000-0000-0000-000000000001'
\set ent_2   'e2700000-0000-0000-0000-000000000002'
\set ent_3   'e2700000-0000-0000-0000-000000000003'
\set ent_x   'e2700000-0000-0000-0000-000000000009'
\set nota_1  'e2800000-0000-0000-0000-000000000001'
\set nota_2  'e2800000-0000-0000-0000-000000000002'
\set nota_3  'e2800000-0000-0000-0000-000000000003'
\set nota_4  'e2800000-0000-0000-0000-000000000004'
\set nota_5  'e2800000-0000-0000-0000-000000000005'
\set sha_1   'a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1'
\set sha_2   'b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE TEMP TABLE link_gerado (quem text, dados jsonb) ON COMMIT DROP;
GRANT ALL ON link_gerado TO authenticated, service_role;

CREATE TEMP TABLE entrega_feita (dados jsonb) ON COMMIT DROP;
GRANT ALL ON entrega_feita TO service_role;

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

CREATE FUNCTION pg_temp.entregar(
  p_entrega text, p_visita text, p_versao text, p_numero int, p_sha text, p_comentario text
) RETURNS jsonb LANGUAGE sql AS $$
  SELECT central.entregar_relatorio_da_visita(
    p_entrega::uuid, p_visita::uuid, 'e2500000-0000-0000-0000-000000000001'::uuid, p_versao::uuid, p_numero,
    'e2300000-0000-0000-0000-000000000001/' || p_entrega || '.pdf', p_sha, 2048,
    'e2000000-0000-0000-0000-0000000000c1'::uuid, now() - interval '1 day', p_comentario
  );
$$;

CREATE FUNCTION pg_temp.o_que_le() RETURNS text LANGUAGE sql AS $$
  SELECT concat_ws('|',
    (SELECT count(*) FROM central.nota_rapida),
    (SELECT count(*) FROM central.resposta_de_satisfacao))
$$;

GRANT EXECUTE ON FUNCTION pg_temp.confere(text, text, text), pg_temp.tenta(text), pg_temp.como(text, text),
  pg_temp.entregar(text, text, text, int, text, text), pg_temp.o_que_le() TO authenticated, service_role;

CREATE FUNCTION pg_temp.tenta_o_link(p_link text) RETURNS text LANGUAGE sql AS $$
  SELECT concat_ws('|',
    pg_temp.tenta(format('SELECT central.gerar_link_da_entrega(%L)', 'e2700000-0000-0000-0000-000000000001')),
    pg_temp.tenta(format('SELECT central.renovar_link_da_entrega(%L)', p_link)),
    pg_temp.tenta(format('SELECT central.revogar_link_da_entrega(%L)', p_link)))
$$;

GRANT EXECUTE ON FUNCTION pg_temp.tenta_o_link(text) TO authenticated;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'e2' || right(u, 4) || '@entregas.teste', now()
FROM unnest(ARRAY[:'cons', :'dono', :'ger', :'vaq', :'gest', :'dire', :'sem', :'lei', :'sec']) AS u;

INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'cons', 'Consultora Responsável', 'maxima', true),
  (:'dono', 'Dono do Cliente', 'fazenda', false),
  (:'ger', 'Marcos Gerente', 'fazenda', false),
  (:'vaq', 'Valdir Vaqueiro', 'fazenda', false),
  (:'gest', 'Gestor da Região', 'maxima', true),
  (:'dire', 'Diretoria', 'maxima', true),
  (:'sem', 'Pessoa sem vínculo', 'fazenda', false),
  (:'lei', 'Contador Só Leitura', 'fazenda', false),
  (:'sec', 'Consultor Secundário', 'maxima', true);

INSERT INTO central.regiao (id, nome) VALUES (:'reg', 'Região das entregas');
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli', 'Agropecuária Boa Vista Ltda', '11222333000181', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso, regiao_id) VALUES
  (:'faz', :'cli', 'Fazenda Boa Vista', 'Cáceres', 'MT', 'America/Cuiaba', :'reg');

INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil) VALUES
  (gen_random_uuid(), :'ger', :'faz', 'gerente'),
  (gen_random_uuid(), :'vaq', :'faz', 'vaqueiro'),
  (gen_random_uuid(), :'lei', :'faz', 'leitura');

INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
SELECT gen_random_uuid(), u.id::uuid, :'faz'::uuid, u.papel, u.origem
FROM (VALUES (:'ger', 'usuario_fazenda', 'usuario_fazenda'), (:'vaq', 'usuario_fazenda', 'usuario_fazenda'),
             (:'dono', 'dono_cliente', 'cliente_socio'), (:'cons', 'consultor_responsavel', 'equipe_maxima'),
             (:'gest', 'gestor_regiao', 'equipe_maxima'), (:'dire', 'diretoria', 'equipe_maxima'),
             (:'lei', 'usuario_fazenda', 'usuario_fazenda'), (:'sec', 'consultor_secundario', 'equipe_maxima')) AS u(id, papel, origem);

INSERT INTO central.visita (id, fazenda_id, versao, consultor_id, dia, hora, objetivo, situacao, roteiro, relatorio,
  km_inicial, km_final, checkin_em, checkout_em)
VALUES
  (:'vis', :'faz', 3, :'cons', (now() - interval '2 days')::date, '07:30', 'Visita mensal', 'concluida', '[]',
    'Cocho da Mata 2 com sobra.', 1200, 1260, now() - interval '2 days 6 hours', now() - interval '2 days'),
  (:'vis_ag', :'faz', 1, :'cons', (now() + interval '5 days')::date, '08:00', 'Visita agendada', 'agendada', '[]', '',
    NULL, NULL, NULL, NULL);

SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'cons');
SELECT pg_temp.confere('D-825 · usuário logado não entrega o relatório direto pela função', '42501',
  pg_temp.tenta(format('SELECT pg_temp.entregar(%L, %L, %L, 1, %L, NULL)', :'ent_1', :'vis', :'ver_1', :'sha_1')));
RESET ROLE;

SET LOCAL ROLE service_role;
SELECT pg_temp.confere('D-317 · relatório de visita sem check-out é recusado', '23514',
  pg_temp.tenta(format('SELECT pg_temp.entregar(%L, %L, %L, 1, %L, NULL)', :'ent_x', :'vis_ag', :'ver_x', :'sha_1')));
SELECT pg_temp.confere('T-105 · a Edge Function entrega o relatório da visita concluída', 'ok',
  pg_temp.tenta(format('SELECT pg_temp.entregar(%L, %L, %L, 1, %L, %L)', :'ent_1', :'vis', :'ver_1', :'sha_1',
    'Conferir o cocho.')));
SELECT pg_temp.confere('T-105 · o relatório vira documento relatorio_visita da visita, com a versão 1 publicada',
  'relatorio_visita|publicado|' || :'ver_1' || '|1|publicada|Visita mensal',
  (SELECT d.tipo || '|' || d.estado || '|' || d.versao_publicada_id || '|' || v.numero || '|' || v.estado || '|'
     || v.resumo_impacto
   FROM central.documento d JOIN central.documento_versao v ON v.id = d.versao_publicada_id
   WHERE d.visita_id = :'vis'));
SELECT pg_temp.confere('ENG-090 · repetir a mesma chave devolve a mesma entrega, sem outra linha', :'ent_1' || '|1',
  (pg_temp.entregar(:'ent_1', :'vis', :'ver_2', 2, :'sha_2', 'Outro.') ->> 'id')
  || '|' || (SELECT count(*)::text FROM central.entrega WHERE fazenda_id = :'faz'));
SELECT pg_temp.confere('D-173 · o mesmo arquivo com o mesmo comentário devolve a última entrega', :'ent_1' || '|1',
  (pg_temp.entregar(:'ent_2', :'vis', :'ver_2', 2, :'sha_1', 'Conferir o cocho.') ->> 'id')
  || '|' || (SELECT count(*)::text FROM central.entrega WHERE fazenda_id = :'faz'));
SELECT pg_temp.confere('D-724 · a versão pedida fora da sequência é recusada', '40001',
  pg_temp.tenta(format('SELECT pg_temp.entregar(%L, %L, %L, 5, %L, NULL)', :'ent_2', :'vis', :'ver_2', :'sha_2')));
INSERT INTO entrega_feita SELECT pg_temp.entregar(:'ent_2', :'vis', :'ver_2', 2, :'sha_2', NULL);
SELECT pg_temp.confere('T-105 · conteúdo novo vira a versão 2 do mesmo documento', '2|' || :'doc' || '|2',
  (SELECT dados ->> 'numero' FROM entrega_feita)
  || '|' || (SELECT documento_id::text FROM central.documento_versao WHERE id = :'ver_2')
  || '|' || (SELECT count(*)::text FROM central.entrega WHERE fazenda_id = :'faz'));
SELECT pg_temp.confere('T-105 · a última entrega do relatório é a da versão 2', :'ent_2',
  central.ultima_entrega_do_relatorio(:'vis') ->> 'id');
RESET ROLE;

SELECT pg_temp.confere('D-216 · a entrega do relatório deixa auditoria com o autor e a via api', :'cons' || '|api',
  (SELECT autor_id || '|' || via FROM central.auditoria WHERE tabela = 'entrega' AND registro_id = :'ent_1'));

SET LOCAL ROLE authenticated;

SELECT pg_temp.como(:'cons', 'aal1');
SELECT pg_temp.confere('D-740 · consultor sem o segundo fator não gera link', '42501',
  pg_temp.tenta(format('SELECT central.gerar_link_da_entrega(%L)', :'ent_1')));

SELECT pg_temp.como(:'cons');
INSERT INTO link_gerado SELECT 'consultor', central.gerar_link_da_entrega(:'ent_1');
SELECT pg_temp.confere('D-949 · o consultor gera o link e recebe o token uma vez', 'true|true',
  (SELECT ((dados ->> 'token') ~ '^[0-9a-f]{64}$')::text || '|' || ((dados ->> 'linkId') IS NOT NULL)::text
   FROM link_gerado WHERE quem = 'consultor'));
SELECT pg_temp.confere('D-949 · o link vale 30 dias a partir de agora', 'true',
  (SELECT ((dados ->> 'venceEm')::timestamptz = now() + interval '30 days')::text FROM link_gerado WHERE quem = 'consultor'));
SELECT pg_temp.confere('D-949 · o app não lê o hash do token', '42501',
  pg_temp.tenta('SELECT token_hash FROM central.link_da_entrega'));
SELECT pg_temp.confere('D-949 · o app lê o link sem o hash', '1',
  (SELECT count(id)::text FROM central.link_da_entrega WHERE entrega_id = :'ent_1'));
SELECT pg_temp.confere('D-949 · o app não busca link pelo hash nem registra abertura', '42501|42501',
  pg_temp.tenta(format('SELECT central.link_pelo_hash(%L)', :'sha_1')) || '|' ||
  pg_temp.tenta('SELECT central.registrar_abertura_do_link(gen_random_uuid())'));
RESET ROLE;

SELECT pg_temp.confere('D-949 · o banco guarda só o hash do token, nem na linha nem na auditoria', '1|0|0',
  (SELECT count(*)::text FROM central.link_da_entrega l, link_gerado g
   WHERE g.quem = 'consultor' AND l.token_hash = encode(sha256(convert_to(g.dados ->> 'token', 'UTF8')), 'hex'))
  || '|' || (SELECT count(*)::text FROM central.link_da_entrega l, link_gerado g
   WHERE g.quem = 'consultor' AND to_jsonb(l)::text LIKE '%' || (g.dados ->> 'token') || '%')
  || '|' || (SELECT count(*)::text FROM central.auditoria a, link_gerado g
   WHERE g.quem = 'consultor' AND coalesce(a.depois::text, '') || coalesce(a.antes::text, '') LIKE '%' || (g.dados ->> 'token') || '%'));

UPDATE central.link_da_entrega SET criado_em = now() - interval '20 days', vence_em = now() + interval '10 days'
WHERE id = (SELECT (dados ->> 'linkId')::uuid FROM link_gerado WHERE quem = 'consultor');

SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'cons');
SELECT pg_temp.confere('D-949 · renovar conta 30 dias a partir da renovação', 'true',
  (((central.renovar_link_da_entrega((SELECT (dados ->> 'linkId')::uuid FROM link_gerado WHERE quem = 'consultor'))
    ->> 'venceEm')::timestamptz = now() + interval '30 days'))::text);
SELECT pg_temp.confere('D-949 · a renovação grava o vencimento novo no link', 'true',
  (SELECT (vence_em = now() + interval '30 days')::text FROM central.link_da_entrega
   WHERE id = (SELECT (dados ->> 'linkId')::uuid FROM link_gerado WHERE quem = 'consultor')));
RESET ROLE;

SET LOCAL ROLE service_role;
SELECT pg_temp.confere('D-949 · a função pública acha o link pelo hash do token', :'faz' || '/' || :'ent_1' || '.pdf',
  (SELECT central.link_pelo_hash(encode(sha256(convert_to(dados ->> 'token', 'UTF8')), 'hex')) ->> 'caminho'
   FROM link_gerado WHERE quem = 'consultor'));
SELECT pg_temp.confere('D-949 · hash desconhecido não acha link', 'true',
  (central.link_pelo_hash(:'sha_2') IS NULL)::text);
SELECT central.registrar_abertura_do_link((SELECT (dados ->> 'linkId')::uuid FROM link_gerado WHERE quem = 'consultor'));
SELECT central.registrar_abertura_do_link((SELECT (dados ->> 'linkId')::uuid FROM link_gerado WHERE quem = 'consultor'));
SELECT pg_temp.confere('D-949 · cada abertura fica registrada: duas aberturas, duas linhas', '2',
  (SELECT count(*)::text FROM central.abertura_da_entrega WHERE entrega_id = :'ent_1'));
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'dono');
INSERT INTO link_gerado SELECT 'dono', central.gerar_link_da_entrega(:'ent_1');
SELECT pg_temp.confere('D-949 · o dono gera o link e o link anterior é revogado', '2|1',
  (SELECT count(id)::text FROM central.link_da_entrega WHERE entrega_id = :'ent_1') || '|' ||
  (SELECT count(id)::text FROM central.link_da_entrega WHERE entrega_id = :'ent_1' AND revogado_em IS NULL));
SELECT pg_temp.confere('D-949 · o dono vê as aberturas da entrega', '2',
  (SELECT count(*)::text FROM central.abertura_da_entrega WHERE entrega_id = :'ent_1'));
SELECT pg_temp.confere('D-949 · o dono revoga o link', 'ok',
  pg_temp.tenta(format('SELECT central.revogar_link_da_entrega(%L)',
    (SELECT dados ->> 'linkId' FROM link_gerado WHERE quem = 'dono'))));
SELECT pg_temp.confere('D-949 · link revogado não renova', '23514',
  pg_temp.tenta(format('SELECT central.renovar_link_da_entrega(%L)',
    (SELECT dados ->> 'linkId' FROM link_gerado WHERE quem = 'dono'))));

SELECT pg_temp.como(:'vaq');
SELECT pg_temp.confere('D-058 · quem não vê entregas não gera, não renova e não lê o link', '42501|42501|0|0',
  pg_temp.tenta(format('SELECT central.gerar_link_da_entrega(%L)', :'ent_1')) || '|' ||
  pg_temp.tenta(format('SELECT central.renovar_link_da_entrega(%L)',
    (SELECT dados ->> 'linkId' FROM link_gerado WHERE quem = 'dono'))) || '|' ||
  (SELECT count(id)::text FROM central.link_da_entrega) || '|' ||
  (SELECT count(*)::text FROM central.abertura_da_entrega));

SELECT pg_temp.como(:'lei');
SELECT pg_temp.confere('D-949 · D-1009 · o perfil leitura vê a entrega mas não gera, não renova e não revoga o link',
  '42501|42501|42501', pg_temp.tenta_o_link((SELECT dados ->> 'linkId' FROM link_gerado WHERE quem = 'consultor')));

SELECT pg_temp.como(:'gest');
SELECT pg_temp.confere('D-949 · o gestor da região não gera, não renova e não revoga o link',
  '42501|42501|42501', pg_temp.tenta_o_link((SELECT dados ->> 'linkId' FROM link_gerado WHERE quem = 'consultor')));

SELECT pg_temp.como(:'sec');
SELECT pg_temp.confere('D-949 · o consultor secundário não gera, não renova e não revoga o link',
  '42501|42501|42501', pg_temp.tenta_o_link((SELECT dados ->> 'linkId' FROM link_gerado WHERE quem = 'consultor')));

SELECT pg_temp.como(:'sem');
SELECT pg_temp.confere('D-058 · sem vínculo com a fazenda não gera link', '42501',
  pg_temp.tenta(format('SELECT central.gerar_link_da_entrega(%L)', :'ent_1')));
RESET ROLE;

SET LOCAL ROLE anon;
SELECT pg_temp.confere('D-949 · anônimo não gera link nem lê o link', '42501|42501',
  pg_temp.tenta(format('SELECT central.gerar_link_da_entrega(%L)', :'ent_1')) || '|' ||
  pg_temp.tenta('SELECT count(id) FROM central.link_da_entrega'));
RESET ROLE;

INSERT INTO central.resposta_de_satisfacao (id, fazenda_id, cliente_id, versao, nota, comentario, respondente_id,
  respondido_em, trimestre)
VALUES (gen_random_uuid(), :'faz', :'cli', 1, 9, 'Bom acompanhamento.', :'dono', now(), '2026-T4');

SET LOCAL ROLE authenticated;

SELECT pg_temp.como(:'ger');
SELECT pg_temp.confere('D-964 · o gerente vê a visita e as entregas recentes para avaliar', '3|visita',
  jsonb_array_length(central.eventos_para_avaliar(:'faz'))::text || '|' ||
  (SELECT string_agg(DISTINCT e ->> 'tipo', ',') FROM jsonb_array_elements(central.eventos_para_avaliar(:'faz')) e
   WHERE e ->> 'eventoId' = :'vis'));

SELECT pg_temp.como(:'dono');
SELECT pg_temp.confere('D-964 · nota fora de 1 a 5 é recusada', '23514|23514',
  pg_temp.tenta(format('SELECT central.responder_nota_rapida(%L, %L, %L, %L, 6)', :'nota_1', :'faz', 'entrega', :'ent_1'))
  || '|' ||
  pg_temp.tenta(format('SELECT central.responder_nota_rapida(%L, %L, %L, %L, 0)', :'nota_1', :'faz', 'entrega', :'ent_1')));
SELECT pg_temp.confere('D-964 · o dono dá a nota da entrega e dispensa a visita', 'ok|ok',
  pg_temp.tenta(format('SELECT central.responder_nota_rapida(%L, %L, %L, %L, 5)', :'nota_1', :'faz', 'entrega', :'ent_1'))
  || '|' ||
  pg_temp.tenta(format('SELECT central.responder_nota_rapida(%L, %L, %L, %L)', :'nota_2', :'faz', 'visita', :'vis')));
SELECT pg_temp.confere('D-964 · responder de novo o mesmo evento não muda nada', 'ok|2|5',
  pg_temp.tenta(format('SELECT central.responder_nota_rapida(%L, %L, %L, %L, 1)', :'nota_3', :'faz', 'entrega', :'ent_1'))
  || '|' || (SELECT count(*)::text FROM central.nota_rapida)
  || '|' || (SELECT nota::text FROM central.nota_rapida WHERE id = :'nota_1'));
SELECT pg_temp.confere('D-964 · o que foi avaliado ou dispensado some da lista do dono', '1',
  jsonb_array_length(central.eventos_para_avaliar(:'faz'))::text);
SELECT pg_temp.confere('D-964 · evento de outra fazenda ou visita não concluída é recusado', 'P0002|P0002',
  pg_temp.tenta(format('SELECT central.responder_nota_rapida(%L, %L, %L, %L, 4)', :'nota_4', :'faz', 'visita', :'vis_ag'))
  || '|' ||
  pg_temp.tenta(format('SELECT central.responder_nota_rapida(%L, %L, %L, %L, 4)', :'nota_4', :'faz', 'entrega',
    gen_random_uuid())));

SELECT pg_temp.como(:'ger');
SELECT pg_temp.confere('D-964 · o gerente avalia a mesma entrega por conta própria', 'ok',
  pg_temp.tenta(format('SELECT central.responder_nota_rapida(%L, %L, %L, %L, 4)', :'nota_5', :'faz', 'entrega', :'ent_1')));

SELECT pg_temp.como(:'cons');
SELECT pg_temp.confere('D-964 · o consultor não responde nota rápida nem recebe eventos para avaliar', '42501|[]',
  pg_temp.tenta(format('SELECT central.responder_nota_rapida(%L, %L, %L, %L, 5)', gen_random_uuid(), :'faz', 'entrega',
    :'ent_1')) || '|' || central.eventos_para_avaliar(:'faz')::text);

SELECT pg_temp.como(:'vaq');
SELECT pg_temp.confere('D-964 · o vaqueiro não responde nota rápida', '42501',
  pg_temp.tenta(format('SELECT central.responder_nota_rapida(%L, %L, %L, %L, 5)', gen_random_uuid(), :'faz', 'entrega',
    :'ent_1')));

SELECT pg_temp.como(:'gest');
SELECT pg_temp.confere('D-642 · o gestor da região lê as notas rápidas e o NPS de todos', '3|1', pg_temp.o_que_le());
SELECT pg_temp.como(:'dire');
SELECT pg_temp.confere('D-642 · a diretoria lê as notas rápidas e o NPS de todos', '3|1', pg_temp.o_que_le());
SELECT pg_temp.como(:'cons');
SELECT pg_temp.confere('D-642 · o consultor não lê as respostas de satisfação', '0|0', pg_temp.o_que_le());
SELECT pg_temp.como(:'ger');
SELECT pg_temp.confere('D-642 · o gerente lê só a própria nota, e não o NPS do dono', '1|0', pg_temp.o_que_le());
SELECT pg_temp.como(:'vaq');
SELECT pg_temp.confere('D-642 · o vaqueiro não lê as respostas de satisfação', '0|0', pg_temp.o_que_le());
SELECT pg_temp.como(:'dono');
SELECT pg_temp.confere('D-642 · o dono lê só as próprias respostas', '2|1', pg_temp.o_que_le());
SELECT pg_temp.como(:'gest', 'aal1');
SELECT pg_temp.confere('D-740 · o gestor sem o segundo fator não lê as respostas', '0|0', pg_temp.o_que_le());

RESET ROLE;

SELECT pg_temp.confere('D-216 · a nota rápida deixa auditoria com o autor', :'dono' || '|app',
  (SELECT autor_id || '|' || via FROM central.auditoria WHERE tabela = 'nota_rapida' AND registro_id = :'nota_1'));

\ir replica_local/fim.sql
