-- Teste de banco: fecha o acesso anônimo às funções-guarda e ao atalho
-- _contexto_privilegiado() (0042, issue #45). Réplica local, ROLLBACK no fim.
--   * anon e PUBLIC sem EXECUTE em get_farm_name, get_user_farm_id, get_user_role, listar_mortes
--   * _contexto_privilegiado() é falso sem JWT (e só verdadeiro para service_role)
--   * nenhuma policy de public continua TO public
--   * logado (authenticated) e service_role continuam funcionando

BEGIN;
\ir replica_local/fixtures.sql

INSERT INTO lots (id, farm_id, name, pasture_id, animal_count) VALUES
  ('50500000-0000-0000-0000-0000000000a1', :'farm_a', 'Lote A', :'p1', 20);
INSERT INTO mortes (farm_id, lot_id, quantity, death_date, cause, registered_by, registered_by_name) VALUES
  (:'farm_a', '50500000-0000-0000-0000-0000000000a1', 1, current_date, 'doenca', :'a1', 'Admin A');

-- ═══ privilégios de EXECUTE ══════════════════════════════════════════════════
SELECT pg_temp.confere('anon sem EXECUTE nas 4 funções', 'false|false|false|false',
  has_function_privilege('anon', 'public.get_farm_name(uuid)', 'EXECUTE')::text || '|' ||
  has_function_privilege('anon', 'public.get_user_farm_id(uuid)', 'EXECUTE')::text || '|' ||
  has_function_privilege('anon', 'public.get_user_role(uuid)', 'EXECUTE')::text || '|' ||
  has_function_privilege('anon', 'public.listar_mortes(uuid)', 'EXECUTE')::text);
SELECT pg_temp.confere('PUBLIC sem EXECUTE nas 4 funções (proacl sem "=X")', '0',
  (SELECT count(*)::text FROM pg_proc p
   WHERE p.oid IN ('public.get_farm_name(uuid)'::regprocedure, 'public.get_user_farm_id(uuid)'::regprocedure,
                   'public.get_user_role(uuid)'::regprocedure, 'public.listar_mortes(uuid)'::regprocedure)
     AND (p.proacl IS NULL OR EXISTS (SELECT 1 FROM aclexplode(p.proacl) a WHERE a.grantee = 0))));
SELECT pg_temp.confere('authenticated e service_role com EXECUTE nas 4 funções', 'true|true',
  (has_function_privilege('authenticated', 'public.get_farm_name(uuid)', 'EXECUTE')
   AND has_function_privilege('authenticated', 'public.get_user_farm_id(uuid)', 'EXECUTE')
   AND has_function_privilege('authenticated', 'public.get_user_role(uuid)', 'EXECUTE')
   AND has_function_privilege('authenticated', 'public.listar_mortes(uuid)', 'EXECUTE'))::text || '|' ||
  (has_function_privilege('service_role', 'public.get_farm_name(uuid)', 'EXECUTE')
   AND has_function_privilege('service_role', 'public.get_user_farm_id(uuid)', 'EXECUTE')
   AND has_function_privilege('service_role', 'public.get_user_role(uuid)', 'EXECUTE')
   AND has_function_privilege('service_role', 'public.listar_mortes(uuid)', 'EXECUTE'))::text);

-- ═══ _contexto_privilegiado() ════════════════════════════════════════════════
SELECT set_config('request.jwt.claims', '', true);
SELECT pg_temp.confere('_contexto_privilegiado sem JWT (vazio) é falso', 'false', public._contexto_privilegiado()::text);
SELECT set_config('request.jwt.claims', '{}', true);
SELECT pg_temp.confere('_contexto_privilegiado com claims {} é falso', 'false', public._contexto_privilegiado()::text);
SELECT set_config('request.jwt.claims', '{"role":"anon"}', true);
SELECT pg_temp.confere('_contexto_privilegiado como anon é falso', 'false', public._contexto_privilegiado()::text);
SELECT set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', :'a1'), true);
SELECT pg_temp.confere('_contexto_privilegiado como authenticated é falso', 'false', public._contexto_privilegiado()::text);
SELECT set_config('request.jwt.claims', '{"role":"service_role"}', true);
SELECT pg_temp.confere('_contexto_privilegiado como service_role é verdadeiro', 'true', public._contexto_privilegiado()::text);

-- ═══ anon: sem JWT não executa nada e não lê nada ════════════════════════════
SELECT set_config('request.jwt.claims', '', true);
SET LOCAL ROLE anon;
SELECT pg_temp.confere('anon não chama listar_mortes', '42501',
  pg_temp.tenta(format('SELECT * FROM listar_mortes(%L)', :'farm_a')));
SELECT pg_temp.confere('anon não chama get_farm_name', '42501',
  pg_temp.tenta(format('SELECT * FROM get_farm_name(%L)', :'farm_a')));
SELECT pg_temp.confere('anon não chama get_user_farm_id', '42501',
  pg_temp.tenta(format('SELECT get_user_farm_id(%L)', :'a1')));
SELECT pg_temp.confere('anon não chama get_user_role', '42501',
  pg_temp.tenta(format('SELECT get_user_role(%L)', :'a1')));
SELECT pg_temp.confere('anon lê 0 pastos/lotes/retiros (sem erro de permissão)', '0|0|0',
  (SELECT count(*)::text FROM pastures) || '|' || (SELECT count(*)::text FROM lots) || '|' || (SELECT count(*)::text FROM retiros));
RESET ROLE;

SELECT pg_temp.confere('nenhuma policy de public continua TO public', '0',
  (SELECT count(*)::text FROM pg_policies WHERE schemaname = 'public' AND 'public' = ANY (roles)));

-- ═══ authenticated continua funcionando ══════════════════════════════════════
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('logado: get_user_farm_id(próprio) = farm_a', :'farm_a', get_user_farm_id(auth.uid())::text);
SELECT pg_temp.confere('logado: get_user_role(próprio) = admin', 'admin', get_user_role(auth.uid()));
SELECT pg_temp.confere('logado: get_user_farm_id(outro usuário) é NULL', 'nulo',
  coalesce(get_user_farm_id(:'b1'::uuid)::text, 'nulo'));
SELECT pg_temp.confere('logado: get_farm_name da própria fazenda', '1', (SELECT count(*)::text FROM get_farm_name(:'farm_a')));
SELECT pg_temp.confere('logado: get_farm_name de outra fazenda', '0', (SELECT count(*)::text FROM get_farm_name(:'farm_b')));
SELECT pg_temp.confere('logado: listar_mortes da própria fazenda', '1', (SELECT count(*)::text FROM listar_mortes(:'farm_a')));
SELECT pg_temp.confere('logado: listar_mortes de outra fazenda', '0', (SELECT count(*)::text FROM listar_mortes(:'farm_b')));
SELECT pg_temp.confere('logado: policies seguem valendo (lotes/pastos/retiros da fazenda)', 'true',
  ((SELECT count(*) FROM lots) > 0 AND (SELECT count(*) FROM pastures) > 0 AND (SELECT count(*) FROM retiros) > 0)::text);
RESET ROLE;

-- ═══ service_role continua funcionando ═══════════════════════════════════════
SELECT set_config('request.jwt.claims', '{"role":"service_role"}', true);
GRANT ALL ON resultado TO service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO service_role;
SET LOCAL ROLE service_role;
SELECT pg_temp.confere('service_role: listar_mortes de qualquer fazenda', '1', (SELECT count(*)::text FROM listar_mortes(:'farm_a')));
SELECT pg_temp.confere('service_role: get_farm_name de qualquer fazenda', '1', (SELECT count(*)::text FROM get_farm_name(:'farm_b')));
RESET ROLE;

\ir replica_local/fim.sql
