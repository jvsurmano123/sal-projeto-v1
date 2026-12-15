BEGIN;

\set adm  'c4e00000-0000-0000-0000-0000000000a1'
\set ger  'c4e00000-0000-0000-0000-0000000000a2'
\set vaq  'c4e00000-0000-0000-0000-0000000000a3'
\set dono 'c4e00000-0000-0000-0000-0000000000a4'
\set cli  'c4e10000-0000-0000-0000-000000000001'
\set faz  'c4e20000-0000-0000-0000-000000000001'
\set ev_compra   'c4e30000-0000-0000-0000-000000000001'
\set ev_abate    'c4e30000-0000-0000-0000-000000000002'
\set ev_ajuste   'c4e30000-0000-0000-0000-000000000003'
\set ev_venda    'c4e30000-0000-0000-0000-000000000004'
\set ev_proprio  'c4e30000-0000-0000-0000-000000000005'
\set ev_transf   'c4e30000-0000-0000-0000-000000000006'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;

CREATE FUNCTION pg_temp.ajusta(p_evento text, p_decisor text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  RETURN central.ajustar_lancamento_do_campo(p_evento::uuid, 'c4e20000-0000-0000-0000-000000000001', p_decisor::uuid,
    'contagem refeita', '{}'::jsonb, gen_random_uuid(), ARRAY[]::text[], '{}'::jsonb, 0, now()) ->> 'situacao';
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;

CREATE FUNCTION pg_temp.decide(p_evento text, p_decisor text, p_decisao text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  RETURN central.decidir_lancamento_do_campo(p_evento::uuid, 'c4e20000-0000-0000-0000-000000000001', p_decisor::uuid,
    p_decisao, 'conferido', ARRAY[]::text[], '{}'::jsonb, 0, now()) ->> 'situacao';
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'c4e' || right(u, 4) || '@excecao.teste', now() FROM unnest(ARRAY[:'adm', :'ger', :'vaq', :'dono']) AS u;
INSERT INTO central.usuario (id, nome, tipo) VALUES
  (:'adm', 'Admin que também é dono, com aprovar desligado', 'fazenda'),
  (:'ger', 'Gerente com aprovar ligado', 'fazenda'),
  (:'vaq', 'Vaqueiro que lançou', 'fazenda'),
  (:'dono', 'Dono sem exceção', 'fazenda');
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli', 'Agropecuária Exceção do Campo', '42420000000150', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso) VALUES
  (:'faz', :'cli', 'Fazenda Exceção do Campo', 'Cáceres', 'MT', 'America/Cuiaba');
INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil, retiros, excecoes) VALUES
  (gen_random_uuid(), :'adm', :'faz', 'admin', '{}', '[{"permissao":"aprovar","estado":"desliga"}]'),
  (gen_random_uuid(), :'ger', :'faz', 'gerente', '{}', '[{"permissao":"aprovar","estado":"liga"}]'),
  (gen_random_uuid(), :'vaq', :'faz', 'vaqueiro', '{}', '[]'),
  (gen_random_uuid(), :'dono', :'faz', 'admin', '{}', '[]');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
SELECT gen_random_uuid(), v.usuario::uuid, :'faz', v.papel, v.origem
FROM (VALUES
  (:'adm', 'usuario_fazenda', 'usuario_fazenda'), (:'adm', 'dono_cliente', 'cliente_socio'),
  (:'ger', 'usuario_fazenda', 'usuario_fazenda'), (:'vaq', 'usuario_fazenda', 'usuario_fazenda'),
  (:'dono', 'usuario_fazenda', 'usuario_fazenda'), (:'dono', 'dono_cliente', 'cliente_socio')) AS v(usuario, papel, origem)
ON CONFLICT ON CONSTRAINT vinculo_fazenda_usuario_id_fazenda_id_papel_vinculo_uq DO NOTHING;

INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao,
  situacao, regra_versao)
SELECT e.id::uuid, :'faz', e.tipo, '2026-12-01', '2026-12-01 10:00:00+00', e.autor::uuid, 'app_campo', '{}', 1,
  'aguardando_aprovacao', '1.0.0'
FROM (VALUES
  (:'ev_compra', 'compra', :'vaq'), (:'ev_abate', 'abate', :'vaq'), (:'ev_ajuste', 'estoque_ajuste', :'vaq'),
  (:'ev_venda', 'venda', :'vaq'), (:'ev_proprio', 'abate', :'ger'), (:'ev_transf', 'transferencia', :'vaq')
) AS e(id, tipo, autor);

SET LOCAL ROLE service_role;

SELECT pg_temp.confere('C4 · B4.1 · com aprovar desligado, o admin que também é dono não decide compra, abate, ajuste nem venda',
  '42501|42501|42501|42501',
  concat_ws('|', pg_temp.decide(:'ev_compra', :'adm', 'aprovado'), pg_temp.decide(:'ev_abate', :'adm', 'rejeitado'),
    pg_temp.decide(:'ev_ajuste', :'adm', 'aprovado'), pg_temp.decide(:'ev_venda', :'adm', 'rejeitado')));
SELECT pg_temp.confere('C4 · a recusa pela exceção não muda a situação do lançamento', 'aguardando_aprovacao',
  (SELECT situacao FROM central.evento WHERE id = :'ev_compra'));
SELECT pg_temp.confere('C4 · D-991 · ninguém decide o próprio lançamento, nem com aprovar ligado', '42501',
  pg_temp.decide(:'ev_proprio', :'ger', 'rejeitado'));
SELECT pg_temp.confere('C4 · B4.1 · com aprovar desligado, ajustar também é recusado; o próprio autor não ajusta',
  '42501|42501', concat_ws('|', pg_temp.ajusta(:'ev_ajuste', :'adm'), pg_temp.ajusta(:'ev_proprio', :'ger')));
SELECT pg_temp.confere('C4 · não regressão: com aprovar ligado, o gerente segue decidindo a compra do campo', 'rejeitado',
  pg_temp.decide(:'ev_compra', :'ger', 'rejeitado'));
SELECT pg_temp.confere('C4 · não regressão: o dono sem exceção segue decidindo o abate', 'rejeitado',
  pg_temp.decide(:'ev_abate', :'dono', 'rejeitado'));
SELECT pg_temp.confere('C4 · a transferência segue a regra do capataz do destino, fora da exceção', 'rejeitado',
  pg_temp.decide(:'ev_transf', :'adm', 'rejeitado'));

\ir replica_local/fim.sql
