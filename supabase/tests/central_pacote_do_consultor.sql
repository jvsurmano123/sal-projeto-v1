BEGIN;

\set max  'da000000-0000-0000-0000-0000000000a1'
\set cap  'da000000-0000-0000-0000-0000000000a2'
\set cli  'da000000-0000-0000-0000-0000000000a3'
\set faz  'da000000-0000-0000-0000-0000000000a4'
\set vis  'da000000-0000-0000-0000-0000000000a5'
\set acao 'da000000-0000-0000-0000-0000000000a6'
\set ver  'da000000-0000-0000-0000-0000000000a7'
\set doc  'da000000-0000-0000-0000-0000000000a8'
\set evt1 'da000000-0000-0000-0000-0000000000a9'
\set evt2 'da000000-0000-0000-0000-0000000000aa'
\set fora 'da000000-0000-0000-0000-0000000000ab'
\set ina  'da000000-0000-0000-0000-0000000000ac'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;
CREATE FUNCTION pg_temp.como(p_uid text) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'session_id', p_uid, 'role', 'authenticated', 'aal', 'aal2')::text, true);
$$;
CREATE FUNCTION pg_temp.tenta(p_sql text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE p_sql;
  RETURN 'ok';
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (:'max', 'consultor@e1.teste', now());
INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (:'cap', 'capataz@e1.teste', now());
INSERT INTO central.usuario (id, nome, tipo) VALUES (:'max', 'Consultor da Máxima', 'maxima');
INSERT INTO central.usuario (id, nome, tipo) VALUES (:'cap', 'Capataz da fazenda', 'fazenda');
INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (:'fora', 'fora@e1.teste', now());
INSERT INTO central.usuario (id, nome, tipo) VALUES (:'fora', 'Consultor de fora', 'maxima');
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES (:'cli', 'Cliente E1', '12345678901', 'fisica');
INSERT INTO central.fazenda (id, cliente_id, nome, fuso) VALUES (:'faz', :'cli', 'Fazenda E1', 'America/Cuiaba');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
  VALUES (gen_random_uuid(), :'max', :'faz', 'consultor_responsavel', 'equipe_maxima');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
  VALUES (gen_random_uuid(), :'cap', :'faz', 'usuario_fazenda', 'usuario_fazenda');

INSERT INTO central.padrao_versao (id, tipo, numero) VALUES (:'ver', 'roteiro_visita', 99);
INSERT INTO central.padrao_documento (id, padrao_versao_id, padrao_tipo, conteudo)
  VALUES (:'doc', :'ver', 'roteiro_visita', '{"tipo":"roteiro_visita","secoes":[]}');
UPDATE central.padrao_versao SET estado = 'publicada', vigente_desde = current_date, publicado_em = now()
  WHERE id = :'ver';

INSERT INTO central.visita (id, fazenda_id, versao, consultor_id, dia, hora, objetivo, situacao, roteiro, relatorio)
  VALUES (:'vis', :'faz', 1, :'max', '2026-12-10', '08:00', 'Visita E1', 'agendada', '[]', '');

INSERT INTO central.acao_do_plano (id, fazenda_id, versao, titulo, detalhe, area, prioridade, origem, prazo,
  responsavel_id, situacao, criada_por)
  VALUES (:'acao', :'faz', 1, 'Conferir cocho', 'Cocho do Buriti', 'gestao', 'media', 'avulsa', '2026-12-10',
    :'max', 'aberta', :'max');

INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload,
  payload_versao, situacao, regra_versao)
  VALUES (:'evt1', :'faz', 'visita_aberta', '2026-12-10', now(), :'max', 'app_campo',
    jsonb_build_object('visitaId', :'vis', 'objetivo', 'Visita E1', 'hora', '08:00',
      'local', jsonb_build_object('latitude', -15, 'longitude', -56, 'precisaoEmMetros', 5),
      'em', '2026-12-10T08:00:00-04:00'), 3, 'aceito', '2');
INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload,
  payload_versao, situacao, regra_versao)
  VALUES (:'evt2', :'faz', 'chuva', '2026-12-10', now(), :'max', 'app_campo', '{}'::jsonb, 3, 'aceito', '2');

INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil, retiros, ativo)
  VALUES (gen_random_uuid(), :'cap', :'faz', 'capataz', '{}', true);
INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (:'ina', 'inativo@e1.teste', now());
INSERT INTO central.usuario (id, nome, tipo) VALUES (:'ina', 'Vaqueiro que saiu', 'fazenda');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
  VALUES (gen_random_uuid(), :'ina', :'faz', 'usuario_fazenda', 'usuario_fazenda');
INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil, retiros, ativo)
  VALUES (gen_random_uuid(), :'ina', :'faz', 'vaqueiro', '{}', false);

SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'max');
SELECT pg_temp.confere('E1 · o pacote do consultor leva as pessoas ativas da fazenda com o papel',
  'Capataz da fazenda|capataz,Consultor da Máxima|consultor_responsavel',
  (SELECT string_agg((p ->> 'nome') || '|' || (p ->> 'papel'), ',' ORDER BY p ->> 'nome')
   FROM jsonb_array_elements(central.pacote_do_consultor(:'faz') -> 'pessoas') p));
SELECT pg_temp.confere('E1 · o consultor recebe o roteiro publicado', 'roteiro_visita',
  (central.pacote_do_consultor(:'faz') -> 'roteiro' ->> 'tipo'));
SELECT pg_temp.confere('E1 · a agenda do consultor tem a visita dele', '1',
  (SELECT count(*)::text FROM jsonb_array_elements(central.pacote_do_consultor(:'faz') -> 'agenda')));
SELECT pg_temp.confere('E1 · as ações do consultor na fazenda entram', '1',
  (SELECT count(*)::text FROM jsonb_array_elements(central.pacote_do_consultor(:'faz') -> 'acoes')));

SELECT set_config('request.jwt.claims', json_build_object('sub', :'max', 'session_id', :'max', 'role', 'authenticated', 'aal', 'aal1')::text, true);
SELECT pg_temp.confere('E1 · sessão da Máxima sem 2º fator não lê as pessoas da fazenda', '42501',
  pg_temp.tenta(format('SELECT central.pessoas_ativas_para_o_consultor(%L)', :'faz')));
SELECT pg_temp.confere('E1 · sessão da Máxima sem 2º fator não lê o pacote do consultor', '42501',
  pg_temp.tenta(format('SELECT central.pacote_do_consultor(%L)', :'faz')));

SELECT pg_temp.como(:'fora');
SELECT pg_temp.confere('E1 · o consultor da Máxima fora da carteira é recusado', '42501',
  pg_temp.tenta(format('SELECT central.pacote_do_consultor(%L)', :'faz')));

SELECT pg_temp.como(:'cap');
SELECT pg_temp.confere('E1 · a fazenda não lê o pacote do consultor', '42501',
  pg_temp.tenta(format('SELECT central.pacote_do_consultor(%L)', :'faz')));
SELECT pg_temp.confere('E1 · o pacote da fazenda não leva evento de visita', '0|1',
  (SELECT count(*)::text FROM jsonb_array_elements(central.pacote_do_campo(:'faz') -> 'eventos') e
    WHERE e ->> 'tipo' LIKE 'visita%')
  || '|' || (SELECT count(*)::text FROM jsonb_array_elements(central.pacote_do_campo(:'faz') -> 'eventos') e
    WHERE e ->> 'tipo' = 'chuva'));
RESET ROLE;

\ir replica_local/fim.sql
