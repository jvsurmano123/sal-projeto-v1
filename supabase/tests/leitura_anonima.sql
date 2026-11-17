-- Teste de banco: sem leitura anônima depois da 0038 (OPCIONAL). Réplica local, ROLLBACK no fim.

BEGIN;
\ir replica_local/fixtures.sql

INSERT INTO lots (farm_id, name, pasture_id, animal_count) VALUES (:'farm_a', 'Lote', :'p1', 5);

SELECT set_config('request.jwt.claims', '', true);
SET LOCAL ROLE anon;
SELECT pg_temp.confere('anon não lê lotes',                       '0', (SELECT count(*)::text FROM lots));
SELECT pg_temp.confere('anon não lê pastos',                      '0', (SELECT count(*)::text FROM pastures));
SELECT pg_temp.confere('anon não lê retiros',                     '0', (SELECT count(*)::text FROM retiros));
SELECT pg_temp.confere('anon não lê suplementos',                 '0', (SELECT count(*)::text FROM supplements));
SELECT pg_temp.confere('anon não chama listar_pastures_disponiveis', '42501',
  pg_temp.tenta(format('SELECT * FROM listar_pastures_disponiveis(%L)', :'farm_a')));
RESET ROLE;
SELECT pg_temp.confere('anon não executa registrar_morte/reverter_morte', 'false|false|false',
  has_function_privilege('anon', 'public.registrar_morte(uuid,uuid,integer,date,text,uuid,text,text,text,text)', 'EXECUTE')::text || '|' ||
  has_function_privilege('anon', 'public.registrar_morte(uuid,uuid,integer,date,text,uuid,text,text,text,text,uuid,text)', 'EXECUTE')::text || '|' ||
  has_function_privilege('anon', 'public.reverter_morte(uuid)', 'EXECUTE')::text);

SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('logado continua lendo a própria fazenda', '1|13', (SELECT count(*)::text FROM lots) || '|' || (SELECT count(*)::text FROM listar_pastures_disponiveis(NULL)));
RESET ROLE;

SELECT pg_temp.confere('nenhuma policy USING true para anon',     '0',
  (SELECT count(*)::text FROM pg_policies WHERE schemaname = 'public' AND 'anon' = ANY (roles)));

\ir replica_local/fim.sql
