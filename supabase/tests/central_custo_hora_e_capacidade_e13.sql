BEGIN;

\set cons   'e1360000-0000-0000-0000-0000000000c1'
\set cons_o 'e1360000-0000-0000-0000-0000000000c5'
\set gest   'e1360000-0000-0000-0000-0000000000c2'
\set gest_o 'e1360000-0000-0000-0000-0000000000c3'
\set dire   'e1360000-0000-0000-0000-0000000000c4'
\set dtec   'e1360000-0000-0000-0000-0000000000c6'
\set cli    'e1360000-0000-0000-0000-0000000000c7'
\set reg    'e1361000-0000-0000-0000-000000000001'
\set reg_o  'e1361000-0000-0000-0000-000000000002'
\set cli_a  'e1362000-0000-0000-0000-0000000000a1'
\set faz_a  'e1363000-0000-0000-0000-0000000000a1'
\set faz_b  'e1363000-0000-0000-0000-0000000000b1'
\set doc    'e1364000-0000-0000-0000-000000000001'
\set ver1   'e1364000-0000-0000-0000-000000000002'
\set ent1   'e1365000-0000-0000-0000-000000000001'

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
CREATE FUNCTION pg_temp.como(p_uid text, p_nivel text DEFAULT 'aal2') RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'session_id', p_uid, 'role', 'authenticated', 'aal', p_nivel)::text, true);
$$;
CREATE FUNCTION pg_temp.custos_que_le() RETURNS text LANGUAGE sql AS $$
  SELECT count(*)::text FROM central.custo_hora_do_consultor
$$;
CREATE FUNCTION pg_temp.custo_das_horas(p_competencia text DEFAULT '2026-12-01') RETURNS text LANGUAGE sql AS $$
  SELECT coalesce(string_agg(coalesce(custo_das_horas::text, '-'), ';'), 'vazio')
  FROM central.custo_das_horas_por_cliente(p_competencia::date)
$$;
CREATE FUNCTION pg_temp.definir(p_funcao text, p_autor text, p_usuario text, p_valor numeric, p_dia text DEFAULT '2026-12-01')
RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.tenta(format('SELECT central.%I(%L, %L, %L, %s, %L)',
    p_funcao, gen_random_uuid(), p_autor, p_usuario, p_valor, p_dia))
$$;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'h' || right(u, 4) || '@custo.teste', now()
FROM unnest(ARRAY[:'cons', :'cons_o', :'gest', :'gest_o', :'dire', :'dtec', :'cli']) AS u;
INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'cons', 'Consultora', 'maxima', true), (:'cons_o', 'Consultor de outra região', 'maxima', true),
  (:'gest', 'Gestor', 'maxima', true), (:'gest_o', 'Gestor de outra região', 'maxima', true),
  (:'dire', 'Diretoria', 'maxima', true), (:'dtec', 'Diretoria técnica', 'maxima', true),
  (:'cli', 'Cliente', 'fazenda', false);
INSERT INTO central.regiao (id, nome) VALUES (:'reg', 'Região do custo'), (:'reg_o', 'Outra região do custo');
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES (:'cli_a', 'Cliente H', '48370521000191', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, uf, fuso, regiao_id) VALUES
  (:'faz_a', :'cli_a', 'Fazenda H', 'MT', 'America/Cuiaba', :'reg'),
  (:'faz_b', :'cli_a', 'Fazenda H2', 'GO', 'America/Sao_Paulo', :'reg_o');
INSERT INTO central.equipe_maxima (id, usuario_id, papel, regiao_id) VALUES
  (gen_random_uuid(), :'cons', 'consultor', :'reg'), (gen_random_uuid(), :'cons_o', 'consultor', :'reg_o'),
  (gen_random_uuid(), :'gest', 'gestor', :'reg'), (gen_random_uuid(), :'gest_o', 'gestor', :'reg_o'),
  (gen_random_uuid(), :'dire', 'diretoria', NULL), (gen_random_uuid(), :'dtec', 'diretoria_tecnica', NULL);
INSERT INTO central.atribuicao_cliente (id, cliente_id, consultor_id, tipo, inicio) VALUES
  (gen_random_uuid(), :'cli_a', :'cons', 'responsavel', '2026-01-01');

INSERT INTO central.visita (id, fazenda_id, versao, consultor_id, dia, hora, objetivo, situacao, roteiro,
  km_inicial, km_final, checkin_em, checkout_em, relatorio) VALUES
  (gen_random_uuid(), :'faz_a', 1, :'cons', '2026-12-03', '08:00', 'Visita', 'concluida', '[]',
   10, 20, '2026-12-03T11:00:00Z', '2026-12-03T13:30:00Z', ''),
  (gen_random_uuid(), :'faz_a', 1, :'cons', '2026-11-28', '08:00', 'Visita de outro mês', 'concluida', '[]',
   10, 20, '2026-11-28T11:00:00Z', '2026-11-28T15:00:00Z', ''),
  (gen_random_uuid(), :'faz_b', 1, :'cons_o', '2026-12-04', '08:00', 'Visita da outra região', 'concluida', '[]',
   10, 20, '2026-12-04T11:00:00Z', '2026-12-04T12:00:00Z', '');
INSERT INTO central.documento (id, fazenda_id, tipo, ano) VALUES (:'doc', :'faz_a', 'pan', 2027);
INSERT INTO central.documento_versao (id, fazenda_id, documento_id, numero) VALUES (:'ver1', :'faz_a', :'doc', 1);
INSERT INTO central.entrega (id, fazenda_id, documento_versao_id, arquivo_caminho, arquivo_sha256, arquivo_bytes,
  entregue_por, entregue_em) VALUES
  (:'ent1', :'faz_a', :'ver1', :'faz_a' || '/' || :'ent1' || '.pdf', repeat('a', 64), 10, :'cons', '2026-12-05T15:00:00Z');

SELECT pg_temp.confere('D-638 · o gestor define a capacidade-alvo do consultor da região', 'ok',
  pg_temp.definir('guardar_capacidade_do_consultor', :'gest', :'cons', 140));
SELECT pg_temp.confere('D-638 · o gestor de outra região não define a capacidade', '42501',
  pg_temp.definir('guardar_capacidade_do_consultor', :'gest_o', :'cons', 120));
SELECT pg_temp.confere('o consultor não define a própria capacidade', '42501',
  pg_temp.definir('guardar_capacidade_do_consultor', :'cons', :'cons', 400));
SELECT pg_temp.confere('a diretoria define a capacidade de qualquer região', 'ok',
  pg_temp.definir('guardar_capacidade_do_consultor', :'dire', :'cons_o', 70));
SELECT pg_temp.confere('a capacidade gravada fica com o autor', '140.0|' || :'gest',
  (SELECT horas_por_mes || '|' || autor_id FROM central.capacidade_do_consultor WHERE usuario_id = :'cons'));

SELECT pg_temp.confere('D-1030 · o gestor não define o custo-hora', '42501',
  pg_temp.definir('guardar_custo_hora_do_consultor', :'gest', :'cons', 100));
SELECT pg_temp.confere('D-1038 · a diretoria técnica não define o custo-hora', '42501',
  pg_temp.definir('guardar_custo_hora_do_consultor', :'dtec', :'cons', 100));
SELECT pg_temp.confere('D-1030 · a diretoria define o custo-hora', 'ok',
  pg_temp.definir('guardar_custo_hora_do_consultor', :'dire', :'cons', 100));
SELECT pg_temp.confere('custo-hora acima do limite é recusado', '23514',
  pg_temp.definir('guardar_custo_hora_do_consultor', :'dire', :'cons', 20000));
SELECT pg_temp.confere('o custo-hora da mesma data não é sobrescrito: vira outra data', '23505',
  pg_temp.definir('guardar_custo_hora_do_consultor', :'dire', :'cons', 120));
SELECT pg_temp.confere('a diretoria define um novo custo-hora com outra vigência', 'ok',
  pg_temp.definir('guardar_custo_hora_do_consultor', :'dire', :'cons', 200, '2026-12-05'));
SELECT pg_temp.confere('D-1030 · a taxa não vai para a auditoria, que a equipe toda lê', '0',
  (SELECT count(*)::text FROM central.auditoria WHERE tabela = 'custo_hora_do_consultor'));

SET ROLE authenticated;
SELECT pg_temp.como(:'dire');
SELECT pg_temp.confere('D-1030 · a diretoria lê o custo-hora', '2', pg_temp.custos_que_le());
SELECT pg_temp.como(:'gest');
SELECT pg_temp.confere('D-1030 · o gestor não lê a tabela do custo-hora', '0', pg_temp.custos_que_le());
SELECT pg_temp.como(:'dtec');
SELECT pg_temp.confere('D-1038 · a diretoria técnica não lê a tabela do custo-hora', '0', pg_temp.custos_que_le());
SELECT pg_temp.como(:'cli');
SELECT pg_temp.confere('D-1038 · o cliente não lê a tabela do custo-hora', '0', pg_temp.custos_que_le());
SELECT pg_temp.como(:'cons');
SELECT pg_temp.confere('D-1030 · o consultor não lê o próprio custo-hora', '0', pg_temp.custos_que_le());
SELECT pg_temp.como(:'dire', 'aal1');
SELECT pg_temp.confere('D-740 · sem segundo fator nem a diretoria lê o custo-hora', '0', pg_temp.custos_que_le());

SELECT pg_temp.como(:'gest');
SELECT pg_temp.confere('D-1038 · o gestor da região não recebe o custo das horas de nenhum cliente', 'vazio',
  pg_temp.custo_das_horas());
SELECT pg_temp.como(:'dtec');
SELECT pg_temp.confere('D-1038 · a diretoria técnica não recebe o custo das horas de nenhum cliente', 'vazio',
  pg_temp.custo_das_horas());
SELECT pg_temp.como(:'cli');
SELECT pg_temp.confere('D-1038 · o cliente não recebe o custo das horas', 'vazio', pg_temp.custo_das_horas());
SELECT pg_temp.confere('a competência é o mês inteiro: um dia solto é recusado', '22023',
  pg_temp.tenta('SELECT * FROM central.custo_das_horas_por_cliente(''2026-12-05'')'));
SELECT pg_temp.como(:'gest_o');
SELECT pg_temp.confere('D-1038 · o gestor de outra região também não recebe custo', 'vazio', pg_temp.custo_das_horas());
SELECT pg_temp.como(:'dire');
SELECT pg_temp.confere('a diretoria recebe o cliente inteiro; consultor sem custo-hora deixa o custo sem base', '-',
  pg_temp.custo_das_horas());
SELECT pg_temp.confere('trocar a competência não lê taxa de fora dela: novembro sem custo-hora vigente fica sem base', '-',
  pg_temp.custo_das_horas('2026-11-01'));
RESET ROLE;
SELECT pg_temp.confere('a diretoria define o custo-hora do consultor da outra região', 'ok',
  pg_temp.definir('guardar_custo_hora_do_consultor', :'dire', :'cons_o', 50));
SET ROLE authenticated;
SELECT pg_temp.como(:'dire');
SELECT pg_temp.confere(
  'D-1038 · a diretoria recebe o custo das horas com a taxa vigente em cada dia: 2,5 h × 100 + 4 h × 200 + 1 h × 50',
  '1100.00', pg_temp.custo_das_horas());
SELECT pg_temp.como(:'dire', 'aal1');
SELECT pg_temp.confere('D-740 · sem segundo fator nem a diretoria recebe custo', 'vazio', pg_temp.custo_das_horas());
SELECT pg_temp.como(:'cons');
SELECT pg_temp.confere('o consultor não recebe custo', 'vazio', pg_temp.custo_das_horas());
SELECT pg_temp.como(:'gest', 'aal1');
SELECT pg_temp.confere('D-740 · sem segundo fator o gestor não recebe custo', 'vazio', pg_temp.custo_das_horas());
SELECT pg_temp.como(:'gest');
SELECT pg_temp.confere('o tempo-padrão interno não pode ser chamado de fora', '42501',
  pg_temp.tenta('SELECT * FROM central.tempo_padrao_de_escritorio()'));
RESET ROLE;

SELECT pg_temp.confere('D-1030 · a função recebe só a competência e devolve só cliente e custo: sem consultor, sem horas, sem taxa',
  'p_competencia:IN;cliente_id:OUT;custo_das_horas:OUT',
  (SELECT string_agg(p.parameter_name || ':' || p.parameter_mode, ';' ORDER BY p.ordinal_position)
   FROM information_schema.parameters p
   JOIN information_schema.routines r ON r.specific_name = p.specific_name AND r.specific_schema = p.specific_schema
   WHERE r.routine_schema = 'central' AND r.routine_name = 'custo_das_horas_por_cliente'));

\ir replica_local/fim.sql
