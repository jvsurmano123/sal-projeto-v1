BEGIN;

\set sessao 'cf100000-0000-4000-8000-000000000001'
\set vinc   'cf100000-0000-4000-8000-000000000002'
\set sem    'cf100000-0000-4000-8000-000000000003'
\set cli    'cf200000-0000-4000-8000-000000000001'
\set faz_a  'cf300000-0000-4000-8000-000000000001'
\set faz_b  'cf300000-0000-4000-8000-000000000002'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;
CREATE FUNCTION pg_temp.como(p_uid text, p_nivel text DEFAULT 'aal2') RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'session_id', p_uid, 'role', 'authenticated', 'aal', p_nivel)::text, true);
$$;

INSERT INTO auth.users (id, email, email_confirmed_at)
VALUES (:'sessao', 'sessao@vinculo.teste', now()), (:'vinc', 'vinc@vinculo.teste', now()), (:'sem', 'sem@vinculo.teste', now());
INSERT INTO central.usuario (id, nome, email, tipo, ativo) VALUES
  (:'sessao', 'Sessão', 'sessao@vinculo.teste', 'fazenda', true),
  (:'vinc', 'Vínculo', 'vinc@vinculo.teste', 'fazenda', true),
  (:'sem', 'Sem vínculo A', 'sem@vinculo.teste', 'fazenda', true);
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli', 'Cliente vínculo', '48370521000191', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, uf, fuso) VALUES
  (:'faz_a', :'cli', 'Fazenda A', 'MT', 'America/Cuiaba'),
  (:'faz_b', :'cli', 'Fazenda B', 'MT', 'America/Cuiaba');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem) VALUES
  (gen_random_uuid(), :'sessao', :'faz_a', 'usuario_fazenda', 'usuario_fazenda'),
  (gen_random_uuid(), :'vinc', :'faz_a', 'usuario_fazenda', 'usuario_fazenda'),
  (gen_random_uuid(), :'vinc', :'faz_b', 'usuario_fazenda', 'usuario_fazenda'),
  (gen_random_uuid(), :'sem', :'faz_b', 'usuario_fazenda', 'usuario_fazenda');
INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil, retiros, ativo) VALUES
  (gen_random_uuid(), :'sessao', :'faz_a', 'capataz', '{}', true),
  (gen_random_uuid(), :'vinc', :'faz_a', 'capataz', '{}', true),
  (gen_random_uuid(), :'vinc', :'faz_b', 'capataz', '{}', true),
  (gen_random_uuid(), :'sem', :'faz_b', 'capataz', '{}', true);
UPDATE central.usuario_fazenda SET ativo = false WHERE usuario_id = :'vinc' AND fazenda_id = :'faz_a';

CREATE FUNCTION pg_temp.evento(p_id uuid, p_dia date DEFAULT '2026-12-09', p_registrado timestamptz DEFAULT '2026-12-09T10:00:00-04:00') RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_object(
    'id', p_id, 'fazendaId', 'cf300000-0000-4000-8000-000000000001', 'tipo', 'distribuicao',
    'diaFato', p_dia, 'registradoEm', p_registrado,
    'payload', jsonb_build_object('cochoId', gen_random_uuid(), 'loteId', gen_random_uuid(),
      'suplementoId', gen_random_uuid(), 'sacos', 1, 'instrucaoSacos', 1, 'modo', 'hoje',
      'detalhes', jsonb_build_object('cochoRuim', false, 'reservatorio', null, 'observacao', null, 'local', null)),
    'payloadVersao', 3, 'regraVersao', '2', 'versoesConhecidas', '{}'::jsonb)
$$;

CREATE FUNCTION pg_temp.gravar_em(p_evento uuid, p_dia date, p_registrado timestamptz, p_autor uuid, p_sessao uuid)
RETURNS text LANGUAGE sql AS $$
  SELECT central.gravar_lancamento_do_campo_em_nome(
    pg_temp.evento(p_evento, p_dia, p_registrado), p_autor, p_sessao, 'celular-vinculo', 'aceito', '{}'::jsonb,
    '{}'::text[], '{}'::jsonb, NULL, 0)::text
$$;

CREATE FUNCTION pg_temp.gravar(p_evento uuid, p_autor uuid, p_sessao uuid)
RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.gravar_em(p_evento, '2026-12-09', '2026-12-09T10:00:00-04:00', p_autor, p_sessao)
$$;

SELECT pg_temp.gravar('cf400000-0000-4000-8000-000000000001', :'vinc', :'vinc');
SELECT pg_temp.confere('D-1015 · a própria pessoa com vínculo desativado vai para revisão',
  'em_revisao|vinculo_desativado|' || :'vinc',
  (SELECT e.situacao || '|' || (er.detalhe ->> 'motivo') || '|' || (er.detalhe ->> 'autor_declarado')
   FROM central.evento e JOIN central.evento_revisao er ON er.evento_id = e.id
   WHERE e.id = 'cf400000-0000-4000-8000-000000000001'));

SELECT pg_temp.gravar('cf400000-0000-4000-8000-000000000002', :'vinc', :'sessao');
SELECT pg_temp.confere('D-1015 · outra pessoa com vínculo desativado vai para revisão',
  'em_revisao|vinculo_desativado|' || :'vinc' || '|' || :'sessao',
  (SELECT e.situacao || '|' || (er.detalhe ->> 'motivo') || '|' || (er.detalhe ->> 'autor_declarado') || '|' || e.autor_id
   FROM central.evento e JOIN central.evento_revisao er ON er.evento_id = e.id
   WHERE e.id = 'cf400000-0000-4000-8000-000000000002'));

SELECT pg_temp.confere('D-1015 · quem nunca teve vínculo continua recusado',
  'recusado|autor_de_outra_fazenda',
  (WITH r AS (SELECT pg_temp.gravar('cf400000-0000-4000-8000-000000000003', :'sem', :'sessao')::jsonb AS j)
   SELECT (SELECT j ->> 'situacao' FROM r) || '|' || (SELECT j ->> 'erro' FROM r)));

SET ROLE authenticated;
SELECT pg_temp.como(:'vinc');
SELECT pg_temp.confere('D-1015 · o vínculo desativado não lê a fazenda A', '0',
  (SELECT count(*)::text FROM central.fazenda WHERE id = :'faz_a'));
SELECT pg_temp.confere('D-1015 · o vínculo ativo da fazenda B continua valendo', '1',
  (SELECT count(*)::text FROM central.fazenda WHERE id = :'faz_b'));
SELECT pg_temp.confere('D-1015 · o vínculo desativado não lê o perfil da fazenda A', '0',
  (SELECT count(*)::text FROM central.usuario_fazenda WHERE fazenda_id = :'faz_a'));
SELECT pg_temp.confere('D-1015 · o perfil ativo da fazenda B continua valendo', '2',
  (SELECT count(*)::text FROM central.usuario_fazenda WHERE fazenda_id = :'faz_b'));
RESET ROLE;

SELECT pg_temp.confere('D-1015 · sessão desligada declarando membro ativo é recusada',
  'recusado|sem_vinculo_com_a_fazenda',
  (WITH r AS (SELECT pg_temp.gravar('cf400000-0000-4000-8000-000000000004', :'sessao', :'vinc')::jsonb AS j)
   SELECT (SELECT j ->> 'situacao' FROM r) || '|' || (SELECT j ->> 'erro' FROM r)));

SELECT pg_temp.confere('D-1015 · registro fora da janela do campo é recusado',
  'recusado|fora_da_janela_do_campo',
  (WITH r AS (SELECT pg_temp.gravar_em('cf400000-0000-4000-8000-000000000005', '2026-01-01', '2026-12-09T10:00:00-04:00', :'vinc', :'vinc')::jsonb AS j)
   SELECT (SELECT j ->> 'situacao' FROM r) || '|' || (SELECT j ->> 'erro' FROM r)));

SELECT pg_temp.confere('D-1015 · registro depois da desativação é recusado',
  'recusado|lancamento_apos_desativacao',
  (WITH r AS (SELECT pg_temp.gravar_em('cf400000-0000-4000-8000-000000000006', '2026-12-09', now() + interval '1 hour', :'vinc', :'vinc')::jsonb AS j)
   SELECT (SELECT j ->> 'situacao' FROM r) || '|' || (SELECT j ->> 'erro' FROM r)));

\ir replica_local/fim.sql
