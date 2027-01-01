BEGIN;

\set adm    'e1300000-0000-0000-0000-0000000000a1'
\set dono   'e1300000-0000-0000-0000-0000000000a2'
\set cons   'e1300000-0000-0000-0000-0000000000c1'
\set gest   'e1300000-0000-0000-0000-0000000000c2'
\set gest_o 'e1300000-0000-0000-0000-0000000000c3'
\set dire   'e1300000-0000-0000-0000-0000000000c4'
\set reg    'e1310000-0000-0000-0000-000000000001'
\set reg_o  'e1310000-0000-0000-0000-000000000002'
\set cli_a  'e1320000-0000-0000-0000-0000000000a1'
\set faz_a  'e1330000-0000-0000-0000-0000000000a1'
\set doc    'e1340000-0000-0000-0000-000000000001'
\set ver2   'e1340000-0000-0000-0000-000000000002'
\set ver3   'e1340000-0000-0000-0000-000000000003'
\set ver4   'e1340000-0000-0000-0000-000000000004'
\set apr2   'e1350000-0000-0000-0000-000000000002'
\set apr3   'e1350000-0000-0000-0000-000000000003'
\set apr4   'e1350000-0000-0000-0000-000000000004'
\set apr5   'e1350000-0000-0000-0000-000000000005'
\set ver5   'e1340000-0000-0000-0000-000000000005'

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
CREATE FUNCTION pg_temp.pedidos_que_le() RETURNS text LANGUAGE sql AS $$
  SELECT count(*)::text FROM central.pedido_de_aprovacao
  WHERE fazenda_id = 'e1330000-0000-0000-0000-0000000000a1' AND tipo = 'entrega'
$$;
CREATE FUNCTION pg_temp.pedido_da(p_aprovacao text) RETURNS text LANGUAGE sql AS $$
  SELECT concat_ws('|', p.situacao, p.versao, coalesce(p.motivo, '-'), coalesce(p.decidido_por::text, '-'))
  FROM central.pedido_de_aprovacao p WHERE p.aprovacao_do_documento_id = p_aprovacao::uuid
$$;
CREATE FUNCTION pg_temp.aprovacao(p_id text) RETURNS text LANGUAGE sql AS $$
  SELECT concat_ws('|', a.situacao, coalesce(a.comentario_decisao, '-'), coalesce(a.decidido_por::text, '-'))
  FROM central.aprovacao_do_documento a WHERE a.id = p_id::uuid
$$;
CREATE FUNCTION pg_temp.requer_aprovacao() RETURNS text LANGUAGE sql AS $$
  SELECT requer_aprovacao::text FROM central.documento WHERE id = 'e1340000-0000-0000-0000-000000000001'
$$;
CREATE FUNCTION pg_temp.solicitar(p_aprovacao text, p_versao text, p_comentario text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO central.aprovacao_do_documento (id, fazenda_id, documento_versao_id, solicitante_id, situacao, comentario_solicitante)
  VALUES (p_aprovacao::uuid, 'e1330000-0000-0000-0000-0000000000a1', p_versao::uuid,
    'e1300000-0000-0000-0000-0000000000c1', 'pendente', p_comentario);
$$;
CREATE FUNCTION pg_temp.decidir(p_aprovacao text, p_autor text, p_situacao text, p_motivo text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.tenta(format('SELECT central.guardar_pedido_de_aprovacao(%L, %L, 1, %L, %L)',
    gen_random_uuid(), p_autor, '{}',
    jsonb_build_object('id', p.id, 'versao', 2, 'situacao', p_situacao, 'motivo', p_motivo,
      'decidido_por', p_autor, 'decidido_em', '2026-12-10T12:00:00Z')::text))
  FROM central.pedido_de_aprovacao p WHERE p.aprovacao_do_documento_id = p_aprovacao::uuid
$$;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'e' || right(u, 4) || '@entrega.teste', now()
FROM unnest(ARRAY[:'adm', :'dono', :'cons', :'gest', :'gest_o', :'dire']) AS u;
INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'adm', 'Admin', 'fazenda', false), (:'dono', 'Dono', 'fazenda', false),
  (:'cons', 'Consultora', 'maxima', true), (:'gest', 'Gestor', 'maxima', true),
  (:'gest_o', 'Gestor de outra região', 'maxima', true), (:'dire', 'Diretoria', 'maxima', true);
INSERT INTO central.regiao (id, nome) VALUES (:'reg', 'Região da entrega'), (:'reg_o', 'Outra região da entrega');
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES (:'cli_a', 'Cliente E', '48370521000191', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, uf, fuso, regiao_id) VALUES
  (:'faz_a', :'cli_a', 'Fazenda E', 'MT', 'America/Cuiaba', :'reg');
INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil) VALUES
  (gen_random_uuid(), :'adm', :'faz_a', 'admin');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem) VALUES
  (gen_random_uuid(), :'adm', :'faz_a', 'usuario_fazenda', 'usuario_fazenda'),
  (gen_random_uuid(), :'dono', :'faz_a', 'dono_cliente', 'cliente_socio');
INSERT INTO central.equipe_maxima (id, usuario_id, papel, regiao_id) VALUES
  (gen_random_uuid(), :'cons', 'consultor', :'reg'), (gen_random_uuid(), :'gest', 'gestor', :'reg'),
  (gen_random_uuid(), :'gest_o', 'gestor', :'reg_o'), (gen_random_uuid(), :'dire', 'diretoria', NULL);
INSERT INTO central.atribuicao_cliente (id, cliente_id, consultor_id, tipo, inicio) VALUES
  (gen_random_uuid(), :'cli_a', :'cons', 'responsavel', '2026-01-01');

INSERT INTO central.documento (id, fazenda_id, tipo, ano, requer_aprovacao) VALUES (:'doc', :'faz_a', 'pan', 2027, true);
INSERT INTO central.documento_versao (id, fazenda_id, documento_id, numero, estado, vigente_desde, publicado_por, publicado_em)
VALUES
  (:'ver2', :'faz_a', :'doc', 2, 'publicada', '2026-12-01', :'cons', '2026-12-01T12:00:00Z'),
  (:'ver3', :'faz_a', :'doc', 3, 'publicada', '2026-12-02', :'cons', '2026-12-02T12:00:00Z'),
  (:'ver4', :'faz_a', :'doc', 4, 'publicada', '2026-12-03', :'cons', '2026-12-03T12:00:00Z'),
  (:'ver5', :'faz_a', :'doc', 5, 'rascunho', NULL, NULL, NULL);

SELECT pg_temp.solicitar(:'apr2', :'ver2', 'Ajuste da seca');
SELECT pg_temp.confere('D-171 · pedir aprovação do documento abre o pedido de entrega na fila da T-303',
  'entrega|PAN 2027 v2 · Fazenda E|Ajuste da seca|pendente|1|' || :'cons',
  (SELECT concat_ws('|', tipo, titulo, detalhe, situacao, versao, solicitante_id)
   FROM central.pedido_de_aprovacao WHERE aprovacao_do_documento_id = :'apr2'));
SELECT pg_temp.confere('ENG-090 · a mesma aprovação não abre um segundo pedido', '23505', pg_temp.tenta(format(
  'INSERT INTO central.pedido_de_aprovacao (id, fazenda_id, versao, tipo, titulo, detalhe, solicitante_id, solicitado_em, situacao, aprovacao_do_documento_id)
   VALUES (gen_random_uuid(), %L, 1, %L, %L, %L, %L, now(), %L, %L)',
  :'faz_a', 'entrega', 'Repetido', '', :'cons', 'pendente', :'apr2')));
SELECT pg_temp.confere('só pedido de entrega se liga a uma aprovação de documento', '23514', pg_temp.tenta(format(
  'UPDATE central.pedido_de_aprovacao SET tipo = %L WHERE aprovacao_do_documento_id = %L', 'abate', :'apr2')));

SET ROLE authenticated;
SELECT pg_temp.como(:'gest');
SELECT pg_temp.confere('D-338 · o gestor da região da fazenda lê o pedido de entrega', '1', pg_temp.pedidos_que_le());
SELECT pg_temp.como(:'dire');
SELECT pg_temp.confere('D-338 · a diretoria lê o pedido de entrega', '1', pg_temp.pedidos_que_le());
SELECT pg_temp.como(:'gest_o');
SELECT pg_temp.confere('D-338 · o gestor de outra região não lê', '0', pg_temp.pedidos_que_le());
SELECT pg_temp.como(:'cons');
SELECT pg_temp.confere('o consultor que pediu acompanha o pedido', '1', pg_temp.pedidos_que_le());
SELECT pg_temp.como(:'dono');
SELECT pg_temp.confere('D-171 · o dono do cliente não vê o pedido interno de entrega', '0', pg_temp.pedidos_que_le());
SELECT pg_temp.como(:'adm');
SELECT pg_temp.confere('o admin da fazenda não vê o pedido interno de entrega', '0', pg_temp.pedidos_que_le());
SELECT pg_temp.como(:'gest', 'aal1');
SELECT pg_temp.confere('D-740 · sem segundo fator o gestor não lê o pedido', '0', pg_temp.pedidos_que_le());
RESET ROLE;

SELECT pg_temp.confere('D-338 · o gestor de outra região não decide a entrega', '23514',
  pg_temp.decidir(:'apr2', :'gest_o', 'aprovado', NULL));
SELECT pg_temp.confere('a recusa não mexe no pedido nem na aprovação', 'pendente|1|-|-/pendente|-|-',
  pg_temp.pedido_da(:'apr2') || '/' || pg_temp.aprovacao(:'apr2'));

SELECT pg_temp.confere('D-171 · o gestor aprova o pedido na T-303', 'ok', pg_temp.decidir(:'apr2', :'gest', 'aprovado', NULL));
SELECT pg_temp.confere('D-171 · aprovar o pedido aprova o documento', 'aprovada|-|' || :'gest', pg_temp.aprovacao(:'apr2'));
SELECT pg_temp.confere('D-724 · aprovado, o documento deixa de exigir aprovação para publicar', 'false', pg_temp.requer_aprovacao());
SELECT pg_temp.confere('o pedido fica aprovado uma vez só, sem laço entre as duas tabelas', 'aprovado|2|-|' || :'gest',
  pg_temp.pedido_da(:'apr2'));

UPDATE central.documento SET requer_aprovacao = true WHERE id = :'doc';
SELECT pg_temp.solicitar(:'apr3', :'ver3', NULL);
SELECT pg_temp.confere('sem comentário do consultor o detalhe fica vazio', 'PAN 2027 v3 · Fazenda E|',
  (SELECT titulo || '|' || detalhe FROM central.pedido_de_aprovacao WHERE aprovacao_do_documento_id = :'apr3'));
SELECT pg_temp.confere('devolver exige motivo', '23514', pg_temp.decidir(:'apr3', :'dire', 'rejeitado', NULL));
SELECT pg_temp.confere('D-171 · a diretoria devolve com motivo', 'ok', pg_temp.decidir(:'apr3', :'dire', 'rejeitado', 'Rever a seca'));
SELECT pg_temp.confere('D-171 · devolver o pedido devolve o documento com o mesmo comentário', 'devolvida|Rever a seca|' || :'dire',
  pg_temp.aprovacao(:'apr3'));
SELECT pg_temp.confere('devolvido, o documento continua exigindo aprovação', 'true', pg_temp.requer_aprovacao());
SELECT pg_temp.confere('decidir de novo um pedido já decidido é recusado', '40001',
  pg_temp.decidir(:'apr3', :'gest', 'aprovado', NULL));

SELECT pg_temp.solicitar(:'apr4', :'ver4', 'Última revisão');
UPDATE central.aprovacao_do_documento
SET situacao = 'aprovada', decidido_por = :'adm', decidido_em = '2026-12-10T13:00:00Z'
WHERE id = :'apr4';
SELECT pg_temp.confere('D-171 · a aprovação do documento pelo admin da fazenda não fecha o pedido de entrega da T-303',
  'pendente|1|-|-', pg_temp.pedido_da(:'apr4'));
SELECT pg_temp.confere('fechar o pedido pelo documento não reabre nem muda a aprovação', 'aprovada|-|' || :'adm',
  pg_temp.aprovacao(:'apr4'));

SELECT pg_temp.solicitar(:'apr5', :'ver5', NULL);
UPDATE central.aprovacao_do_documento
SET situacao = 'aprovada', decidido_por = :'gest', decidido_em = '2026-12-10T14:00:00Z'
WHERE id = :'apr5';
SELECT pg_temp.confere('D-1031 · a aprovação do documento pelo gestor da região fecha o pedido de entrega da T-303',
  'aprovado|2|-|' || :'gest', pg_temp.pedido_da(:'apr5'));

SELECT pg_temp.confere('D-216 · a decisão pela T-303 deixa auditoria com o autor nas duas tabelas', '2',
  (SELECT count(DISTINCT tabela)::text FROM central.auditoria
   WHERE autor_id = :'gest' AND operacao = 'update' AND tabela IN ('pedido_de_aprovacao', 'aprovacao_do_documento')));

\ir replica_local/fim.sql
