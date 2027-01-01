BEGIN;

\set cap     'd1300000-0000-0000-0000-0000000000a1'
\set adm     'd1300000-0000-0000-0000-0000000000a2'
\set adm_b   'd1300000-0000-0000-0000-0000000000b1'
\set cli_a   'd1310000-0000-0000-0000-0000000000a1'
\set faz_a   'd1320000-0000-0000-0000-0000000000a1'
\set faz_b   'd1320000-0000-0000-0000-0000000000b1'
\set supl    'd1330000-0000-0000-0000-0000000000a1'
\set supl_b  'd1330000-0000-0000-0000-0000000000b1'
\set dist_1  'd1340000-0000-0000-0000-0000000000a1'
\set dist_2  'd1340000-0000-0000-0000-0000000000a2'
\set dist_3  'd1340000-0000-0000-0000-0000000000a3'
\set dist_4  'd1340000-0000-0000-0000-0000000000a4'
\set dist_5  'd1340000-0000-0000-0000-0000000000a5'
\set dist_b  'd1340000-0000-0000-0000-0000000000b1'
\set corr_0  'd1350000-0000-0000-0000-0000000000a0'
\set corr_1  'd1350000-0000-0000-0000-0000000000a1'
\set anul_5  'd1350000-0000-0000-0000-0000000000a5'
\set lote    'd1360000-0000-0000-0000-0000000000a1'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;

CREATE FUNCTION pg_temp.como(p_uid text, p_aal text) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'session_id', p_uid, 'role', 'authenticated', 'aal', p_aal)::text, true);
$$;

CREATE FUNCTION pg_temp.distribuicao(p_cocho text, p_suplemento text, p_sacos int) RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_object('cochoId', p_cocho, 'loteId', 'd1360000-0000-0000-0000-0000000000a1',
    'suplementoId', p_suplemento, 'sacos', p_sacos, 'instrucaoSacos', 2);
$$;

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES
  (:'cap', 'cap_valendo@teste.com', now()),
  (:'adm', 'adm_valendo@teste.com', now()),
  (:'adm_b', 'admb_valendo@teste.com', now());

INSERT INTO central.usuario (id, nome, tipo, ativo) VALUES
  (:'cap', 'Capataz da Fazenda', 'fazenda', true),
  (:'adm', 'Admin da Fazenda', 'fazenda', true),
  (:'adm_b', 'Admin de Outra Fazenda', 'fazenda', true);

INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli_a', 'Agropecuária Santa Rita Ltda', '11222333000181', 'juridica');

INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso) VALUES
  (:'faz_a', :'cli_a', 'Fazenda Santa Rita', 'Cáceres', 'MT', 'America/Cuiaba'),
  (:'faz_b', :'cli_a', 'Fazenda Vizinha', 'Cáceres', 'MT', 'America/Cuiaba');

INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil)
SELECT gen_random_uuid(), u.id::uuid, u.fazenda::uuid, u.perfil
FROM (VALUES (:'cap', :'faz_a', 'capataz'), (:'adm', :'faz_a', 'admin'), (:'adm_b', :'faz_b', 'admin')) AS u(id, fazenda, perfil);

INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
SELECT gen_random_uuid(), u.id::uuid, u.fazenda::uuid, 'usuario_fazenda', 'usuario_fazenda'
FROM (VALUES (:'cap', :'faz_a'), (:'adm', :'faz_a'), (:'adm_b', :'faz_b')) AS u(id, fazenda);

INSERT INTO central.suplemento (id, fazenda_id, nome, tipo, consumo_referencia_g) VALUES
  (:'supl', :'faz_a', 'Proteinado da seca 40', 'proteinado', 400),
  (:'supl_b', :'faz_b', 'Proteinado da vizinha', 'proteinado', 400);

INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao,
  situacao, regra_versao) VALUES
  (:'dist_1', :'faz_a', 'distribuicao', '2026-12-01', '2026-12-01 10:00:00+00', :'cap', 'app_campo',
   pg_temp.distribuicao('d1370000-0000-0000-0000-0000000000a1', :'supl', 10), 3, 'aceito', '1.0.0'),
  (:'dist_2', :'faz_a', 'distribuicao', '2026-12-02', '2026-12-02 10:00:00+00', :'cap', 'app_campo',
   pg_temp.distribuicao('d1370000-0000-0000-0000-0000000000a2', :'supl', 7), 3, 'aceito', '1.0.0'),
  (:'dist_3', :'faz_a', 'distribuicao', '2026-12-03', '2026-12-03 10:00:00+00', :'cap', 'app_campo',
   pg_temp.distribuicao('d1370000-0000-0000-0000-0000000000a3', :'supl', 9), 3, 'aceito', '1.0.0'),
  (:'dist_4', :'faz_a', 'distribuicao', '2026-12-04', '2026-12-04 10:00:00+00', :'cap', 'app_campo',
   pg_temp.distribuicao('d1370000-0000-0000-0000-0000000000a4', :'supl', 3), 3, 'aceito', '1.0.0'),
  (:'dist_5', :'faz_a', 'distribuicao', '2026-12-05', '2026-12-05 10:00:00+00', :'cap', 'app_campo',
   pg_temp.distribuicao('d1370000-0000-0000-0000-0000000000a5', :'supl', 11), 3, 'aceito', '1.0.0'),
  (:'dist_b', :'faz_b', 'distribuicao', '2026-12-01', '2026-12-01 10:00:00+00', :'adm_b', 'app_campo',
   pg_temp.distribuicao('d1370000-0000-0000-0000-0000000000b1', :'supl_b', 2), 3, 'aceito', '1.0.0');

INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, aparelho_id, payload,
  payload_versao, situacao, corrige_evento_id, regra_versao) VALUES
  (:'corr_0', :'faz_a', 'correcao', '2026-12-01', '2026-12-06 10:00:00+00', :'adm', 'central', 'central',
   pg_temp.distribuicao('d1370000-0000-0000-0000-0000000000a1', :'supl', 8), 3, 'aceito', :'dist_1', '1.0.0'),
  (:'corr_1', :'faz_a', 'correcao', '2026-12-01', '2026-12-07 10:00:00+00', :'adm', 'central', 'central',
   pg_temp.distribuicao('d1370000-0000-0000-0000-0000000000a1', :'supl', 4), 3, 'aceito', :'dist_1', '1.0.0');

INSERT INTO central.evento_aprovacao (fazenda_id, evento_id, decidido_por, decisao, motivo, decidido_em, payload_ajustado)
VALUES (:'faz_a', :'dist_2', :'adm', 'ajustado', 'contei de novo', '2026-12-02 12:00:00+00',
  pg_temp.distribuicao('d1370000-0000-0000-0000-0000000000a2', :'supl', 5));

INSERT INTO central.evento_revisao (fazenda_id, evento_id, motivo, resolvido_por, resolucao, resolvido_em,
  payload_ajustado, motivo_do_ajuste)
VALUES (:'faz_a', :'dist_3', 'conflito_versao', :'adm', 'ajustado', '2026-12-03 12:00:00+00',
  pg_temp.distribuicao('d1370000-0000-0000-0000-0000000000a3', :'supl', 6), 'o aparelho somou errado');

INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, aparelho_id, payload,
  payload_versao, situacao, anula_evento_id, regra_versao) VALUES
  (:'anul_5', :'faz_a', 'anulacao', '2026-12-05', '2026-12-06 11:00:00+00', :'adm', 'central', 'central',
   '{"regra":"distribuicao_repetida"}', 1, 'aceito', :'dist_5', '1.0.0');
UPDATE central.evento SET situacao = 'anulado' WHERE id = :'dist_5';

SELECT pg_temp.confere('D-951 · a correção aceita mais recente é o que vale na distribuição corrigida', '4|aceito',
  (SELECT (payload ->> 'sacos') || '|' || situacao FROM central.distribuicao_valendo WHERE id = :'dist_1'));
SELECT pg_temp.confere('D-206 · o valor ajustado na aprovação é o que vale', '5|aceito',
  (SELECT (payload ->> 'sacos') || '|' || situacao FROM central.distribuicao_valendo WHERE id = :'dist_2'));
SELECT pg_temp.confere('D-206 · o valor ajustado na revisão é o que vale', '6|aceito',
  (SELECT (payload ->> 'sacos') || '|' || situacao FROM central.distribuicao_valendo WHERE id = :'dist_3'));
SELECT pg_temp.confere('D-951 · a distribuição sem correção nem ajuste vale como foi lançada', '3|aceito',
  (SELECT (payload ->> 'sacos') || '|' || situacao FROM central.distribuicao_valendo WHERE id = :'dist_4'));
SELECT pg_temp.confere('D-1029 · a distribuição anulada continua anulada', '11|anulado',
  (SELECT (payload ->> 'sacos') || '|' || situacao FROM central.distribuicao_valendo WHERE id = :'dist_5'));
SELECT pg_temp.confere('D-709 · o original fica intacto no livro', '10|7|9',
  (SELECT string_agg(payload ->> 'sacos', '|' ORDER BY dia_fato) FROM central.evento
   WHERE id IN (:'dist_1', :'dist_2', :'dist_3')));
SELECT pg_temp.confere('D-951 · a correção e a anulação não aparecem como linha de distribuição', '5|0',
  (SELECT count(*)::text FROM central.distribuicao_valendo WHERE fazenda_id = :'faz_a') || '|' ||
  (SELECT count(*)::text FROM central.distribuicao_valendo WHERE id IN (:'corr_0', :'corr_1', :'anul_5')));
SELECT pg_temp.confere('D-951 · a view guarda o resto da linha do original', 'distribuicao|' || :'cap' || '|app_campo|3|2026-12-01',
  (SELECT tipo || '|' || autor_id || '|' || origem || '|' || payload_versao || '|' || dia_fato
   FROM central.distribuicao_valendo WHERE id = :'dist_1'));

SET LOCAL ROLE service_role;
SELECT pg_temp.confere('D-951 · D-206 · o consumo do motor soma o que vale e deixa a anulada de fora', '18',
  (SELECT sacos::text FROM central.consumo_de_suplementos_no_periodo(:'faz_a', '2026-11-01') WHERE suplemento_id = :'supl'));
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'cap', 'aal1');
SELECT pg_temp.confere('D-740 · quem vê a fazenda lê o que vale, com correção e ajustes', '4|5|6|3|11',
  (SELECT string_agg(payload ->> 'sacos', '|' ORDER BY dia_fato) FROM central.distribuicao_valendo));
SELECT pg_temp.como(:'adm_b', 'aal1');
SELECT pg_temp.confere('D-740 · quem não vê a fazenda não lê a linha dela', '0|1',
  (SELECT count(*)::text FROM central.distribuicao_valendo WHERE fazenda_id = :'faz_a') || '|' ||
  (SELECT count(*)::text FROM central.distribuicao_valendo));
RESET ROLE;

SELECT pg_temp.confere('D-740 · a view respeita o RLS (security_invoker) e anon não lê', 'true|false|true|true',
  (SELECT coalesce('security_invoker=true' = ANY (c.reloptions), false)::text FROM pg_class c
   WHERE c.oid = 'central.distribuicao_valendo'::regclass) || '|' ||
  has_table_privilege('anon', 'central.distribuicao_valendo', 'SELECT')::text || '|' ||
  has_table_privilege('authenticated', 'central.distribuicao_valendo', 'SELECT')::text || '|' ||
  has_table_privilege('service_role', 'central.distribuicao_valendo', 'SELECT')::text);

\ir replica_local/fim.sql
