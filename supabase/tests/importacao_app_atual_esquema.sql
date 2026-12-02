BEGIN;

\set cons_a  'f0000000-0000-0000-0000-0000000000a1'
\set cli_a   'f1000000-0000-0000-0000-0000000000a1'
\set faz_a   'f2000000-0000-0000-0000-0000000000a1'
\set pas_1   'f5000000-0000-0000-0000-000000000001'
\set pas_2   'f5000000-0000-0000-0000-000000000002'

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

RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub', :'cons_a', 'role', 'authenticated')::text, true);

SELECT pg_temp.confere('D-830 · a consultora da fazenda vê a revisão pendente e a revisada', '1|1',
  (SELECT count(*) FILTER (WHERE revisor_id IS NULL)::text || '|' || count(*) FILTER (WHERE revisor_id IS NOT NULL)::text
   FROM migracao.revisao_forrageira_pasto));

\ir replica_local/fim.sql
