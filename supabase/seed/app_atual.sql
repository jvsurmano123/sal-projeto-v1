DO $$
BEGIN
  IF to_regclass('public.farms') IS NULL OR to_regclass('public.lots') IS NULL OR to_regclass('public.profiles') IS NULL THEN
    RAISE EXCEPTION 'o schema public do app atual não existe neste banco: rode pnpm banco:testar antes de pnpm banco:semear-app-atual';
  END IF;
END $$;

SET LOCAL search_path = public, extensions, pg_temp;

CREATE FUNCTION pg_temp.app_atual_id(p_tabela int, p_n int) RETURNS uuid LANGUAGE sql IMMUTABLE AS $$
  SELECT ('a7a1' || lpad(to_hex(p_tabela), 4, '0') || '-0000-4000-8000-' || lpad(p_n::text, 12, '0'))::uuid
$$;

CREATE FUNCTION pg_temp.app_atual_quadrado(p_lon numeric, p_lat numeric, p_lado numeric) RETURNS jsonb LANGUAGE sql IMMUTABLE AS $$
  SELECT jsonb_build_object('type', 'Polygon', 'coordinates', jsonb_build_array(jsonb_build_array(
    jsonb_build_array(p_lon, p_lat),
    jsonb_build_array(p_lon + p_lado, p_lat),
    jsonb_build_array(p_lon + p_lado, p_lat + p_lado),
    jsonb_build_array(p_lon, p_lat + p_lado),
    jsonb_build_array(p_lon, p_lat))))
$$;

DELETE FROM public.farms WHERE id::text LIKE 'a7a1%';
DELETE FROM auth.users WHERE id::text LIKE 'a7a1%';

CREATE TEMP TABLE app_atual_usuario (n int PRIMARY KEY, nome text, email text, papel text, fazenda_n int);
INSERT INTO app_atual_usuario VALUES
  (1, 'Renata Campos Albuquerque', 'consultora.exemplo@maxima.test', 'controller', 1),
  (2, 'Sérgio Tavares Mendes', 'admin@fazendaexemplo.test', 'admin', 1),
  (3, 'Domingos Ribeiro Paes', 'capataz@fazendaexemplo.test', 'foreman', 1),
  (4, 'Elias Nogueira Bento', 'vaqueiro@fazendaexemplo.test', 'cowboy', 1),
  (5, 'Fábio Lacerda Pinto', 'consultor.boavista@maxima.test', 'controller', 2),
  (6, 'Lúcia Moraes Barbosa', 'admin@sitioboavista.test', 'admin', 2),
  (7, 'Ivo Santana Freire', 'sem.fazenda@sitioboavista.test', 'cowboy', NULL);

INSERT INTO auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change
)
SELECT pg_temp.app_atual_id(1, u.n), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', u.email,
       crypt('semente-local-313', gen_salt('bf')), '2026-01-05 08:00:00-04', '{"provider":"email","providers":["email"]}',
       jsonb_build_object('full_name', u.nome), '2026-01-05 08:00:00-04', '2026-01-05 08:00:00-04', '', '', '', ''
FROM app_atual_usuario u;

INSERT INTO auth.identities (id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
SELECT pg_temp.app_atual_id(11, u.n), pg_temp.app_atual_id(1, u.n)::text, pg_temp.app_atual_id(1, u.n),
       jsonb_build_object('sub', pg_temp.app_atual_id(1, u.n)::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
FROM app_atual_usuario u;

INSERT INTO public.farms (id, name, owner_id, created_at, bag_weight_kg, vehicle_capacity_kg) VALUES
  (pg_temp.app_atual_id(2, 1), 'Fazenda Exemplo', pg_temp.app_atual_id(1, 2), '2026-01-10 09:00:00-04', 30, 1000),
  (pg_temp.app_atual_id(2, 2), 'Sítio Boa Vista', pg_temp.app_atual_id(1, 6), '2026-02-03 09:00:00-04', NULL, 600);

INSERT INTO public.profiles (id, farm_id, role, full_name, created_at)
SELECT pg_temp.app_atual_id(1, u.n), pg_temp.app_atual_id(2, u.fazenda_n), u.papel, u.nome, '2026-01-05 08:00:00-04'
FROM app_atual_usuario u
ON CONFLICT (id) DO UPDATE SET
  farm_id = EXCLUDED.farm_id,
  role = EXCLUDED.role,
  full_name = EXCLUDED.full_name,
  created_at = EXCLUDED.created_at;

INSERT INTO public.retiros (id, farm_id, name, created_at) VALUES
  (pg_temp.app_atual_id(3, 1), pg_temp.app_atual_id(2, 1), 'Retiro Sede', '2026-01-10 10:00:00-04'),
  (pg_temp.app_atual_id(3, 2), pg_temp.app_atual_id(2, 1), 'Retiro Córrego Fundo', '2026-01-10 10:00:00-04'),
  (pg_temp.app_atual_id(3, 3), pg_temp.app_atual_id(2, 1), 'Retiro Chapada', '2026-01-10 10:00:00-04'),
  (pg_temp.app_atual_id(3, 4), pg_temp.app_atual_id(2, 2), 'Retiro Único', '2026-02-03 10:00:00-04');

INSERT INTO public.retiro_capatazes (id, profile_id, retiro_id, created_at) VALUES
  (pg_temp.app_atual_id(10, 1), pg_temp.app_atual_id(1, 3), pg_temp.app_atual_id(3, 2), '2026-01-12 08:00:00-04');

CREATE TEMP TABLE app_atual_pasto (n int PRIMARY KEY, retiro_n int, nome text, area numeric, pct numeric, capim text, especie text, com_poligono boolean);
INSERT INTO app_atual_pasto VALUES
  (1, 1, 'Sede', 11.78, 85, 'andropogon_gayanus', NULL, true),
  (2, 1, 'Mangueira', 10.36, 95, 'brachiaria_brizantha', 'Marandu', true),
  (3, 1, 'Represa', 7.97, 85, 'brachiaria_brizantha', NULL, true),
  (4, 1, 'Aroeira', 9.56, 90, 'brachiaria_brizantha', 'Xaraés', true),
  (5, 1, 'Cabeceira', 7.48, 95, 'brachiaria_humidicola', NULL, true),
  (6, 1, 'Baixadão', 10.82, 100, 'brachiaria_humidicola', NULL, true),
  (7, 1, 'Capão', 7.31, 90, 'panicum_maximum', 'Mombaça', true),
  (8, 1, 'Pequi', 6.86, 100, 'brachiaria_brizantha', NULL, true),
  (9, 1, 'Buriti', 12.42, 100, 'capim_do_vizinho', 'Braquiarão do brejo', true),
  (10, 1, 'Ipê', 11.34, 95, 'panicum_maximum', NULL, true),
  (11, 1, 'Jatobá', 9.45, 85, 'brachiaria_brizantha', NULL, true),
  (12, 1, 'Lagoa', 8.93, 95, 'andropogon_gayanus', NULL, true),
  (13, 2, 'Cerrado', 9.90, 80, 'panicum_maximum_tanzania', NULL, true),
  (14, 2, 'Estrada', 6.80, 90, NULL, NULL, true),
  (15, 2, 'Curral Velho', 8.34, 85, 'panicum_maximum_tanzania', NULL, true),
  (16, 2, 'Córrego', 8.35, 85, 'brachiaria_humidicola', NULL, true),
  (17, 2, 'Mata', 6.44, 90, 'brachiaria_humidicola', NULL, true),
  (18, 2, 'Bebedouro', 6.49, 95, 'brachiaria_decumbens', NULL, true),
  (19, 2, 'Pau-d''Óleo', 6.38, 100, 'panicum_maximum', NULL, true),
  (20, 2, 'Taboca', 11.93, 95, 'brachiaria_brizantha', NULL, true),
  (21, 2, 'Varjão', 11.82, 80, 'brachiaria_humidicola', NULL, true),
  (22, 2, 'Divisa', 7.59, 85, 'brachiaria_humidicola', NULL, true),
  (23, 2, 'Chapada', 11.04, 95, 'andropogon_gayanus', NULL, true),
  (24, 2, 'Barreiro', 11.14, 80, 'brachiaria_decumbens', NULL, false),
  (25, 3, 'Cancela', 6.30, 80, 'panicum_maximum', NULL, true),
  (26, 3, 'Piquete 1', 10.11, 80, 'panicum_maximum', NULL, true),
  (27, 3, 'Piquete 2', 12.35, 100, 'andropogon_gayanus', NULL, true),
  (28, 3, 'Piquete 3', 12.37, 80, 'andropogon_gayanus', NULL, true),
  (29, 3, 'Morro', 7.93, 95, 'panicum_maximum_tanzania', NULL, true),
  (30, 3, 'Saleiro', 12.38, 95, 'panicum_maximum', NULL, true),
  (31, 3, 'Tamboril', 11.85, 100, 'brachiaria_brizantha', NULL, true),
  (32, 3, 'Angico', 11.80, 100, 'panicum_maximum_tanzania', NULL, true),
  (33, 3, 'Cedro', 12.19, 100, 'brachiaria_decumbens', NULL, true),
  (34, 3, 'Seriema', 9.66, 100, 'panicum_maximum_tanzania', NULL, true),
  (35, 3, 'Ema', 10.22, 85, 'panicum_maximum', NULL, true),
  (36, 3, 'Mutum', 15.323, 100, 'brachiaria_brizantha', NULL, true),
  (37, 4, 'Pasto da Casa', 4.20, 90, 'brachiaria_brizantha', NULL, true),
  (38, 4, 'Pasto do Rio', 6.75, NULL, 'Braquiarão', NULL, false),
  (39, 4, 'Pasto Novo', 3.10, 100, NULL, NULL, true),
  (40, 4, 'Manga dos Bezerros', 1.85, NULL, 'capim gordura', NULL, true);

INSERT INTO public.pastures (id, retiro_id, name, geometry, created_at, total_area_ha, effective_area_pct, grass_type, grass_species)
SELECT pg_temp.app_atual_id(4, p.n), pg_temp.app_atual_id(3, p.retiro_n), p.nome,
       CASE WHEN p.com_poligono
         THEN pg_temp.app_atual_quadrado(-52.4 + ((p.n - 1) % 6) * 0.004, -14.7 + ((p.n - 1) / 6) * 0.004, 0.003)
       END,
       '2026-01-11 09:00:00-04'::timestamptz + make_interval(mins => p.n), p.area, p.pct, p.capim, p.especie
FROM app_atual_pasto p;

INSERT INTO public.breeds (id, farm_id, name, created_at) VALUES
  (pg_temp.app_atual_id(9, 1), pg_temp.app_atual_id(2, 1), 'Nelore', '2026-01-10 11:00:00-04'),
  (pg_temp.app_atual_id(9, 2), pg_temp.app_atual_id(2, 1), 'Angus x Nelore', '2026-01-10 11:00:00-04'),
  (pg_temp.app_atual_id(9, 3), pg_temp.app_atual_id(2, 2), 'Nelore', '2026-02-03 11:00:00-04'),
  (pg_temp.app_atual_id(9, 4), pg_temp.app_atual_id(2, 2), 'Girolando', '2026-02-03 11:00:00-04');

INSERT INTO public.supplements (id, farm_id, name, consumption_g_day, created_at, updated_at) VALUES
  (pg_temp.app_atual_id(6, 1), pg_temp.app_atual_id(2, 1), 'Mineral 80', 80, '2026-01-10 12:00:00-04', '2026-01-10 12:00:00-04'),
  (pg_temp.app_atual_id(6, 2), pg_temp.app_atual_id(2, 1), 'Proteinado 0,1%', 300, '2026-01-10 12:00:00-04', '2026-01-10 12:00:00-04'),
  (pg_temp.app_atual_id(6, 3), pg_temp.app_atual_id(2, 2), 'Sal pronto da loja', 100, '2026-02-03 12:00:00-04', '2026-02-03 12:00:00-04');

INSERT INTO public.supplement_ingredients (id, farm_id, name, unit, unit_cost, current_stock, min_stock, created_at, updated_at) VALUES
  (pg_temp.app_atual_id(7, 1), pg_temp.app_atual_id(2, 1), 'Núcleo mineral 80P', 'kg', 4850, 1800, 300, '2026-01-10 12:00:00-04', '2026-01-10 12:00:00-04'),
  (pg_temp.app_atual_id(7, 2), pg_temp.app_atual_id(2, 1), 'Sal comum', 'kg', 950, 2500, 500, '2026-01-10 12:00:00-04', '2026-01-10 12:00:00-04'),
  (pg_temp.app_atual_id(7, 3), pg_temp.app_atual_id(2, 1), 'Milho moído', 'kg', 1320, 6000, 1000, '2026-01-10 12:00:00-04', '2026-01-10 12:00:00-04'),
  (pg_temp.app_atual_id(7, 4), pg_temp.app_atual_id(2, 1), 'Farelo de soja', 'kg', 2480, 3200, 500, '2026-01-10 12:00:00-04', '2026-01-10 12:00:00-04'),
  (pg_temp.app_atual_id(7, 5), pg_temp.app_atual_id(2, 1), 'Ureia pecuária', 'kg', 3900, 400, 100, '2026-01-10 12:00:00-04', '2026-01-10 12:00:00-04'),
  (pg_temp.app_atual_id(7, 6), pg_temp.app_atual_id(2, 2), 'Milho grão', 'ton', 6500, 1250, 200, '2026-02-03 12:00:00-04', '2026-02-03 12:00:00-04'),
  (pg_temp.app_atual_id(7, 7), pg_temp.app_atual_id(2, 2), 'Ureia', 'kg', 3750, 150, 50, '2026-02-03 12:00:00-04', '2026-02-03 12:00:00-04'),
  (pg_temp.app_atual_id(7, 8), pg_temp.app_atual_id(2, 1), 'Calcário calcítico', 'kg', 0, 300, 50, '2026-01-10 12:00:00-04', '2026-01-10 12:00:00-04');

INSERT INTO public.supplement_formulas (id, supplement_id, ingredient_id, grams_per_head_day, inclusion_pct, created_at) VALUES
  (pg_temp.app_atual_id(8, 1), pg_temp.app_atual_id(6, 1), pg_temp.app_atual_id(7, 1), 40, 50, '2026-01-10 12:30:00-04'),
  (pg_temp.app_atual_id(8, 2), pg_temp.app_atual_id(6, 1), pg_temp.app_atual_id(7, 2), 36, 45, '2026-01-10 12:30:00-04'),
  (pg_temp.app_atual_id(8, 3), pg_temp.app_atual_id(6, 2), pg_temp.app_atual_id(7, 3), 150, 50, '2026-01-10 12:30:00-04'),
  (pg_temp.app_atual_id(8, 4), pg_temp.app_atual_id(6, 2), pg_temp.app_atual_id(7, 4), 90, 30, '2026-01-10 12:30:00-04'),
  (pg_temp.app_atual_id(8, 5), pg_temp.app_atual_id(6, 2), pg_temp.app_atual_id(7, 5), 15, 5, '2026-01-10 12:30:00-04'),
  (pg_temp.app_atual_id(8, 6), pg_temp.app_atual_id(6, 2), pg_temp.app_atual_id(7, 1), 45, 15, '2026-01-10 12:30:00-04'),
  (pg_temp.app_atual_id(8, 7), pg_temp.app_atual_id(6, 1), pg_temp.app_atual_id(7, 8), 4, 5, '2026-01-10 12:30:00-04');

CREATE TEMP TABLE app_atual_lote (
  n int PRIMARY KEY, fazenda_n int, pasto_n int, suplemento_n int, nome text, cabecas int, categoria text, sexo text,
  peso numeric, racas int[], criado_em timestamptz, arquivado_em timestamptz, animais_ao_arquivar int, motivo text
);
INSERT INTO app_atual_lote VALUES
  (1, 1, 1, 1, 'Garrotes Nelore', 126, 'Garrote', 'macho', 326, ARRAY[1], '2026-03-02 08:00:00-04', NULL, 0, NULL),
  (2, 1, 2, 1, 'Rebanho misto', 20, NULL, NULL, 324, ARRAY[1, 2], '2026-03-02 08:10:00-04', NULL, 0, NULL),
  (3, 1, 13, 2, 'Novilhas de recria', 111, 'novilha', 'femea', 274, ARRAY[1], '2026-03-05 08:00:00-04', NULL, 0, NULL),
  (4, 1, 14, 2, 'Vacas com bezerro', 20, 'vaca c/ bez', 'femea', 271.3, ARRAY[1], '2026-03-05 08:10:00-04', NULL, 0, NULL),
  (5, 1, 25, 2, 'Bezerros desmama', 8, 'bezerro', 'macho', 296, ARRAY[2], '2026-04-10 08:00:00-04', NULL, 0, NULL),
  (6, 1, 26, 1, 'Boi magro', 75, 'boi_magro', 'macho', 330, ARRAY[1], '2026-04-10 08:10:00-04', NULL, 0, NULL),
  (7, 1, 27, NULL, 'Bois 2025', 87, 'Boi', 'macho', 400, NULL, '2026-04-12 08:00:00-04', NULL, 0, NULL),
  (8, 2, 37, 3, 'Vacas paridas', 30, 'VACA PARIDA', 'femea', NULL, ARRAY[3, 4], '2026-02-10 08:00:00-04', NULL, 0, NULL),
  (9, 2, 39, 3, 'Recria 2026', 18, 'garrote ', 'macho', 210.5, ARRAY[3], '2026-02-10 08:10:00-04', NULL, 0, NULL),
  (10, 2, NULL, NULL, 'Touro emprestado', 1, 'touro', 'macho', NULL, NULL, '2026-05-20 08:00:00-04', NULL, 0, NULL),
  (11, 2, 38, 3, 'Lote vendido', 0, 'Bois gordos', 'macho', 512, ARRAY[3], '2026-02-10 08:20:00-04', '2026-09-15 16:00:00-04', 12, 'Venda para frigorífico');

INSERT INTO public.lots (
  id, farm_id, name, pasture_id, supplement_id, animal_count, created_at, animal_category, animal_sex, average_weight_kg,
  breed_ids, arquivado_em, arquivado_por, motivo_arquivamento, animais_ao_arquivar
)
SELECT pg_temp.app_atual_id(5, l.n), pg_temp.app_atual_id(2, l.fazenda_n), l.nome, pg_temp.app_atual_id(4, l.pasto_n),
       pg_temp.app_atual_id(6, l.suplemento_n), l.cabecas, l.criado_em, l.categoria, l.sexo, l.peso,
       (SELECT array_agg(pg_temp.app_atual_id(9, r) ORDER BY r) FROM unnest(l.racas) r),
       l.arquivado_em, CASE WHEN l.arquivado_em IS NOT NULL THEN pg_temp.app_atual_id(1, 6) END, l.motivo, l.animais_ao_arquivar
FROM app_atual_lote l;

DROP TABLE pg_temp.app_atual_usuario, pg_temp.app_atual_pasto, pg_temp.app_atual_lote;
DROP FUNCTION pg_temp.app_atual_id(int, int), pg_temp.app_atual_quadrado(numeric, numeric, numeric);
