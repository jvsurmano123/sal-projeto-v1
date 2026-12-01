-- Teste de banco: admin (não dono) salva configurações da fazenda; owner_id protegido (0045).
-- Réplica local, ROLLBACK no fim.

BEGIN;
\ir replica_local/fixtures.sql

\set a2 'aaaaaaaa-0000-0000-0000-000000000010'

-- a2: segundo admin da fazenda A, que NÃO é o dono (o dono é a1)
INSERT INTO auth.users (id, email, email_confirmed_at, raw_user_meta_data) VALUES (:'a2', 'a2@teste', now(), '{"full_name":"Admin A2"}');
UPDATE profiles SET farm_id = :'farm_a', role = 'admin' WHERE id = :'a2';

-- admin não dono altera as configurações
SELECT pg_temp.como(:'a2');
SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('admin não dono: UPDATE das configurações', 'ok',
  pg_temp.tenta(format('UPDATE farms SET bag_weight_kg = 25, vehicle_capacity_kg = 2000 WHERE id = %L', :'farm_a')));
RESET ROLE;
SELECT pg_temp.confere('admin não dono: valores gravados', '25|2000',
  (SELECT bag_weight_kg || '|' || vehicle_capacity_kg FROM farms WHERE id = :'farm_a'));

-- admin não vira dono, mas renomeia a fazenda (coluna `name` concedida, como propunha a issue #47)
SELECT pg_temp.como(:'a2');
SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('admin não dono: renomeia a fazenda', 'ok',
  pg_temp.tenta(format('UPDATE farms SET name = %L WHERE id = %L', 'Fazenda A Renomeada', :'farm_a')));
RESET ROLE;
SELECT pg_temp.confere('admin não dono: nome gravado', 'Fazenda A Renomeada', (SELECT name FROM farms WHERE id = :'farm_a'));
SELECT pg_temp.como(:'a2');
SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('admin não altera owner_id', '42501',
  pg_temp.tenta(format('UPDATE farms SET owner_id = %L WHERE id = %L', :'a2', :'farm_a')));
SELECT pg_temp.confere('admin não altera painel_farm_id', '42501',
  pg_temp.tenta(format('UPDATE farms SET painel_farm_id = %L WHERE id = %L', :'farm_a', :'farm_a')));
WITH x AS (DELETE FROM farms WHERE id = :'farm_a' RETURNING 1)
  SELECT set_config('t.a2_del', (SELECT count(*)::text FROM x), true);
WITH x AS (UPDATE farms SET bag_weight_kg = 1 WHERE id = :'farm_b' RETURNING 1)
  SELECT set_config('t.a2_outra', (SELECT count(*)::text FROM x), true);
RESET ROLE;
SELECT pg_temp.confere('admin não apaga a fazenda (0 linhas)', '0', current_setting('t.a2_del'));
SELECT pg_temp.confere('owner_id continua o dono', :'a1', (SELECT owner_id::text FROM farms WHERE id = :'farm_a'));
SELECT pg_temp.confere('admin da fazenda A não atualiza a fazenda B (0 linhas)', '0|30',
  current_setting('t.a2_outra') || '|' || (SELECT bag_weight_kg::int FROM farms WHERE id = :'farm_b'));

-- vaqueiro não renomeia (policy filtra: 0 linhas)
SELECT pg_temp.como(:'c1');
SET LOCAL ROLE authenticated;
WITH x AS (UPDATE farms SET name = 'Invadida' WHERE id = :'farm_a' RETURNING 1)
  SELECT set_config('t.c1_nome', (SELECT count(*)::text FROM x), true);
RESET ROLE;
SELECT pg_temp.confere('vaqueiro não renomeia (0 linhas)', '0|Fazenda A Renomeada',
  current_setting('t.c1_nome') || '|' || (SELECT name FROM farms WHERE id = :'farm_a'));

-- o dono continua salvando
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('dono: UPDATE das configurações', 'ok',
  pg_temp.tenta(format('UPDATE farms SET bag_weight_kg = 20 WHERE id = %L', :'farm_a')));
SELECT pg_temp.confere('dono não altera owner_id (coluna não concedida)', '42501',
  pg_temp.tenta(format('UPDATE farms SET owner_id = %L WHERE id = %L', :'a2', :'farm_a')));
RESET ROLE;
SELECT pg_temp.confere('dono: valor gravado', '20', (SELECT bag_weight_kg::int::text FROM farms WHERE id = :'farm_a'));

-- demais cargos não alteram (policy filtra: 0 linhas, sem erro)
DO $$
DECLARE u text; n int; v text;
BEGIN
  FOREACH u IN ARRAY ARRAY['aaaaaaaa-0000-0000-0000-000000000002','aaaaaaaa-0000-0000-0000-000000000004',
                           'aaaaaaaa-0000-0000-0000-000000000005','aaaaaaaa-0000-0000-0000-000000000006'] LOOP
    PERFORM set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
    SET LOCAL ROLE authenticated;
    WITH x AS (UPDATE farms SET bag_weight_kg = 99 WHERE id = 'fa000000-0000-0000-0000-000000000001' RETURNING 1)
      SELECT count(*) INTO n FROM x;
    RESET ROLE;
    INSERT INTO resp VALUES ('cargo_' || u, to_jsonb(n));
  END LOOP;
END $$;
SELECT pg_temp.confere('capataz (f1) não altera: 0 linhas',      '0', pg_temp.r('cargo_aaaaaaaa-0000-0000-0000-000000000002')::text);
SELECT pg_temp.confere('vaqueiro (c1) não altera: 0 linhas',     '0', pg_temp.r('cargo_aaaaaaaa-0000-0000-0000-000000000004')::text);
SELECT pg_temp.confere('suplementador (s1) não altera: 0 linhas','0', pg_temp.r('cargo_aaaaaaaa-0000-0000-0000-000000000005')::text);
SELECT pg_temp.confere('controlador (k1) não altera: 0 linhas',  '0', pg_temp.r('cargo_aaaaaaaa-0000-0000-0000-000000000006')::text);
SELECT pg_temp.confere('valor segue o do dono após tentativas', '20', (SELECT bag_weight_kg::int::text FROM farms WHERE id = :'farm_a'));

-- anônimo: nada
SET LOCAL ROLE anon;
SELECT pg_temp.confere('anon não atualiza farms', '42501',
  pg_temp.tenta(format('UPDATE farms SET bag_weight_kg = 1 WHERE id = %L', :'farm_a')));
RESET ROLE;

-- leitura continua: admin e membro veem só a própria fazenda
SELECT pg_temp.como(:'c1');
SET LOCAL ROLE authenticated;
SELECT set_config('t.vistas', (SELECT string_agg(name, ',' ORDER BY name) FROM farms), true);
RESET ROLE;
SELECT pg_temp.confere('membro enxerga só a própria fazenda', 'Fazenda A Renomeada', current_setting('t.vistas'));

\ir replica_local/fim.sql
