BEGIN;

\set max  'de000000-0000-0000-0000-0000000000a1'
\set cap  'de000000-0000-0000-0000-0000000000a2'
\set cli  'de000000-0000-0000-0000-0000000000a3'
\set faz  'de000000-0000-0000-0000-0000000000a4'
\set vis  'de000000-0000-0000-0000-0000000000a5'
\set acA  'de000000-0000-0000-0000-0000000000a6'
\set acB  'de000000-0000-0000-0000-0000000000a7'
\set evB  'de000000-0000-0000-0000-0000000000a8'
\set ina  'de000000-0000-0000-0000-0000000000a9'
\set evR  'de000000-0000-0000-0000-0000000000aa'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;

CREATE FUNCTION pg_temp.tenta_erro(p_sql text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE p_sql;
  RETURN 'ok';
EXCEPTION WHEN others THEN
  RETURN SQLSTATE || '|' || SQLERRM;
END $$;

CREATE FUNCTION pg_temp.lanca(p_id uuid, p_faz uuid, p_autor uuid, p_tipo text, p_payload jsonb) RETURNS uuid LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload,
    payload_versao, situacao, regra_versao)
  VALUES (p_id, p_faz, p_tipo, '2026-12-09', now(), p_autor, 'app_campo', p_payload, 3, 'aceito', '2');
  PERFORM central.projetar_visita_do_campo(p_id, p_faz, p_autor, '2026-12-09');
  RETURN p_id;
END $$;

CREATE FUNCTION pg_temp.acao(p_acao uuid, p_responsavel uuid) RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_object('acaoId', p_acao, 'visitaId', 'de000000-0000-0000-0000-0000000000a5'::uuid,
    'itemId', 'mortalidade', 'titulo', 'Recolher carcaças do Aroeira 1', 'detalhe', 'Mortalidade do Garrote 07',
    'area', 'rebanho', 'prioridade', 'alta', 'prazo', '2026-12-10', 'responsavelId', p_responsavel,
    'em', '2026-12-09T08:40:00-04:00');
$$;

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (:'max', 'max@acao.teste', now());
INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (:'cap', 'cap@acao.teste', now());
INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (:'ina', 'ina@acao.teste', now());
INSERT INTO central.usuario (id, nome, tipo) VALUES (:'max', 'Consultor Máxima', 'maxima');
INSERT INTO central.usuario (id, nome, tipo) VALUES (:'cap', 'Seu Antônio', 'fazenda');
INSERT INTO central.usuario (id, nome, tipo) VALUES (:'ina', 'Vaqueiro que saiu', 'fazenda');
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES (:'cli', 'Cliente da ação', '12345678903', 'fisica');
INSERT INTO central.fazenda (id, cliente_id, nome, fuso) VALUES (:'faz', :'cli', 'Fazenda da ação', 'America/Cuiaba');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
  VALUES (gen_random_uuid(), :'max', :'faz', 'consultor_responsavel', 'equipe_maxima');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
  VALUES (gen_random_uuid(), :'cap', :'faz', 'usuario_fazenda', 'usuario_fazenda');
INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil, retiros, ativo)
  VALUES (gen_random_uuid(), :'cap', :'faz', 'capataz', '{}', true);
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
  VALUES (gen_random_uuid(), :'ina', :'faz', 'usuario_fazenda', 'usuario_fazenda');
INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil, retiros, ativo)
  VALUES (gen_random_uuid(), :'ina', :'faz', 'vaqueiro', '{}', false);

SELECT pg_temp.lanca(gen_random_uuid(), :'faz', :'max', 'visita_aberta', jsonb_build_object('visitaId', :'vis',
  'objetivo', 'Visita mensal', 'hora', '07:30',
  'local', jsonb_build_object('latitude', -15.5, 'longitude', -56.1, 'precisaoEmMetros', 8),
  'em', '2026-12-09T07:41:00-04:00', 'kmInicial', 84212));

SELECT pg_temp.lanca(gen_random_uuid(), :'faz', :'max', 'acao_gerada', pg_temp.acao(:'acA', :'cap'));
SELECT pg_temp.confere('E1 · a ação gerada na visita vira ação do plano com origem na visita',
  'Recolher carcaças do Aroeira 1|rebanho|alta|visita|' || :'vis' || '|2026-12-10|' || :'cap' || '|aberta|' || :'max',
  (SELECT titulo || '|' || area || '|' || prioridade || '|' || origem || '|' || origem_id::text || '|' || prazo::text
     || '|' || responsavel_id::text || '|' || situacao || '|' || criada_por::text
   FROM central.acao_do_plano WHERE id = :'acA'));

SELECT pg_temp.lanca(:'evR', :'faz', :'max', 'acao_gerada', pg_temp.acao(:'acA', :'cap'));
SELECT pg_temp.confere('E1 · outro lançamento com o id de uma ação que já existe vai para a revisão e não duplica',
  'em_revisao|acao_ja_existe|1',
  (SELECT e.situacao || '|' || (r.detalhe ->> 'caso') FROM central.evento e
     JOIN central.evento_revisao r ON r.evento_id = e.id WHERE e.id = :'evR')
  || '|' || (SELECT count(*)::text FROM central.acao_do_plano WHERE id = :'acA'));
SELECT pg_temp.confere('E1 · aprovar o lançamento repetido é recusado dizendo o que fazer',
  '23514|acao_ja_existe: esta ação já foi criada; rejeite o lançamento repetido',
  pg_temp.tenta_erro(format('SELECT central.decidir_lancamento_do_campo(%L, %L, %L, %L, NULL, ARRAY[]::text[], %L, 1, now())',
    :'evR', :'faz', :'max', 'aprovado', '{}'::jsonb)));

SELECT pg_temp.lanca(:'evB', :'faz', :'max', 'acao_gerada', pg_temp.acao(:'acB', :'ina'));
SELECT pg_temp.confere('E1 · responsável que não está mais na fazenda vai para a revisão e não cria ação',
  'em_revisao|acao_responsavel_fora_da_fazenda|0',
  (SELECT e.situacao || '|' || (r.detalhe ->> 'caso') FROM central.evento e
     JOIN central.evento_revisao r ON r.evento_id = e.id WHERE e.id = :'evB')
  || '|' || (SELECT count(*)::text FROM central.acao_do_plano WHERE id = :'acB'));
SELECT pg_temp.confere('E1 · aprovar a ação com responsável de fora é recusado dizendo o que fazer',
  '23514|acao_responsavel_fora_da_fazenda: o responsável não está mais na fazenda; rejeite e gere a ação de novo',
  pg_temp.tenta_erro(format('SELECT central.decidir_lancamento_do_campo(%L, %L, %L, %L, NULL, ARRAY[]::text[], %L, 1, now())',
    :'evB', :'faz', :'max', 'aprovado', '{}'::jsonb)));

\ir replica_local/fim.sql
