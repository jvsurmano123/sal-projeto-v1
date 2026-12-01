-- Dados de teste para a réplica local. Incluído (\ir) por cada teste em
-- supabase/tests/, DENTRO da transação do teste (que termina em ROLLBACK).
--
-- Fazenda A: admin a1, capataz f1 (retiro R1), capataz f2 (retiro R2),
--            vaqueiro c1, suplementador s1, controlador k1.
-- Fazenda B: admin b1 (retiro RB).
-- Sem fazenda: n1, n2.
-- Pastos: p1..p9 no R1, q1..q4 no R2, pb1 no RB.

\set farm_a  'fa000000-0000-0000-0000-000000000001'
\set farm_b  'fb000000-0000-0000-0000-000000000001'
\set a1 'aaaaaaaa-0000-0000-0000-000000000001'
\set f1 'aaaaaaaa-0000-0000-0000-000000000002'
\set f2 'aaaaaaaa-0000-0000-0000-000000000003'
\set c1 'aaaaaaaa-0000-0000-0000-000000000004'
\set s1 'aaaaaaaa-0000-0000-0000-000000000005'
\set k1 'aaaaaaaa-0000-0000-0000-000000000006'
\set b1 'bbbbbbbb-0000-0000-0000-000000000001'
\set n1 'cccccccc-0000-0000-0000-000000000001'
\set n2 'cccccccc-0000-0000-0000-000000000002'
\set r1 'e1000000-0000-0000-0000-000000000001'
\set r2 'e2000000-0000-0000-0000-000000000001'
\set rb 'eb000000-0000-0000-0000-000000000001'
\set p1 'd1000000-0000-0000-0000-000000000001'
\set p2 'd1000000-0000-0000-0000-000000000002'
\set p3 'd1000000-0000-0000-0000-000000000003'
\set p4 'd1000000-0000-0000-0000-000000000004'
\set p5 'd1000000-0000-0000-0000-000000000005'
\set p6 'd1000000-0000-0000-0000-000000000006'
\set p7 'd1000000-0000-0000-0000-000000000007'
\set p8 'd1000000-0000-0000-0000-000000000008'
\set p9 'd1000000-0000-0000-0000-000000000009'
\set q1 'd2000000-0000-0000-0000-000000000001'
\set q2 'd2000000-0000-0000-0000-000000000002'
\set q3 'd2000000-0000-0000-0000-000000000003'
\set q4 'd2000000-0000-0000-0000-000000000004'
\set pb1 'db000000-0000-0000-0000-000000000001'
\set sup_a '5a000000-0000-0000-0000-000000000001'
\set sup_b '5b000000-0000-0000-0000-000000000001'
\set br1 'b1000000-0000-0000-0000-000000000001'
\set br2 'b1000000-0000-0000-0000-000000000002'
\set brb 'bb000000-0000-0000-0000-000000000001'
\set i1 '11000000-0000-0000-0000-000000000001'
\set i2 '11000000-0000-0000-0000-000000000002'
\set ib '1b000000-0000-0000-0000-000000000001'

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

-- Usuários (o trigger handle_new_user cria os perfis; depois ajustamos como postgres)
INSERT INTO auth.users (id, email, email_confirmed_at, raw_user_meta_data) VALUES
  (:'a1', 'a1@teste', now(), '{"full_name":"Admin A"}'),
  (:'f1', 'f1@teste', now(), '{"full_name":"Capataz 1"}'),
  (:'f2', 'f2@teste', now(), '{"full_name":"Capataz 2"}'),
  (:'c1', 'c1@teste', now(), '{"full_name":"Vaqueiro"}'),
  (:'s1', 's1@teste', now(), '{"full_name":"Suplementador"}'),
  (:'k1', 'k1@teste', now(), '{"full_name":"Controlador"}'),
  (:'b1', 'b1@teste', now(), '{"full_name":"Admin B"}'),
  (:'n1', 'n1@teste', now(), '{"full_name":"Novo 1"}'),
  (:'n2', 'n2@teste', now(), '{"full_name":"Novo 2"}');

INSERT INTO farms (id, name, owner_id) VALUES
  (:'farm_a', 'Fazenda A', :'a1'),
  (:'farm_b', 'Fazenda B', :'b1');

UPDATE profiles SET farm_id = :'farm_a', role = 'admin'        WHERE id = :'a1';
UPDATE profiles SET farm_id = :'farm_a', role = 'foreman'      WHERE id = :'f1';
UPDATE profiles SET farm_id = :'farm_a', role = 'foreman'      WHERE id = :'f2';
UPDATE profiles SET farm_id = :'farm_a', role = 'cowboy'       WHERE id = :'c1';
UPDATE profiles SET farm_id = :'farm_a', role = 'supplementer' WHERE id = :'s1';
UPDATE profiles SET farm_id = :'farm_a', role = 'controller'   WHERE id = :'k1';
UPDATE profiles SET farm_id = :'farm_b', role = 'admin'        WHERE id = :'b1';

INSERT INTO retiros (id, farm_id, name) VALUES
  (:'r1', :'farm_a', 'Retiro 1'), (:'r2', :'farm_a', 'Retiro 2'), (:'rb', :'farm_b', 'Retiro B');

INSERT INTO retiro_capatazes (profile_id, retiro_id) VALUES (:'f1', :'r1'), (:'f2', :'r2');

INSERT INTO pastures (id, retiro_id, name) VALUES
  (:'p1', :'r1', 'P1'), (:'p2', :'r1', 'P2'), (:'p3', :'r1', 'P3'), (:'p4', :'r1', 'P4'),
  (:'p5', :'r1', 'P5'), (:'p6', :'r1', 'P6'), (:'p7', :'r1', 'P7'), (:'p8', :'r1', 'P8'),
  (:'p9', :'r1', 'P9'),
  (:'q1', :'r2', 'Q1'), (:'q2', :'r2', 'Q2'), (:'q3', :'r2', 'Q3'), (:'q4', :'r2', 'Q4'),
  (:'pb1', :'rb', 'PB1');

INSERT INTO supplements (id, farm_id, name, consumption_g_day) VALUES
  (:'sup_a', :'farm_a', 'Sal A', 100), (:'sup_b', :'farm_b', 'Sal B', 100);

INSERT INTO breeds (id, farm_id, name) VALUES
  (:'br1', :'farm_a', 'Nelore'), (:'br2', :'farm_a', 'Angus'), (:'brb', :'farm_b', 'Nelore B');

INSERT INTO supplement_ingredients (id, farm_id, name, current_stock) VALUES
  (:'i1', :'farm_a', 'Milho', 1000), (:'i2', :'farm_a', 'Ureia', 500), (:'ib', :'farm_b', 'Milho B', 1000);

-- ─── Utilitários ────────────────────────────────────────────────────────────
-- Simula o JWT de um usuário (auth.uid() lê request.jwt.claims)
CREATE FUNCTION pg_temp.como(p_uid text) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
$$;

-- Guarda respostas de RPC para conferir no fim
CREATE TEMP TABLE resp (chave text PRIMARY KEY, valor jsonb) ON COMMIT DROP;
GRANT ALL ON resp TO anon, authenticated;
CREATE FUNCTION pg_temp.guarda(p_chave text, p_valor jsonb) RETURNS jsonb LANGUAGE sql AS $$
  INSERT INTO resp VALUES (p_chave, p_valor) ON CONFLICT (chave) DO UPDATE SET valor = EXCLUDED.valor RETURNING valor;
$$;
CREATE FUNCTION pg_temp.r(p_chave text) RETURNS jsonb LANGUAGE sql AS $$
  SELECT valor FROM resp WHERE chave = p_chave;
$$;

-- Tenta um SQL e devolve 'ok' ou o SQLSTATE do erro (roda com o papel atual)
CREATE FUNCTION pg_temp.tenta(p_sql text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE p_sql;
  RETURN 'ok';
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;

-- Resultado: (teste, esperado, obtido)
CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated;
CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;

-- Estado de um lote numa linha (como postgres)
CREATE FUNCTION pg_temp.lote(p_id uuid) RETURNS text LANGUAGE sql AS $$
  SELECT coalesce((
    SELECT CASE WHEN arquivado_em IS NULL THEN 'ativo' ELSE 'arquivado' END
      || '|' || coalesce((SELECT name FROM pastures WHERE id = l.pasture_id), 'sem pasto')
      || '|' || name || '|' || coalesce(animal_count::text, 'null')
    FROM lots l WHERE id = p_id), 'apagado')
$$;

-- Lotes ativos de um pasto: "nome=qtd; ..."
CREATE FUNCTION pg_temp.pasto(p_id uuid) RETURNS text LANGUAGE sql AS $$
  SELECT coalesce(string_agg(name || '=' || animal_count, '; ' ORDER BY name), 'vazio')
  FROM lots WHERE pasture_id = p_id AND arquivado_em IS NULL
$$;
