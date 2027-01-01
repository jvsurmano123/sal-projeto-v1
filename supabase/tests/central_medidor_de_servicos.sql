BEGIN;

\set dire 'ad000000-0000-0000-0000-0000000000c1'
\set cons 'ad000000-0000-0000-0000-0000000000c2'
\set p_a  'ad000000-0000-0000-0000-0000000000a1'
\set p_b  'ad000000-0000-0000-0000-0000000000b1'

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
CREATE FUNCTION pg_temp.reserva(p_servico text, p_valor numeric, p_pessoa uuid DEFAULT NULL) RETURNS text LANGUAGE sql AS $$
  SELECT r.liberado::text || '|' || coalesce(r.motivo, '') || '|' || coalesce(r.reserva_id::text, '')
  FROM central.reservar_consumo(p_servico, p_valor, p_pessoa) r
$$;
CREATE FUNCTION pg_temp.liberado(p_servico text, p_valor numeric, p_pessoa uuid DEFAULT NULL) RETURNS text LANGUAGE sql AS $$
  SELECT r.liberado::text FROM central.reservar_consumo(p_servico, p_valor, p_pessoa) r
$$;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'p' || right(u, 4) || '@medidor.teste', now()
FROM unnest(ARRAY[:'dire', :'cons', :'p_a', :'p_b']) AS u;
INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'dire', 'Diretoria', 'maxima', true), (:'cons', 'Consultor', 'maxima', true),
  (:'p_a', 'Pessoa A', 'maxima', true), (:'p_b', 'Pessoa B', 'maxima', true);
INSERT INTO central.equipe_maxima (id, usuario_id, papel, regiao_id) VALUES
  (gen_random_uuid(), :'dire', 'diretoria', NULL), (gen_random_uuid(), :'cons', 'consultor', NULL);

SELECT pg_temp.confere('D-996 · a semente traz os nove serviços conhecidos', '9',
  (SELECT count(*)::text FROM central.servico_externo));
SELECT pg_temp.confere('D-1000 · e-mail, push e Sentry nascem ligados e a IA nasce desligada', 'true|false|true|true',
  (SELECT string_agg(ligado::text, '|' ORDER BY servico) FROM central.servico_externo
   WHERE servico IN ('email', 'ia', 'push', 'sentry')));
SELECT pg_temp.confere('D-1000 · o plano gratuito guarda o banco e os arquivos', 'arquivos|banco|1073741824|524288000',
  (SELECT string_agg(limite, '|' ORDER BY limite) || '|' ||
          string_agg(capacidade_bytes::text, '|' ORDER BY limite) FROM central.limite_do_plano_gratuito));

SELECT pg_temp.confere('D-1000 · só satélite e Sentry são serviços só cliente', 'satelite|sentry',
  (SELECT string_agg(servico, '|' ORDER BY servico) FROM central.servico_externo WHERE somente_no_cliente));
SELECT pg_temp.confere('D-1000 · só cliente é do serviço, não da tela: marcar e-mail como só cliente é recusado', '23514',
  pg_temp.tenta($$UPDATE central.servico_externo SET somente_no_cliente = true WHERE servico = 'email'$$));

SELECT pg_temp.confere('D-1000 · chave desligada recusa a reserva com o motivo', 'false|servico_desligado|',
  pg_temp.reserva('ia', 10));
SELECT pg_temp.confere('D-1000 · chave desligada não grava consumo', '0',
  (SELECT count(*)::text FROM central.consumo_de_servico WHERE servico = 'ia'));

SELECT pg_temp.confere('D-1000 · serviço só cliente obedece apenas à chave, sem medir no servidor', 'true||',
  pg_temp.reserva('sentry', 1));
SELECT pg_temp.confere('D-1000 · serviço só cliente não deixa linha de consumo', '0',
  (SELECT count(*)::text FROM central.consumo_de_servico WHERE servico = 'sentry'));

SELECT pg_temp.confere('D-1000 · e-mail reserva 150 de 200 no dia', 'true', pg_temp.liberado('email', 150));
SELECT pg_temp.confere('D-1000 · o que passa do limite diário é barrado com o motivo', 'false|limite_diario|',
  pg_temp.reserva('email', 60));
SELECT pg_temp.confere('D-1000 · o que cabe no limite diário entra', 'true', pg_temp.liberado('email', 50));
SELECT pg_temp.confere('D-1000 · no limite do dia, nem um a mais', 'false|limite_diario|',
  pg_temp.reserva('email', 1));
SELECT pg_temp.confere('D-1000 · o consumo do dia para no limite', '200.00',
  (SELECT sum(quantidade)::text FROM central.consumo_de_servico WHERE servico = 'email'));

TRUNCATE central.consumo_de_servico;
UPDATE central.servico_externo SET tipo_de_limite = 'quantidade_por_mes', limite = 100 WHERE servico = 'push';
SELECT pg_temp.confere('D-1000 · push reserva 60 de 100 no mês', 'true', pg_temp.liberado('push', 60));
SELECT pg_temp.confere('D-1000 · o que passa do limite mensal é barrado com o motivo', 'false|limite_mensal|',
  pg_temp.reserva('push', 50));
SELECT pg_temp.confere('D-1000 · o consumo do mês para no limite', '60.00',
  (SELECT sum(quantidade)::text FROM central.consumo_de_servico WHERE servico = 'push'));

TRUNCATE central.consumo_de_servico;
UPDATE central.servico_externo SET ligado = true, tipo_de_limite = 'reais_por_mes', limite = 60 WHERE servico = 'ia';
SELECT pg_temp.confere('D-996 · IA reserva R$ 40,50 de R$ 60 no mês', 'true', pg_temp.liberado('ia', 40.50));
SELECT pg_temp.confere('D-996 · o que passa do limite em reais é barrado com o motivo', 'false|limite_de_custo|',
  pg_temp.reserva('ia', 30));
SELECT pg_temp.confere('D-996 · o que cabe no limite em reais entra', 'true', pg_temp.liberado('ia', 19.50));
SELECT pg_temp.confere('D-996 · no teto de R$, nem um centavo a mais', 'false|limite_de_custo|',
  pg_temp.reserva('ia', 0.01));
SELECT pg_temp.confere('D-996 · o custo do mês para no teto', '60.00',
  (SELECT sum(custo)::text FROM central.consumo_de_servico WHERE servico = 'ia'));

TRUNCATE central.consumo_de_servico;
UPDATE central.servico_externo SET limite_por_pessoa = 20 WHERE servico = 'ia';
SELECT pg_temp.confere('D-946 · a pessoa A reserva R$ 15 dentro da cota de R$ 20', 'true',
  pg_temp.liberado('ia', 15, :'p_a'));
SELECT pg_temp.confere('D-946 · a cota da pessoa A barra o que passa de R$ 20', 'false|limite_da_pessoa|',
  pg_temp.reserva('ia', 10, :'p_a'));
SELECT pg_temp.confere('D-946 · a cota da pessoa B é independente da de A', 'true',
  pg_temp.liberado('ia', 10, :'p_b'));
SELECT pg_temp.confere('D-946 · a cota da pessoa B também barra o que passa de R$ 20', 'false|limite_da_pessoa|',
  pg_temp.reserva('ia', 11, :'p_b'));
SELECT pg_temp.confere('D-996 · o total do serviço soma as pessoas', '25.00',
  (SELECT sum(custo)::text FROM central.consumo_de_servico WHERE servico = 'ia'));

TRUNCATE central.consumo_de_servico;
UPDATE central.servico_externo
SET ligado = true, tipo_de_limite = 'sem_limite', limite = NULL, limite_por_pessoa = NULL
WHERE servico = 'clima';
SELECT pg_temp.confere('D-1000 · serviço sem limite mede sem cortar', 'true', pg_temp.liberado('clima', 1000000));

SELECT pg_temp.confere('D-1000 · serviço fora da lista é erro de configuração, não recusa silenciosa', '22023',
  pg_temp.tenta($$SELECT central.reservar_consumo('fax', 1)$$));
SELECT pg_temp.confere('D-1000 · quantidade negativa é erro de chamada', '22023',
  pg_temp.tenta($$SELECT central.reservar_consumo('clima', -1)$$));
SELECT pg_temp.confere('D-1000 · confirmar uma reserva que não existe é reserva desconhecida', 'P0002',
  pg_temp.tenta($$SELECT central.confirmar_consumo(gen_random_uuid(), 1)$$));

CREATE TEMP TABLE reserva AS
  SELECT r.reserva_id AS id FROM central.reservar_consumo('clima', 10) r;
SELECT pg_temp.confere('D-1000 · a confirmação grava o consumo real abaixo da reserva', 'ok',
  pg_temp.tenta(format('SELECT central.confirmar_consumo(%L, 4)', (SELECT id FROM reserva)::text)));
SELECT pg_temp.confere('D-1000 · a confirmação troca a reserva pelo valor real', '4.00|true',
  (SELECT c.quantidade::text || '|' || (c.confirmado_em IS NOT NULL)::text
   FROM central.consumo_de_servico c WHERE c.id = (SELECT id FROM reserva)));
SELECT pg_temp.confere('D-1000 · confirmar duas vezes a mesma reserva é recusado', '55000',
  pg_temp.tenta(format('SELECT central.confirmar_consumo(%L, 4)', (SELECT id FROM reserva)::text)));
CREATE TEMP TABLE reserva_acima AS
  SELECT r.reserva_id AS id FROM central.reservar_consumo('clima', 10) r;
SELECT pg_temp.confere('D-1000 · confirmar acima do reservado é recusado com SQLSTATE próprio', 'MD001',
  pg_temp.tenta(format('SELECT central.confirmar_consumo(%L, 11)', (SELECT id FROM reserva_acima)::text)));
SELECT pg_temp.confere('D-1000 · confirmar valor negativo é erro de chamada, não acima da reserva', '22023',
  pg_temp.tenta(format('SELECT central.confirmar_consumo(%L, -1)', (SELECT id FROM reserva_acima)::text)));

SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'dire');
SELECT pg_temp.confere('D-996 · a diretoria lê os serviços e o consumo', '9|true',
  (SELECT count(*)::text FROM central.servico_externo) || '|' ||
  (SELECT (count(*) > 0)::text FROM central.consumo_de_servico));
SELECT pg_temp.confere('D-1000 · a diretoria lê os limites do plano gratuito', '2',
  (SELECT count(*)::text FROM central.limite_do_plano_gratuito));
SELECT pg_temp.como(:'cons');
SELECT pg_temp.confere('D-996 · quem não é da diretoria não lê serviço nem consumo', '0|0',
  (SELECT count(*)::text FROM central.servico_externo) || '|' ||
  (SELECT count(*)::text FROM central.consumo_de_servico));
SELECT pg_temp.confere('D-1000 · o app lê a chave de cada serviço pela view, sem limite nem valor', '9|2',
  (SELECT count(*)::text FROM central.estado_dos_servicos) || '|' ||
  (SELECT count(*)::text FROM information_schema.columns
   WHERE table_schema = 'central' AND table_name = 'estado_dos_servicos'));
SELECT pg_temp.confere('D-996 · o app não grava serviço direto', '42501',
  pg_temp.tenta($$INSERT INTO central.servico_externo (servico, tipo_de_limite) VALUES ('fax', 'sem_limite')$$));
SELECT pg_temp.confere('D-996 · o app não reserva consumo direto', '42501',
  pg_temp.tenta($$SELECT central.reservar_consumo('clima', 1)$$));
SELECT pg_temp.como(:'dire', 'aal1');
SELECT pg_temp.confere('D-740 · sem segundo fator a diretoria não lê os serviços', '0',
  (SELECT count(*)::text FROM central.servico_externo));
RESET ROLE;

SELECT pg_temp.confere('D-1000 · abaixo de 70% o medidor não aponta ninguém para avisar', '0',
  (SELECT count(*)::text FROM central.verificar_limites_do_plano_gratuito(300000000, 0)
   WHERE cardinality(avisar_a) > 0));
SELECT pg_temp.confere('D-1000 · aos 70% do banco a decisão aponta a diretoria', 'banco|114.4|true|true|1',
  (SELECT v.limite || '|' || v.percentual::text || '|' || v.no_aviso::text || '|' || (NOT v.avisado)::text
          || '|' || cardinality(v.avisar_a)::text
   FROM central.verificar_limites_do_plano_gratuito(600000000, 0) v WHERE v.limite = 'banco'));
SELECT pg_temp.confere('D-1000 · quem o gancho aponta é a diretoria', :'dire',
  (SELECT v.avisar_a[1]::text FROM central.verificar_limites_do_plano_gratuito(600000000, 0) v
   WHERE v.limite = 'banco'));
CREATE TEMP TABLE aviso_do_banco AS SELECT central.registrar_aviso_do_limite('banco') AS em;
SELECT pg_temp.confere('D-1000 · registrar o aviso devolve a data em que ele aconteceu', 'true',
  (SELECT (em IS NOT NULL)::text FROM aviso_do_banco));
SELECT pg_temp.confere('D-1000 · registrado, o medidor não aponta mais ninguém para avisar', '0|true',
  (SELECT cardinality(v.avisar_a)::text || '|' || v.avisado::text
   FROM central.verificar_limites_do_plano_gratuito(700000000, 0) v WHERE v.limite = 'banco'));
SELECT pg_temp.confere('D-1000 · registrar de novo não muda a data do aviso', 'true',
  (SELECT (central.registrar_aviso_do_limite('banco') = (SELECT em FROM aviso_do_banco))::text));
SELECT pg_temp.confere('D-1000 · limite fora da lista é erro de chamada', '22023',
  pg_temp.tenta($$SELECT central.registrar_aviso_do_limite('trafego')$$));
SELECT pg_temp.confere('D-1000 · o limite de arquivos continua sem aviso', 'false',
  (SELECT (avisado_em IS NOT NULL)::text FROM central.limite_do_plano_gratuito WHERE limite = 'arquivos'));

\ir replica_local/fim.sql
