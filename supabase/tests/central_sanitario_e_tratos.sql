BEGIN;

\set cons    'f0000000-0000-0000-0000-0000000000c1'
\set dono_a  'f0000000-0000-0000-0000-0000000000a1'
\set adm_b   'f0000000-0000-0000-0000-0000000000b1'
\set ex      'f0000000-0000-0000-0000-0000000000e1'
\set cli_a   'f1000000-0000-0000-0000-0000000000a1'
\set cli_b   'f1000000-0000-0000-0000-0000000000b1'
\set faz_a   'f2000000-0000-0000-0000-0000000000a1'
\set faz_b   'f2000000-0000-0000-0000-0000000000b1'
\set ret_a   'f3000000-0000-0000-0000-0000000000a1'
\set ret_b   'f3000000-0000-0000-0000-0000000000b1'
\set pas_a1  'f4000000-0000-0000-0000-0000000000a1'
\set pas_a2  'f4000000-0000-0000-0000-0000000000a2'
\set pas_a3  'f4000000-0000-0000-0000-0000000000a3'
\set pas_b   'f4000000-0000-0000-0000-0000000000b1'
\set vacina  'f5000000-0000-0000-0000-0000000000a1'
\set b19     'f5000000-0000-0000-0000-0000000000a2'
\set adubo   'f5000000-0000-0000-0000-0000000000a3'
\set vac_b   'f5000000-0000-0000-0000-0000000000b1'
\set doc_cal 'f7000000-0000-0000-0000-000000000001'
\set doc_tra 'f7000000-0000-0000-0000-000000000002'
\set doc_pan 'f7000000-0000-0000-0000-000000000003'
\set cal_v1  'f8000000-0000-0000-0000-000000000001'
\set cal_v2  'f8000000-0000-0000-0000-000000000002'
\set tra_v1  'f8000000-0000-0000-0000-000000000003'
\set pan_v1  'f8000000-0000-0000-0000-000000000004'
\set ope_1   'f9000000-0000-0000-0000-000000000001'
\set vaca    '5a000002-0000-4000-8000-000000000013'
\set bezerra '5a000002-0000-4000-8000-000000000002'
\set garrote '5a000002-0000-4000-8000-000000000005'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;

CREATE FUNCTION pg_temp.como(p_uid uuid) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'session_id', p_uid, 'role', 'authenticated')::text, true);
$$;

CREATE FUNCTION pg_temp.tenta(p_sql text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE p_sql;
  RETURN 'ok';
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;

GRANT EXECUTE ON FUNCTION pg_temp.confere(text, text, text), pg_temp.como(uuid), pg_temp.tenta(text)
  TO authenticated, service_role;

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES
  (:'cons', 'cons@sanitario.teste', now()),
  (:'dono_a', 'dono@sanitario.teste', now()),
  (:'adm_b', 'adm@sanitario.teste', now()),
  (:'ex', 'ex@sanitario.teste', now());
INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'cons', 'Consultora Responsável', 'maxima', true),
  (:'dono_a', 'Dono da Boa Vista', 'fazenda', false),
  (:'adm_b', 'Administradora da Santa Rita', 'fazenda', false),
  (:'ex', 'Sem Vínculo', 'fazenda', false);

INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli_a', 'Agropecuária Boa Vista Ltda', '11222333000181', 'juridica'),
  (:'cli_b', 'João da Silva', '12345678909', 'fisica');
INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso) VALUES
  (:'faz_a', :'cli_a', 'Fazenda Boa Vista', 'Cáceres', 'MT', 'America/Cuiaba'),
  (:'faz_b', :'cli_b', 'Fazenda Santa Rita', 'Rio Verde', 'GO', 'America/Sao_Paulo');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem) VALUES
  ('fa000000-0000-0000-0000-0000000000a1', :'dono_a', :'faz_a', 'dono_cliente', 'cliente_socio'),
  ('fa000000-0000-0000-0000-0000000000b1', :'adm_b', :'faz_b', 'usuario_fazenda', 'usuario_fazenda');

INSERT INTO central.retiro (id, fazenda_id, nome) VALUES (:'ret_a', :'faz_a', 'Sede'), (:'ret_b', :'faz_b', 'Córrego');
INSERT INTO central.pasto (id, fazenda_id, retiro_id, nome, area_oficial_ha) VALUES
  (:'pas_a1', :'faz_a', :'ret_a', 'Pasto da Aroeira', 40),
  (:'pas_a2', :'faz_a', :'ret_a', 'Pasto do Ipê', 30),
  (:'pas_a3', :'faz_a', :'ret_a', 'Pasto do Jatobá', 55.5),
  (:'pas_b', :'faz_b', :'ret_b', 'Pasto do Buriti', 62.25);
INSERT INTO central.insumo_fazenda (id, fazenda_id, nome, tipo, custo_kg) VALUES
  (:'vacina', :'faz_a', 'Vacina polivalente clostridioses', 'sanidade', 180),
  (:'b19', :'faz_a', 'Vacina B19 brucelose', 'sanidade', 250),
  (:'adubo', :'faz_a', 'Adubo NPK 20-05-20', 'pastagem', 2.9),
  (:'vac_b', :'faz_b', 'Vacina da Santa Rita', 'sanidade', 175);

INSERT INTO central.documento (id, fazenda_id, tipo, ano) VALUES
  (:'doc_cal', :'faz_a', 'calendario_sanitario', 2027),
  (:'doc_tra', :'faz_a', 'tratos', 2027),
  (:'doc_pan', :'faz_a', 'pan', 2027);
INSERT INTO central.documento_versao (id, fazenda_id, documento_id, numero) VALUES
  (:'cal_v1', :'faz_a', :'doc_cal', 1),
  (:'tra_v1', :'faz_a', :'doc_tra', 1),
  (:'pan_v1', :'faz_a', :'doc_pan', 1);

SET LOCAL ROLE service_role;

SELECT pg_temp.confere('D-353 · itens do calendário por categoria × mês × produto × dose, com campanha obrigatória', 'ok|ok|ok',
  pg_temp.tenta(format($s$INSERT INTO central.calendario_sanitario_item
    (id, fazenda_id, documento_versao_id, categoria_id, mes, produto_id, dose, unidade_dose)
    VALUES ('fb000000-0000-0000-0000-000000000001', %L, %L, %L, 11, %L, 2, 'ml')$s$, :'faz_a', :'cal_v1', :'vaca', :'vacina')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.calendario_sanitario_item
    (id, fazenda_id, documento_versao_id, categoria_id, mes, produto_id, dose, unidade_dose)
    VALUES ('fb000000-0000-0000-0000-000000000002', %L, %L, %L, 5, %L, 2, 'ml')$s$, :'faz_a', :'cal_v1', :'garrote', :'vacina')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.calendario_sanitario_item
    (id, fazenda_id, documento_versao_id, categoria_id, mes, produto_id, dose, unidade_dose, obrigatorio)
    VALUES ('fb000000-0000-0000-0000-000000000003', %L, %L, %L, 3, %L, 1, 'dose', true)$s$, :'faz_a', :'cal_v1', :'bezerra', :'b19')));

SELECT pg_temp.confere('D-133 · dose zero, unidade fora da lista e mês 13 são recusados', '23514|23514|23514',
  pg_temp.tenta(format($s$INSERT INTO central.calendario_sanitario_item
    (id, fazenda_id, documento_versao_id, categoria_id, mes, produto_id, dose, unidade_dose)
    VALUES ('fb000000-0000-0000-0000-000000000011', %L, %L, %L, 6, %L, 0, 'ml')$s$, :'faz_a', :'cal_v1', :'vaca', :'vacina')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.calendario_sanitario_item
    (id, fazenda_id, documento_versao_id, categoria_id, mes, produto_id, dose, unidade_dose)
    VALUES ('fb000000-0000-0000-0000-000000000012', %L, %L, %L, 6, %L, 2, 'litro')$s$, :'faz_a', :'cal_v1', :'vaca', :'vacina')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.calendario_sanitario_item
    (id, fazenda_id, documento_versao_id, categoria_id, mes, produto_id, dose, unidade_dose)
    VALUES ('fb000000-0000-0000-0000-000000000013', %L, %L, %L, 13, %L, 2, 'ml')$s$, :'faz_a', :'cal_v1', :'vaca', :'vacina')));

SELECT pg_temp.confere('D-353 · o mesmo produto na mesma categoria e mês duas vezes e produto de outra fazenda são recusados',
  '23505|23503',
  pg_temp.tenta(format($s$INSERT INTO central.calendario_sanitario_item
    (id, fazenda_id, documento_versao_id, categoria_id, mes, produto_id, dose, unidade_dose)
    VALUES ('fb000000-0000-0000-0000-000000000014', %L, %L, %L, 11, %L, 3, 'ml')$s$, :'faz_a', :'cal_v1', :'vaca', :'vacina')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.calendario_sanitario_item
    (id, fazenda_id, documento_versao_id, categoria_id, mes, produto_id, dose, unidade_dose)
    VALUES ('fb000000-0000-0000-0000-000000000015', %L, %L, %L, 6, %L, 2, 'ml')$s$, :'faz_a', :'cal_v1', :'vaca', :'vac_b')));

SELECT pg_temp.confere('D-327 · operação do trato com produto, dose/ha e mês, e os pastos escolhidos com a área', 'ok|ok|ok|ok',
  pg_temp.tenta(format($s$INSERT INTO central.trato_operacao (id, fazenda_id, documento_versao_id, nome, insumo_id, dose_kg_ha, mes)
    VALUES (%L, %L, %L, 'Adubação de manutenção out/27', %L, 150, 10)$s$, :'ope_1', :'faz_a', :'tra_v1', :'adubo')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.trato_operacao_pasto (id, fazenda_id, documento_versao_id, operacao_id, pasto_id, area_ha)
    VALUES ('fc000000-0000-0000-0000-000000000001', %L, %L, %L, %L, 40)$s$, :'faz_a', :'tra_v1', :'ope_1', :'pas_a1')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.trato_operacao_pasto (id, fazenda_id, documento_versao_id, operacao_id, pasto_id, area_ha)
    VALUES ('fc000000-0000-0000-0000-000000000002', %L, %L, %L, %L, 30)$s$, :'faz_a', :'tra_v1', :'ope_1', :'pas_a2')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.trato_operacao_pasto (id, fazenda_id, documento_versao_id, operacao_id, pasto_id, area_ha)
    VALUES ('fc000000-0000-0000-0000-000000000003', %L, %L, %L, %L, 55.5)$s$, :'faz_a', :'tra_v1', :'ope_1', :'pas_a3')));

SELECT pg_temp.confere('D-099a · dose zero, nome vazio, área zero, pasto repetido e pasto de outra fazenda são recusados',
  '23514|23514|23514|23505|23503',
  pg_temp.tenta(format($s$INSERT INTO central.trato_operacao (id, fazenda_id, documento_versao_id, nome, insumo_id, dose_kg_ha, mes)
    VALUES ('f9000000-0000-0000-0000-000000000011', %L, %L, 'Calagem', %L, 0, 8)$s$, :'faz_a', :'tra_v1', :'adubo')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.trato_operacao (id, fazenda_id, documento_versao_id, nome, insumo_id, dose_kg_ha, mes)
    VALUES ('f9000000-0000-0000-0000-000000000012', %L, %L, '  ', %L, 100, 8)$s$, :'faz_a', :'tra_v1', :'adubo')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.trato_operacao_pasto (id, fazenda_id, documento_versao_id, operacao_id, pasto_id, area_ha)
    VALUES ('fc000000-0000-0000-0000-000000000011', %L, %L, %L, %L, 0)$s$, :'faz_a', :'tra_v1', :'ope_1', :'pas_a1')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.trato_operacao_pasto (id, fazenda_id, documento_versao_id, operacao_id, pasto_id, area_ha)
    VALUES ('fc000000-0000-0000-0000-000000000012', %L, %L, %L, %L, 40)$s$, :'faz_a', :'tra_v1', :'ope_1', :'pas_a1')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.trato_operacao_pasto (id, fazenda_id, documento_versao_id, operacao_id, pasto_id, area_ha)
    VALUES ('fc000000-0000-0000-0000-000000000013', %L, %L, %L, %L, 62.25)$s$, :'faz_a', :'tra_v1', :'ope_1', :'pas_b')));

SELECT pg_temp.confere('D-724 · conteúdo do calendário não entra em versão de PAN, nem operação de trato no calendário',
  '23514|23514',
  pg_temp.tenta(format($s$INSERT INTO central.calendario_sanitario_item
    (id, fazenda_id, documento_versao_id, categoria_id, mes, produto_id, dose, unidade_dose)
    VALUES ('fb000000-0000-0000-0000-000000000016', %L, %L, %L, 11, %L, 2, 'ml')$s$, :'faz_a', :'pan_v1', :'vaca', :'vacina')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.trato_operacao (id, fazenda_id, documento_versao_id, nome, insumo_id, dose_kg_ha, mes)
    VALUES ('f9000000-0000-0000-0000-000000000013', %L, %L, 'Adubação', %L, 150, 10)$s$, :'faz_a', :'cal_v1', :'adubo')));

UPDATE central.documento_versao SET estado = 'publicada', vigente_desde = '2027-01-01', publicado_por = :'cons',
  publicado_em = '2026-12-15 14:00:00+00' WHERE id IN (:'cal_v1', :'tra_v1');
UPDATE central.documento SET estado = 'publicado', versao_publicada_id = :'cal_v1' WHERE id = :'doc_cal';
UPDATE central.documento SET estado = 'publicado', versao_publicada_id = :'tra_v1' WHERE id = :'doc_tra';

SELECT pg_temp.confere('D-724 · depois de publicado, item do calendário, operação e pasto da operação não mudam', '23001|23001|23001',
  pg_temp.tenta($s$UPDATE central.calendario_sanitario_item SET dose = 5$s$) || '|' ||
  pg_temp.tenta($s$UPDATE central.trato_operacao SET dose_kg_ha = 200$s$) || '|' ||
  pg_temp.tenta($s$UPDATE central.trato_operacao_pasto SET area_ha = 10$s$));

INSERT INTO central.documento_versao (id, fazenda_id, documento_id, numero) VALUES (:'cal_v2', :'faz_a', :'doc_cal', 2);
INSERT INTO central.calendario_sanitario_item (id, fazenda_id, documento_versao_id, categoria_id, mes, produto_id, dose, unidade_dose)
VALUES ('fb000000-0000-0000-0000-000000000021', :'faz_a', :'cal_v2', :'vaca', 11, :'vacina', 3, 'ml');

SELECT pg_temp.confere('D-216 · item do calendário, operação e pasto da operação ficam na auditoria', '4|1|3',
  (SELECT count(*)::text FROM central.auditoria WHERE tabela = 'calendario_sanitario_item') || '|' ||
  (SELECT count(*)::text FROM central.auditoria WHERE tabela = 'trato_operacao') || '|' ||
  (SELECT count(*)::text FROM central.auditoria WHERE tabela = 'trato_operacao_pasto'));

RESET ROLE;

SELECT pg_temp.confere('D-826 · nem o dono do banco apaga item do calendário nem operação de trato (trigger)', '23001|23001|23001',
  pg_temp.tenta($s$DELETE FROM central.calendario_sanitario_item$s$) || '|' ||
  pg_temp.tenta($s$DELETE FROM central.trato_operacao_pasto$s$) || '|' ||
  pg_temp.tenta($s$DELETE FROM central.trato_operacao$s$));

SET LOCAL ROLE authenticated;

SELECT pg_temp.como(:'dono_a');
SELECT pg_temp.confere('D-354 · o campo lê só os itens da versão publicada e vigente; o rascunho v2 fica de fora',
  '3|1|1|11:2.0000:ml,5:2.0000:ml,3:1.0000:dose',
  (SELECT count(*)::text FROM central.calendario_sanitario_item_vigente) || '|' ||
  (SELECT string_agg(DISTINCT versao_numero::text, ',') FROM central.calendario_sanitario_item_vigente) || '|' ||
  (SELECT count(*)::text FROM central.calendario_sanitario_item_vigente WHERE obrigatorio) || '|' ||
  (SELECT string_agg(mes || ':' || dose || ':' || unidade_dose, ',' ORDER BY categoria_id DESC)
   FROM central.calendario_sanitario_item_vigente));

SELECT pg_temp.confere('D-327 · o campo lê a operação vigente com os 3 pastos, a dose e a área de cada um',
  'Adubação de manutenção out/27|150.000|10|3|125.5000',
  (SELECT string_agg(DISTINCT nome, ',') FROM central.trato_operacao_vigente) || '|' ||
  (SELECT string_agg(DISTINCT dose_kg_ha::text, ',') FROM central.trato_operacao_vigente) || '|' ||
  (SELECT string_agg(DISTINCT mes::text, ',') FROM central.trato_operacao_vigente) || '|' ||
  (SELECT count(*)::text FROM central.trato_operacao_vigente) || '|' ||
  (SELECT sum(area_ha)::text FROM central.trato_operacao_vigente));

SELECT pg_temp.confere('D-825 · quem tem vínculo não escreve direto no calendário nem nos tratos', '42501|42501|42501',
  pg_temp.tenta($s$UPDATE central.calendario_sanitario_item SET dose = 9$s$) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.trato_operacao (id, fazenda_id, documento_versao_id, nome, insumo_id, dose_kg_ha, mes)
    VALUES ('f9000000-0000-0000-0000-000000000021', %L, %L, 'Adubação', %L, 150, 10)$s$, :'faz_a', :'tra_v1', :'adubo')) || '|' ||
  pg_temp.tenta($s$UPDATE central.trato_operacao_pasto SET area_ha = 1$s$));

SELECT pg_temp.como(:'adm_b');
SELECT pg_temp.confere('ADR 0009 · usuária de outra fazenda não lê o calendário nem os tratos da Boa Vista', '0|0|0|0|0',
  (SELECT count(*)::text FROM central.calendario_sanitario_item) || '|' ||
  (SELECT count(*)::text FROM central.calendario_sanitario_item_vigente) || '|' ||
  (SELECT count(*)::text FROM central.trato_operacao) || '|' ||
  (SELECT count(*)::text FROM central.trato_operacao_pasto) || '|' ||
  (SELECT count(*)::text FROM central.trato_operacao_vigente));

SELECT pg_temp.como(:'ex');
SELECT pg_temp.confere('ADR 0009 · sem vínculo não lê o calendário nem os tratos', '0|0',
  (SELECT count(*)::text FROM central.calendario_sanitario_item_vigente) || '|' ||
  (SELECT count(*)::text FROM central.trato_operacao_vigente));

RESET ROLE;
SET LOCAL ROLE anon;
SELECT pg_temp.confere('ADR 0009 · anônimo não lê o calendário nem os tratos', '42501|42501|42501|42501',
  pg_temp.tenta('SELECT count(*) FROM central.calendario_sanitario_item') || '|' ||
  pg_temp.tenta('SELECT count(*) FROM central.calendario_sanitario_item_vigente') || '|' ||
  pg_temp.tenta('SELECT count(*) FROM central.trato_operacao') || '|' ||
  pg_temp.tenta('SELECT count(*) FROM central.trato_operacao_vigente'));

\ir replica_local/fim.sql
