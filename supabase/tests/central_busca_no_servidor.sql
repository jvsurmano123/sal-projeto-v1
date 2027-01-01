BEGIN;

\set cons    'eb000000-0000-0000-0000-0000000000c1'
\set cons_b  'eb000000-0000-0000-0000-0000000000c2'
\set ger_b   'eb000000-0000-0000-0000-0000000000b1'
\set dono_b  'eb000000-0000-0000-0000-0000000000b2'
\set cli_a   'eb100000-0000-0000-0000-0000000000a1'
\set cli_b   'eb100000-0000-0000-0000-0000000000b1'
\set faz_a   'eb200000-0000-0000-0000-0000000000a1'
\set faz_a2  'eb200000-0000-0000-0000-0000000000a2'
\set faz_b   'eb200000-0000-0000-0000-0000000000b1'
\set ret_a   'eb300000-0000-0000-0000-0000000000a1'
\set ret_a2  'eb300000-0000-0000-0000-0000000000a2'
\set ret_b   'eb300000-0000-0000-0000-0000000000b1'
\set pas_a   'eb400000-0000-0000-0000-0000000000a1'
\set pas_a2  'eb400000-0000-0000-0000-0000000000a2'
\set pas_b   'eb400000-0000-0000-0000-0000000000b1'
\set evt_a   'eb500000-0000-0000-0000-0000000000a1'
\set evt_b   'eb500000-0000-0000-0000-0000000000b1'
\set lot_a   'eb600000-0000-0000-0000-0000000000a1'
\set lot_b   'eb600000-0000-0000-0000-0000000000b1'
\set doc_a   'eb700000-0000-0000-0000-0000000000a1'
\set doc_b   'eb700000-0000-0000-0000-0000000000b1'
\set doc_b2  'eb700000-0000-0000-0000-0000000000b2'
\set ver_a   'eb800000-0000-0000-0000-0000000000a1'
\set ver_b   'eb800000-0000-0000-0000-0000000000b1'
\set ver_b2  'eb800000-0000-0000-0000-0000000000b2'
\set ent_a   'eb900000-0000-0000-0000-0000000000a1'
\set ent_b   'eb900000-0000-0000-0000-0000000000b1'
\set sha     'a3f1c2d4e5b6a7980123456789abcdef0123456789abcdef0123456789abcdef'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;

CREATE FUNCTION pg_temp.como(p_uid text, p_nivel text DEFAULT 'aal2') RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'session_id', p_uid, 'role', 'authenticated', 'aal', p_nivel)::text, true);
$$;

CREATE FUNCTION pg_temp.tenta(p_sql text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE p_sql;
  RETURN 'ok';
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;

CREATE FUNCTION pg_temp.achados(p_termo text, p_tipos text[], p_limite int, p_deslocamento int, p_fazenda uuid DEFAULT NULL)
RETURNS text LANGUAGE sql AS $$
  SELECT coalesce(string_agg(b.tipo || ':' || b.titulo, '|' ORDER BY b.ordem), '')
  FROM central.buscar_na_central(p_termo, p_tipos, p_limite, p_deslocamento, p_fazenda)
    WITH ORDINALITY AS b(tipo, id, titulo, subtitulo, fazenda_id, cliente_id, total, ordem)
$$;

CREATE FUNCTION pg_temp.tudo(p_termo text, p_fazenda uuid DEFAULT NULL) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.achados(p_termo, ARRAY['cliente', 'fazenda', 'lote', 'pasto', 'entrega', 'documento'], 50, 0, p_fazenda)
$$;

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES
  (:'cons', 'cons@busca.teste', now()),
  (:'cons_b', 'cons_b@busca.teste', now()),
  (:'ger_b', 'ger_b@busca.teste', now()),
  (:'dono_b', 'dono_b@busca.teste', now());

INSERT INTO central.usuario (id, nome, tipo, ativo) VALUES
  (:'cons', 'Consultora da Aroeira', 'maxima', true),
  (:'cons_b', 'Consultor do Buriti', 'maxima', true),
  (:'ger_b', 'Gerente do Buriti', 'fazenda', true),
  (:'dono_b', 'Dona do Buriti', 'fazenda', true);

INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli_a', 'Agropecuária Aroeira Ltda', '11222333000181', 'juridica'),
  (:'cli_b', 'Rita Aroeira da Silva', '12345678909', 'fisica');

INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso) VALUES
  (:'faz_a', :'cli_a', 'Fazenda Aroeira', 'Cáceres', 'MT', 'America/Cuiaba'),
  (:'faz_a2', :'cli_a', 'Fazenda Ipê', 'Cáceres', 'MT', 'America/Cuiaba'),
  (:'faz_b', :'cli_b', 'Fazenda Buriti', 'Rio Verde', 'GO', 'America/Sao_Paulo');

INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil) VALUES
  (gen_random_uuid(), :'ger_b', :'faz_b', 'gerente');

INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem) VALUES
  (gen_random_uuid(), :'cons', :'faz_a', 'consultor_responsavel', 'atribuicao_cliente'),
  (gen_random_uuid(), :'cons', :'faz_a2', 'consultor_responsavel', 'atribuicao_cliente'),
  (gen_random_uuid(), :'cons_b', :'faz_b', 'consultor_responsavel', 'atribuicao_cliente'),
  (gen_random_uuid(), :'ger_b', :'faz_b', 'usuario_fazenda', 'usuario_fazenda'),
  (gen_random_uuid(), :'dono_b', :'faz_b', 'dono_cliente', 'cliente_socio');

INSERT INTO central.retiro (id, fazenda_id, nome) VALUES
  (:'ret_a', :'faz_a', 'Sede'), (:'ret_a2', :'faz_a2', 'Sede'), (:'ret_b', :'faz_b', 'Córrego');

INSERT INTO central.pasto (id, fazenda_id, retiro_id, nome) VALUES
  (:'pas_a', :'faz_a', :'ret_a', 'Pasto da Aroeira'),
  (:'pas_a2', :'faz_a2', :'ret_a2', 'Pasto do Ipê'),
  (:'pas_b', :'faz_b', :'ret_b', 'Pasto Aroeira Velha');

INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao, situacao, regra_versao) VALUES
  (:'evt_a', :'faz_a', 'lote_criado', '2026-11-28', '2026-11-28 10:15:00+00', :'cons', 'central', '{}', 1, 'aceito', '1.0.0'),
  (:'evt_b', :'faz_b', 'lote_criado', '2026-11-28', '2026-11-28 11:40:00+00', :'ger_b', 'central', '{}', 1, 'aceito', '1.0.0');

INSERT INTO central.lote (id, fazenda_id, codigo, nome, local_tipo, local_id, criado_por_evento_id) VALUES
  (:'lot_a', :'faz_a', 'L-0001', 'Aroeira de cima', 'pasto', :'pas_a', :'evt_a'),
  (:'lot_b', :'faz_b', 'L-0001', 'Vacas da Aroeira', 'pasto', :'pas_b', :'evt_b');

INSERT INTO central.documento (id, fazenda_id, tipo, ano) VALUES
  (:'doc_a', :'faz_a', 'carga_suporte', 2027),
  (:'doc_b', :'faz_b', 'pan', 2027),
  (:'doc_b2', :'faz_b', 'planejamento_alimentar', 2027);

INSERT INTO central.documento_versao (id, fazenda_id, documento_id, numero) VALUES
  (:'ver_a', :'faz_a', :'doc_a', 1),
  (:'ver_b', :'faz_b', :'doc_b', 1),
  (:'ver_b2', :'faz_b', :'doc_b2', 1);

SET LOCAL ROLE service_role;

UPDATE central.documento_versao SET estado = 'publicada', vigente_desde = '2027-01-10', publicado_por = :'cons', publicado_em = now()
WHERE id = :'ver_a';
UPDATE central.documento_versao SET estado = 'publicada', vigente_desde = '2027-01-10', publicado_por = :'cons_b', publicado_em = now()
WHERE id = :'ver_b';
UPDATE central.documento SET estado = 'publicado', versao_publicada_id = :'ver_a' WHERE id = :'doc_a';
UPDATE central.documento SET estado = 'publicado', versao_publicada_id = :'ver_b' WHERE id = :'doc_b';

SELECT set_config('central.autor_id', :'cons', true), set_config('central.via', 'api', true);

INSERT INTO central.entrega (id, fazenda_id, documento_versao_id, arquivo_caminho, arquivo_sha256, arquivo_bytes, entregue_por, entregue_em)
VALUES
  (:'ent_a', :'faz_a', :'ver_a', :'faz_a' || '/' || :'ent_a' || '.pdf', :'sha', 184320, :'cons', '2027-01-12 14:00:00-04'),
  (:'ent_b', :'faz_b', :'ver_b', :'faz_b' || '/' || :'ent_b' || '.pdf', :'sha', 190000, :'cons_b', '2027-01-15 10:00:00-03');

RESET ROLE;

SELECT pg_temp.confere('D-658 · a busca é SECURITY INVOKER, com search_path vazio, e só authenticated executa',
  'false|search_path=""|false|true|0',
  (SELECT prosecdef::text FROM pg_proc WHERE oid = 'central.buscar_na_central(text,text[],integer,integer,uuid)'::regprocedure)
  || '|' ||
  (SELECT array_to_string(proconfig, ',') FROM pg_proc
   WHERE oid = 'central.buscar_na_central(text,text[],integer,integer,uuid)'::regprocedure)
  || '|' ||
  has_function_privilege('anon', 'central.buscar_na_central(text,text[],integer,integer,uuid)', 'EXECUTE')::text
  || '|' ||
  has_function_privilege('authenticated', 'central.buscar_na_central(text,text[],integer,integer,uuid)', 'EXECUTE')::text
  || '|' ||
  (SELECT count(*)::text FROM pg_proc p
   WHERE p.oid = 'central.buscar_na_central(text,text[],integer,integer,uuid)'::regprocedure
     AND (p.proacl IS NULL OR EXISTS (SELECT 1 FROM aclexplode(p.proacl) a WHERE a.grantee = 0))));

SET LOCAL ROLE authenticated;

SELECT pg_temp.como(:'cons');
SELECT pg_temp.confere('D-658 · o consultor acha cliente, fazenda, lote e pasto da carteira; começa com vem antes de contém',
  'lote:Lote Aroeira de cima|cliente:Agropecuária Aroeira Ltda|fazenda:Fazenda Aroeira|pasto:Pasto da Aroeira',
  pg_temp.tudo('aroeira'));

SELECT pg_temp.confere('D-658 · a busca ignora acento e maiúscula',
  'fazenda:Fazenda Ipê|pasto:Pasto do Ipê#fazenda:Fazenda Ipê|pasto:Pasto do Ipê',
  pg_temp.tudo('IPÊ') || '#' || pg_temp.tudo('  ipe '));

SELECT pg_temp.confere('D-658 · o consultor acha a entrega e o documento publicados da carteira, com a fazenda no subtítulo',
  'documento:Capacidade de suporte 2027|entrega:Capacidade de suporte 2027#Fazenda Aroeira · Publicado|Fazenda Aroeira · v1 · entregue 12/01/2027',
  pg_temp.tudo('capacidade')
  || '#' ||
  (SELECT string_agg(b.subtitulo, '|' ORDER BY b.tipo)
   FROM central.buscar_na_central('capacidade', ARRAY['documento', 'entrega'], 50, 0) b));

SELECT pg_temp.confere('D-658 · o consultor não acha o PAN nem a entrega de outra carteira',
  '', pg_temp.tudo('pan'));

SELECT pg_temp.confere('D-658 · o cliente leva a fazenda e o próprio id para abrir a página',
  :'faz_a' || '|' || :'cli_a' || '|Cliente · 2 fazenda(s)',
  (SELECT b.fazenda_id::text || '|' || b.cliente_id::text || '|' || b.subtitulo
   FROM central.buscar_na_central('agropecuaria', ARRAY['cliente'], 50, 0) b));

SELECT pg_temp.confere('D-658 · o filtro de tipo devolve só os tipos pedidos',
  'lote:Lote Aroeira de cima|pasto:Pasto da Aroeira',
  pg_temp.achados('aroeira', ARRAY['pasto', 'lote'], 50, 0));

SELECT pg_temp.confere('D-658 · a busca é paginada por limite e deslocamento, com o total em cada página',
  'lote:Lote Aroeira de cima|cliente:Agropecuária Aroeira Ltda#fazenda:Fazenda Aroeira|pasto:Pasto da Aroeira##4',
  pg_temp.achados('aroeira', ARRAY['cliente', 'fazenda', 'lote', 'pasto', 'entrega', 'documento'], 2, 0)
  || '#' ||
  pg_temp.achados('aroeira', ARRAY['cliente', 'fazenda', 'lote', 'pasto', 'entrega', 'documento'], 2, 2)
  || '#' ||
  pg_temp.achados('aroeira', ARRAY['cliente', 'fazenda', 'lote', 'pasto', 'entrega', 'documento'], 2, 4)
  || '#' ||
  (SELECT string_agg(DISTINCT b.total::text, ',')
   FROM central.buscar_na_central('aroeira', ARRAY['cliente', 'fazenda', 'lote', 'pasto', 'entrega', 'documento'], 2, 2) b));

SELECT pg_temp.confere('D-658 · curinga do LIKE no termo vale como texto, não como "qualquer coisa"',
  '#', pg_temp.tudo('%%') || '#' || pg_temp.tudo('__'));

SELECT pg_temp.confere('D-658 · termo curto, limite fora de 1 a 50, deslocamento negativo e tipo desconhecido são recusados',
  '22023|22023|22023|22023|22023',
  pg_temp.tenta($s$SELECT * FROM central.buscar_na_central(' a ', ARRAY['lote'], 10, 0)$s$)
  || '|' ||
  pg_temp.tenta($s$SELECT * FROM central.buscar_na_central('aroeira', ARRAY['lote'], 51, 0)$s$)
  || '|' ||
  pg_temp.tenta($s$SELECT * FROM central.buscar_na_central('aroeira', ARRAY['lote'], 0, 0)$s$)
  || '|' ||
  pg_temp.tenta($s$SELECT * FROM central.buscar_na_central('aroeira', ARRAY['lote'], 10, -1)$s$)
  || '|' ||
  pg_temp.tenta($s$SELECT * FROM central.buscar_na_central('aroeira', ARRAY['usuario'], 10, 0)$s$));

SELECT pg_temp.como(:'cons', 'aal1');
SELECT pg_temp.confere('D-740 · consultor sem o segundo fator não busca',
  '42501', pg_temp.tenta($s$SELECT * FROM central.buscar_na_central('aroeira', ARRAY['lote'], 10, 0)$s$));

SELECT pg_temp.como(:'ger_b');
SELECT pg_temp.confere('D-863 · o gerente só acha o que é da fazenda dele',
  'pasto:Pasto Aroeira Velha|cliente:Rita Aroeira da Silva|lote:Lote Vacas da Aroeira',
  pg_temp.tudo('aroeira'));

SELECT pg_temp.confere('D-863 · pedir outra fazenda não abre nada; pedir a própria restringe a ela',
  '#pasto:Pasto Aroeira Velha|cliente:Rita Aroeira da Silva|lote:Lote Vacas da Aroeira',
  pg_temp.tudo('aroeira', :'faz_a') || '#' || pg_temp.tudo('aroeira', :'faz_b'));

SELECT pg_temp.confere('D-863 · o gerente acha o PAN publicado e a entrega dele, mas não o rascunho',
  'documento:PAN 2027|entrega:PAN 2027#',
  pg_temp.tudo('pan') || '#' || pg_temp.tudo('planejamento'));

SELECT pg_temp.como(:'dono_b');
SELECT pg_temp.confere('D-863 · o dono acha o PAN publicado e a entrega dele, mas não o rascunho, que é só da equipe Máxima',
  'documento:PAN 2027|entrega:PAN 2027#',
  pg_temp.tudo('pan') || '#' || pg_temp.tudo('planejamento'));

SELECT pg_temp.como(:'cons_b');
SELECT pg_temp.confere('D-658 · o consultor da fazenda acha o documento em rascunho',
  'documento:Planejamento alimentar 2027',
  pg_temp.tudo('planejamento'));

RESET ROLE;
SET LOCAL ROLE anon;
SELECT pg_temp.confere('D-658 · anônimo não executa a busca',
  '42501', pg_temp.tenta($s$SELECT * FROM central.buscar_na_central('aroeira', ARRAY['lote'], 10, 0)$s$));

\ir replica_local/fim.sql
