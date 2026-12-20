DO $$
BEGIN
  IF to_regnamespace('central') IS NULL THEN
    RAISE EXCEPTION 'o schema central não existe neste banco: rode pnpm banco:testar antes de semear a homologação';
  END IF;
  IF to_regclass('pg_temp.semente_conta') IS NULL THEN
    RAISE EXCEPTION 'falta a tabela semente_conta: a semente da homologação roda pelo scripts/semear-homologacao.mjs';
  END IF;
END $$;

CREATE FUNCTION pg_temp.hid(p_tabela int, p_n int) RETURNS uuid LANGUAGE sql IMMUTABLE AS $$
  SELECT ('4a0c' || lpad(to_hex(p_tabela), 4, '0') || '-0000-4000-8000-' || lpad(p_n::text, 12, '0'))::uuid
$$;

CREATE TEMP TABLE semente_pessoa (n int PRIMARY KEY, email text, nome text, tipo text, perfil text, fazenda_n int, retiro_n int);
INSERT INTO semente_pessoa VALUES
  (1, 'diretoria@homologacao.test', 'Ana Beatriz Fontes', 'maxima', NULL, NULL, NULL),
  (2, 'diretoria-tecnica@homologacao.test', 'Beatriz Lopes Andrade', 'maxima', NULL, NULL, NULL),
  (3, 'gestor@homologacao.test', 'Sérgio Mendes Barros', 'maxima', NULL, NULL, NULL),
  (4, 'consultor@homologacao.test', 'Rafael Moreira Castro', 'maxima', NULL, NULL, NULL),
  (5, 'consultora@homologacao.test', 'Juliana Alves Pacheco', 'maxima', NULL, NULL, NULL),
  (6, 'suporte@homologacao.test', 'Larissa Nunes Correia', 'maxima', NULL, NULL, NULL),
  (7, 'dono@valedocerrado.test', 'Helena Prado Duarte', 'fazenda', 'admin', 1, NULL),
  (8, 'gerente@valedocerrado.test', 'Marcos Vieira Lima', 'fazenda', 'gerente', 1, NULL),
  (9, 'capataz@valedocerrado.test', 'Joaquim Ferreira Rocha', 'fazenda', 'capataz', 1, 1),
  (10, 'vaqueiro@valedocerrado.test', 'Valdir Souza Campos', 'fazenda', 'vaqueiro', 1, NULL),
  (11, 'suplementador@valedocerrado.test', 'Antônio Batista Neves', 'fazenda', 'suplementador', 1, NULL),
  (12, 'leitura@valedocerrado.test', 'Cláudia Ramos Teixeira', 'fazenda', 'leitura', 1, NULL),
  (13, 'dono@rioclaro.test', 'Wagner Ribeiro Machado', 'fazenda', 'admin', 2, NULL),
  (14, 'gerente@rioclaro.test', 'Patrícia Gomes Farias', 'fazenda', 'gerente', 2, NULL),
  (15, 'capataz@rioclaro.test', 'Edson Pereira Braga', 'fazenda', 'capataz', 2, 4),
  (16, 'vaqueiro@rioclaro.test', 'Gilberto Alves Santana', 'fazenda', 'vaqueiro', 2, NULL),
  (17, 'dono@pedraalta.test', 'Otávio Lemos Barbosa', 'fazenda', 'admin', 3, NULL),
  (18, 'gerente@pedraalta.test', 'Simone Cardoso Freitas', 'fazenda', 'gerente', 3, NULL),
  (19, 'capataz@pedraalta.test', 'Roberto Nunes Siqueira', 'fazenda', 'capataz', 3, 6);

CREATE TEMP TABLE semente_regiao (n int PRIMARY KEY, nome text);
INSERT INTO semente_regiao VALUES (1, 'Centro-Oeste'), (2, 'Norte');

CREATE TEMP TABLE semente_equipe (pessoa_n int PRIMARY KEY, papel text, regiao_n int);
INSERT INTO semente_equipe VALUES (1, 'diretoria', NULL), (2, 'diretoria_tecnica', NULL), (3, 'gestor', 1),
  (4, 'consultor', 1), (5, 'consultor', 2), (6, 'suporte', NULL);

CREATE TEMP TABLE semente_cliente (
  n int PRIMARY KEY, nome text, cpf_cnpj text, fazenda text, municipio text, uf text, fuso text, regiao_n int, consultor_n int
);
INSERT INTO semente_cliente VALUES
  (1, 'Agropecuária Vale do Cerrado Ltda', '07128456000103', 'Fazenda Vale do Cerrado', 'Barra do Garças', 'MT', 'America/Cuiaba', 1, 4),
  (2, 'Pecuária Rio Claro Ltda', '33892041000155', 'Fazenda Rio Claro', 'Gurupi', 'TO', 'America/Araguaina', 2, 5),
  (3, 'Agropecuária Pedra Alta Ltda', '54271830000124', 'Fazenda Pedra Alta', 'Jataí', 'GO', 'America/Sao_Paulo', 1, 4);

CREATE TEMP TABLE semente_retiro (n int PRIMARY KEY, fazenda_n int, nome text);
INSERT INTO semente_retiro VALUES
  (1, 1, 'Sede'), (2, 1, 'Retiro do Córrego'), (3, 1, 'Retiro do Morro'),
  (4, 2, 'Sede'), (5, 2, 'Retiro do Rio'),
  (6, 3, 'Sede'), (7, 3, 'Retiro da Mata');

CREATE TEMP TABLE semente_pasto (n int PRIMARY KEY, retiro_n int, nome text, area_ha numeric, forrageira_n int);
INSERT INTO semente_pasto VALUES
  (1, 1, 'Pasto 01', 48.5000, 1), (2, 1, 'Pasto 02', 52.0000, 2), (3, 1, 'Pasto 03', 41.0000, 1),
  (4, 2, 'Pasto 04', 63.2500, 2), (5, 2, 'Pasto 05', 55.7500, 3), (6, 2, 'Pasto 06', 38.0000, 1),
  (7, 3, 'Pasto 07', 44.0000, 2), (8, 3, 'Pasto 08', 47.5000, 3), (9, 3, 'Pasto 09', 33.0000, 1),
  (10, 4, 'Pasto 01', 71.0000, 1), (11, 4, 'Pasto 02', 66.5000, 2), (12, 4, 'Pasto 03', 58.0000, 3),
  (13, 5, 'Pasto 04', 49.0000, 2), (14, 5, 'Pasto 05', 51.5000, 1), (15, 5, 'Pasto 06', 40.0000, 3),
  (16, 6, 'Pasto 01', 57.0000, 1), (17, 6, 'Pasto 02', 62.5000, 2),
  (18, 7, 'Pasto 03', 45.0000, 3), (19, 7, 'Pasto 04', 39.5000, 1);

CREATE TEMP TABLE semente_lote (n int PRIMARY KEY, fazenda_n int, pasto_n int, nome text, autor_n int);
INSERT INTO semente_lote VALUES
  (1, 1, 1, 'Vacas com cria', 9), (2, 1, 4, 'Boi magro', 9),
  (3, 2, 10, 'Vacas com cria', 15), (4, 2, 13, 'Garrote', 15),
  (5, 3, 16, 'Vacas com cria', 19);

CREATE TEMP TABLE semente_composicao (n int PRIMARY KEY, lote_n int, categoria text, cabecas int, peso_kg numeric, meses int);
INSERT INTO semente_composicao VALUES
  (1, 1, 'vaca_com_cria', 180, 452.000, 60), (2, 1, 'bezerro_mamando', 90, 148.000, 4),
  (3, 1, 'bezerra_mamando', 88, 141.000, 4), (4, 2, 'boi_magro', 120, 388.000, 30),
  (5, 3, 'vaca_com_cria', 160, 441.000, 62), (6, 3, 'primipara', 40, 398.000, 34),
  (7, 3, 'bezerro_mamando', 82, 152.000, 5), (8, 4, 'garrote', 96, 315.000, 20),
  (9, 5, 'vaca_com_cria', 210, 447.000, 58), (10, 5, 'boi_terminacao', 70, 512.000, 36);

CREATE TEMP TABLE semente_suplemento (n int PRIMARY KEY, fazenda_n int, nome text, tipo text, consumo_g int);
INSERT INTO semente_suplemento VALUES
  (1, 1, 'Sal mineral 80', 'mineral', 80), (2, 1, 'Proteinado da seca 40', 'proteinado', 400),
  (3, 2, 'Sal mineral 80', 'mineral', 80), (4, 2, 'Proteinado da seca 40', 'proteinado', 380),
  (5, 3, 'Sal mineral 80', 'mineral', 90), (6, 3, 'Creep-feeding 20', 'racao', 300);

CREATE TEMP TABLE semente_insumo (n int PRIMARY KEY, fazenda_n int, nome text, tipo text, custo_kg numeric);
INSERT INTO semente_insumo VALUES
  (1, 1, 'Núcleo mineral 120 P', 'nucleo', 6.4000), (2, 1, 'Milho moído', 'ingrediente', 1.8500),
  (3, 2, 'Núcleo mineral 120 P', 'nucleo', 6.1500), (4, 2, 'Milho moído', 'ingrediente', 1.7200),
  (5, 3, 'Núcleo mineral 120 P', 'nucleo', 6.3000), (6, 3, 'Milho moído', 'ingrediente', 1.9100);

INSERT INTO central.usuario (id, nome, email, tipo, dois_fatores_obrigatorio)
SELECT c.id, p.nome, p.email, p.tipo, p.tipo = 'maxima'
FROM semente_pessoa p JOIN semente_conta c ON c.email = p.email
ON CONFLICT DO NOTHING;

INSERT INTO central.regiao (id, nome)
SELECT pg_temp.hid(1, r.n), r.nome FROM semente_regiao r
ON CONFLICT DO NOTHING;

CREATE TEMP TABLE semente_regiao_id AS
SELECT r.n, g.id FROM semente_regiao r JOIN central.regiao g ON g.nome = r.nome;

INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa)
SELECT pg_temp.hid(2, c.n), c.nome, c.cpf_cnpj, 'juridica' FROM semente_cliente c
ON CONFLICT DO NOTHING;

CREATE TEMP TABLE semente_cliente_id AS
SELECT c.n, g.id FROM semente_cliente c JOIN central.cliente g ON g.cpf_cnpj = c.cpf_cnpj;

INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso, regiao_id)
SELECT pg_temp.hid(3, c.n), ci.id, c.fazenda, c.municipio, c.uf, c.fuso, ri.id
FROM semente_cliente c
JOIN semente_cliente_id ci ON ci.n = c.n
JOIN semente_regiao_id ri ON ri.n = c.regiao_n
ON CONFLICT DO NOTHING;

INSERT INTO central.equipe_maxima (id, usuario_id, papel, regiao_id)
SELECT pg_temp.hid(4, e.pessoa_n), c.id, e.papel,
       CASE WHEN e.regiao_n IS NULL THEN NULL ELSE (SELECT id FROM semente_regiao_id WHERE n = e.regiao_n) END
FROM semente_equipe e
JOIN semente_pessoa p ON p.n = e.pessoa_n
JOIN semente_conta c ON c.email = p.email
WHERE e.papel <> 'suporte'
   OR EXISTS (
     SELECT 1 FROM pg_constraint
     WHERE conname = 'equipe_maxima_papel_ck' AND position('suporte' in pg_get_constraintdef(oid)) > 0
   )
ON CONFLICT DO NOTHING;

INSERT INTO central.atribuicao_cliente (id, cliente_id, consultor_id, tipo, inicio)
SELECT pg_temp.hid(5, c.n), ci.id, t.id, 'responsavel', (date_trunc('year', now()) - interval '2 years')::date
FROM semente_cliente c
JOIN semente_cliente_id ci ON ci.n = c.n
JOIN semente_pessoa p ON p.n = c.consultor_n
JOIN semente_conta t ON t.email = p.email
ON CONFLICT DO NOTHING;

INSERT INTO central.retiro (id, fazenda_id, nome)
SELECT pg_temp.hid(6, r.n), pg_temp.hid(3, r.fazenda_n), r.nome FROM semente_retiro r
ON CONFLICT DO NOTHING;

INSERT INTO central.pasto (id, fazenda_id, retiro_id, nome, area_oficial_ha)
SELECT pg_temp.hid(7, p.n), pg_temp.hid(3, r.fazenda_n), pg_temp.hid(6, p.retiro_n), p.nome, p.area_ha
FROM semente_pasto p JOIN semente_retiro r ON r.n = p.retiro_n
ON CONFLICT DO NOTHING;

WITH forrageiras AS (
  SELECT f.id, row_number() OVER (ORDER BY f.codigo)::int AS n
  FROM central.forrageira f
  WHERE f.padrao_versao_id = (
    SELECT v.id FROM central.padrao_versao v WHERE v.tipo = 'forrageiras' AND v.estado = 'publicada'
    ORDER BY v.numero DESC LIMIT 1)
)
INSERT INTO central.pasto_parametro (
  id, fazenda_id, pasto_id, forrageira_id, aee_fracao, producao_potencial_kg_ms_ha, diferimento_kg_ms_ha,
  oferta_forragem_aguas, oferta_forragem_seca, justificativa, autor_id
)
SELECT pg_temp.hid(20, p.n), pg_temp.hid(3, r.fazenda_n), pg_temp.hid(7, p.n), f.id, 0.7200, 9400.00, 4100.00,
       0.4000, 0.3000, 'Parâmetro de teste da homologação', c.id
FROM semente_pasto p
JOIN semente_retiro r ON r.n = p.retiro_n
JOIN semente_cliente cl ON cl.n = r.fazenda_n
JOIN semente_pessoa pc ON pc.n = cl.consultor_n
JOIN semente_conta c ON c.email = pc.email
JOIN forrageiras f ON f.n = ((p.n - 1) % 3) + 1
ON CONFLICT DO NOTHING;

INSERT INTO central.cocho (id, fazenda_id, pasto_id, nome)
SELECT pg_temp.hid(8, p.n), pg_temp.hid(3, r.fazenda_n), pg_temp.hid(7, p.n), 'C-' || lpad(p.n::text, 2, '0')
FROM semente_pasto p JOIN semente_retiro r ON r.n = p.retiro_n
ON CONFLICT DO NOTHING;

INSERT INTO central.evento (
  id, fazenda_id, tipo, dia_fato, registrado_em, sincronizado_em, autor_id, origem, payload, payload_versao, situacao, regra_versao
)
SELECT pg_temp.hid(9, l.n), pg_temp.hid(3, l.fazenda_n), 'lote_criado', current_date - 30,
       ((current_date - 30) + time '09:30') AT TIME ZONE 'America/Cuiaba',
       ((current_date - 30) + time '09:31') AT TIME ZONE 'America/Cuiaba', a.id, 'central',
       jsonb_build_object('codigo', 'L-' || lpad(l.n::text, 4, '0'), 'nome', l.nome, 'local_tipo', 'pasto',
                          'local_id', pg_temp.hid(7, l.pasto_n)), 1, 'aceito', '1.0.0'
FROM semente_lote l
JOIN semente_pessoa pa ON pa.n = l.autor_n
JOIN semente_conta a ON a.email = pa.email
ON CONFLICT DO NOTHING;

INSERT INTO central.lote (id, fazenda_id, codigo, nome, local_tipo, local_id, criado_por_evento_id)
SELECT pg_temp.hid(10, l.n), pg_temp.hid(3, l.fazenda_n), 'L-' || lpad(l.n::text, 4, '0'), l.nome, 'pasto',
       pg_temp.hid(7, l.pasto_n), pg_temp.hid(9, l.n)
FROM semente_lote l
ON CONFLICT DO NOTHING;

INSERT INTO central.lote_composicao (
  id, fazenda_id, lote_id, categoria_id, sexo, era, era_estimada, cabecas, peso_medio_kg, peso_data, peso_estimado
)
SELECT pg_temp.hid(11, s.n), pg_temp.hid(3, l.fazenda_n), pg_temp.hid(10, s.lote_n), k.id, k.sexo,
       (date_trunc('month', current_date) - make_interval(months => s.meses))::date, false, s.cabecas,
       s.peso_kg, current_date - 5, false
FROM semente_composicao s
JOIN semente_lote l ON l.n = s.lote_n
JOIN central.categoria_animal k ON k.codigo = s.categoria
  AND k.padrao_versao_id = (
    SELECT v.id FROM central.padrao_versao v WHERE v.tipo = 'categorias' AND v.estado = 'publicada'
    ORDER BY v.numero DESC LIMIT 1)
  AND NOT k.tecnica
ON CONFLICT DO NOTHING;

INSERT INTO central.suplemento (id, fazenda_id, nome, tipo, consumo_referencia_g)
SELECT pg_temp.hid(12, s.n), pg_temp.hid(3, s.fazenda_n), s.nome, s.tipo, s.consumo_g
FROM semente_suplemento s
ON CONFLICT DO NOTHING;

INSERT INTO central.embalagem (id, fazenda_id, suplemento_id, nome, peso_kg)
SELECT pg_temp.hid(13, s.n), pg_temp.hid(3, s.fazenda_n), pg_temp.hid(12, s.n), 'Saco 25 kg', 25
FROM semente_suplemento s
ON CONFLICT DO NOTHING;

INSERT INTO central.insumo_fazenda (id, fazenda_id, nome, tipo, custo_kg)
SELECT pg_temp.hid(14, i.n), pg_temp.hid(3, i.fazenda_n), i.nome, i.tipo, i.custo_kg
FROM semente_insumo i
ON CONFLICT DO NOTHING;

INSERT INTO central.estoque_saldo (id, fazenda_id, insumo_fazenda_id, quilos)
SELECT pg_temp.hid(15, i.n), pg_temp.hid(3, i.fazenda_n), pg_temp.hid(14, i.n), 1800.000
FROM semente_insumo i
ON CONFLICT DO NOTHING;

INSERT INTO central.estoque_saldo (id, fazenda_id, suplemento_id, sacos)
SELECT pg_temp.hid(16, s.n), pg_temp.hid(3, s.fazenda_n), pg_temp.hid(12, s.n), 40
FROM semente_suplemento s
ON CONFLICT DO NOTHING;

INSERT INTO central.estoque_custo (id, fazenda_id, estoque_saldo_id, quilos_com_preco, valor_pago)
SELECT pg_temp.hid(17, i.n), pg_temp.hid(3, i.fazenda_n), pg_temp.hid(15, i.n), 1800.000, 1800 * i.custo_kg
FROM semente_insumo i
ON CONFLICT DO NOTHING;

INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil, retiros)
SELECT pg_temp.hid(18, p.n), c.id, pg_temp.hid(3, p.fazenda_n), p.perfil,
       CASE WHEN p.retiro_n IS NULL THEN '{}'::uuid[] ELSE ARRAY[pg_temp.hid(6, p.retiro_n)] END
FROM semente_pessoa p JOIN semente_conta c ON c.email = p.email
WHERE p.perfil IS NOT NULL
ON CONFLICT DO NOTHING;

INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
SELECT pg_temp.hid(19, p.n), c.id, pg_temp.hid(3, p.fazenda_n), 'usuario_fazenda', 'usuario_fazenda'
FROM semente_pessoa p JOIN semente_conta c ON c.email = p.email
WHERE p.perfil IS NOT NULL
ON CONFLICT DO NOTHING;

INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
SELECT pg_temp.hid(19, 100 + p.n), c.id, pg_temp.hid(3, p.fazenda_n), 'dono_cliente', 'cliente_socio'
FROM semente_pessoa p JOIN semente_conta c ON c.email = p.email
WHERE p.perfil = 'admin'
ON CONFLICT DO NOTHING;

INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
SELECT pg_temp.hid(19, 200 + cl.n), c.id, pg_temp.hid(3, cl.n), 'consultor_responsavel', 'atribuicao_cliente'
FROM semente_cliente cl
JOIN semente_pessoa p ON p.n = cl.consultor_n
JOIN semente_conta c ON c.email = p.email
ON CONFLICT DO NOTHING;

INSERT INTO central.formula (id, fazenda_id, suplemento_id)
VALUES (pg_temp.hid(21, 1), pg_temp.hid(3, 1), pg_temp.hid(12, 2))
ON CONFLICT DO NOTHING;

INSERT INTO central.formula_versao (id, fazenda_id, formula_id, numero, vigente_desde, motivo, autor_id)
SELECT pg_temp.hid(22, 1), f.fazenda_id, f.id, 1, current_date - 30, 'manual', c.id
FROM central.formula f
JOIN semente_pessoa p ON p.n = 4
JOIN semente_conta c ON c.email = p.email
WHERE f.fazenda_id = pg_temp.hid(3, 1)
  AND f.suplemento_id = pg_temp.hid(12, 2)
ON CONFLICT DO NOTHING;

INSERT INTO central.formula_ingrediente (id, fazenda_id, formula_versao_id, insumo_fazenda_id, inclusao)
SELECT pg_temp.hid(23, i.n), f.fazenda_id, fv.id, pg_temp.hid(14, i.insumo_n), i.inclusao
FROM (VALUES (1, 1, 0.300000::numeric(7, 6)), (2, 2, 0.700000::numeric(7, 6))) AS i(n, insumo_n, inclusao)
JOIN central.formula f ON f.fazenda_id = pg_temp.hid(3, 1) AND f.suplemento_id = pg_temp.hid(12, 2)
JOIN central.formula_versao fv ON fv.fazenda_id = f.fazenda_id AND fv.formula_id = f.id AND fv.numero = 1
ON CONFLICT DO NOTHING;

INSERT INTO central.lote_cocho (id, fazenda_id, lote_id, cocho_id, suplemento_id, ativo)
SELECT pg_temp.hid(24, 1), l.fazenda_id, l.id, co.id, su.id, true
FROM central.lote l
JOIN central.cocho co ON co.fazenda_id = l.fazenda_id AND co.nome = 'C-01' AND co.ativo
JOIN central.pasto p ON p.id = co.pasto_id AND p.fazenda_id = co.fazenda_id AND p.nome = 'Pasto 01'
JOIN central.suplemento su ON su.id = pg_temp.hid(12, 2) AND su.fazenda_id = l.fazenda_id AND su.ativo
WHERE l.fazenda_id = pg_temp.hid(3, 1)
  AND l.codigo = 'L-0001'
  AND l.situacao = 'ativo'
  AND p.retiro_id = pg_temp.hid(6, 1)
ON CONFLICT DO NOTHING;
