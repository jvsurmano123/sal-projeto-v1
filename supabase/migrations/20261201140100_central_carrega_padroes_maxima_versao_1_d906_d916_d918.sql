INSERT INTO central.padrao_versao (id, tipo, numero, notas) VALUES
  ('5a000001-0000-4000-8000-000000000001', 'categorias', 1,
   'Versão 1: as 18 categorias da D-906 com a UA de referência e a linha técnica a_revisar para lotes importados sem categoria.'),
  ('5a000001-0000-4000-8000-000000000002', 'forrageiras', 1,
   'Versão 1: forrageiras da planilha Manejo de Pastagem (spec 0005, seção 4.1, sem as repetidas). Produção, diferimento, densidade e dias de safra provisórios (seção 4.2).'),
  ('5a000001-0000-4000-8000-000000000003', 'parametros_manejo', 1,
   'Versão 1: OF 5% e consumo 2,5% (D-916), faixas 1,00 e 1,10 (D-912), tamanho máximo de lote (D-918), curvas de ganho da planilha (spec 0005, seção 4.3) e silagem 33% MS e 40 t/ha (spec 0006, F-05).');

INSERT INTO central.categoria_animal (id, padrao_versao_id, codigo, nome, sexo, ua_referencia, classe_tamanho_lote, tecnica, ordem) VALUES
  ('5a000002-0000-4000-8000-000000000001', '5a000001-0000-4000-8000-000000000001', 'bezerro_mamando', 'Bezerro ao pé', 'macho', 0.25, 'bezerros', false, 1),
  ('5a000002-0000-4000-8000-000000000002', '5a000001-0000-4000-8000-000000000001', 'bezerra_mamando', 'Bezerra ao pé', 'femea', 0.25, 'bezerras', false, 2),
  ('5a000002-0000-4000-8000-000000000003', '5a000001-0000-4000-8000-000000000001', 'bezerro_desmamado', 'Bezerro desmamado', 'macho', 0.45, 'bezerros', false, 3),
  ('5a000002-0000-4000-8000-000000000004', '5a000001-0000-4000-8000-000000000001', 'bezerra_desmamada', 'Bezerra desmamada', 'femea', 0.45, 'bezerras', false, 4),
  ('5a000002-0000-4000-8000-000000000005', '5a000001-0000-4000-8000-000000000001', 'garrote', 'Garrote', 'macho', 0.70, 'garrotes', false, 5),
  ('5a000002-0000-4000-8000-000000000006', '5a000001-0000-4000-8000-000000000001', 'tourinho', 'Tourinho', 'macho', 0.75, 'garrotes', false, 6),
  ('5a000002-0000-4000-8000-000000000007', '5a000001-0000-4000-8000-000000000001', 'novilha', 'Novilha', 'femea', 0.65, 'novilhas_vacas', false, 7),
  ('5a000002-0000-4000-8000-000000000008', '5a000001-0000-4000-8000-000000000001', 'boi_magro', 'Boi magro (recria)', 'macho', 0.95, 'engorda', false, 8),
  ('5a000002-0000-4000-8000-000000000009', '5a000001-0000-4000-8000-000000000001', 'novilha_erada', 'Novilha de reposição', 'femea', 0.80, 'novilhas_vacas', false, 9),
  ('5a000002-0000-4000-8000-000000000010', '5a000001-0000-4000-8000-000000000001', 'boi_terminacao', 'Boi em terminação', 'macho', 1.15, 'engorda', false, 10),
  ('5a000002-0000-4000-8000-000000000011', '5a000001-0000-4000-8000-000000000001', 'vaca_solteira', 'Vaca solteira (vazia)', 'femea', 1.00, 'novilhas_vacas', false, 11),
  ('5a000002-0000-4000-8000-000000000012', '5a000001-0000-4000-8000-000000000001', 'vaca_prenhe', 'Vaca prenhe', 'femea', 1.05, 'novilhas_vacas', false, 12),
  ('5a000002-0000-4000-8000-000000000013', '5a000001-0000-4000-8000-000000000001', 'vaca_com_cria', 'Vaca com cria', 'femea', 1.00, 'novilhas_vacas', false, 13),
  ('5a000002-0000-4000-8000-000000000014', '5a000001-0000-4000-8000-000000000001', 'primipara', 'Primípara', 'femea', 0.95, 'novilhas_vacas', false, 14),
  ('5a000002-0000-4000-8000-000000000015', '5a000001-0000-4000-8000-000000000001', 'vaca_descarte', 'Vaca de descarte', 'femea', 1.00, 'novilhas_vacas', false, 15),
  ('5a000002-0000-4000-8000-000000000016', '5a000001-0000-4000-8000-000000000001', 'touro', 'Touro reprodutor', 'macho', 1.60, 'engorda', false, 16),
  ('5a000002-0000-4000-8000-000000000017', '5a000001-0000-4000-8000-000000000001', 'touro_descarte', 'Touro de descarte', 'macho', 1.60, 'engorda', false, 17),
  ('5a000002-0000-4000-8000-000000000018', '5a000001-0000-4000-8000-000000000001', 'rufiao', 'Rufião', 'macho', 1.10, 'engorda', false, 18),
  ('5a000002-0000-4000-8000-000000000099', '5a000001-0000-4000-8000-000000000001', 'a_revisar', 'A revisar', NULL, NULL, NULL, true, 99);

INSERT INTO central.forrageira (id, padrao_versao_id, codigo, sigla, nome, producao_potencial_kg_ms_ha, diferimento_kg_ms_ha,
  densidade_kg_ms_cm, dias_safra, altura_entrada_cm, altura_saida_cm, provisorio, ordem) VALUES
  ('5a000003-0000-4000-8000-000000000001', '5a000001-0000-4000-8000-000000000002', 'braquiarao', 'Bra', 'Braquiarão', 11000, 6500, 90, 150, 45, 25, true, 1),
  ('5a000003-0000-4000-8000-000000000002', '5a000001-0000-4000-8000-000000000002', 'decumbens', 'Dec', 'Decumbens', 11000, 6500, 90, 150, 30, 15, true, 2),
  ('5a000003-0000-4000-8000-000000000003', '5a000001-0000-4000-8000-000000000002', 'mombaca', 'Mom', 'Mombaça', 11000, 6500, 90, 150, 80, 40, true, 3),
  ('5a000003-0000-4000-8000-000000000004', '5a000001-0000-4000-8000-000000000002', 'braquiarao_decumbens', 'Bra/Dec', 'Braquiarão + decumbens', 11000, 6500, 90, 150, 35, 20, true, 4),
  ('5a000003-0000-4000-8000-000000000005', '5a000001-0000-4000-8000-000000000002', 'mombaca_braquiarao', 'Mom/Bra', 'Mombaça + braquiarão', 11000, 6500, 90, 150, 70, 35, true, 5),
  ('5a000003-0000-4000-8000-000000000006', '5a000001-0000-4000-8000-000000000002', 'coloniao_decumbens', 'Col/Dec', 'Colonião + decumbens', 11000, 6500, 90, 150, 60, 30, true, 6),
  ('5a000003-0000-4000-8000-000000000007', '5a000001-0000-4000-8000-000000000002', 'coloniao', 'Col', 'Colonião', 11000, 6500, 90, 150, 80, 40, true, 7),
  ('5a000003-0000-4000-8000-000000000008', '5a000001-0000-4000-8000-000000000002', 'tobiata_braquiarao', 'Tob/Bra', 'Tobiatã + braquiarão', 11000, 6500, 90, 150, 45, 30, true, 8),
  ('5a000003-0000-4000-8000-000000000009', '5a000001-0000-4000-8000-000000000002', 'jaragua', 'Jar', 'Jaraguá', 11000, 6500, 90, 150, 60, 30, true, 9),
  ('5a000003-0000-4000-8000-000000000010', '5a000001-0000-4000-8000-000000000002', 'braquiarao_coloniao', 'Bra/Col', 'Braquiarão + colonião', 11000, 6500, 90, 150, 70, 35, true, 10),
  ('5a000003-0000-4000-8000-000000000011', '5a000001-0000-4000-8000-000000000002', 'mg5_coloniao', 'MG5/Col', 'MG-5 + colonião', 11000, 6500, 90, 150, 70, 35, true, 11),
  ('5a000003-0000-4000-8000-000000000012', '5a000001-0000-4000-8000-000000000002', 'angola', 'Ang', 'Angola', 11000, 6500, 90, 150, NULL, NULL, true, 12),
  ('5a000003-0000-4000-8000-000000000013', '5a000001-0000-4000-8000-000000000002', 'angola_braquiarao', 'Ang/Bra', 'Angola + braquiarão', 11000, 6500, 90, 150, NULL, NULL, true, 13),
  ('5a000003-0000-4000-8000-000000000014', '5a000001-0000-4000-8000-000000000002', 'braquiarao_mg5_tanzania_coloniao', 'Bra/MG5/Tanz/Col',
   'Braquiarão + MG-5 + tanzânia + colonião', 11000, 6500, 90, 150, NULL, NULL, true, 14);

INSERT INTO central.parametro_manejo (id, padrao_versao_id, oferta_forragem_aguas, oferta_forragem_seca, consumo_pv,
  relacao_limite_na_meta, relacao_limite_atencao, mes_inicio_aguas, silagem_materia_seca, silagem_produtividade_t_ha) VALUES
  ('5a000004-0000-4000-8000-000000000001', '5a000001-0000-4000-8000-000000000003', 0.05, 0.05, 0.025, 1.00, 1.10, 11, 0.33, 40);

INSERT INTO central.tamanho_maximo_lote (id, padrao_versao_id, classe, nome, sexo, peso_minimo_kg, peso_maximo_kg, maximo_cabecas, ordem) VALUES
  ('5a000005-0000-4000-8000-000000000001', '5a000001-0000-4000-8000-000000000003', 'bezerros', 'Bezerros', 'macho', 0, 299, 240, 1),
  ('5a000005-0000-4000-8000-000000000002', '5a000001-0000-4000-8000-000000000003', 'garrotes', 'Garrotes', 'macho', 300, 389, 120, 2),
  ('5a000005-0000-4000-8000-000000000003', '5a000001-0000-4000-8000-000000000003', 'engorda', 'Engorda', 'macho', 390, NULL, 80, 3),
  ('5a000005-0000-4000-8000-000000000004', '5a000001-0000-4000-8000-000000000003', 'bezerras', 'Bezerras', 'femea', 0, 299, 360, 4),
  ('5a000005-0000-4000-8000-000000000005', '5a000001-0000-4000-8000-000000000003', 'novilhas_vacas', 'Novilhas e vacas', 'femea', 300, NULL, 180, 5);

INSERT INTO central.curva_ganho (id, padrao_versao_id, grupo, nome, ganho_arrobas_ano, peso_saida_kg,
  fracao_jan, fracao_fev, fracao_mar, fracao_abr, fracao_mai, fracao_jun,
  fracao_jul, fracao_ago, fracao_set, fracao_out, fracao_nov, fracao_dez, ordem) VALUES
  ('5a000006-0000-4000-8000-000000000001', '5a000001-0000-4000-8000-000000000003', 'B', 'Boi', 5.5, 525,
   0.16, 0.18, 0.15, 0.09, 0.06, 0.05, 0.02, 0.01, 0, 0.04, 0.09, 0.15, 1),
  ('5a000006-0000-4000-8000-000000000002', '5a000001-0000-4000-8000-000000000003', 'G', 'Garrote', 5.5, 300,
   0.16, 0.18, 0.15, 0.09, 0.06, 0.05, 0.02, 0.01, 0, 0.04, 0.09, 0.15, 2),
  ('5a000006-0000-4000-8000-000000000003', '5a000001-0000-4000-8000-000000000003', 'BZO', 'Bezerro', 5.5, 420,
   0.16, 0.18, 0.15, 0.09, 0.06, 0.05, 0.02, 0.01, 0, 0.04, 0.09, 0.15, 3),
  ('5a000006-0000-4000-8000-000000000004', '5a000001-0000-4000-8000-000000000003', 'DP', 'Desponte', 7.5, 525,
   0.16, 0.18, 0.15, 0.09, 0.06, 0.05, 0.02, 0.01, 0, 0.04, 0.09, 0.15, 4),
  ('5a000006-0000-4000-8000-000000000005', '5a000001-0000-4000-8000-000000000003', 'RP', 'Repasse', 6.0, 525,
   0.16, 0.18, 0.15, 0.09, 0.06, 0.05, 0.02, 0.01, 0, 0.04, 0.09, 0.15, 5);

UPDATE central.padrao_versao
SET estado = 'publicada', vigente_desde = '2026-12-01', publicado_em = '2026-12-01 12:00:00+00'
WHERE id IN ('5a000001-0000-4000-8000-000000000001', '5a000001-0000-4000-8000-000000000002', '5a000001-0000-4000-8000-000000000003');
