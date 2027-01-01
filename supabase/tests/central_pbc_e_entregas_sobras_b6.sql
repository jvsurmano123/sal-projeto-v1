BEGIN;

\set ger        'b6500000-0000-0000-0000-0000000000a1'
\set ger_des    'b6500000-0000-0000-0000-0000000000a2'
\set cap_liga   'b6500000-0000-0000-0000-0000000000a3'
\set adm_dono   'b6500000-0000-0000-0000-0000000000a4'
\set cons       'b6500000-0000-0000-0000-0000000000a5'
\set cli        'b6510000-0000-0000-0000-0000000000a1'
\set faz        'b6520000-0000-0000-0000-0000000000a1'
\set doc_pan    'b6530000-0000-0000-0000-0000000000a1'
\set ver_pan    'b6540000-0000-0000-0000-0000000000a1'
\set sup_pan    'b6550000-0000-0000-0000-0000000000a1'
\set ent        'b6560000-0000-0000-0000-0000000000a1'
\set link       'b6570000-0000-0000-0000-0000000000a1'
\set apr        'b6580000-0000-0000-0000-0000000000a1'
\set sha        'c7d1c2e3f4a596870123456789abcdef0123456789abcdef0123456789abcdef'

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
  SELECT concat_ws('|',
    (SELECT count(*) FROM central.aprovacao_do_documento WHERE fazenda_id = p_fazenda),
    (SELECT count(*) FROM central.pan_suplemento_custo WHERE fazenda_id = p_fazenda),
    (SELECT count(*) FROM central.pan_item WHERE fazenda_id = p_fazenda),
    (SELECT count(*) FROM central.pan_rebanho_planejado WHERE fazenda_id = p_fazenda),
    (SELECT count(*) FROM central.pan_suplemento WHERE fazenda_id = p_fazenda),
    (SELECT count(*) FROM central.link_da_entrega WHERE fazenda_id = p_fazenda),
    (SELECT count(*) FROM central.abertura_da_entrega WHERE fazenda_id = p_fazenda),
    (SELECT count(*) FROM central.nota_do_pbc WHERE fazenda_id = p_fazenda),
    (SELECT count(*) FROM central.aparelho WHERE fazenda_id = p_fazenda))
$$;

CREATE FUNCTION pg_temp.mexe_no_link(p_entrega uuid, p_link uuid) RETURNS text LANGUAGE sql AS $$
  SELECT concat_ws('|',
    pg_temp.tenta(format('SELECT central.gerar_link_da_entrega(%L)', p_entrega)),
    pg_temp.tenta(format('SELECT central.renovar_link_da_entrega(%L)', p_link)),
    pg_temp.tenta(format('SELECT central.revogar_link_da_entrega(%L)', p_link)))
$$;

CREATE FUNCTION pg_temp.avalia_a_entrega(p_fazenda uuid, p_entrega uuid) RETURNS text LANGUAGE sql AS $$
  SELECT (SELECT count(*) FROM jsonb_array_elements(central.eventos_para_avaliar(p_fazenda)) AS e
          WHERE e ->> 'tipo' = 'entrega')::text || '|' ||
    pg_temp.tenta(format('SELECT central.responder_nota_rapida(gen_random_uuid(), %L, %L, %L, 5)',
      p_fazenda, 'entrega', p_entrega))
$$;

GRANT EXECUTE ON FUNCTION pg_temp.confere(text, text, text), pg_temp.tenta(text), pg_temp.como(text),
  pg_temp.o_que_le(uuid), pg_temp.mexe_no_link(uuid, uuid),
  pg_temp.avalia_a_entrega(uuid, uuid) TO authenticated;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'b6' || right(u, 4) || '@sobras.teste', now()
FROM unnest(ARRAY[:'ger', :'ger_des', :'cap_liga', :'adm_dono', :'cons']) AS u;

INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'ger', 'Gerente sem exceção', 'fazenda', false),
  (:'ger_des', 'Gerente com ver_pbc desligado', 'fazenda', false),
  (:'cap_liga', 'Capataz com ver_pbc e ver_valores ligados', 'fazenda', false),
  (:'adm_dono', 'Admin e dono com ver_pbc desligado', 'fazenda', false),
  (:'cons', 'Consultora Responsável', 'maxima', true);

INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli', 'Agropecuária Sobras Ltda', '11222333000181', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso) VALUES
  (:'faz', :'cli', 'Fazenda Sobras', 'Cáceres', 'MT', 'America/Cuiaba');

INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil, excecoes)
SELECT gen_random_uuid(), u.id::uuid, :'faz'::uuid, u.perfil, u.excecoes::jsonb
FROM (VALUES
  (:'ger', 'gerente', '[]'),
  (:'ger_des', 'gerente', '[{"permissao":"ver_pbc","estado":"desliga"}]'),
  (:'cap_liga', 'capataz', '[{"permissao":"ver_pbc","estado":"liga"},{"permissao":"ver_valores","estado":"liga"}]'),
  (:'adm_dono', 'admin', '[{"permissao":"ver_pbc","estado":"desliga"}]')) AS u(id, perfil, excecoes);

INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
SELECT gen_random_uuid(), u.id::uuid, :'faz'::uuid, u.papel, u.origem
FROM (VALUES (:'ger', 'usuario_fazenda', 'usuario_fazenda'), (:'ger_des', 'usuario_fazenda', 'usuario_fazenda'),
             (:'cap_liga', 'usuario_fazenda', 'usuario_fazenda'), (:'adm_dono', 'usuario_fazenda', 'usuario_fazenda'),
             (:'adm_dono', 'dono_cliente', 'cliente_socio'),
             (:'cons', 'consultor_responsavel', 'equipe_maxima')) AS u(id, papel, origem);

INSERT INTO central.documento (id, fazenda_id, tipo, ano)
SELECT :'doc_pan', :'faz', 'pan', extract(year FROM now() AT TIME ZONE 'America/Cuiaba')::int;
INSERT INTO central.documento_versao (id, fazenda_id, documento_id, numero) VALUES (:'ver_pan', :'faz', :'doc_pan', 1);
INSERT INTO central.suplemento (id, fazenda_id, nome, tipo, consumo_referencia_g)
VALUES (:'sup_pan', :'faz', 'Sal mineral do PAN', 'mineral', 120);
INSERT INTO central.pan_rebanho_planejado (id, fazenda_id, documento_versao_id, categoria_id, mes, cabecas)
SELECT gen_random_uuid(), :'faz', :'ver_pan', c.id, 1, 120
FROM central.categoria_animal c ORDER BY c.ordem, c.id LIMIT 1;
INSERT INTO central.pan_suplemento (id, fazenda_id, documento_versao_id, suplemento_id, custo_kg, peso_saco_kg)
VALUES (gen_random_uuid(), :'faz', :'ver_pan', :'sup_pan', 2.5, 30);
INSERT INTO central.pan_item (id, fazenda_id, documento_versao_id, categoria_id, mes, suplemento_id, sem_suplementacao, g_cab_dia)
SELECT gen_random_uuid(), :'faz', :'ver_pan', c.id, 1, :'sup_pan'::uuid, false, 150
FROM central.categoria_animal c ORDER BY c.ordem, c.id LIMIT 1;
INSERT INTO central.aprovacao_do_documento (id, fazenda_id, documento_versao_id, solicitante_id, situacao, comentario_solicitante)
VALUES (:'apr', :'faz', :'ver_pan', :'cons', 'pendente', 'Revisar a dose da seca');
UPDATE central.documento_versao
  SET estado = 'publicada', vigente_desde = '2027-01-10', publicado_por = :'cons'::uuid, publicado_em = now()
  WHERE id = :'ver_pan';
UPDATE central.documento SET estado = 'publicado', versao_publicada_id = :'ver_pan' WHERE id = :'doc_pan';

INSERT INTO central.entrega (id, fazenda_id, documento_versao_id, arquivo_caminho, arquivo_sha256, arquivo_bytes, entregue_por)
VALUES (:'ent', :'faz', :'ver_pan', :'faz' || '/' || :'ent' || '.pdf', :'sha', 184320, :'cons');
INSERT INTO central.link_da_entrega (id, entrega_id, fazenda_id, token_hash, criado_por, vence_em)
VALUES (:'link', :'ent', :'faz', :'sha', :'cons', now() + interval '30 days');
INSERT INTO central.abertura_da_entrega (link_id, entrega_id, fazenda_id) VALUES (:'link', :'ent', :'faz');
INSERT INTO central.nota_do_pbc (id, fazenda_id, texto, visibilidade, autor_id, autor_nome)
VALUES (gen_random_uuid(), :'faz', 'Lotação acima do alvo na seca', 'publica', :'cons', 'Consultora Responsável');
INSERT INTO central.aparelho (id, fazenda_id, usuario_id, ultimo_envio_em) VALUES ('celular-b6', :'faz', :'ger', now());

SET LOCAL ROLE authenticated;

SELECT pg_temp.como(:'ger');
SELECT pg_temp.confere('D-058 · o gerente sem exceção lê aprovação, custo e PAN, link, abertura, nota e aparelho',
  '1|1|1|1|1|1|1|1|1', pg_temp.o_que_le(:'faz'));

SELECT pg_temp.como(:'ger_des');
SELECT pg_temp.confere('D-1009 · o gerente com ver_pbc desligado não lê nada disso pela API',
  '0|0|0|0|0|0|0|0|0', pg_temp.o_que_le(:'faz'));
SELECT pg_temp.confere('D-1009 · o gerente com ver_pbc desligado não gera, não renova e não revoga o link da entrega',
  '42501|42501|42501', pg_temp.mexe_no_link(:'ent', :'link'));
SELECT pg_temp.confere('D-1009 · o gerente com ver_pbc desligado não recebe a entrega para avaliar nem a avalia',
  '0|42501', pg_temp.avalia_a_entrega(:'faz', :'ent'));
SELECT pg_temp.confere('D-958 · o PAN do pacote leva só as quantidades do campo, sem R$',
  'categoriaId,gCabDia,mes,semSuplementacao,suplementoId',
  (SELECT string_agg(chave, ',' ORDER BY chave) FROM jsonb_object_keys(central.pan_do_pacote(:'faz') -> 0) AS chave));

SELECT pg_temp.como(:'adm_dono');
SELECT pg_temp.confere('B4.1 · o admin que também é dono, com ver_pbc desligado, não lê nada disso pela API',
  '0|0|0|0|0|0|0|0|0', pg_temp.o_que_le(:'faz'));
SELECT pg_temp.confere('B4.1 · o admin dono com ver_pbc desligado não gera, não renova e não revoga o link',
  '42501|42501|42501', pg_temp.mexe_no_link(:'ent', :'link'));

SELECT pg_temp.como(:'cap_liga');
SELECT pg_temp.confere('D-716 · o capataz com ver_pbc e ver_valores ligados lê tudo isso',
  '1|1|1|1|1|1|1|1|1', pg_temp.o_que_le(:'faz'));
SELECT pg_temp.confere('D-949 · ligar ver_pbc não dá ao capataz o link, que é do consultor, do dono, do admin e do gerente',
  '42501', pg_temp.tenta(format('SELECT central.gerar_link_da_entrega(%L)', :'ent')));

SELECT pg_temp.como(:'ger');
SELECT pg_temp.confere('D-964 · o gerente sem exceção recebe a entrega para avaliar e a avalia', '1|ok',
  pg_temp.avalia_a_entrega(:'faz', :'ent'));
SELECT pg_temp.confere('D-949 · o gerente sem exceção renova, revoga e gera o link', 'ok|ok|ok',
  pg_temp.tenta(format('SELECT central.renovar_link_da_entrega(%L)', :'link')) || '|' ||
  pg_temp.tenta(format('SELECT central.revogar_link_da_entrega(%L)', :'link')) || '|' ||
  pg_temp.tenta(format('SELECT central.gerar_link_da_entrega(%L)', :'ent')));

\ir replica_local/fim.sql
