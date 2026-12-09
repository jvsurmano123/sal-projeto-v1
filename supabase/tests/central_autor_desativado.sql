BEGIN;

\set sessao   'a9960000-0000-0000-0000-000000000001'
\set ativo    'a9960000-0000-0000-0000-000000000002'
\set inativo  'a9960000-0000-0000-0000-000000000003'
\set sem_farm 'a9960000-0000-0000-0000-000000000004'
\set some     'a9960000-0000-0000-0000-000000000005'
\set cli      'a9960000-0000-0000-0000-0000000000c1'
\set faz      'a9960000-0000-0000-0000-0000000000f1'
\set outra    'a9960000-0000-0000-0000-0000000000f2'
\set segredo  'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'autor-' || right(u, 4) || '@desativado.teste', now()
FROM unnest(ARRAY[:'sessao', :'ativo', :'inativo', :'sem_farm', :'some']) AS u;

INSERT INTO central.usuario (id, nome, email, tipo, ativo) VALUES
  (:'sessao', 'Sessão', 'autor-0001@desativado.teste', 'fazenda', true),
  (:'ativo', 'Ativo', 'autor-0002@desativado.teste', 'fazenda', true),
  (:'inativo', 'Inativo', 'autor-0003@desativado.teste', 'fazenda', false),
  (:'sem_farm', 'Sem fazenda', 'autor-0004@desativado.teste', 'fazenda', false);

INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli', 'Cliente do autor', '48370521000191', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, uf, fuso) VALUES
  (:'faz', :'cli', 'Fazenda do autor', 'MT', 'America/Cuiaba'),
  (:'outra', :'cli', 'Fazenda de fora', 'MT', 'America/Cuiaba');

INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem) VALUES
  (gen_random_uuid(), :'sessao', :'faz', 'usuario_fazenda', 'usuario_fazenda'),
  (gen_random_uuid(), :'ativo', :'faz', 'usuario_fazenda', 'usuario_fazenda'),
  (gen_random_uuid(), :'inativo', :'faz', 'usuario_fazenda', 'usuario_fazenda'),
  (gen_random_uuid(), :'sem_farm', :'outra', 'usuario_fazenda', 'usuario_fazenda');

INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil, retiros, ativo) VALUES
  (gen_random_uuid(), :'sessao', :'faz', 'capataz', '{}', true),
  (gen_random_uuid(), :'ativo', :'faz', 'capataz', '{}', true),
  (gen_random_uuid(), :'inativo', :'faz', 'capataz', '{}', false),
  (gen_random_uuid(), :'sem_farm', :'outra', 'capataz', '{}', false);

INSERT INTO central.aparelho_da_pessoa (aparelho_id, usuario_id, fazenda_id, registrado_em, segredo_hash) VALUES
  ('celular-a', :'ativo', :'faz', '2026-12-01T09:00:00.000Z', :'segredo'),
  ('celular-a', :'inativo', :'faz', '2026-12-01T09:00:00.000Z', :'segredo'),
  ('celular-a', :'sessao', :'faz', '2026-12-01T09:00:00.000Z', :'segredo');

CREATE FUNCTION pg_temp.evento(p_id uuid) RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_object(
    'id', p_id, 'fazendaId', 'a9960000-0000-0000-0000-0000000000f1', 'tipo', 'distribuicao',
    'diaFato', '2026-12-09', 'registradoEm', '2026-12-09T10:00:00-04:00',
    'payload', '{}'::jsonb, 'payloadVersao', 3, 'regraVersao', '2', 'versoesConhecidas', '{}'::jsonb)
$$;

CREATE FUNCTION pg_temp.gravar(p_evento uuid, p_autor uuid, p_sessao uuid, p_com_par boolean)
RETURNS text LANGUAGE sql AS $$
  SELECT central.gravar_lancamento_do_campo_em_nome(
    pg_temp.evento(p_evento), p_autor, p_sessao, 'celular-a', 'aceito',
    CASE WHEN p_autor <> p_sessao AND NOT p_com_par THEN '{}'::jsonb
         ELSE jsonb_build_object('autor_declarado', p_autor) END,
    '{}'::text[], '{}'::jsonb, CASE WHEN p_com_par THEN 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' ELSE NULL END, 0)::text
$$;

SELECT pg_temp.confere('autor ativo com vínculo e sem par é recusado fora do aparelho',
  'recusado|autor_fora_do_aparelho',
  (pg_temp.gravar('a9970000-0000-0000-0000-000000000001', :'ativo', :'sessao', false)::jsonb ->> 'situacao') || '|' ||
  (pg_temp.gravar('a9970000-0000-0000-0000-000000000001', :'ativo', :'sessao', false)::jsonb ->> 'erro'));

SELECT pg_temp.gravar('a9970000-0000-0000-0000-000000000002', :'inativo', :'sessao', false);
SELECT pg_temp.confere('autor desativado com vínculo e sem par vai para revisão com o autor declarado',
  'em_revisao|autor_desativado|' || :'inativo',
  (SELECT situacao || '|' || (er.detalhe ->> 'motivo') || '|' || (er.detalhe ->> 'autor_declarado')
   FROM central.evento e JOIN central.evento_revisao er ON er.evento_id = e.id
   WHERE e.id = 'a9970000-0000-0000-0000-000000000002'));
SELECT pg_temp.confere('a revisão do desativado sem par fica em nome da sessão',
  :'sessao',
  (SELECT autor_id::text FROM central.evento WHERE id = 'a9970000-0000-0000-0000-000000000002'));

SELECT pg_temp.gravar('a9970000-0000-0000-0000-000000000003', :'inativo', :'sessao', true);
SELECT pg_temp.confere('autor desativado com vínculo e com par também vai para revisão',
  'em_revisao|autor_desativado',
  (SELECT situacao || '|' || (er.detalhe ->> 'motivo')
   FROM central.evento e JOIN central.evento_revisao er ON er.evento_id = e.id
   WHERE e.id = 'a9970000-0000-0000-0000-000000000003'));

SELECT pg_temp.confere('autor desativado que nunca foi da fazenda é recusado',
  'recusado|autor_de_outra_fazenda',
  (pg_temp.gravar('a9970000-0000-0000-0000-000000000004', :'sem_farm', :'sessao', false)::jsonb ->> 'situacao') || '|' ||
  (pg_temp.gravar('a9970000-0000-0000-0000-000000000004', :'sem_farm', :'sessao', false)::jsonb ->> 'erro'));

SELECT pg_temp.confere('autor que não existe é recusado',
  'recusado|autor_de_outra_fazenda',
  (pg_temp.gravar('a9970000-0000-0000-0000-000000000005', :'some', :'sessao', false)::jsonb ->> 'situacao') || '|' ||
  (pg_temp.gravar('a9970000-0000-0000-0000-000000000005', :'some', :'sessao', false)::jsonb ->> 'erro'));

\ir replica_local/fim.sql
