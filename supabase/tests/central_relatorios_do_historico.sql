BEGIN;

\set u1 'ce100000-0000-4000-8000-000000000001'
\set u2 'ce100000-0000-4000-8000-000000000002'
\set cli 'ce200000-0000-4000-8000-000000000001'
\set faz_a 'ce300000-0000-4000-8000-000000000001'
\set faz_b 'ce300000-0000-4000-8000-000000000002'
\set e_dentro 'ce400000-0000-4000-8000-000000000001'
\set e_fora 'ce400000-0000-4000-8000-000000000002'
\set e_outra 'ce400000-0000-4000-8000-000000000003'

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
VALUES (:'u1', 'relatorio1@e16.teste', now()), (:'u2', 'relatorio2@e16.teste', now());
INSERT INTO central.usuario (id, nome, tipo) VALUES (:'u1', 'Dono A', 'fazenda'), (:'u2', 'Dono B', 'fazenda');
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES (:'cli', 'Cliente E16', '48370521000191', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, uf, fuso)
VALUES (:'faz_a', :'cli', 'Fazenda A', 'MT', 'America/Cuiaba'), (:'faz_b', :'cli', 'Fazenda B', 'MT', 'America/Cuiaba');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
VALUES (gen_random_uuid(), :'u1', :'faz_a', 'dono_cliente', 'cliente_socio'),
       (gen_random_uuid(), :'u2', :'faz_b', 'dono_cliente', 'cliente_socio');
INSERT INTO central.configuracao_da_fazenda (id, fazenda_id, versao, peso_do_saco_kg, capacidade_do_veiculo_kg)
VALUES (:'faz_a', :'faz_a', 1, 25, 6000), (:'faz_b', :'faz_b', 1, 25, 6000);

INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao, situacao, regra_versao)
VALUES
  (:'e_dentro', :'faz_a', 'distribuicao', '2026-11-10', '2026-11-10 10:00:00+00', :'u1', 'central', '{"cochoId":"ce500000-0000-4000-8000-000000000001","loteId":"ce500000-0000-4000-8000-000000000002","suplementoId":"ce500000-0000-4000-8000-000000000003","sacos":10,"instrucaoSacos":1,"modo":"hoje","detalhes":{"cochoRuim":false,"reservatorio":null,"observacao":null,"local":null}}', 1, 'aceito', 'teste'),
  (:'e_fora', :'faz_a', 'distribuicao', '2026-10-10', '2026-10-10 10:00:00+00', :'u1', 'central', '{"cochoId":"ce500000-0000-4000-8000-000000000001","loteId":"ce500000-0000-4000-8000-000000000002","suplementoId":"ce500000-0000-4000-8000-000000000003","sacos":9,"instrucaoSacos":1,"modo":"hoje","detalhes":{"cochoRuim":false,"reservatorio":null,"observacao":null,"local":null}}', 1, 'aceito', 'teste'),
  (:'e_outra', :'faz_b', 'distribuicao', '2026-11-10', '2026-11-10 10:00:00+00', :'u2', 'central', '{"cochoId":"ce500000-0000-4000-8000-000000000004","loteId":"ce500000-0000-4000-8000-000000000005","suplementoId":"ce500000-0000-4000-8000-000000000003","sacos":8,"instrucaoSacos":1,"modo":"hoje","detalhes":{"cochoRuim":false,"reservatorio":null,"observacao":null,"local":null}}', 1, 'aceito', 'teste');

SET ROLE authenticated;
SELECT pg_temp.como(:'u1');
SELECT pg_temp.confere('E16.2 · o relatório vê o lançamento dentro do período e da fazenda', '1',
  (SELECT count(*)::text FROM central.evento
   WHERE fazenda_id = :'faz_a' AND tipo = 'distribuicao'
     AND dia_fato >= '2026-11-01' AND dia_fato <= '2026-11-30'
     AND situacao IN ('aceito', 'em_revisao', 'aguardando_aprovacao')));
SELECT pg_temp.confere('E16.2 · o relatório não vê o lançamento fora do período', '0',
  (SELECT count(*)::text FROM central.evento
   WHERE id = :'e_fora' AND fazenda_id = :'faz_a' AND tipo = 'distribuicao'
     AND dia_fato >= '2026-11-01' AND dia_fato <= '2026-11-30'
     AND situacao IN ('aceito', 'em_revisao', 'aguardando_aprovacao')));
SELECT pg_temp.confere('E16.2 · o relatório não vê o lançamento de outra fazenda', '0',
  (SELECT count(*)::text FROM central.evento
   WHERE fazenda_id = :'faz_b' AND tipo = 'distribuicao'
     AND dia_fato >= '2026-11-01' AND dia_fato <= '2026-11-30'));
SELECT pg_temp.confere('E16.2 · o relatório lê o peso do saco da própria fazenda', '25.00',
  (SELECT peso_do_saco_kg::text FROM central.configuracao_da_fazenda WHERE fazenda_id = :'faz_a'));
SELECT pg_temp.confere('E16.2 · o relatório não lê a configuração de outra fazenda', '0',
  (SELECT count(*)::text FROM central.configuracao_da_fazenda WHERE fazenda_id = :'faz_b'));
RESET ROLE;

SET ROLE authenticated;
SELECT pg_temp.como(:'u2');
SELECT pg_temp.confere('E16.2 · a outra fazenda não vê o lançamento do dono A', '0',
  (SELECT count(*)::text FROM central.evento
   WHERE fazenda_id = :'faz_a' AND tipo = 'distribuicao'
     AND dia_fato >= '2026-11-01' AND dia_fato <= '2026-11-30'));
RESET ROLE;

\ir replica_local/fim.sql
