DO $$
BEGIN
  IF to_regnamespace('central') IS NULL THEN
    RAISE EXCEPTION 'o schema central não existe neste banco: rode pnpm banco:testar antes de pnpm banco:semear';
  END IF;
END $$;

SET LOCAL search_path = public, extensions, pg_temp;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM central.cliente WHERE id::text NOT LIKE '5eed%')
     OR EXISTS (SELECT 1 FROM central.fazenda WHERE id::text NOT LIKE '5eed%')
     OR EXISTS (SELECT 1 FROM central.usuario WHERE id::text NOT LIKE '5eed%') THEN
    RAISE EXCEPTION 'o central deste banco tem cliente, fazenda ou usuário que não é do seed: nada foi apagado (ENG-082)'
      USING ERRCODE = 'restrict_violation';
  END IF;
END $$;

DO $$
DECLARE v_tabelas text;
BEGIN
  SELECT string_agg(format('central.%I', c.relname), ', ' ORDER BY c.relname) INTO v_tabelas
  FROM pg_class c
  WHERE c.relnamespace = 'central'::regnamespace AND c.relkind IN ('r', 'p')
    AND c.relname NOT IN ('usuario', 'padrao_versao', 'categoria_animal', 'forrageira', 'parametro_manejo', 'tamanho_maximo_lote', 'curva_ganho',
      'raca', 'causa_morte', 'auditoria', 'padrao_documento', 'termo_de_uso');
  IF to_regclass('seguranca.resumo_do_convite') IS NOT NULL THEN
    v_tabelas := v_tabelas || ', seguranca.resumo_do_convite';
  END IF;
  IF to_regnamespace('migracao') IS NOT NULL THEN
    v_tabelas := v_tabelas || ', migracao.revisao_categoria_lote, migracao.revisao_forrageira_pasto, migracao.suplemento_atual_lote, migracao.revisao_consultor, migracao.revisao_concluida';
  END IF;
  EXECUTE 'TRUNCATE ' || v_tabelas;
END $$;

CREATE TEMP TABLE semente_data AS
SELECT (now() AT TIME ZONE 'America/Cuiaba')::date AS hoje,
       extract(year FROM (now() AT TIME ZONE 'America/Cuiaba'))::int AS ano,
       'America/Cuiaba'::text AS fuso,
       '5eed0003-0000-4000-8000-000000000001'::uuid AS fazenda_id;

CREATE TEMP TABLE semente_usuario (n int PRIMARY KEY, nome text, email text, tipo text, perfil text, retiro_n int);
INSERT INTO semente_usuario VALUES
  (1, 'Helena Prado Duarte', 'admin@serradourada.test', 'fazenda', 'admin', NULL),
  (2, 'Marcos Vieira Lima', 'gerente@serradourada.test', 'fazenda', 'gerente', NULL),
  (3, 'Joaquim Ferreira Rocha', 'capataz@serradourada.test', 'fazenda', 'capataz', 2),
  (4, 'Valdir Souza Campos', 'vaqueiro@serradourada.test', 'fazenda', 'vaqueiro', NULL),
  (5, 'Antônio Batista Neves', 'suplementador@serradourada.test', 'fazenda', 'suplementador', NULL),
  (6, 'Cláudia Ramos Teixeira', 'leitura@serradourada.test', 'fazenda', 'leitura', NULL),
  (7, 'Rafael Moreira Castro', 'consultor@maxima.test', 'maxima', NULL, NULL),
  (8, 'Juliana Alves Pacheco', 'consultora-b@maxima.test', 'maxima', NULL, NULL),
  (9, 'Sérgio Mendes Barros', 'gestor@maxima.test', 'maxima', NULL, NULL),
  (10, 'Beatriz Lopes Andrade', 'diretoria-tecnica@maxima.test', 'maxima', NULL, NULL),
  (11, 'Paulo Henrique Alves', 'gerente-sem-pbc@serradourada.test', 'fazenda', 'gerente', NULL);

CREATE TEMP TABLE semente_regiao (n int PRIMARY KEY, nome text);
INSERT INTO semente_regiao VALUES (1, 'Centro-Oeste'), (2, 'Norte');

CREATE TEMP TABLE semente_cliente (n int PRIMARY KEY, nome text, cpf_cnpj text, fazenda text, municipio text, uf text, fuso text, regiao_n int);
INSERT INTO semente_cliente VALUES
  (1, 'Agropecuária Serra Dourada Ltda', '48370521000100', 'Fazenda Serra Dourada', 'Nova Xavantina', 'MT', 'America/Cuiaba', 1),
  (2, 'Pecuária Santa Luzia Ltda', '27195834000100', 'Fazenda Santa Luzia', 'Paraíso do Tocantins', 'TO', 'America/Araguaina', 2);

CREATE TEMP TABLE semente_equipe (usuario_n int PRIMARY KEY, papel text, regiao_n int);
INSERT INTO semente_equipe VALUES (7, 'consultor', 1), (8, 'consultor', 2), (9, 'gestor', 1), (10, 'diretoria_tecnica', NULL);

CREATE TEMP TABLE semente_atribuicao (usuario_n int PRIMARY KEY, cliente_n int);
INSERT INTO semente_atribuicao VALUES (7, 1), (8, 2);

CREATE TEMP TABLE semente_categoria (codigo text PRIMARY KEY, id uuid, sexo text);
INSERT INTO semente_categoria
SELECT c.codigo, c.id, c.sexo
FROM central.categoria_animal c
JOIN (VALUES
  ('bezerro_mamando'),
  ('bezerra_mamando'),
  ('bezerro_desmamado'),
  ('bezerra_desmamada'),
  ('garrote'),
  ('tourinho'),
  ('novilha'),
  ('boi_magro'),
  ('novilha_erada'),
  ('boi_terminacao'),
  ('vaca_solteira'),
  ('vaca_prenhe'),
  ('vaca_com_cria'),
  ('primipara'),
  ('vaca_descarte'),
  ('touro')
) AS usada(codigo) ON usada.codigo = c.codigo
WHERE NOT c.tecnica
  AND c.padrao_versao_id = (
    SELECT v.id FROM central.padrao_versao v
    WHERE v.tipo = 'categorias' AND v.estado = 'publicada'
    ORDER BY v.numero DESC LIMIT 1);

DO $$
BEGIN
  IF (SELECT count(*) FROM semente_categoria) <> 16 THEN
    RAISE EXCEPTION 'o padrão Máxima publicado não tem as 16 categorias que o seed usa (D-906): rode pnpm banco:testar antes'
      USING ERRCODE = 'restrict_violation';
  END IF;
END $$;

CREATE TEMP TABLE semente_suplemento (
  codigo text PRIMARY KEY, n int, id uuid, nome text, tipo text, consumo_referencia_g int, peso_saco_kg numeric
);
INSERT INTO semente_suplemento VALUES
  ('mineral', 1, '5eed00cb-0000-4000-8000-000000000001', 'Sal mineral 80', 'mineral', 80, 25),
  ('proteinado', 2, '5eed00cb-0000-4000-8000-000000000002', 'Proteinado da seca 40', 'proteinado', 400, 30),
  ('creep', 3, '5eed00cb-0000-4000-8000-000000000003', 'Ração de creep-feeding 20', 'racao', 300, 40),
  ('terminacao', 4, '5eed00cb-0000-4000-8000-000000000004', 'Proteico-energético de terminação', 'energetico', 1200, 40);

CREATE TEMP TABLE semente_catalogo (codigo text PRIMARY KEY, n int, nome text, prazo_entrega_dias int);
INSERT INTO semente_catalogo VALUES
  ('nucleo_mineral_120p', 1, 'Núcleo mineral 120 P', 15),
  ('nucleo_proteico_seca', 2, 'Núcleo proteico da seca', 15),
  ('nucleo_creep', 3, 'Núcleo para creep-feeding', 20);

CREATE TEMP TABLE semente_insumo (
  codigo text PRIMARY KEY, n int, nome text, tipo text, custo_kg numeric, catalogo text, estoque_seguranca_kg numeric
);
INSERT INTO semente_insumo VALUES
  ('nucleo_mineral', 1, 'Núcleo mineral 120 P', 'nucleo', 4.20, 'nucleo_mineral_120p', 500),
  ('nucleo_proteico', 2, 'Núcleo proteico da seca', 'nucleo', 5.10, 'nucleo_proteico_seca', 600),
  ('nucleo_creep', 3, 'Núcleo para creep-feeding', 'nucleo', 6.40, 'nucleo_creep', NULL),
  ('sal_comum', 4, 'Sal comum', 'ingrediente', 0.95, NULL, 1000),
  ('farelo_soja', 5, 'Farelo de soja', 'ingrediente', 2.35, NULL, 500),
  ('milho', 6, 'Milho moído', 'ingrediente', 1.45, NULL, 1500),
  ('ureia', 7, 'Ureia pecuária', 'ingrediente', 3.80, NULL, 50),
  ('vacina_clostridiose', 8, 'Vacina polivalente clostridioses', 'sanidade', 180.00, NULL, NULL),
  ('vacina_b19', 9, 'Vacina B19 brucelose', 'sanidade', 250.00, NULL, NULL),
  ('vermifugo', 10, 'Vermífugo ivermectina 1%', 'sanidade', 95.00, NULL, NULL),
  ('adubo_npk', 11, 'Adubo NPK 20-05-20', 'pastagem', 2.90, NULL, NULL);

CREATE TEMP TABLE semente_insumo_embalagem (n int PRIMARY KEY, catalogo text, insumo text, nome text, quilos numeric);
INSERT INTO semente_insumo_embalagem VALUES
  (1, 'nucleo_mineral_120p', NULL, 'Saco 25 kg', 25),
  (2, 'nucleo_mineral_120p', NULL, 'Big bag 1.000 kg', 1000),
  (3, 'nucleo_proteico_seca', NULL, 'Saco 25 kg', 25),
  (4, 'nucleo_proteico_seca', NULL, 'Big bag 1.000 kg', 1000),
  (5, 'nucleo_creep', NULL, 'Saco 25 kg', 25),
  (6, NULL, 'sal_comum', 'Saco 25 kg', 25),
  (7, NULL, 'farelo_soja', 'Saco 50 kg', 50),
  (8, NULL, 'milho', 'Saco 50 kg', 50),
  (9, NULL, 'milho', 'Big bag 1.000 kg', 1000),
  (10, NULL, 'ureia', 'Saco 25 kg', 25);

CREATE TEMP TABLE semente_entrada (
  n int PRIMARY KEY, insumo text, dias_atras int, embalagem_n int, embalagens numeric, preco_kg numeric, quilos_no_saldo numeric
);
INSERT INTO semente_entrada VALUES
  (1, 'nucleo_mineral', 40, 2, 2, 4.20, 1850),
  (2, 'nucleo_proteico', 50, 4, 3, 5.10, 2400),
  (3, 'sal_comum', 35, 6, 160, 0.95, 3200),
  (4, 'farelo_soja', 60, 7, 10, 2.35, 500),
  (5, 'milho', 45, 9, 5, 1.45, 4100),
  (6, 'ureia', 55, 10, 8, 3.80, 175),
  (7, 'farelo_soja', 3, 7, 9, NULL, 450);

CREATE TEMP TABLE semente_versao_formula (suplemento text, numero int, dias_atras int, PRIMARY KEY (suplemento, numero));
INSERT INTO semente_versao_formula VALUES ('proteinado', 2, 120), ('proteinado', 3, 40);

CREATE TEMP TABLE semente_formula_nova (suplemento text, numero int, insumo text, inclusao numeric,
  PRIMARY KEY (suplemento, numero, insumo));
INSERT INTO semente_formula_nova VALUES
  ('proteinado', 2, 'nucleo_proteico', 0.30), ('proteinado', 2, 'farelo_soja', 0.18), ('proteinado', 2, 'milho', 0.37),
  ('proteinado', 2, 'ureia', 0.05), ('proteinado', 2, 'sal_comum', 0.10),
  ('proteinado', 3, 'nucleo_proteico', 0.28), ('proteinado', 3, 'farelo_soja', 0.20), ('proteinado', 3, 'milho', 0.37),
  ('proteinado', 3, 'ureia', 0.05), ('proteinado', 3, 'sal_comum', 0.10);

CREATE TEMP TABLE semente_batida (n int PRIMARY KEY, suplemento text, numero int, dias_atras int, sacos_produzidos int, sacos_restantes int);
INSERT INTO semente_batida VALUES
  (1, 'mineral', 1, 20, 40, 12),
  (2, 'mineral', 1, 6, 40, 34),
  (3, 'proteinado', 2, 45, 60, 8),
  (4, 'proteinado', 3, 10, 60, 52);

CREATE TEMP TABLE semente_formula (suplemento text, insumo text, inclusao numeric, PRIMARY KEY (suplemento, insumo));
INSERT INTO semente_formula VALUES
  ('mineral', 'nucleo_mineral', 0.50), ('mineral', 'sal_comum', 0.50),
  ('proteinado', 'nucleo_proteico', 0.30), ('proteinado', 'farelo_soja', 0.20), ('proteinado', 'milho', 0.35),
  ('proteinado', 'ureia', 0.05), ('proteinado', 'sal_comum', 0.10),
  ('creep', 'milho', 0.55), ('creep', 'farelo_soja', 0.35), ('creep', 'nucleo_creep', 0.10),
  ('terminacao', 'milho', 0.70), ('terminacao', 'farelo_soja', 0.15), ('terminacao', 'nucleo_proteico', 0.10),
  ('terminacao', 'sal_comum', 0.05);

CREATE TEMP TABLE semente_retiro (n int PRIMARY KEY, fazenda_n int, nome text);
INSERT INTO semente_retiro VALUES (1, 1, 'Sede'), (2, 1, 'Retiro da Mata'), (3, 1, 'Retiro do Brejão'), (4, 2, 'Único');

CREATE TEMP TABLE semente_pasto (n int PRIMARY KEY, retiro_n int, nome text, area_ha numeric, forrageira text, aee numeric);
INSERT INTO semente_pasto VALUES
  (1, 1, 'Piquete da Sede', 38.50, 'mombaca', 0.95),
  (2, 1, 'Pasto do Curral', 52.30, 'braquiarao', 0.90),
  (3, 1, 'Pasto da Aroeira', 237.40, 'braquiarao', 0.90),
  (4, 1, 'Pasto do Angico', 210.10, 'mombaca', 0.92),
  (5, 1, 'Pasto da Represa', 194.90, 'mombaca_braquiarao', 0.88),
  (6, 1, 'Pasto do Pequi', 109.00, 'braquiarao', 0.85),
  (7, 1, 'Pasto da Estrada', 94.70, 'braquiarao_decumbens', 0.90),
  (8, 1, 'Maternidade', 61.20, 'decumbens', 0.95),
  (9, 2, 'Pasto da Mata 1', 126.80, 'decumbens', 0.90),
  (10, 2, 'Pasto da Mata 2', 105.00, 'decumbens', 0.90),
  (11, 2, 'Pasto do Jatobá', 164.10, 'braquiarao_decumbens', 0.85),
  (12, 2, 'Pasto da Cabeceira', 201.40, 'braquiarao', 0.88),
  (13, 2, 'Pasto do Ipê', 156.80, 'braquiarao', 0.90),
  (14, 2, 'Pasto da Baixada', 155.80, 'tobiata_braquiarao', 0.85),
  (15, 2, 'Pasto do Cedro', 205.10, 'braquiarao', 0.80),
  (16, 2, 'Pasto do Buritizal', 132.60, 'decumbens', 0.80),
  (17, 3, 'Pasto do Brejão', 349.60, 'angola_braquiarao', 0.80),
  (18, 3, 'Pasto da Lagoa', 392.20, 'angola_braquiarao', 0.82),
  (19, 3, 'Pasto do Capão', 375.50, 'braquiarao', 0.88),
  (20, 3, 'Pasto da Divisa', 208.70, 'braquiarao', 0.90),
  (21, 3, 'Pasto do Tamboril', 148.80, 'braquiarao_decumbens', 0.90),
  (22, 3, 'Pasto da Serra', 186.40, 'braquiarao', 0.75),
  (23, 3, 'Pasto do Barreiro', 84.30, 'decumbens', 0.92),
  (24, 3, 'Pasto do Chapadão', 96.60, 'braquiarao', 0.95),
  (31, 4, 'Pasto do Babaçu', 142.30, 'braquiarao', 0.85),
  (32, 4, 'Pasto da Vereda', 118.70, 'decumbens', 0.80),
  (33, 4, 'Pasto do Pau-Brasil', 96.40, 'mombaca', 0.90),
  (34, 4, 'Pasto da Ponte', 74.90, 'braquiarao_decumbens', 0.88);

CREATE TEMP TABLE semente_ajuste_pasto (
  pasto_n int PRIMARY KEY, producao numeric, diferimento numeric, of_aguas numeric, of_seca numeric, justificativa text
);
INSERT INTO semente_ajuste_pasto VALUES
  (4, NULL, NULL, 0.0600, NULL, 'Lote de terminação: oferta maior nas águas para segurar o ganho de peso'),
  (18, NULL, 5200, NULL, NULL, 'Baixada encharcada nas águas: o capim passa do ponto e guarda menos para a seca'),
  (24, 8500, 4800, NULL, NULL, 'Solo arenoso de chapada: produção abaixo da tabela na análise de solo de 2025');

CREATE TEMP TABLE semente_vedacao (n int PRIMARY KEY, pasto_n int, motivo text, dias_desde_inicio int, dias_ate_fim int);
INSERT INTO semente_vedacao VALUES
  (1, 16, 'vedacao', 20, 120),
  (2, 22, 'reforma', 45, 60);

CREATE TEMP TABLE semente_forrageira (codigo text PRIMARY KEY, id uuid);
INSERT INTO semente_forrageira
SELECT f.codigo, f.id
FROM central.forrageira f
WHERE f.codigo IN (SELECT DISTINCT forrageira FROM semente_pasto)
  AND f.padrao_versao_id = (
    SELECT v.id FROM central.padrao_versao v
    WHERE v.tipo = 'forrageiras' AND v.estado = 'publicada'
    ORDER BY v.numero DESC LIMIT 1);

DO $$
BEGIN
  IF (SELECT count(*) FROM semente_forrageira) <> (SELECT count(DISTINCT forrageira) FROM semente_pasto) THEN
    RAISE EXCEPTION 'o padrão Máxima publicado não tem as forrageiras que o seed usa (D-913): rode pnpm banco:testar antes'
      USING ERRCODE = 'restrict_violation';
  END IF;
END $$;

CREATE TEMP TABLE semente_cocho_extra (n int PRIMARY KEY, pasto_n int, so_bezerros boolean);
INSERT INTO semente_cocho_extra VALUES
  (25, 17, true), (26, 18, true), (27, 19, false), (28, 9, false), (29, 11, false), (30, 13, false);

CREATE TEMP TABLE semente_lote (n int PRIMARY KEY, nome text, pasto_n int);
INSERT INTO semente_lote VALUES
  (1, 'Vacas paridas do Brejão', 17),
  (2, 'Vacas paridas da Lagoa', 18),
  (3, 'Vacas prenhes do Capão', 19),
  (4, 'Vacas solteiras da Divisa', 20),
  (5, 'Novilhas de reposição', 21),
  (6, 'Touros', 23),
  (7, 'Vacas de descarte', 24),
  (8, 'Bezerros desmamados', 9),
  (9, 'Bezerras desmamadas', 10),
  (10, 'Garrotes do Jatobá', 11),
  (11, 'Garrotes da Cabeceira', 12),
  (12, 'Novilhas do Ipê', 13),
  (13, 'Novilhas da Baixada', 14),
  (14, 'Bois magros do Cedro', 15),
  (15, 'Bois magros da Aroeira', 3),
  (16, 'Terminação do Angico', 4),
  (17, 'Terminação da Represa', 5),
  (18, 'Garrotes e tourinhos do Pequi', 6);

CREATE TEMP TABLE semente_composicao (n int PRIMARY KEY, lote_n int, categoria text, meses_de_idade int, era_estimada boolean, cabecas int, peso_kg numeric, dias_da_pesagem int);
INSERT INTO semente_composicao VALUES
  (1, 1, 'vaca_com_cria', 66, false, 300, 450.0, 18),
  (2, 1, 'bezerro_mamando', 5, false, 150, 160.0, 18),
  (3, 1, 'bezerra_mamando', 5, false, 146, 150.0, 18),
  (4, 2, 'vaca_com_cria', 62, false, 260, 445.0, 25),
  (5, 2, 'primipara', 36, false, 50, 410.0, 25),
  (6, 2, 'bezerro_mamando', 4, false, 158, 140.0, 25),
  (7, 2, 'bezerra_mamando', 4, false, 150, 130.0, 25),
  (8, 3, 'vaca_prenhe', 72, true, 380, 480.0, 32),
  (9, 4, 'vaca_solteira', 60, true, 210, 430.0, 32),
  (10, 5, 'novilha_erada', 28, false, 230, 350.0, 21),
  (11, 6, 'touro', 60, true, 48, NULL, NULL),
  (12, 7, 'vaca_descarte', 108, true, 103, 470.0, 40),
  (13, 8, 'bezerro_desmamado', 9, false, 260, 215.0, 12),
  (14, 9, 'bezerra_desmamada', 9, false, 250, 200.0, 12),
  (15, 10, 'garrote', 16, false, 280, 310.0, 15),
  (16, 11, 'garrote', 18, false, 270, 335.0, 15),
  (17, 12, 'novilha', 17, false, 270, 285.0, 20),
  (18, 13, 'novilha', 19, false, 240, 300.0, 20),
  (19, 14, 'boi_magro', 28, false, 250, 420.0, 27),
  (20, 15, 'boi_magro', 30, false, 240, 440.0, 10),
  (21, 16, 'boi_terminacao', 34, false, 200, 505.0, 8),
  (22, 17, 'boi_terminacao', 36, false, 175, 525.0, 8),
  (23, 18, 'garrote', 14, false, 120, 295.0, 30),
  (24, 18, 'tourinho', 17, false, 60, 330.0, 30);

CREATE TEMP TABLE semente_pan (categoria text PRIMARY KEY, suplemento_aguas text, g_aguas numeric, suplemento_seca text, g_seca numeric);
INSERT INTO semente_pan VALUES
  ('vaca_com_cria', 'mineral', 100, 'proteinado', 450),
  ('primipara', 'mineral', 100, 'proteinado', 420),
  ('vaca_prenhe', 'mineral', 90, 'proteinado', 480),
  ('vaca_solteira', 'mineral', 90, 'proteinado', 400),
  ('vaca_descarte', 'mineral', 90, 'proteinado', 400),
  ('novilha_erada', 'mineral', 90, 'proteinado', 350),
  ('touro', 'mineral', 120, 'proteinado', 800),
  ('bezerro_mamando', 'creep', 250, 'creep', 400),
  ('bezerra_mamando', 'creep', 250, 'creep', 400),
  ('bezerro_desmamado', 'mineral', 70, 'proteinado', 220),
  ('bezerra_desmamada', 'mineral', 70, 'proteinado', 200),
  ('garrote', 'mineral', 80, 'proteinado', 320),
  ('tourinho', 'mineral', 80, 'proteinado', 340),
  ('novilha', 'mineral', 80, 'proteinado', 290),
  ('boi_magro', 'mineral', 90, 'proteinado', 430),
  ('boi_terminacao', 'terminacao', 1000, 'terminacao', 1500);

CREATE FUNCTION pg_temp.semente_id(p_tabela int, p_n int) RETURNS uuid LANGUAGE sql IMMUTABLE AS $$
  SELECT ('5eed' || lpad(to_hex(p_tabela), 4, '0') || '-0000-4000-8000-' || lpad(p_n::text, 12, '0'))::uuid
$$;

CREATE FUNCTION pg_temp.semente_mes_de_seca(p_mes int) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
  SELECT p_mes BETWEEN 5 AND 10
$$;

INSERT INTO auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change
)
SELECT pg_temp.semente_id(1, u.n), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', u.email,
       crypt('semente-local-207', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}',
       jsonb_build_object('full_name', u.nome), now(), now(), '', '', '', ''
FROM semente_usuario u
ON CONFLICT (id) DO UPDATE SET
  email = EXCLUDED.email,
  encrypted_password = EXCLUDED.encrypted_password,
  email_confirmed_at = EXCLUDED.email_confirmed_at,
  raw_app_meta_data = EXCLUDED.raw_app_meta_data,
  raw_user_meta_data = EXCLUDED.raw_user_meta_data,
  updated_at = now();

INSERT INTO auth.identities (id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
SELECT pg_temp.semente_id(16, u.n), pg_temp.semente_id(1, u.n)::text, pg_temp.semente_id(1, u.n),
       jsonb_build_object('sub', pg_temp.semente_id(1, u.n)::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
FROM semente_usuario u
ON CONFLICT (provider_id, provider) DO UPDATE SET identity_data = EXCLUDED.identity_data, updated_at = now();

INSERT INTO central.usuario (id, nome, email, tipo, dois_fatores_obrigatorio)
SELECT pg_temp.semente_id(1, u.n), u.nome, u.email, u.tipo, u.tipo = 'maxima'
FROM semente_usuario u
ON CONFLICT (id) DO UPDATE SET
  nome = EXCLUDED.nome,
  email = EXCLUDED.email,
  tipo = EXCLUDED.tipo,
  dois_fatores_obrigatorio = EXCLUDED.dois_fatores_obrigatorio,
  telefone = NULL,
  ativo = true;

INSERT INTO central.regiao (id, nome)
SELECT pg_temp.semente_id(17, r.n), r.nome FROM semente_regiao r;

INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa)
SELECT pg_temp.semente_id(2, c.n), c.nome, c.cpf_cnpj, 'juridica' FROM semente_cliente c;

INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso, regiao_id)
SELECT pg_temp.semente_id(3, c.n), pg_temp.semente_id(2, c.n), c.fazenda, c.municipio, c.uf, c.fuso,
       pg_temp.semente_id(17, c.regiao_n)
FROM semente_cliente c;

INSERT INTO central.equipe_maxima (id, usuario_id, papel, regiao_id)
SELECT pg_temp.semente_id(18, e.usuario_n), pg_temp.semente_id(1, e.usuario_n), e.papel,
       CASE WHEN e.regiao_n IS NULL THEN NULL ELSE pg_temp.semente_id(17, e.regiao_n) END
FROM semente_equipe e;

INSERT INTO central.atribuicao_cliente (id, cliente_id, consultor_id, tipo, inicio)
SELECT pg_temp.semente_id(19, a.usuario_n), pg_temp.semente_id(2, a.cliente_n), pg_temp.semente_id(1, a.usuario_n),
       'responsavel', make_date(d.ano - 1, 7, 1)
FROM semente_atribuicao a CROSS JOIN semente_data d;

INSERT INTO central.suplemento (id, fazenda_id, nome, tipo, consumo_referencia_g)
SELECT s.id, d.fazenda_id, s.nome, s.tipo, s.consumo_referencia_g FROM semente_suplemento s CROSS JOIN semente_data d;

INSERT INTO central.embalagem (id, fazenda_id, suplemento_id, nome, peso_kg)
SELECT pg_temp.semente_id(24, s.n), d.fazenda_id, s.id, 'Saco ' || s.peso_saco_kg::int || ' kg', s.peso_saco_kg
FROM semente_suplemento s CROSS JOIN semente_data d;

INSERT INTO central.insumo_catalogo (id, codigo, nome, tipo, prazo_entrega_dias)
SELECT pg_temp.semente_id(50, c.n), c.codigo, c.nome, 'nucleo', c.prazo_entrega_dias FROM semente_catalogo c;

INSERT INTO central.insumo_fazenda (id, fazenda_id, nome, tipo, custo_kg, insumo_catalogo_id, estoque_seguranca_kg)
SELECT pg_temp.semente_id(25, i.n), d.fazenda_id, i.nome, i.tipo, i.custo_kg, pg_temp.semente_id(50, c.n),
       i.estoque_seguranca_kg
FROM semente_insumo i
LEFT JOIN semente_catalogo c ON c.codigo = i.catalogo
CROSS JOIN semente_data d;

INSERT INTO central.insumo_embalagem (id, insumo_catalogo_id, fazenda_id, insumo_fazenda_id, nome, quilos)
SELECT pg_temp.semente_id(51, e.n), pg_temp.semente_id(50, c.n),
       CASE WHEN i.n IS NULL THEN NULL ELSE d.fazenda_id END, pg_temp.semente_id(25, i.n), e.nome, e.quilos
FROM semente_insumo_embalagem e
LEFT JOIN semente_catalogo c ON c.codigo = e.catalogo
LEFT JOIN semente_insumo i ON i.codigo = e.insumo
CROSS JOIN semente_data d;

INSERT INTO central.formula (id, fazenda_id, suplemento_id)
SELECT pg_temp.semente_id(26, s.n), d.fazenda_id, s.id FROM semente_suplemento s CROSS JOIN semente_data d;

INSERT INTO central.formula_versao (id, fazenda_id, formula_id, numero, vigente_desde, motivo, autor_id)
SELECT pg_temp.semente_id(27, s.n), d.fazenda_id, pg_temp.semente_id(26, s.n), 1, make_date(d.ano - 1, 12, 1), 'manual',
       pg_temp.semente_id(1, 7)
FROM semente_suplemento s CROSS JOIN semente_data d;

INSERT INTO central.formula_ingrediente (id, fazenda_id, formula_versao_id, insumo_fazenda_id, inclusao)
SELECT pg_temp.semente_id(28, s.n * 100 + i.n), d.fazenda_id, pg_temp.semente_id(27, s.n), pg_temp.semente_id(25, i.n), f.inclusao
FROM semente_formula f
JOIN semente_suplemento s ON s.codigo = f.suplemento
JOIN semente_insumo i ON i.codigo = f.insumo
CROSS JOIN semente_data d;

INSERT INTO central.formula_versao (id, fazenda_id, formula_id, numero, vigente_desde, motivo, autor_id)
SELECT pg_temp.semente_id(27, v.numero * 10 + s.n), d.fazenda_id, pg_temp.semente_id(26, s.n), v.numero,
       d.hoje - v.dias_atras, 'ajuste_fechamento', pg_temp.semente_id(1, 7)
FROM semente_versao_formula v
JOIN semente_suplemento s ON s.codigo = v.suplemento
CROSS JOIN semente_data d;

INSERT INTO central.formula_ingrediente (id, fazenda_id, formula_versao_id, insumo_fazenda_id, inclusao)
SELECT pg_temp.semente_id(28, f.numero * 1000 + s.n * 100 + i.n), d.fazenda_id, pg_temp.semente_id(27, f.numero * 10 + s.n),
       pg_temp.semente_id(25, i.n), f.inclusao
FROM semente_formula_nova f
JOIN semente_suplemento s ON s.codigo = f.suplemento
JOIN semente_insumo i ON i.codigo = f.insumo
CROSS JOIN semente_data d;

INSERT INTO central.retiro (id, fazenda_id, nome)
SELECT pg_temp.semente_id(6, r.n), pg_temp.semente_id(3, r.fazenda_n), r.nome FROM semente_retiro r;

INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil, retiros, excecoes)
SELECT pg_temp.semente_id(4, u.n), pg_temp.semente_id(1, u.n), d.fazenda_id, u.perfil,
       CASE WHEN u.retiro_n IS NULL THEN '{}'::uuid[] ELSE ARRAY[pg_temp.semente_id(6, u.retiro_n)] END,
       CASE WHEN u.n = 11 THEN '[{"permissao":"ver_pbc","estado":"desliga"}]'::jsonb ELSE '[]'::jsonb END
FROM semente_usuario u CROSS JOIN semente_data d
WHERE u.perfil IS NOT NULL;

INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
SELECT pg_temp.semente_id(5, u.n), pg_temp.semente_id(1, u.n), d.fazenda_id, 'usuario_fazenda', 'usuario_fazenda'
FROM semente_usuario u CROSS JOIN semente_data d
WHERE u.perfil IS NOT NULL
UNION ALL
SELECT pg_temp.semente_id(5, 100 + u.n), pg_temp.semente_id(1, u.n), d.fazenda_id, 'dono_cliente', 'cliente_socio'
FROM semente_usuario u CROSS JOIN semente_data d
WHERE u.perfil = 'admin';

INSERT INTO central.pasto (id, fazenda_id, retiro_id, nome, area_oficial_ha)
SELECT pg_temp.semente_id(7, p.n), pg_temp.semente_id(3, r.fazenda_n), pg_temp.semente_id(6, p.retiro_n), p.nome, p.area_ha
FROM semente_pasto p JOIN semente_retiro r ON r.n = p.retiro_n;

INSERT INTO central.pasto_parametro (
  id, fazenda_id, pasto_id, forrageira_id, aee_fracao, producao_potencial_kg_ms_ha, diferimento_kg_ms_ha,
  oferta_forragem_aguas, oferta_forragem_seca, justificativa, autor_id, criado_em
)
SELECT pg_temp.semente_id(20, p.n), pg_temp.semente_id(3, r.fazenda_n), pg_temp.semente_id(7, p.n), f.id, p.aee, a.producao,
       a.diferimento, a.of_aguas, a.of_seca, a.justificativa, pg_temp.semente_id(1, c.usuario_n),
       ((d.hoje - 40) + time '14:00') AT TIME ZONE d.fuso
FROM semente_pasto p
JOIN semente_retiro r ON r.n = p.retiro_n
JOIN semente_atribuicao c ON c.cliente_n = r.fazenda_n
JOIN semente_forrageira f ON f.codigo = p.forrageira
LEFT JOIN semente_ajuste_pasto a ON a.pasto_n = p.n
CROSS JOIN semente_data d;

INSERT INTO central.evento (
  id, fazenda_id, tipo, dia_fato, registrado_em, sincronizado_em, autor_id, origem, payload, payload_versao, situacao, regra_versao
)
SELECT pg_temp.semente_id(9, 200 + v.n), d.fazenda_id, 'vedacao', d.hoje - v.dias_desde_inicio,
       ((d.hoje - v.dias_desde_inicio) + time '08:00') AT TIME ZONE d.fuso,
       ((d.hoje - v.dias_desde_inicio) + time '08:01') AT TIME ZONE d.fuso,
       pg_temp.semente_id(1, 7), 'central',
       jsonb_build_object('pasto_id', pg_temp.semente_id(7, v.pasto_n), 'inicio', d.hoje - v.dias_desde_inicio,
                          'fim', d.hoje + v.dias_ate_fim, 'motivo', v.motivo),
       1, 'aceito', '1.0.0'
FROM semente_vedacao v CROSS JOIN semente_data d;

INSERT INTO central.periodo_vedacao (id, fazenda_id, pasto_id, inicio, fim, motivo, evento_id)
SELECT pg_temp.semente_id(21, v.n), d.fazenda_id, pg_temp.semente_id(7, v.pasto_n), d.hoje - v.dias_desde_inicio,
       d.hoje + v.dias_ate_fim, v.motivo, pg_temp.semente_id(9, 200 + v.n)
FROM semente_vedacao v CROSS JOIN semente_data d;

INSERT INTO central.cocho (id, fazenda_id, pasto_id, nome)
SELECT pg_temp.semente_id(8, c.n), pg_temp.semente_id(3, r.fazenda_n), pg_temp.semente_id(7, c.pasto_n),
       'C-' || lpad(c.n::text, 2, '0')
FROM (SELECT n, n AS pasto_n FROM semente_pasto UNION ALL SELECT n, pasto_n FROM semente_cocho_extra) c
JOIN semente_pasto p ON p.n = c.pasto_n
JOIN semente_retiro r ON r.n = p.retiro_n;

INSERT INTO central.evento (
  id, fazenda_id, tipo, dia_fato, registrado_em, sincronizado_em, autor_id, origem, payload, payload_versao, situacao, regra_versao
)
SELECT pg_temp.semente_id(9, l.n), d.fazenda_id, 'lote_criado', d.hoje - 30,
       ((d.hoje - 30) + time '09:30') AT TIME ZONE d.fuso, ((d.hoje - 30) + time '09:31') AT TIME ZONE d.fuso,
       pg_temp.semente_id(1, 2), 'central',
       jsonb_build_object('codigo', 'L-' || lpad(l.n::text, 4, '0'), 'nome', l.nome, 'local_tipo', 'pasto',
                          'local_id', pg_temp.semente_id(7, l.pasto_n),
                          'composicao', (
                            SELECT jsonb_agg(jsonb_build_object(
                                     'categoria_id', k.id, 'sexo', k.sexo,
                                     'era', (date_trunc('month', d.hoje) - make_interval(months => c.meses_de_idade))::date,
                                     'era_estimada', c.era_estimada, 'cabecas', c.cabecas, 'peso_medio_kg', c.peso_kg,
                                     'peso_data', d.hoje - c.dias_da_pesagem) ORDER BY c.n)
                            FROM semente_composicao c JOIN semente_categoria k ON k.codigo = c.categoria
                            WHERE c.lote_n = l.n)),
       1, 'aceito', '1.0.0'
FROM semente_lote l CROSS JOIN semente_data d;

INSERT INTO central.lote (id, fazenda_id, codigo, nome, local_tipo, local_id, criado_por_evento_id)
SELECT pg_temp.semente_id(10, l.n), d.fazenda_id, 'L-' || lpad(l.n::text, 4, '0'), l.nome, 'pasto',
       pg_temp.semente_id(7, l.pasto_n), pg_temp.semente_id(9, l.n)
FROM semente_lote l CROSS JOIN semente_data d;

INSERT INTO central.lote_composicao (
  id, fazenda_id, lote_id, categoria_id, sexo, era, era_estimada, cabecas, peso_medio_kg, peso_data, peso_estimado
)
SELECT pg_temp.semente_id(11, c.n), d.fazenda_id, pg_temp.semente_id(10, c.lote_n), k.id, k.sexo,
       (date_trunc('month', d.hoje) - make_interval(months => c.meses_de_idade))::date, c.era_estimada, c.cabecas,
       c.peso_kg, d.hoje - c.dias_da_pesagem, false
FROM semente_composicao c
JOIN semente_categoria k ON k.codigo = c.categoria
CROSS JOIN semente_data d;

INSERT INTO central.documento (id, fazenda_id, tipo, ano)
SELECT pg_temp.semente_id(13, 1), d.fazenda_id, 'pan', d.ano FROM semente_data d;

INSERT INTO central.documento_versao (
  id, fazenda_id, documento_id, numero, estado, vigente_desde, publicado_por, publicado_em, regra_versao, resumo_impacto
)
SELECT pg_temp.semente_id(14, 1), d.fazenda_id, pg_temp.semente_id(13, 1), 1, 'rascunho', NULL, NULL, NULL, '1.0.0',
       'Primeira versão do PAN do ano: sal mineral nas águas, proteinado na seca, creep para os bezerros ao pé e proteico-energético na terminação'
FROM semente_data d;

INSERT INTO central.pan_item (id, fazenda_id, documento_versao_id, categoria_id, mes, suplemento_id, g_cab_dia)
SELECT pg_temp.semente_id(15, k.n * 100 + m.mes), d.fazenda_id, pg_temp.semente_id(14, 1), k.id, m.mes, s.id,
       CASE WHEN pg_temp.semente_mes_de_seca(m.mes) THEN p.g_seca ELSE p.g_aguas END
FROM semente_pan p
JOIN (SELECT codigo, id, row_number() OVER (ORDER BY id)::int AS n FROM semente_categoria) k ON k.codigo = p.categoria
CROSS JOIN generate_series(1, 12) AS m(mes)
JOIN semente_suplemento s
  ON s.codigo = CASE WHEN pg_temp.semente_mes_de_seca(m.mes) THEN p.suplemento_seca ELSE p.suplemento_aguas END
CROSS JOIN semente_data d;

INSERT INTO central.pan_rebanho_planejado (id, fazenda_id, documento_versao_id, categoria_id, mes, cabecas)
SELECT pg_temp.semente_id(29, k.n * 100 + m.mes), d.fazenda_id, pg_temp.semente_id(14, 1), k.id, m.mes,
       (SELECT sum(c.cabecas) FROM semente_composicao c WHERE c.categoria = k.codigo)
FROM (SELECT codigo, id, row_number() OVER (ORDER BY id)::int AS n FROM semente_categoria) k
CROSS JOIN generate_series(1, 12) AS m(mes)
CROSS JOIN semente_data d;

INSERT INTO central.pan_suplemento (id, fazenda_id, documento_versao_id, suplemento_id, formula_versao_id, custo_kg, peso_saco_kg)
SELECT pg_temp.semente_id(30, s.n), d.fazenda_id, pg_temp.semente_id(14, 1), s.id, pg_temp.semente_id(27, s.n),
       (SELECT round(sum(f.inclusao * i.custo_kg), 4) FROM semente_formula f JOIN semente_insumo i ON i.codigo = f.insumo
        WHERE f.suplemento = s.codigo),
       s.peso_saco_kg
FROM semente_suplemento s CROSS JOIN semente_data d;

UPDATE central.documento_versao v
SET estado = 'publicada', vigente_desde = make_date(d.ano, 1, 1), publicado_por = pg_temp.semente_id(1, 7),
    publicado_em = (make_date(d.ano - 1, 12, 15) + time '14:00') AT TIME ZONE d.fuso
FROM semente_data d
WHERE v.id = pg_temp.semente_id(14, 1);

UPDATE central.documento
SET estado = 'publicado', versao_publicada_id = pg_temp.semente_id(14, 1)
WHERE id = pg_temp.semente_id(13, 1);

WITH cocho_do_lote AS (
  SELECT l.n AS lote_n, c.n AS cocho_n, coalesce(e.so_bezerros, false) AS so_bezerros,
         EXISTS (SELECT 1 FROM semente_cocho_extra x WHERE x.pasto_n = l.pasto_n AND x.so_bezerros) AS lote_com_creep
  FROM semente_lote l
  JOIN (SELECT n, n AS pasto_n FROM semente_pasto UNION ALL SELECT n, pasto_n FROM semente_cocho_extra) c
    ON c.pasto_n = l.pasto_n
  LEFT JOIN semente_cocho_extra e ON e.n = c.n
),
categorias AS (
  SELECT cl.lote_n, cl.cocho_n,
         array_agg(k.id ORDER BY k.id) AS ids,
         min(k.codigo) AS uma_categoria
  FROM cocho_do_lote cl
  JOIN semente_composicao c ON c.lote_n = cl.lote_n
  JOIN semente_categoria k ON k.codigo = c.categoria
  WHERE NOT cl.lote_com_creep OR (cl.so_bezerros = (c.categoria LIKE 'bezerr%_mamando'))
  GROUP BY cl.lote_n, cl.cocho_n
)
INSERT INTO central.lote_cocho (id, fazenda_id, lote_id, cocho_id, suplemento_id, categorias_atendidas)
SELECT pg_temp.semente_id(12, c.cocho_n), d.fazenda_id, pg_temp.semente_id(10, c.lote_n), pg_temp.semente_id(8, c.cocho_n),
       i.suplemento_id, c.ids
FROM categorias c
CROSS JOIN semente_data d
JOIN semente_categoria k ON k.codigo = c.uma_categoria
JOIN central.pan_item i
  ON i.documento_versao_id = pg_temp.semente_id(14, 1) AND i.categoria_id = k.id
 AND i.mes = extract(month FROM d.hoje)::int;

INSERT INTO central.evento (
  id, fazenda_id, tipo, dia_fato, registrado_em, sincronizado_em, autor_id, origem, payload, payload_versao, situacao, regra_versao
)
SELECT pg_temp.semente_id(9, 100 + row_number() OVER (ORDER BY lc.cocho_id)::int), lc.fazenda_id, 'cocho_configurado',
       d.hoje - 30, ((d.hoje - 30) + time '09:45') AT TIME ZONE d.fuso, ((d.hoje - 30) + time '09:46') AT TIME ZONE d.fuso,
       pg_temp.semente_id(1, 2), 'central',
       jsonb_build_object('lote_id', lc.lote_id, 'cocho_id', lc.cocho_id, 'suplemento_id', lc.suplemento_id,
                          'categorias_atendidas', to_jsonb(lc.categorias_atendidas)),
       1, 'aceito', '1.0.0'
FROM central.lote_cocho lc CROSS JOIN semente_data d;

INSERT INTO central.documento (id, fazenda_id, tipo, ano)
SELECT pg_temp.semente_id(41, 1), d.fazenda_id, 'carga_suporte', d.ano FROM semente_data d;

INSERT INTO central.documento_versao (id, fazenda_id, documento_id, numero, regra_versao)
SELECT pg_temp.semente_id(42, 1), d.fazenda_id, pg_temp.semente_id(41, 1), 1, '1.0.0' FROM semente_data d;

INSERT INTO central.carga_suporte_recomendacao (id, fazenda_id, documento_versao_id, pasto_id, texto)
SELECT pg_temp.semente_id(43, r.n), d.fazenda_id, pg_temp.semente_id(42, 1),
       CASE WHEN r.pasto_n IS NULL THEN NULL ELSE pg_temp.semente_id(7, r.pasto_n) END, r.texto
FROM (VALUES
  (1, NULL::int, 'Fazenda dentro do suporte nas águas; segurar a entrada de garrotes até a avaliação de pasto da seca.'),
  (2, 11, 'Pasto Jatobá no limite: tirar 40 garrotes para o Cabeceira na próxima ronda.'),
  (3, 15, 'Cedro com sobra de capim: pode receber mais 30 bois magros.')
) AS r(n, pasto_n, texto)
CROSS JOIN semente_data d;

INSERT INTO central.documento (id, fazenda_id, tipo, ano)
SELECT pg_temp.semente_id(44, 1), d.fazenda_id, 'planejamento_alimentar', d.ano FROM semente_data d;

INSERT INTO central.documento_versao (id, fazenda_id, documento_id, numero, regra_versao)
SELECT pg_temp.semente_id(45, 1), d.fazenda_id, pg_temp.semente_id(44, 1), 1, '1.0.0' FROM semente_data d;

INSERT INTO central.planejamento_alimentar_lote (id, fazenda_id, documento_versao_id, lote_id, curva_ganho_id, peso_saida_kg)
SELECT pg_temp.semente_id(46, l.n), d.fazenda_id, pg_temp.semente_id(45, 1), pg_temp.semente_id(10, l.n), c.id, p.peso_saida_kg
FROM semente_lote l
LEFT JOIN (VALUES (8, 'BZO', NULL::numeric), (9, 'BZO', NULL), (10, 'G', NULL), (11, 'G', NULL), (18, 'G', NULL),
                  (14, 'B', 540), (15, 'B', 540), (16, 'DP', NULL), (17, 'RP', NULL)) AS p(lote_n, grupo, peso_saida_kg)
  ON p.lote_n = l.n
LEFT JOIN central.curva_ganho c ON c.grupo = p.grupo AND c.padrao_versao_id = (
  SELECT v.id FROM central.padrao_versao v WHERE v.tipo = 'parametros_manejo' AND v.estado = 'publicada'
  ORDER BY v.numero DESC LIMIT 1
)
CROSS JOIN semente_data d;

INSERT INTO central.evento (
  id, fazenda_id, tipo, dia_fato, registrado_em, sincronizado_em, autor_id, origem, payload, payload_versao, situacao, regra_versao
)
SELECT pg_temp.semente_id(9, 300 + e.n), d.fazenda_id, 'estoque_entrada', d.hoje - e.dias_atras,
       ((d.hoje - e.dias_atras) + time '07:40') AT TIME ZONE d.fuso, ((d.hoje - e.dias_atras) + time '07:45') AT TIME ZONE d.fuso,
       pg_temp.semente_id(1, CASE WHEN e.preco_kg IS NULL THEN 5 ELSE 2 END),
       CASE WHEN e.preco_kg IS NULL THEN 'app_campo' ELSE 'central' END,
       jsonb_build_object('insumo_fazenda_id', pg_temp.semente_id(25, i.n), 'embalagem_id', pg_temp.semente_id(51, e.embalagem_n),
                          'embalagens', e.embalagens, 'quilos', e.embalagens * m.quilos),
       1, 'aceito', '1.0.0'
FROM semente_entrada e
JOIN semente_insumo i ON i.codigo = e.insumo
JOIN semente_insumo_embalagem m ON m.n = e.embalagem_n
CROSS JOIN semente_data d;

INSERT INTO central.estoque_entrada_preco (
  id, fazenda_id, entrada_evento_id, insumo_fazenda_id, quilos, preco_kg, preco_informado_por, preco_informado_em
)
SELECT pg_temp.semente_id(52, e.n), d.fazenda_id, pg_temp.semente_id(9, 300 + e.n), pg_temp.semente_id(25, i.n),
       e.embalagens * m.quilos, e.preco_kg,
       CASE WHEN e.preco_kg IS NULL THEN NULL ELSE pg_temp.semente_id(1, 2) END,
       CASE WHEN e.preco_kg IS NULL THEN NULL ELSE ((d.hoje - e.dias_atras) + time '18:00') AT TIME ZONE d.fuso END
FROM semente_entrada e
JOIN semente_insumo i ON i.codigo = e.insumo
JOIN semente_insumo_embalagem m ON m.n = e.embalagem_n
CROSS JOIN semente_data d;

INSERT INTO central.estoque_saldo (id, fazenda_id, insumo_fazenda_id, quilos, versao)
SELECT pg_temp.semente_id(53, i.n), d.fazenda_id, pg_temp.semente_id(25, i.n), sum(e.quilos_no_saldo), count(*)
FROM semente_entrada e
JOIN semente_insumo i ON i.codigo = e.insumo
CROSS JOIN semente_data d
GROUP BY i.n, d.fazenda_id;

INSERT INTO central.estoque_custo (id, fazenda_id, estoque_saldo_id, quilos_com_preco, valor_pago)
SELECT pg_temp.semente_id(54, i.n), d.fazenda_id, pg_temp.semente_id(53, i.n),
       coalesce(sum(e.quilos_no_saldo) FILTER (WHERE e.preco_kg IS NOT NULL), 0),
       coalesce(round(sum(e.quilos_no_saldo * e.preco_kg) FILTER (WHERE e.preco_kg IS NOT NULL), 2), 0)
FROM semente_entrada e
JOIN semente_insumo i ON i.codigo = e.insumo
CROSS JOIN semente_data d
GROUP BY i.n, d.fazenda_id;

INSERT INTO central.evento (
  id, fazenda_id, tipo, dia_fato, registrado_em, sincronizado_em, autor_id, origem, payload, payload_versao, situacao, regra_versao
)
SELECT pg_temp.semente_id(9, 400 + b.n), d.fazenda_id, 'batida', d.hoje - b.dias_atras,
       ((d.hoje - b.dias_atras) + time '06:30') AT TIME ZONE d.fuso, ((d.hoje - b.dias_atras) + time '06:35') AT TIME ZONE d.fuso,
       pg_temp.semente_id(1, 5), 'app_campo',
       jsonb_build_object('suplemento_id', s.id,
                          'formula_versao_id', CASE WHEN b.numero = 1 THEN pg_temp.semente_id(27, s.n)
                                                    ELSE pg_temp.semente_id(27, b.numero * 10 + s.n) END,
                          'sacos', b.sacos_produzidos),
       1, 'aceito', '1.0.0'
FROM semente_batida b
JOIN semente_suplemento s ON s.codigo = b.suplemento
CROSS JOIN semente_data d;

INSERT INTO central.estoque_camada (
  id, fazenda_id, suplemento_id, formula_versao_id, batida_evento_id, produzida_em, sacos_produzidos, sacos_restantes
)
SELECT pg_temp.semente_id(55, b.n), d.fazenda_id, s.id,
       CASE WHEN b.numero = 1 THEN pg_temp.semente_id(27, s.n) ELSE pg_temp.semente_id(27, b.numero * 10 + s.n) END,
       pg_temp.semente_id(9, 400 + b.n), d.hoje - b.dias_atras, b.sacos_produzidos, b.sacos_restantes
FROM semente_batida b
JOIN semente_suplemento s ON s.codigo = b.suplemento
CROSS JOIN semente_data d;

INSERT INTO central.estoque_saldo (id, fazenda_id, suplemento_id, sacos, versao)
SELECT pg_temp.semente_id(56, s.n), d.fazenda_id, s.id, sum(b.sacos_restantes), count(*)
FROM semente_batida b
JOIN semente_suplemento s ON s.codigo = b.suplemento
CROSS JOIN semente_data d
GROUP BY s.n, s.id, d.fazenda_id;

INSERT INTO central.documento (id, fazenda_id, tipo, ano)
SELECT pg_temp.semente_id(47, 1), d.fazenda_id, 'calendario_sanitario', d.ano FROM semente_data d;

INSERT INTO central.documento_versao (id, fazenda_id, documento_id, numero, regra_versao, resumo_impacto)
SELECT pg_temp.semente_id(48, 1), d.fazenda_id, pg_temp.semente_id(47, 1), 1, '1.0.0',
       'Calendário do ano: clostridioses nas vacas, vermífugo nos garrotes e a campanha obrigatória de brucelose nas bezerras'
FROM semente_data d;

INSERT INTO central.calendario_sanitario_item (
  id, fazenda_id, documento_versao_id, categoria_id, mes, produto_id, dose, unidade_dose, obrigatorio
)
SELECT pg_temp.semente_id(49, c.n), d.fazenda_id, pg_temp.semente_id(48, 1), k.id,
       coalesce(c.mes, extract(month FROM d.hoje)::int), pg_temp.semente_id(25, i.n), c.dose, c.unidade_dose, c.obrigatorio
FROM (VALUES
  (1, 'vaca_com_cria', 11, 'vacina_clostridiose', 5.0, 'ml', false),
  (2, 'primipara', 11, 'vacina_clostridiose', 5.0, 'ml', false),
  (3, 'bezerra_mamando', 11, 'vacina_b19', 2.0, 'ml', true),
  (4, 'garrote', NULL::int, 'vermifugo', 6.0, 'ml', false),
  (5, 'novilha', NULL::int, 'vermifugo', 6.0, 'ml', false)
) AS c(n, categoria, mes, insumo, dose, unidade_dose, obrigatorio)
JOIN semente_categoria k ON k.codigo = c.categoria
JOIN semente_insumo i ON i.codigo = c.insumo
CROSS JOIN semente_data d;

UPDATE central.documento_versao v
SET estado = 'publicada', vigente_desde = make_date(d.ano, 1, 1), publicado_por = pg_temp.semente_id(1, 7),
    publicado_em = (make_date(d.ano - 1, 12, 15) + time '15:00') AT TIME ZONE d.fuso
FROM semente_data d
WHERE v.id = pg_temp.semente_id(48, 1);

UPDATE central.documento
SET estado = 'publicado', versao_publicada_id = pg_temp.semente_id(48, 1)
WHERE id = pg_temp.semente_id(47, 1);

INSERT INTO central.documento (id, fazenda_id, tipo, ano)
SELECT pg_temp.semente_id(50, 1), d.fazenda_id, 'tratos', d.ano FROM semente_data d;

INSERT INTO central.documento_versao (id, fazenda_id, documento_id, numero, regra_versao, resumo_impacto)
SELECT pg_temp.semente_id(51, 1), d.fazenda_id, pg_temp.semente_id(50, 1), 1, '1.0.0',
       'Adubação de manutenção com NPK 20-05-20 em três pastos de braquiarão'
FROM semente_data d;

INSERT INTO central.trato_operacao (id, fazenda_id, documento_versao_id, nome, insumo_id, dose_kg_ha, mes)
SELECT pg_temp.semente_id(52, 1), d.fazenda_id, pg_temp.semente_id(51, 1), 'Adubação de manutenção',
       pg_temp.semente_id(25, i.n), 150, extract(month FROM d.hoje)::int
FROM semente_insumo i CROSS JOIN semente_data d
WHERE i.codigo = 'adubo_npk';

INSERT INTO central.trato_operacao_pasto (id, fazenda_id, documento_versao_id, operacao_id, pasto_id, area_ha)
SELECT pg_temp.semente_id(53, p.n), d.fazenda_id, pg_temp.semente_id(51, 1), pg_temp.semente_id(52, 1),
       pg_temp.semente_id(7, p.n), p.area_ha
FROM semente_pasto p CROSS JOIN semente_data d
WHERE p.n IN (2, 3, 6);

UPDATE central.documento_versao v
SET estado = 'publicada', vigente_desde = make_date(d.ano, 1, 1), publicado_por = pg_temp.semente_id(1, 7),
    publicado_em = (make_date(d.ano - 1, 12, 15) + time '15:30') AT TIME ZONE d.fuso
FROM semente_data d
WHERE v.id = pg_temp.semente_id(51, 1);

UPDATE central.documento
SET estado = 'publicado', versao_publicada_id = pg_temp.semente_id(51, 1)
WHERE id = pg_temp.semente_id(50, 1);

INSERT INTO central.visita (id, fazenda_id, versao, consultor_id, dia, hora, objetivo, situacao, roteiro, relatorio,
  km_inicial, km_final, checkin_em, checkout_em)
SELECT pg_temp.semente_id(57, 1), d.fazenda_id, 1, pg_temp.semente_id(1, 7), d.hoje - 2, '07:30',
       'Visita mensal de acompanhamento', 'concluida',
       '[{"item": "Cocho limpo e sem sobra velha", "resposta": "ok", "observacao": ""},
         {"item": "Invasoras no Pasto Mata 2", "resposta": "atencao", "observacao": "Nível 3 na baixada"}]'::jsonb,
       'Cocho em ordem nos três retiros. Roçar as invasoras da baixada do Mata 2 antes das águas.',
       1200, 1286, ((d.hoje - 2) + time '07:40') AT TIME ZONE d.fuso, ((d.hoje - 2) + time '15:20') AT TIME ZONE d.fuso
FROM semente_data d;

DROP TABLE pg_temp.semente_data, pg_temp.semente_usuario, pg_temp.semente_regiao, pg_temp.semente_cliente,
  pg_temp.semente_equipe, pg_temp.semente_atribuicao, pg_temp.semente_categoria, pg_temp.semente_suplemento,
  pg_temp.semente_insumo, pg_temp.semente_formula, pg_temp.semente_catalogo,
  pg_temp.semente_insumo_embalagem, pg_temp.semente_entrada, pg_temp.semente_versao_formula, pg_temp.semente_formula_nova,
  pg_temp.semente_batida, pg_temp.semente_retiro, pg_temp.semente_pasto, pg_temp.semente_lote,
  pg_temp.semente_composicao, pg_temp.semente_pan, pg_temp.semente_cocho_extra, pg_temp.semente_ajuste_pasto,
  pg_temp.semente_vedacao, pg_temp.semente_forrageira;
DROP FUNCTION pg_temp.semente_id(int, int), pg_temp.semente_mes_de_seca(int);
