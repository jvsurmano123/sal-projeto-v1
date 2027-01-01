BEGIN;

\set cons_a  'f0000000-0000-0000-0000-0000000000a1'
\set cli_a   'f1000000-0000-0000-0000-0000000000a1'
\set faz_a   'f2000000-0000-0000-0000-0000000000a1'
\set pas_1   'f5000000-0000-0000-0000-000000000001'
\set pas_2   'f5000000-0000-0000-0000-000000000002'
\set ret_a   'f4000000-0000-0000-0000-0000000000a1'
\set pas_c   'f5000000-0000-0000-0000-0000000000c1'
\set lot_1   'f6000000-0000-0000-0000-000000000001'
\set lot_2   'f6000000-0000-0000-0000-000000000002'
\set lot_3   'f6000000-0000-0000-0000-000000000003'
\set evt_1   'f8000000-0000-0000-0000-000000000001'
\set lote_1  'f9000000-0000-0000-0000-000000000001'
\set a_revisar '5a000002-0000-4000-8000-000000000099'
\set sup_1   'fa000000-0000-0000-0000-000000000001'
\set sup_2   'fa000000-0000-0000-0000-000000000002'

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

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (:'cons_a', 'cons_a@importacao.teste', now());
INSERT INTO central.usuario (id, nome, tipo, ativo) VALUES (:'cons_a', 'Consultora da importação', 'maxima', true);

SET LOCAL ROLE service_role;

SELECT pg_temp.confere('D-833 · a importação cria cliente provisório só com o nome da fazenda, sem CPF/CNPJ', 'ok',
  pg_temp.tenta(format($s$INSERT INTO central.cliente (id, nome, provisorio) VALUES (%L, 'Fazenda Exemplo', true)$s$, :'cli_a')));

SELECT pg_temp.confere('D-833 · cliente que não é provisório continua exigindo CPF/CNPJ e tipo de pessoa', '23514|23514',
  pg_temp.tenta($s$INSERT INTO central.cliente (id, nome) VALUES (gen_random_uuid(), 'Cliente sem documento')$s$) || '|' ||
  pg_temp.tenta(format($s$UPDATE central.cliente SET provisorio = false WHERE id = %L$s$, :'cli_a')));

SELECT pg_temp.confere('D-833 · o consultor completa o cliente provisório com documento válido e tira a marca', '23514|ok',
  pg_temp.tenta(format($s$UPDATE central.cliente SET cpf_cnpj = '123', tipo_pessoa = 'fisica' WHERE id = %L$s$, :'cli_a')) || '|' ||
  pg_temp.tenta(format(
    $s$UPDATE central.cliente SET cpf_cnpj = '11222333000181', tipo_pessoa = 'juridica', provisorio = false WHERE id = %L$s$,
    :'cli_a')));

RESET ROLE;
INSERT INTO central.fazenda (id, cliente_id, nome, fuso) VALUES (:'faz_a', :'cli_a', 'Fazenda Exemplo', 'America/Sao_Paulo');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem) VALUES
  ('f7000000-0000-0000-0000-000000000001', :'cons_a', :'faz_a', 'consultor_responsavel', 'atribuicao_cliente');
INSERT INTO central.retiro (id, fazenda_id, nome) VALUES (:'ret_a', :'faz_a', 'Retiro Sede');
INSERT INTO central.pasto (id, fazenda_id, retiro_id, nome) VALUES (:'pas_c', :'faz_a', :'ret_a', 'Pasto escolhido');
INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao, situacao, regra_versao)
VALUES (:'evt_1', :'faz_a', 'lote_criado', '2026-03-02', '2026-03-02 12:00:00+00', :'cons_a', 'migracao', '{"codigo":"L-0001"}', 1,
  'aceito', '322.1');
INSERT INTO central.lote (id, fazenda_id, codigo, nome, local_tipo, local_id, criado_por_evento_id)
VALUES (:'lote_1', :'faz_a', 'L-0001', 'Rebanho misto', 'pasto', :'pas_c', :'evt_1');
SET LOCAL ROLE service_role;

SELECT pg_temp.confere('D-830 · pasto sem forrageira mapeada entra na revisão como pendente, sem revisor', 'ok|ok',
  pg_temp.tenta(format(
    $s$INSERT INTO migracao.revisao_forrageira_pasto (id, fazenda_id, pasto_origem_id, revisor_id, revisado_em)
      VALUES (gen_random_uuid(), %L, %L, NULL, NULL)$s$, :'faz_a', :'pas_1')) || '|' ||
  pg_temp.tenta(format(
    $s$INSERT INTO migracao.revisao_forrageira_pasto (id, fazenda_id, pasto_origem_id, forrageira_codigo, revisor_id, revisado_em)
      VALUES (gen_random_uuid(), %L, %L, 'braquiarao', NULL, NULL)$s$, :'faz_a', :'pas_2')));

SELECT pg_temp.confere('D-830 · revisão só fica revisada com a forrageira escolhida, o revisor e a hora', '23514|23514|ok',
  pg_temp.tenta(format(
    $s$UPDATE migracao.revisao_forrageira_pasto SET revisor_id = %L, revisado_em = now() WHERE pasto_origem_id = %L$s$,
    :'cons_a', :'pas_1')) || '|' ||
  pg_temp.tenta(format(
    $s$UPDATE migracao.revisao_forrageira_pasto SET forrageira_codigo = 'mombaca', revisor_id = %L, revisado_em = NULL
       WHERE pasto_origem_id = %L$s$, :'cons_a', :'pas_1')) || '|' ||
  pg_temp.tenta(format(
    $s$UPDATE migracao.revisao_forrageira_pasto SET forrageira_codigo = 'mombaca', revisor_id = %L, revisado_em = now()
       WHERE pasto_origem_id = %L$s$, :'cons_a', :'pas_1')));

SELECT pg_temp.confere('D-913 · a AEE da revisão é fração entre 0 e 1', '23514|23514|ok',
  pg_temp.tenta(format($s$UPDATE migracao.revisao_forrageira_pasto SET aee_fracao = 0 WHERE pasto_origem_id = %L$s$, :'pas_2')) || '|' ||
  pg_temp.tenta(format($s$UPDATE migracao.revisao_forrageira_pasto SET aee_fracao = 1.2 WHERE pasto_origem_id = %L$s$, :'pas_2')) || '|' ||
  pg_temp.tenta(format($s$UPDATE migracao.revisao_forrageira_pasto SET aee_fracao = 0.85 WHERE pasto_origem_id = %L$s$, :'pas_2')));

SELECT pg_temp.confere('D-830 · lote sem categoria entra na revisão como pendente: sem revisor, categoria, sexo nem era', 'ok|ok',
  pg_temp.tenta(format(
    $s$INSERT INTO migracao.revisao_categoria_lote (id, fazenda_id, lote_origem_id, linha, texto_origem, cabecas, revisor_id, revisado_em)
      VALUES (gen_random_uuid(), %L, %L, 1, 'Rebanho misto', 20, NULL, NULL)$s$, :'faz_a', :'lot_1')) || '|' ||
  pg_temp.tenta(format(
    $s$INSERT INTO migracao.revisao_categoria_lote (id, fazenda_id, lote_origem_id, linha, cabecas, revisor_id, revisado_em)
      VALUES (gen_random_uuid(), %L, %L, 1, 0, NULL, NULL)$s$, :'faz_a', :'lot_3')));

SELECT pg_temp.confere('D-830 · a revisão de lote só fica revisada com categoria, sexo, era, revisor e hora', '23514|23514|ok',
  pg_temp.tenta(format(
    $s$UPDATE migracao.revisao_categoria_lote SET revisor_id = %L, revisado_em = now() WHERE lote_origem_id = %L$s$,
    :'cons_a', :'lot_1')) || '|' ||
  pg_temp.tenta(format(
    $s$UPDATE migracao.revisao_categoria_lote SET categoria_codigo = 'garrote', sexo = 'macho', revisor_id = %L, revisado_em = now()
       WHERE lote_origem_id = %L$s$, :'cons_a', :'lot_1')) || '|' ||
  pg_temp.tenta(format(
    $s$UPDATE migracao.revisao_categoria_lote SET categoria_codigo = 'garrote', sexo = 'macho', era = '2025-08-01', revisor_id = %L,
       revisado_em = now() WHERE lote_origem_id = %L$s$, :'cons_a', :'lot_1')));

SELECT pg_temp.confere('D-844 · lote sem pasto fica pendente com motivo sem_local e só é revisado com o pasto escolhido', 'ok|23514|ok|23514',
  pg_temp.tenta(format(
    $s$INSERT INTO migracao.revisao_categoria_lote (id, fazenda_id, lote_origem_id, linha, motivo, categoria_codigo, sexo, cabecas,
       revisor_id, revisado_em) VALUES (gen_random_uuid(), %L, %L, 1, 'sem_local', 'touro', 'macho', 1, NULL, NULL)$s$,
    :'faz_a', :'lot_2')) || '|' ||
  pg_temp.tenta(format(
    $s$UPDATE migracao.revisao_categoria_lote SET era = '2020-12-01', revisor_id = %L, revisado_em = now() WHERE lote_origem_id = %L$s$,
    :'cons_a', :'lot_2')) || '|' ||
  pg_temp.tenta(format(
    $s$UPDATE migracao.revisao_categoria_lote SET era = '2020-12-01', pasto_id = %L, revisor_id = %L, revisado_em = now()
       WHERE lote_origem_id = %L$s$, :'pas_c', :'cons_a', :'lot_2')) || '|' ||
  pg_temp.tenta(format(
    $s$UPDATE migracao.revisao_categoria_lote SET motivo = 'outro' WHERE lote_origem_id = %L$s$, :'lot_2')));

SELECT pg_temp.confere('D-043 · composição sem sexo só quando a era é estimada; com sexo, a composição segue normal', '23514|ok|ok',
  pg_temp.tenta(format(
    $s$INSERT INTO central.lote_composicao (id, fazenda_id, lote_id, categoria_id, sexo, era, era_estimada, cabecas)
      VALUES (gen_random_uuid(), %L, %L, %L, NULL, '2024-12-01', false, 20)$s$, :'faz_a', :'lote_1', :'a_revisar')) || '|' ||
  pg_temp.tenta(format(
    $s$INSERT INTO central.lote_composicao (id, fazenda_id, lote_id, categoria_id, sexo, era, era_estimada, cabecas)
      VALUES (gen_random_uuid(), %L, %L, %L, NULL, '2024-12-01', true, 20)$s$, :'faz_a', :'lote_1', :'a_revisar')) || '|' ||
  pg_temp.tenta(format(
    $s$INSERT INTO central.lote_composicao (id, fazenda_id, lote_id, categoria_id, sexo, era, era_estimada, cabecas)
      VALUES (gen_random_uuid(), %L, %L, %L, 'macho', '2024-12-01', false, 5)$s$, :'faz_a', :'lote_1', :'a_revisar')));

SELECT pg_temp.confere('D-043 · suplemento importado sem tipo reconhecido nem consumo de referência fica vazio, nunca inventado', 'ok|ok|23514|23514',
  pg_temp.tenta(format(
    $s$INSERT INTO central.suplemento (id, fazenda_id, nome, tipo, consumo_referencia_g) VALUES (%L, %L, 'Sal pronto da loja', NULL, NULL)$s$,
    :'sup_1', :'faz_a')) || '|' ||
  pg_temp.tenta(format(
    $s$INSERT INTO central.suplemento (id, fazenda_id, nome, tipo, consumo_referencia_g) VALUES (%L, %L, 'Mineral 80', 'mineral', 80)$s$,
    :'sup_2', :'faz_a')) || '|' ||
  pg_temp.tenta(format(
    $s$INSERT INTO central.suplemento (id, fazenda_id, nome, tipo) VALUES (gen_random_uuid(), %L, 'Sal grosso', 'sal')$s$, :'faz_a')) || '|' ||
  pg_temp.tenta(format(
    $s$INSERT INTO central.suplemento (id, fazenda_id, nome, consumo_referencia_g) VALUES (gen_random_uuid(), %L, 'Zero', 0)$s$, :'faz_a')));

SELECT pg_temp.confere('spec 0006 P-02 · o suplemento atual do lote fica no migracao com a categoria, um por lote de origem', 'ok|ok|23505',
  pg_temp.tenta(format(
    $s$INSERT INTO migracao.suplemento_atual_lote (id, fazenda_id, lote_origem_id, lote_id, categoria_codigo, suplemento_id)
      VALUES (gen_random_uuid(), %L, %L, %L, 'garrote', %L)$s$, :'faz_a', :'lot_1', :'lote_1', :'sup_2')) || '|' ||
  pg_temp.tenta(format(
    $s$INSERT INTO migracao.suplemento_atual_lote (id, fazenda_id, lote_origem_id, lote_id, categoria_codigo, suplemento_id)
      VALUES (gen_random_uuid(), %L, %L, NULL, NULL, %L)$s$, :'faz_a', :'lot_2', :'sup_1')) || '|' ||
  pg_temp.tenta(format(
    $s$INSERT INTO migracao.suplemento_atual_lote (id, fazenda_id, lote_origem_id, categoria_codigo, suplemento_id)
      VALUES (gen_random_uuid(), %L, %L, 'garrote', %L)$s$, :'faz_a', :'lot_1', :'sup_2')));

SELECT pg_temp.confere('spec 0006 P-02 · a_revisar não é categoria de uso atual e o registro não se apaga', '23514|42501',
  pg_temp.tenta(format(
    $s$INSERT INTO migracao.suplemento_atual_lote (id, fazenda_id, lote_origem_id, categoria_codigo, suplemento_id)
      VALUES (gen_random_uuid(), %L, %L, 'a_revisar', %L)$s$, :'faz_a', :'lot_3', :'sup_2')) || '|' ||
  pg_temp.tenta($s$DELETE FROM migracao.suplemento_atual_lote$s$));

SELECT pg_temp.confere('#321 · controller sem par claro fica na revisao_consultor, uma por perfil, e a fazenda acompanha o motivo',
  'ok|ok|23505|23514|23514',
  pg_temp.tenta($s$INSERT INTO migracao.revisao_consultor (id, perfil_origem_id, motivo)
    VALUES (gen_random_uuid(), 'fb000000-0000-0000-0000-000000000001', 'sem_fazenda')$s$) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO migracao.revisao_consultor (id, perfil_origem_id, motivo, fazenda_id)
    VALUES (gen_random_uuid(), 'fb000000-0000-0000-0000-000000000002', 'sem_email', %L)$s$, :'faz_a')) || '|' ||
  pg_temp.tenta($s$INSERT INTO migracao.revisao_consultor (id, perfil_origem_id, motivo)
    VALUES (gen_random_uuid(), 'fb000000-0000-0000-0000-000000000001', 'sem_fazenda')$s$) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO migracao.revisao_consultor (id, perfil_origem_id, motivo, fazenda_id)
    VALUES (gen_random_uuid(), 'fb000000-0000-0000-0000-000000000003', 'sem_fazenda', %L)$s$, :'faz_a')) || '|' ||
  pg_temp.tenta($s$INSERT INTO migracao.revisao_consultor (id, perfil_origem_id, motivo)
    VALUES (gen_random_uuid(), 'fb000000-0000-0000-0000-000000000004', 'adivinhado')$s$));

SELECT pg_temp.confere('#321 · revisão de responsável (vários na fazenda, cliente com responsável) exige o consultor já criado',
  '23514|ok|23514',
  pg_temp.tenta(format($s$INSERT INTO migracao.revisao_consultor (id, perfil_origem_id, motivo, fazenda_id)
    VALUES (gen_random_uuid(), 'fb000000-0000-0000-0000-000000000005', 'varios_na_fazenda', %L)$s$, :'faz_a')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO migracao.revisao_consultor (id, perfil_origem_id, motivo, fazenda_id, usuario_id)
    VALUES (gen_random_uuid(), 'fb000000-0000-0000-0000-000000000005', 'cliente_com_responsavel', %L, %L)$s$, :'faz_a', :'cons_a')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO migracao.revisao_consultor (id, perfil_origem_id, motivo, fazenda_id, usuario_id)
    VALUES (gen_random_uuid(), 'fb000000-0000-0000-0000-000000000006', 'sem_email', %L, %L)$s$, :'faz_a', :'cons_a')));

SELECT pg_temp.confere('#321 · a revisão de consultor se resolve com a hora e nunca se apaga', 'ok|42501',
  pg_temp.tenta($s$UPDATE migracao.revisao_consultor SET resolvida_em = now()
    WHERE perfil_origem_id = 'fb000000-0000-0000-0000-000000000001'$s$) || '|' ||
  pg_temp.tenta($s$DELETE FROM migracao.revisao_consultor$s$));

RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub', :'cons_a', 'session_id', :'cons_a', 'role', 'authenticated', 'aal', 'aal2')::text, true);

SELECT pg_temp.confere('D-830 · a consultora da fazenda vê as revisões de lote pendentes e revisadas', '1|2',
  (SELECT count(*) FILTER (WHERE revisor_id IS NULL)::text || '|' || count(*) FILTER (WHERE revisor_id IS NOT NULL)::text
   FROM migracao.revisao_categoria_lote));

SELECT pg_temp.confere('D-830 · a consultora da fazenda vê a revisão pendente e a revisada', '1|1',
  (SELECT count(*) FILTER (WHERE revisor_id IS NULL)::text || '|' || count(*) FILTER (WHERE revisor_id IS NOT NULL)::text
   FROM migracao.revisao_forrageira_pasto));

SELECT pg_temp.confere('spec 0006 P-02 · a consultora da fazenda lê o suplemento atual dos lotes', '2',
  (SELECT count(*)::text FROM migracao.suplemento_atual_lote));

SELECT pg_temp.confere('#321 · a revisão de consultor tem e-mail de origem por trás: só o serviço lê', '42501',
  pg_temp.tenta($s$SELECT count(*) FROM migracao.revisao_consultor$s$));

\ir replica_local/fim.sql
