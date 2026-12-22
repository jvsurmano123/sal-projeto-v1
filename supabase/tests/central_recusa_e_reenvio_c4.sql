BEGIN;

\set cap     'c4f00000-0000-0000-0000-0000000000a1'
\set ger     'c4f00000-0000-0000-0000-0000000000a2'
\set adm     'c4f00000-0000-0000-0000-0000000000a3'
\set soc     'c4f00000-0000-0000-0000-0000000000a4'
\set nsoc    'c4f00000-0000-0000-0000-0000000000a5'
\set ev_soc  'c4f30000-0000-0000-0000-000000000031'
\set ev_nsoc 'c4f30000-0000-0000-0000-000000000032'
\set cli     'c4f10000-0000-0000-0000-000000000001'
\set faz     'c4f20000-0000-0000-0000-000000000001'
\set ev_rej  'c4f30000-0000-0000-0000-000000000001'
\set ev_pend 'c4f30000-0000-0000-0000-000000000002'
\set ev_comp 'c4f30000-0000-0000-0000-000000000003'
\set ev_ajus 'c4f30000-0000-0000-0000-000000000004'
\set ev_re1  'c4f30000-0000-0000-0000-000000000011'
\set ev_re2  'c4f30000-0000-0000-0000-000000000012'
\set ev_re3  'c4f30000-0000-0000-0000-000000000013'
\set ev_orig 'c4f30000-0000-0000-0000-000000000021'
\set ev_real 'c4f30000-0000-0000-0000-000000000022'
\set ev_leg  'c4f30000-0000-0000-0000-000000000023'
\set ev_legr 'c4f30000-0000-0000-0000-000000000024'
\set ev_antigo 'c4f30000-0000-0000-0000-000000000041'
\set ev_tarde  'c4f30000-0000-0000-0000-000000000042'
\set segredo 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;

CREATE FUNCTION pg_temp.reenviar(p_id uuid, p_corrige uuid) RETURNS jsonb LANGUAGE sql AS $$
  SELECT central.gravar_lancamento_do_campo_em_nome(
    jsonb_build_object(
      'id', p_id, 'fazendaId', 'c4f20000-0000-0000-0000-000000000001', 'tipo', 'transferencia',
      'diaFato', (now() AT TIME ZONE 'America/Cuiaba')::date, 'registradoEm', now(),
      'payload', '{}'::jsonb, 'payloadVersao', 3, 'regraVersao', '2', 'versoesConhecidas', '{}'::jsonb,
      'corrigeEventoId', p_corrige),
    'c4f00000-0000-0000-0000-0000000000a1', 'c4f00000-0000-0000-0000-0000000000a1', 'celular-a',
    'aguardando_aprovacao', jsonb_build_object('autor_declarado', 'c4f00000-0000-0000-0000-0000000000a1'),
    '{}'::text[], '{}'::jsonb, 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 0)
$$;

CREATE FUNCTION pg_temp.enviar_de_70_dias(p_id uuid) RETURNS jsonb LANGUAGE sql AS $$
  SELECT central.gravar_lancamento_do_campo_em_nome(
    jsonb_build_object(
      'id', p_id, 'fazendaId', 'c4f20000-0000-0000-0000-000000000001', 'tipo', 'transferencia',
      'diaFato', (now() AT TIME ZONE 'America/Cuiaba')::date - 70, 'registradoEm', now(),
      'payload', '{}'::jsonb, 'payloadVersao', 3, 'regraVersao', '2', 'versoesConhecidas', '{}'::jsonb),
    'c4f00000-0000-0000-0000-0000000000a1', 'c4f00000-0000-0000-0000-0000000000a1', 'celular-a',
    'aceito', jsonb_build_object('autor_declarado', 'c4f00000-0000-0000-0000-0000000000a1'),
    '{}'::text[], '{}'::jsonb, 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 0)
$$;

CREATE FUNCTION pg_temp.decide(p_evento text, p_decisor text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  RETURN central.decidir_lancamento_do_campo(p_evento::uuid, 'c4f20000-0000-0000-0000-000000000001', p_decisor::uuid,
    'rejeitado', 'conferido', ARRAY[]::text[], '{}'::jsonb, 0, now()) ->> 'situacao';
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;

CREATE FUNCTION pg_temp.decide_como(p_evento text, p_decisor text, p_decisao text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  RETURN central.decidir_lancamento_do_campo(p_evento::uuid, 'c4f20000-0000-0000-0000-000000000001', p_decisor::uuid,
    p_decisao, 'conferido', ARRAY[]::text[], '{}'::jsonb, 0, now()) ->> 'situacao';
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;

CREATE FUNCTION pg_temp.realocar(p_id uuid, p_original uuid) RETURNS jsonb LANGUAGE sql AS $$
  SELECT central.gravar_lancamento_do_campo_em_nome(
    jsonb_build_object(
      'id', p_id, 'fazendaId', 'c4f20000-0000-0000-0000-000000000001', 'tipo', 'transferencia',
      'diaFato', (now() AT TIME ZONE 'America/Cuiaba')::date, 'registradoEm', now(),
      'payload', '{}'::jsonb, 'payloadVersao', 3, 'regraVersao', '2', 'versoesConhecidas', '{}'::jsonb,
      'corrigeEventoId', p_original),
    'c4f00000-0000-0000-0000-0000000000a3', 'c4f00000-0000-0000-0000-0000000000a3', 'central',
    'aceito', '{}'::jsonb, '{}'::text[], '{}'::jsonb, '',
    coalesce((SELECT max(a.sequencia) FROM central.evento_agregado a
      WHERE a.fazenda_id = 'c4f20000-0000-0000-0000-000000000001'), 0))
$$;

CREATE FUNCTION pg_temp.evento_no_pacote(p_id text) RETURNS jsonb LANGUAGE sql AS $$
  SELECT e FROM jsonb_array_elements(central.pacote_do_campo('c4f20000-0000-0000-0000-000000000001') -> 'eventos') e
  WHERE e ->> 'id' = p_id
$$;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'c4f' || right(u, 4) || '@reenvio.teste', now() FROM unnest(ARRAY[:'cap', :'ger', :'adm', :'soc', :'nsoc']) AS u;
INSERT INTO central.usuario (id, nome, tipo) VALUES
  (:'cap', 'Capataz que lançou', 'fazenda'),
  (:'ger', 'Gerente sem exceção', 'fazenda'),
  (:'adm', 'Admin', 'fazenda'),
  (:'soc', 'Sócio com aprovar desligado', 'fazenda'),
  (:'nsoc', 'Admin não sócio com aprovar desligado', 'fazenda');
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli', 'Agropecuária Reenvio', '42420000000231', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso) VALUES
  (:'faz', :'cli', 'Fazenda Reenvio', 'Cáceres', 'MT', 'America/Cuiaba');
INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil, retiros, excecoes) VALUES
  (gen_random_uuid(), :'cap', :'faz', 'capataz', '{}', '[]'),
  (gen_random_uuid(), :'ger', :'faz', 'gerente', '{}', '[]'),
  (gen_random_uuid(), :'adm', :'faz', 'admin', '{}', '[]'),
  (gen_random_uuid(), :'soc', :'faz', 'admin', '{}', '[{"permissao":"aprovar","estado":"desliga"}]'),
  (gen_random_uuid(), :'nsoc', :'faz', 'admin', '{}', '[{"permissao":"aprovar","estado":"desliga"}]');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
SELECT gen_random_uuid(), u::uuid, :'faz', 'usuario_fazenda', 'usuario_fazenda' FROM unnest(ARRAY[:'cap', :'ger', :'adm', :'soc', :'nsoc']) AS u
ON CONFLICT ON CONSTRAINT vinculo_fazenda_usuario_id_fazenda_id_papel_vinculo_uq DO NOTHING;
INSERT INTO central.socio_do_cliente (id, cliente_id, nome, usuario_id) VALUES
  ('c4f40000-0000-0000-0000-000000000001', :'cli', 'Sócio com aprovar desligado', :'soc');
INSERT INTO central.aparelho_da_pessoa (aparelho_id, usuario_id, fazenda_id, registrado_em, segredo_hash) VALUES
  ('celular-a', :'cap', :'faz', now() - interval '1 day', :'segredo');

INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao,
  situacao, regra_versao)
SELECT e.id::uuid, :'faz', e.tipo, (now() AT TIME ZONE 'America/Cuiaba')::date, now() - interval '1 hour', e.autor::uuid,
  'app_campo', '{}', 1, e.situacao, '1.0.0'
FROM (VALUES
  (:'ev_rej', 'transferencia', 'rejeitado', :'cap'), (:'ev_pend', 'transferencia', 'aguardando_aprovacao', :'cap'),
  (:'ev_comp', 'compra', 'aguardando_aprovacao', :'cap'), (:'ev_ajus', 'estoque_ajuste', 'aguardando_aprovacao', :'adm'),
  (:'ev_orig', 'transferencia', 'aguardando_aprovacao', :'cap'), (:'ev_leg', 'transferencia', 'aguardando_aprovacao', :'cap'),
  (:'ev_soc', 'compra', 'aguardando_aprovacao', :'cap'), (:'ev_nsoc', 'compra', 'aguardando_aprovacao', :'cap')
) AS e(id, tipo, situacao, autor);
INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, aparelho_id, payload,
  payload_versao, situacao, regra_versao, corrige_evento_id)
VALUES (:'ev_legr', :'faz', 'transferencia', (now() AT TIME ZONE 'America/Cuiaba')::date, now(), :'adm', 'app_campo',
  'central', '{}', 3, 'aceito', '2', :'ev_leg');
INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, aparelho_id, payload,
  payload_versao, situacao, regra_versao)
VALUES (:'ev_antigo', :'faz', 'transferencia', (now() AT TIME ZONE 'America/Cuiaba')::date - 70, now() - interval '70 days',
  :'cap', 'app_campo', 'celular-a', '{}', 3, 'aceito', '2');
INSERT INTO central.evento_aprovacao (fazenda_id, evento_id, decidido_por, decisao, motivo, decidido_em) VALUES
  (:'faz', :'ev_rej', :'ger', 'rejeitado', 'Faltou contar 2 garrotes', now());

SET LOCAL ROLE service_role;

SELECT pg_temp.confere('C4 · D-967 · o pacote do campo leva o motivo da recusa a quem lançou', 'rejeitado|Faltou contar 2 garrotes',
  (SELECT (e ->> 'situacao') || '|' || (e ->> 'motivo') FROM pg_temp.evento_no_pacote(:'ev_rej') e));

SELECT pg_temp.confere('SAA-263 · o aceito que volta depois de 62 dias responde aceito e repetido, sem gravar de novo', 'aceito|true|1',
  (SELECT concat_ws('|', r ->> 'situacao', r ->> 'repetido') FROM pg_temp.enviar_de_70_dias(:'ev_antigo') r)
  || '|' || (SELECT count(*) FROM central.evento WHERE id = :'ev_antigo')::text);
SELECT pg_temp.confere('SAA-263 · o que nunca foi gravado e tem mais de 62 dias não entra', 'recusado|fora_da_janela_do_campo',
  (SELECT concat_ws('|', r ->> 'situacao', r ->> 'erro') FROM pg_temp.enviar_de_70_dias(:'ev_tarde') r));

SELECT pg_temp.confere('C4 · o reenvio da recusada pede aprovação de novo', 'aguardando_aprovacao',
  pg_temp.reenviar(:'ev_re1', :'ev_rej') ->> 'situacao');
SELECT pg_temp.confere('C4 · o reenvio fica ligado à recusada no livro de eventos', :'ev_rej',
  (SELECT corrige_evento_id::text FROM central.evento WHERE id = :'ev_re1'));
SELECT pg_temp.confere('C4 · o pacote mostra a ligação do reenvio com a recusada', :'ev_rej',
  (SELECT e ->> 'corrigeEventoId' FROM pg_temp.evento_no_pacote(:'ev_re1') e));
SELECT pg_temp.confere('C4 · a mesma recusa não se reenvia duas vezes', 'recusado|reenvio_invalido',
  (SELECT (r ->> 'situacao') || '|' || (r ->> 'erro') FROM pg_temp.reenviar(:'ev_re2', :'ev_rej') r));
SELECT pg_temp.confere('C4 · só se reenvia o que foi rejeitado', 'recusado|reenvio_invalido',
  (SELECT (r ->> 'situacao') || '|' || (r ->> 'erro') FROM pg_temp.reenviar(:'ev_re3', :'ev_pend') r));

SELECT pg_temp.confere('C4 · D-970 · o gerente sem exceção não decide a compra do campo, no banco', '42501',
  pg_temp.decide(:'ev_comp', :'ger'));
SELECT pg_temp.confere('C4 · D-971 · o capataz não decide o ajuste de estoque, no banco', '42501',
  pg_temp.decide(:'ev_ajus', :'cap'));
SELECT pg_temp.confere('C4 · D-971 · o gerente decide o ajuste de estoque', 'rejeitado',
  pg_temp.decide(:'ev_ajus', :'ger'));
SELECT pg_temp.confere('C4 · D-970 · o admin decide a compra do campo', 'rejeitado',
  pg_temp.decide(:'ev_comp', :'adm'));

SELECT pg_temp.confere('C4 · a realocação do recebimento é aceita',
  'aceito',
  (pg_temp.realocar(:'ev_real', :'ev_orig') ->> 'situacao'));
SELECT pg_temp.confere('C4 · o pedido original fica rejeitado junto com a realocação', 'rejeitado|Realocado no retiro de destino',
  (SELECT e.situacao || '|' || a.motivo FROM central.evento e
   JOIN central.evento_aprovacao a ON a.evento_id = e.id WHERE e.id = :'ev_orig'));

CREATE TEMP TABLE agregados_antes ON COMMIT DROP AS
  SELECT count(*) AS total FROM central.evento_agregado WHERE fazenda_id = :'faz';
SELECT pg_temp.confere('C4 · falha do segundo passo (pedido ainda pendente com realocação aceita): aprovar de novo é recusado',
  '23514|23514|aguardando_aprovacao',
  concat_ws('|', pg_temp.decide_como(:'ev_leg', :'adm', 'aprovado'), pg_temp.decide_como(:'ev_leg', :'ger', 'aprovado'),
    (SELECT situacao FROM central.evento WHERE id = :'ev_leg')));
SELECT pg_temp.confere('C4 · as cabeças não se movem duas vezes: nada é aplicado nem versionado na tentativa', 'true',
  ((SELECT count(*) FROM central.evento_agregado WHERE fazenda_id = :'faz') = (SELECT total FROM agregados_antes))::text);
SELECT pg_temp.confere('C4 · o pedido pendente com realocação aceita ainda pode ser rejeitado', 'rejeitado',
  pg_temp.decide_como(:'ev_leg', :'adm', 'rejeitado'));

SELECT pg_temp.confere('C4 · B4.2 · o sócio com aprovar desligado decide a compra do campo; o admin não sócio, não',
  'true|false|rejeitado|42501',
  concat_ws('|', central.decide_lancamento_do_campo(:'soc', :'faz', 'compra')::text,
    central.decide_lancamento_do_campo(:'nsoc', :'faz', 'compra')::text,
    pg_temp.decide_como(:'ev_soc', :'soc', 'rejeitado'), pg_temp.decide_como(:'ev_nsoc', :'nsoc', 'rejeitado')));

\ir replica_local/fim.sql
