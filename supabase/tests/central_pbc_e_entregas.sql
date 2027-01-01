BEGIN;

\set adm        'f0000000-0000-0000-0000-0000000000a1'
\set ger        'f0000000-0000-0000-0000-0000000000a2'
\set cap        'f0000000-0000-0000-0000-0000000000a3'
\set vaq        'f0000000-0000-0000-0000-0000000000a4'
\set sup        'f0000000-0000-0000-0000-0000000000a5'
\set lei        'f0000000-0000-0000-0000-0000000000a6'
\set dono       'f0000000-0000-0000-0000-0000000000a7'
\set cons       'f0000000-0000-0000-0000-0000000000a8'
\set sem        'f0000000-0000-0000-0000-0000000000d1'
\set reg        'f1000000-0000-0000-0000-0000000000a1'
\set cli        'f2000000-0000-0000-0000-0000000000a1'
\set faz        'f3000000-0000-0000-0000-0000000000a1'
\set doc_ras    'f4000000-0000-0000-0000-000000000002'
\set ver_ras    'f5000000-0000-0000-0000-000000000002'
\set doc_pan    'f4000000-0000-0000-0000-000000000003'
\set ver_pan    'f5000000-0000-0000-0000-000000000003'
\set item_pan   'f7000000-0000-0000-0000-000000000001'
\set ent        'f6000000-0000-0000-0000-000000000001'
\set sup_pan    'f8000000-0000-0000-0000-000000000001'
\set reb_pan    'f9000000-0000-0000-0000-000000000001'
\set psup_pan   'fa000000-0000-0000-0000-000000000001'
\set sha        'b7d1c2e3f4a596870123456789abcdef0123456789abcdef0123456789abcdef'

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

CREATE FUNCTION pg_temp.como(p_uid text) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'session_id', p_uid, 'role', 'authenticated', 'aal', 'aal2')::text, true);
$$;

CREATE FUNCTION pg_temp.o_que_le(p_fazenda uuid) RETURNS text LANGUAGE sql AS $$
  SELECT central.ve_pbc_e_entregas(p_fazenda)::text || '|' ||
    (SELECT count(*) FROM central.entrega WHERE fazenda_id = p_fazenda) || '|' ||
    (SELECT count(*) FROM central.documento WHERE fazenda_id = p_fazenda) || '|' ||
    (SELECT count(*) FROM central.documento_versao WHERE fazenda_id = p_fazenda) || '|' ||
    (SELECT count(*) FROM central.entrega_leitura WHERE fazenda_id = p_fazenda)
$$;

GRANT EXECUTE ON FUNCTION pg_temp.confere(text, text, text), pg_temp.tenta(text), pg_temp.como(text),
  pg_temp.o_que_le(uuid) TO authenticated, service_role;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'u' || right(u, 4) || '@pbc.teste', now()
FROM unnest(ARRAY[:'adm', :'ger', :'cap', :'vaq', :'sup', :'lei', :'dono', :'cons', :'sem']) AS u;

INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'adm', 'Helena Admin', 'fazenda', false),
  (:'ger', 'Marcos Gerente', 'fazenda', false),
  (:'cap', 'Joaquim Capataz', 'fazenda', false),
  (:'vaq', 'Valdir Vaqueiro', 'fazenda', false),
  (:'sup', 'Antônio Suplementador', 'fazenda', false),
  (:'lei', 'Cláudia Leitura', 'fazenda', false),
  (:'dono', 'Dono do Cliente', 'fazenda', false),
  (:'cons', 'Consultora Responsável', 'maxima', true),
  (:'sem', 'Pessoa sem vínculo', 'fazenda', false);

INSERT INTO central.regiao (id, nome) VALUES (:'reg', 'Centro-Oeste');
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli', 'Agropecuária Boa Vista Ltda', '11222333000181', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso, regiao_id) VALUES
  (:'faz', :'cli', 'Fazenda Boa Vista', 'Cáceres', 'MT', 'America/Cuiaba', :'reg');

INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil)
SELECT gen_random_uuid(), u.id::uuid, :'faz'::uuid, u.perfil
FROM (VALUES (:'adm', 'admin'), (:'ger', 'gerente'), (:'cap', 'capataz'),
             (:'vaq', 'vaqueiro'), (:'sup', 'suplementador'), (:'lei', 'leitura')) AS u(id, perfil);

INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
SELECT gen_random_uuid(), u.id::uuid, :'faz'::uuid, u.papel, u.origem
FROM (VALUES (:'adm', 'usuario_fazenda', 'usuario_fazenda'), (:'ger', 'usuario_fazenda', 'usuario_fazenda'),
             (:'cap', 'usuario_fazenda', 'usuario_fazenda'), (:'vaq', 'usuario_fazenda', 'usuario_fazenda'),
             (:'sup', 'usuario_fazenda', 'usuario_fazenda'), (:'lei', 'usuario_fazenda', 'usuario_fazenda'),
             (:'dono', 'dono_cliente', 'cliente_socio'),
             (:'cons', 'consultor_responsavel', 'equipe_maxima')) AS u(id, papel, origem);

INSERT INTO central.documento (id, fazenda_id, tipo, ano) VALUES (:'doc_ras', :'faz', 'plano_tatico', 2027);
INSERT INTO central.documento_versao (id, fazenda_id, documento_id, numero) VALUES (:'ver_ras', :'faz', :'doc_ras', 1);

INSERT INTO central.documento (id, fazenda_id, tipo, ano)
SELECT :'doc_pan', :'faz', 'pan', extract(year FROM now() AT TIME ZONE 'America/Cuiaba')::int;
INSERT INTO central.documento_versao (id, fazenda_id, documento_id, numero) VALUES (:'ver_pan', :'faz', :'doc_pan', 1);
INSERT INTO central.suplemento (id, fazenda_id, nome, tipo, consumo_referencia_g)
VALUES (:'sup_pan', :'faz', 'Sal mineral do PAN', 'mineral', 120);
INSERT INTO central.pan_rebanho_planejado (id, fazenda_id, documento_versao_id, categoria_id, mes, cabecas)
SELECT :'reb_pan', :'faz', :'ver_pan', c.id, 1, 120
FROM central.categoria_animal c ORDER BY c.ordem, c.id LIMIT 1;
INSERT INTO central.pan_suplemento (id, fazenda_id, documento_versao_id, suplemento_id, custo_kg, peso_saco_kg)
VALUES (:'psup_pan', :'faz', :'ver_pan', :'sup_pan', 2.5, 30);
INSERT INTO central.pan_item (id, fazenda_id, documento_versao_id, categoria_id, mes, suplemento_id, sem_suplementacao, g_cab_dia)
SELECT :'item_pan', :'faz', :'ver_pan', c.id, 1, :'sup_pan'::uuid, false, 1.5
FROM central.categoria_animal c ORDER BY c.ordem, c.id LIMIT 1;
UPDATE central.documento_versao
  SET estado = 'publicada', vigente_desde = '2027-01-10', publicado_por = :'cons'::uuid, publicado_em = now()
  WHERE id = :'ver_pan';
UPDATE central.documento SET estado = 'publicado', versao_publicada_id = :'ver_pan' WHERE id = :'doc_pan';

INSERT INTO central.entrega (id, fazenda_id, documento_versao_id, arquivo_caminho, arquivo_sha256, arquivo_bytes, entregue_por)
VALUES (:'ent', :'faz', :'ver_pan', :'faz' || '/' || :'ent' || '.pdf', :'sha', 184320, :'cons');

INSERT INTO central.entrega_leitura (entrega_id, fazenda_id, usuario_id) VALUES (:'ent', :'faz', :'lei');

CREATE TEMP TABLE pan_do_capataz (pan jsonb) ON COMMIT DROP;
GRANT SELECT, INSERT ON pan_do_capataz TO authenticated;

CREATE FUNCTION pg_temp.o_que_le_do_pan(p_fazenda uuid) RETURNS text LANGUAGE sql AS $$
  SELECT concat_ws('|',
    (SELECT count(*) FROM central.documento WHERE fazenda_id = p_fazenda),
    (SELECT count(*) FROM central.documento_versao WHERE fazenda_id = p_fazenda),
    (SELECT count(*) FROM central.pan_item WHERE fazenda_id = p_fazenda),
    (SELECT count(*) FROM central.pan_rebanho_planejado WHERE fazenda_id = p_fazenda),
    (SELECT count(*) FROM central.pan_suplemento WHERE fazenda_id = p_fazenda))
$$;
GRANT EXECUTE ON FUNCTION pg_temp.o_que_le_do_pan(uuid) TO authenticated;

SET LOCAL ROLE authenticated;

SELECT pg_temp.como(:'adm');
SELECT pg_temp.confere('D-058 · o admin vê a função, as entregas e os documentos do PBC', 'true|1|2|2|1',
  pg_temp.o_que_le(:'faz'));
SELECT pg_temp.confere('D-1009 · o admin recebe o PBC do servidor', 'Fazenda Boa Vista|true',
  ((central.pbc_da_fazenda(:'faz') -> 'fazenda') ->> 'nome') || '|' ||
  (central.pbc_da_fazenda(:'faz') IS NOT NULL)::text);

SELECT pg_temp.como(:'ger');
SELECT pg_temp.confere('D-058 · o gerente vê a função, as entregas e os documentos do PBC', 'true|1|2|2|1',
  pg_temp.o_que_le(:'faz'));

SELECT pg_temp.como(:'lei');
SELECT pg_temp.confere('D-058 · o só leitura vê a função, as entregas e os documentos do PBC', 'true|1|2|2|1',
  pg_temp.o_que_le(:'faz'));

SELECT pg_temp.como(:'cap');
SELECT pg_temp.confere('D-058 · o capataz não vê a função, as entregas nem os documentos da fazenda',
  'false|0|0|0|0', pg_temp.o_que_le(:'faz'));
SELECT pg_temp.confere('D-1009 · o capataz não recebe o PBC do servidor', 'true',
  (central.pbc_da_fazenda(:'faz') IS NULL)::text);

SELECT pg_temp.confere('D-1009 · o capataz não lê o documento do PAN pela API; o PAN chega pelo pacote', '0',
  (SELECT count(*)::text FROM central.documento WHERE id = :'doc_pan'));

SELECT pg_temp.confere('D-058 · o capataz recebe a instrução de PAN no pacote do campo',
  'true', (jsonb_array_length(central.pacote_do_campo(:'faz') -> 'pan') > 0)::text);
INSERT INTO pan_do_capataz SELECT central.pacote_do_campo(:'faz') -> 'pan';
SELECT pg_temp.confere('D-958 · o PAN do pacote leva o mês, a categoria e o suplemento', '1|true|true|2',
  (SELECT (pan -> 0 ->> 'mes') || '|' ||
    ((pan -> 0 ->> 'categoriaId') = (SELECT id::text FROM central.categoria_animal ORDER BY ordem, id LIMIT 1))::text || '|' ||
    ((pan -> 0 ->> 'suplementoId') = :'sup_pan')::text || '|' ||
    (pan -> 0 ->> 'gCabDia')
  FROM pan_do_capataz));
SELECT pg_temp.confere('D-1009 · o capataz não lê documento nem pan_* pela API', '0|0|0|0|0',
  pg_temp.o_que_le_do_pan(:'faz'));

SELECT pg_temp.confere('D-058 · o capataz sem a permissão não registra a leitura da entrega', '42501',
  pg_temp.tenta(format('SELECT central.marcar_entrega_lida(%L)', :'ent')));

SELECT pg_temp.como(:'vaq');
SELECT pg_temp.confere('D-058 · o vaqueiro não vê a função, as entregas nem os documentos da fazenda',
  'false|0|0|0|0', pg_temp.o_que_le(:'faz'));
SELECT pg_temp.confere('D-1009 · o vaqueiro recebe o mesmo PAN no pacote que o capataz', 'true|true',
  ((central.pacote_do_campo(:'faz') -> 'pan') = (SELECT pan FROM pan_do_capataz))::text || '|' ||
  (jsonb_array_length(central.pacote_do_campo(:'faz') -> 'pan') > 0)::text);
SELECT pg_temp.confere('D-1009 · o vaqueiro não lê documento nem pan_* pela API', '0|0|0|0|0',
  pg_temp.o_que_le_do_pan(:'faz'));

SELECT pg_temp.como(:'sup');
SELECT pg_temp.confere('D-058 · o suplementador não vê a função, as entregas nem os documentos da fazenda',
  'false|0|0|0|0', pg_temp.o_que_le(:'faz'));
SELECT pg_temp.confere('D-1009 · o suplementador recebe o mesmo PAN no pacote que o capataz', 'true|true',
  ((central.pacote_do_campo(:'faz') -> 'pan') = (SELECT pan FROM pan_do_capataz))::text || '|' ||
  (jsonb_array_length(central.pacote_do_campo(:'faz') -> 'pan') > 0)::text);
SELECT pg_temp.confere('D-1009 · o suplementador não lê documento nem pan_* pela API', '0|0|0|0|0',
  pg_temp.o_que_le_do_pan(:'faz'));

SELECT pg_temp.como(:'dono');
SELECT pg_temp.confere('D-058 · o dono do cliente vê a função, as entregas e os documentos do PBC', 'true|1|2|2|1',
  pg_temp.o_que_le(:'faz'));

SELECT pg_temp.como(:'cons');
SELECT pg_temp.confere('D-058 · o consultor da Máxima continua vendo a função, as entregas e os documentos', 'true|1|2|2|1',
  pg_temp.o_que_le(:'faz'));

SELECT pg_temp.como(:'sem');
SELECT pg_temp.confere('D-058 · sem vínculo com a fazenda não vê a função nem nada do PBC', 'false|0|0|0|0',
  pg_temp.o_que_le(:'faz'));

SELECT pg_temp.como(:'lei');
SELECT pg_temp.confere('D-173 · quem tem a permissão registra a leitura da entrega', 'ok',
  pg_temp.tenta(format('SELECT central.marcar_entrega_lida(%L)', :'ent')));

RESET ROLE;

UPDATE central.usuario_fazenda SET excecoes = '[{"permissao":"ver_pbc","estado":"desliga"}]'
  WHERE usuario_id = :'ger' AND fazenda_id = :'faz';
UPDATE central.usuario_fazenda SET excecoes = '[{"permissao":"ver_pbc","estado":"liga"}]'
  WHERE usuario_id = :'cap' AND fazenda_id = :'faz';

SET LOCAL ROLE authenticated;

SELECT pg_temp.como(:'ger');
SELECT pg_temp.confere('D-716 · o gerente com ver_pbc desligada perde a função, as entregas e os documentos',
  'false|0|0|0|0', pg_temp.o_que_le(:'faz'));
SELECT pg_temp.confere('D-1009 · o gerente com ver_pbc desligada não recebe o PBC do servidor', 'true',
  (central.pbc_da_fazenda(:'faz') IS NULL)::text);

SELECT pg_temp.como(:'cap');
SELECT pg_temp.confere('D-716 · o capataz com ver_pbc ligada ganha a função, as entregas e os documentos',
  'true|1|2|2|1', pg_temp.o_que_le(:'faz'));
SELECT pg_temp.confere('D-1009 · o capataz com ver_pbc ligada recebe o PBC do servidor', 'false',
  (central.pbc_da_fazenda(:'faz') IS NULL)::text);

SELECT pg_temp.confere('D-173 · o capataz com a permissão ligada passa a registrar a leitura da entrega', 'ok',
  pg_temp.tenta(format('SELECT central.marcar_entrega_lida(%L)', :'ent')));

RESET ROLE;
SET LOCAL ROLE anon;

SELECT pg_temp.confere('D-058 · anônimo não chama a função nem lê a entrega', '42501|42501',
  pg_temp.tenta('SELECT central.ve_pbc_e_entregas(gen_random_uuid())') || '|' ||
  pg_temp.tenta('SELECT count(*) FROM central.entrega'));

\ir replica_local/fim.sql
