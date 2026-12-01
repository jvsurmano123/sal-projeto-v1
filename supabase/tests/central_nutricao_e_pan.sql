BEGIN;

\set cons    'f0000000-0000-0000-0000-0000000000a1'
\set cli_a   'f1000000-0000-0000-0000-0000000000a1'
\set cli_b   'f1000000-0000-0000-0000-0000000000b1'
\set faz_a   'f2000000-0000-0000-0000-0000000000a1'
\set faz_b   'f2000000-0000-0000-0000-0000000000b1'
\set doc_a   'f3000000-0000-0000-0000-0000000000a1'
\set ver_a   'f4000000-0000-0000-0000-0000000000a1'
\set mineral 'f5000000-0000-0000-0000-000000000001'
\set protein 'f5000000-0000-0000-0000-000000000002'
\set supl_b  'f5000000-0000-0000-0000-0000000000b1'
\set nucleo  'f6000000-0000-0000-0000-000000000001'
\set sal     'f6000000-0000-0000-0000-000000000002'
\set ins_b   'f6000000-0000-0000-0000-0000000000b1'
\set form_m  'f7000000-0000-0000-0000-000000000001'
\set form_b  'f7000000-0000-0000-0000-0000000000b1'
\set fv_m1   'f8000000-0000-0000-0000-000000000001'
\set fv_b1   'f8000000-0000-0000-0000-0000000000b1'
\set garrote '5a000002-0000-4000-8000-000000000005'
\set vaca    '5a000002-0000-4000-8000-000000000013'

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

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (:'cons', 'cons@nutricao.teste', now());
INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES (:'cons', 'Consultora Responsável', 'maxima', true);

INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli_a', 'Agropecuária Boa Vista Ltda', '11222333000181', 'juridica'),
  (:'cli_b', 'João da Silva', '12345678909', 'fisica');

INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso) VALUES
  (:'faz_a', :'cli_a', 'Fazenda Boa Vista', 'Cáceres', 'MT', 'America/Cuiaba'),
  (:'faz_b', :'cli_b', 'Fazenda Santa Rita', 'Rio Verde', 'GO', 'America/Sao_Paulo');

INSERT INTO central.documento (id, fazenda_id, tipo, ano) VALUES (:'doc_a', :'faz_a', 'pan', 2027);
INSERT INTO central.documento_versao (id, fazenda_id, documento_id, numero) VALUES (:'ver_a', :'faz_a', :'doc_a', 1);

SET LOCAL ROLE service_role;

SELECT pg_temp.confere('D-304 · a Edge Function cadastra suplemento com tipo e consumo de referência', 'ok|ok|ok',
  pg_temp.tenta(format($s$INSERT INTO central.suplemento (id, fazenda_id, nome, tipo, consumo_referencia_g)
    VALUES (%L, %L, 'Mineral M', 'mineral', 100)$s$, :'mineral', :'faz_a')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.suplemento (id, fazenda_id, nome, tipo, consumo_referencia_g)
    VALUES (%L, %L, 'Proteinado P', 'proteinado', 1000)$s$, :'protein', :'faz_a')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.suplemento (id, fazenda_id, nome, tipo, consumo_referencia_g)
    VALUES (%L, %L, 'Mineral M', 'mineral', 80)$s$, :'supl_b', :'faz_b')));
SELECT pg_temp.confere('D-304 · consumo de referência fora de 1 a 5.000 g/cab/dia é recusado (0 e 5.001)', '23514|23514',
  pg_temp.tenta(format($s$INSERT INTO central.suplemento (id, fazenda_id, nome, tipo, consumo_referencia_g)
    VALUES ('f5000000-0000-0000-0000-000000000010', %L, 'Zerado', 'mineral', 0)$s$, :'faz_a')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.suplemento (id, fazenda_id, nome, tipo, consumo_referencia_g)
    VALUES ('f5000000-0000-0000-0000-000000000011', %L, 'Exagerado', 'racao', 5001)$s$, :'faz_a')));
SELECT pg_temp.confere('modelo §8 · tipo do suplemento é mineral, proteinado, energético ou ração', '23514',
  pg_temp.tenta(format($s$INSERT INTO central.suplemento (id, fazenda_id, nome, tipo, consumo_referencia_g)
    VALUES ('f5000000-0000-0000-0000-000000000012', %L, 'Vacina', 'sanidade', 10)$s$, :'faz_a')));
SELECT pg_temp.confere('D-826 · dois suplementos ativos com o mesmo nome na fazenda são recusados; inativado libera o nome', '23505|ok|ok',
  pg_temp.tenta(format($s$INSERT INTO central.suplemento (id, fazenda_id, nome, tipo, consumo_referencia_g)
    VALUES ('f5000000-0000-0000-0000-000000000013', %L, ' mineral m ', 'mineral', 90)$s$, :'faz_a')) || '|' ||
  pg_temp.tenta(format($s$UPDATE central.suplemento SET ativo = false WHERE id = %L$s$, :'supl_b')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.suplemento (id, fazenda_id, nome, tipo, consumo_referencia_g)
    VALUES ('f5000000-0000-0000-0000-0000000000b2', %L, 'Mineral M', 'mineral', 90)$s$, :'faz_b')));

SELECT pg_temp.confere('D-905 · o peso do saco fica na embalagem do suplemento', 'ok',
  pg_temp.tenta(format($s$INSERT INTO central.embalagem (id, fazenda_id, suplemento_id, nome, peso_kg)
    VALUES ('f9000000-0000-0000-0000-000000000001', %L, %L, 'Saco 25 kg', 25)$s$, :'faz_a', :'mineral')));
SELECT pg_temp.confere('D-905 · o Mineral M sai em saco de 25 kg', 'Saco 25 kg:25.000',
  (SELECT nome || ':' || peso_kg FROM central.embalagem WHERE suplemento_id = :'mineral' AND ativo));
SELECT pg_temp.confere('P-07 · saco sem peso ou com peso zero é recusado (nunca 30 kg por padrão)', '23502|23514',
  pg_temp.tenta(format($s$INSERT INTO central.embalagem (id, fazenda_id, suplemento_id, nome)
    VALUES ('f9000000-0000-0000-0000-000000000002', %L, %L, 'Saco')$s$, :'faz_a', :'protein')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.embalagem (id, fazenda_id, suplemento_id, nome, peso_kg)
    VALUES ('f9000000-0000-0000-0000-000000000003', %L, %L, 'Saco', 0)$s$, :'faz_a', :'protein')));
SELECT pg_temp.confere('D-905 · uma embalagem ativa por suplemento; trocar o saco é inativar e cadastrar outro', '23505|ok|ok',
  pg_temp.tenta(format($s$INSERT INTO central.embalagem (id, fazenda_id, suplemento_id, nome, peso_kg)
    VALUES ('f9000000-0000-0000-0000-000000000004', %L, %L, 'Saco 30 kg', 30)$s$, :'faz_a', :'mineral')) || '|' ||
  pg_temp.tenta($s$UPDATE central.embalagem SET ativo = false WHERE id = 'f9000000-0000-0000-0000-000000000001'$s$) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.embalagem (id, fazenda_id, suplemento_id, nome, peso_kg)
    VALUES ('f9000000-0000-0000-0000-000000000005', %L, %L, 'Saco 25 kg', 25)$s$, :'faz_a', :'mineral')));
SELECT pg_temp.confere('ADR 0009 · embalagem não aponta para suplemento de outra fazenda', '23503',
  pg_temp.tenta(format($s$INSERT INTO central.embalagem (id, fazenda_id, suplemento_id, nome, peso_kg)
    VALUES ('f9000000-0000-0000-0000-000000000006', %L, %L, 'Saco 30 kg', 30)$s$, :'faz_b', :'protein')));

SELECT pg_temp.confere('P-04 · a Edge Function cadastra insumo da fazenda com custo', 'ok|ok',
  pg_temp.tenta(format($s$INSERT INTO central.insumo_fazenda (id, fazenda_id, nome, tipo, custo_kg)
    VALUES (%L, %L, 'Núcleo mineral', 'nucleo', 4.00)$s$, :'nucleo', :'faz_a')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.insumo_fazenda (id, fazenda_id, nome, tipo, custo_kg)
    VALUES (%L, %L, 'Sal comum', 'ingrediente', 1.00)$s$, :'sal', :'faz_a')));
SELECT pg_temp.confere('P-04 · o custo do insumo fica em R$/kg e a unidade de uso é kg', 'kg:4.0000|kg:1.0000',
  (SELECT string_agg(unidade_uso || ':' || custo_kg, '|' ORDER BY nome) FROM central.insumo_fazenda WHERE fazenda_id = :'faz_a'));
SELECT pg_temp.confere('P-04 · PAN-14: a importação grava o custo do app atual (R$/t) dividido por 1000', 'ok|ok',
  pg_temp.tenta(format($s$INSERT INTO central.insumo_fazenda (id, fazenda_id, nome, tipo, custo_kg)
    VALUES ('f6000000-0000-0000-0000-000000000020', %L, 'Núcleo proteico', 'nucleo', 6500.00 / 1000)$s$, :'faz_a')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.insumo_fazenda (id, fazenda_id, nome, tipo, custo_kg)
    VALUES ('f6000000-0000-0000-0000-000000000021', %L, 'Milho moído', 'ingrediente', 1234.56 / 1000)$s$, :'faz_a')));
SELECT pg_temp.confere('P-04 · PAN-14: R$ 6.500,00/t vira R$ 6,50/kg e R$ 1.234,56/t guarda 4 casas (1,2346)', '6.5000|1.2346',
  (SELECT string_agg(custo_kg::text, '|' ORDER BY id) FROM central.insumo_fazenda
   WHERE id IN ('f6000000-0000-0000-0000-000000000020', 'f6000000-0000-0000-0000-000000000021')));
SELECT pg_temp.confere('P-04 · insumo em outra unidade que não kg é recusado', '23514',
  pg_temp.tenta(format($s$INSERT INTO central.insumo_fazenda (id, fazenda_id, nome, tipo, unidade_uso, custo_kg)
    VALUES ('f6000000-0000-0000-0000-000000000010', %L, 'Milho moído', 'ingrediente', 'ton', 1500)$s$, :'faz_a')));
SELECT pg_temp.confere('P-05 · insumo sem custo fica sem preço (nulo), nunca R$ 0,00', 'ok|23514',
  pg_temp.tenta(format($s$INSERT INTO central.insumo_fazenda (id, fazenda_id, nome, tipo)
    VALUES ('f6000000-0000-0000-0000-000000000011', %L, 'Ureia pecuária', 'ingrediente')$s$, :'faz_a')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.insumo_fazenda (id, fazenda_id, nome, tipo, custo_kg)
    VALUES ('f6000000-0000-0000-0000-000000000012', %L, 'Farelo de soja', 'ingrediente', 0)$s$, :'faz_a')));
SELECT pg_temp.confere('D-067 · tipo do insumo é núcleo, ingrediente, pastagem, sanidade ou dieta', '23514',
  pg_temp.tenta(format($s$INSERT INTO central.insumo_fazenda (id, fazenda_id, nome, tipo, custo_kg)
    VALUES ('f6000000-0000-0000-0000-000000000013', %L, 'Diesel', 'combustivel', 6)$s$, :'faz_a')));

INSERT INTO central.insumo_fazenda (id, fazenda_id, nome, tipo, custo_kg) VALUES (:'ins_b', :'faz_b', 'Núcleo mineral', 'nucleo', 4.3);

SELECT pg_temp.confere('D-084 · a fórmula é da fazenda e de um suplemento só', 'ok|23505|23503',
  pg_temp.tenta(format($s$INSERT INTO central.formula (id, fazenda_id, suplemento_id) VALUES (%L, %L, %L)$s$,
    :'form_m', :'faz_a', :'mineral')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.formula (id, fazenda_id, suplemento_id)
    VALUES ('f7000000-0000-0000-0000-000000000002', %L, %L)$s$, :'faz_a', :'mineral')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.formula (id, fazenda_id, suplemento_id)
    VALUES ('f7000000-0000-0000-0000-000000000003', %L, %L)$s$, :'faz_b', :'protein')));

INSERT INTO central.formula (id, fazenda_id, suplemento_id) VALUES (:'form_b', :'faz_b', 'f5000000-0000-0000-0000-0000000000b2');
INSERT INTO central.formula_versao (id, fazenda_id, formula_id, numero, vigente_desde, motivo, autor_id)
  VALUES (:'fv_b1', :'faz_b', :'form_b', 1, '2027-01-01', 'manual', :'cons');

SELECT pg_temp.confere('D-085 · versão da fórmula com número, vigência, motivo e autor', 'ok',
  pg_temp.tenta(format($s$INSERT INTO central.formula_versao (id, fazenda_id, formula_id, numero, vigente_desde, motivo, autor_id)
    VALUES (%L, %L, %L, 1, '2027-01-01', 'importacao', %L)$s$, :'fv_m1', :'faz_a', :'form_m', :'cons')));
SELECT pg_temp.confere('D-085 · versão repetida, motivo fora da lista ou sem autor são recusados', '23505|23514|23502',
  pg_temp.tenta(format($s$INSERT INTO central.formula_versao (id, fazenda_id, formula_id, numero, vigente_desde, motivo, autor_id)
    VALUES ('f8000000-0000-0000-0000-000000000002', %L, %L, 1, '2027-02-01', 'manual', %L)$s$, :'faz_a', :'form_m', :'cons')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.formula_versao (id, fazenda_id, formula_id, numero, vigente_desde, motivo, autor_id)
    VALUES ('f8000000-0000-0000-0000-000000000003', %L, %L, 2, '2027-02-01', 'palpite', %L)$s$, :'faz_a', :'form_m', :'cons')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.formula_versao (id, fazenda_id, formula_id, numero, vigente_desde, motivo)
    VALUES ('f8000000-0000-0000-0000-000000000004', %L, %L, 2, '2027-02-01', 'manual')$s$, :'faz_a', :'form_m')));

SELECT pg_temp.confere('spec 0006 §3 · ingrediente com inclusão em fração: 60% núcleo e 40% sal', 'ok|ok',
  pg_temp.tenta(format($s$INSERT INTO central.formula_ingrediente (id, fazenda_id, formula_versao_id, insumo_fazenda_id, inclusao)
    VALUES ('fa000000-0000-0000-0000-000000000001', %L, %L, %L, 0.6)$s$, :'faz_a', :'fv_m1', :'nucleo')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.formula_ingrediente (id, fazenda_id, formula_versao_id, insumo_fazenda_id, inclusao)
    VALUES ('fa000000-0000-0000-0000-000000000002', %L, %L, %L, 0.4)$s$, :'faz_a', :'fv_m1', :'sal')));
SELECT pg_temp.confere('spec 0006 §3 · inclusão zero ou acima de 1 é recusada (0; 1,5; 60 em vez de 0,6)', '23514|23514|22003',
  pg_temp.tenta(format($s$INSERT INTO central.formula_ingrediente (id, fazenda_id, formula_versao_id, insumo_fazenda_id, inclusao)
    VALUES ('fa000000-0000-0000-0000-000000000003', %L, %L, 'f6000000-0000-0000-0000-000000000011', 0)$s$, :'faz_a', :'fv_m1')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.formula_ingrediente (id, fazenda_id, formula_versao_id, insumo_fazenda_id, inclusao)
    VALUES ('fa000000-0000-0000-0000-000000000004', %L, %L, 'f6000000-0000-0000-0000-000000000011', 1.5)$s$, :'faz_a', :'fv_m1')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.formula_ingrediente (id, fazenda_id, formula_versao_id, insumo_fazenda_id, inclusao)
    VALUES ('fa000000-0000-0000-0000-000000000007', %L, %L, 'f6000000-0000-0000-0000-000000000011', 60)$s$, :'faz_a', :'fv_m1')));
SELECT pg_temp.confere('D-084 · o mesmo insumo duas vezes na versão e insumo de outra fazenda são recusados', '23505|23503',
  pg_temp.tenta(format($s$INSERT INTO central.formula_ingrediente (id, fazenda_id, formula_versao_id, insumo_fazenda_id, inclusao)
    VALUES ('fa000000-0000-0000-0000-000000000005', %L, %L, %L, 0.1)$s$, :'faz_a', :'fv_m1', :'sal')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.formula_ingrediente (id, fazenda_id, formula_versao_id, insumo_fazenda_id, inclusao)
    VALUES ('fa000000-0000-0000-0000-000000000006', %L, %L, %L, 0.1)$s$, :'faz_a', :'fv_m1', :'ins_b')));
SELECT pg_temp.confere('R-05 · PAN-07: 60% × R$ 4,00 + 40% × R$ 1,00 = R$ 2,80/kg pela versão da fórmula', '1.000000|2.8000',
  (SELECT sum(fi.inclusao)::text || '|' || sum(fi.inclusao * i.custo_kg)::numeric(14, 4)::text
   FROM central.formula_ingrediente fi JOIN central.insumo_fazenda i ON i.id = fi.insumo_fazenda_id
   WHERE fi.formula_versao_id = :'fv_m1'));
SELECT pg_temp.confere('D-085 · versão de fórmula e ingrediente não mudam: corrigir é criar a versão seguinte', '42501|42501',
  pg_temp.tenta(format($s$UPDATE central.formula_versao SET vigente_desde = '2027-03-01' WHERE id = %L$s$, :'fv_m1')) || '|' ||
  pg_temp.tenta($s$UPDATE central.formula_ingrediente SET inclusao = 0.5 WHERE id = 'fa000000-0000-0000-0000-000000000001'$s$));

SELECT pg_temp.confere('R-01 · g/cab/dia do PAN é inteiro', 'integer',
  (SELECT data_type FROM information_schema.columns
   WHERE table_schema = 'central' AND table_name = 'pan_item' AND column_name = 'g_cab_dia'));
SELECT pg_temp.confere('R-01 · PAN-09: 1 e 5.000 g/cab/dia são aceitos', 'ok|ok',
  pg_temp.tenta(format($s$INSERT INTO central.pan_item (id, fazenda_id, documento_versao_id, categoria_id, mes, suplemento_id, g_cab_dia)
    VALUES ('fb000000-0000-0000-0000-000000000001', %L, %L, %L, 1, %L, 1)$s$, :'faz_a', :'ver_a', :'garrote', :'mineral')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.pan_item (id, fazenda_id, documento_versao_id, categoria_id, mes, suplemento_id, g_cab_dia)
    VALUES ('fb000000-0000-0000-0000-000000000002', %L, %L, %L, 2, %L, 5000)$s$, :'faz_a', :'ver_a', :'garrote', :'protein')));
SELECT pg_temp.confere('R-01 · PAN-09: 0 e 5.001 g/cab/dia são recusados', '23514|23514',
  pg_temp.tenta(format($s$INSERT INTO central.pan_item (id, fazenda_id, documento_versao_id, categoria_id, mes, suplemento_id, g_cab_dia)
    VALUES ('fb000000-0000-0000-0000-000000000003', %L, %L, %L, 3, %L, 0)$s$, :'faz_a', :'ver_a', :'garrote', :'mineral')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.pan_item (id, fazenda_id, documento_versao_id, categoria_id, mes, suplemento_id, g_cab_dia)
    VALUES ('fb000000-0000-0000-0000-000000000004', %L, %L, %L, 3, %L, 5001)$s$, :'faz_a', :'ver_a', :'garrote', :'mineral')));
SELECT pg_temp.confere('D-301 · "sem suplementação" continua aceito, sem suplemento nem g/cab/dia', 'ok|23514',
  pg_temp.tenta(format($s$INSERT INTO central.pan_item (id, fazenda_id, documento_versao_id, categoria_id, mes, sem_suplementacao)
    VALUES ('fb000000-0000-0000-0000-000000000005', %L, %L, %L, 3, true)$s$, :'faz_a', :'ver_a', :'garrote')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.pan_item (id, fazenda_id, documento_versao_id, categoria_id, mes, sem_suplementacao, g_cab_dia)
    VALUES ('fb000000-0000-0000-0000-000000000006', %L, %L, %L, 4, true, 100)$s$, :'faz_a', :'ver_a', :'garrote')));
SELECT pg_temp.confere('D-080 · item do PAN recusa suplemento que não existe ou de outra fazenda', '23503|23503',
  pg_temp.tenta(format($s$INSERT INTO central.pan_item (id, fazenda_id, documento_versao_id, categoria_id, mes, suplemento_id, g_cab_dia)
    VALUES ('fb000000-0000-0000-0000-000000000007', %L, %L, %L, 5, 'f5000000-0000-0000-0000-0000000000ff', 100)$s$,
    :'faz_a', :'ver_a', :'garrote')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.pan_item (id, fazenda_id, documento_versao_id, categoria_id, mes, suplemento_id, g_cab_dia)
    VALUES ('fb000000-0000-0000-0000-000000000008', %L, %L, %L, 5, %L, 100)$s$, :'faz_a', :'ver_a', :'garrote', :'supl_b')));

SELECT pg_temp.confere('P-01 · cabeças planejadas por categoria × mês na versão do PAN, zero aceito (R-09)', 'ok|ok',
  pg_temp.tenta(format($s$INSERT INTO central.pan_rebanho_planejado (id, fazenda_id, documento_versao_id, categoria_id, mes, cabecas)
    VALUES ('fc000000-0000-0000-0000-000000000001', %L, %L, %L, 1, 250)$s$, :'faz_a', :'ver_a', :'garrote')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.pan_rebanho_planejado (id, fazenda_id, documento_versao_id, categoria_id, mes, cabecas)
    VALUES ('fc000000-0000-0000-0000-000000000002', %L, %L, %L, 3, 0)$s$, :'faz_a', :'ver_a', :'vaca')));
SELECT pg_temp.confere('P-01 · cabeças negativas, mês 13, categoria inexistente e categoria × mês repetido são recusados',
  '23514|23514|23503|23505',
  pg_temp.tenta(format($s$INSERT INTO central.pan_rebanho_planejado (id, fazenda_id, documento_versao_id, categoria_id, mes, cabecas)
    VALUES ('fc000000-0000-0000-0000-000000000003', %L, %L, %L, 2, -1)$s$, :'faz_a', :'ver_a', :'garrote')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.pan_rebanho_planejado (id, fazenda_id, documento_versao_id, categoria_id, mes, cabecas)
    VALUES ('fc000000-0000-0000-0000-000000000004', %L, %L, %L, 13, 250)$s$, :'faz_a', :'ver_a', :'garrote')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.pan_rebanho_planejado (id, fazenda_id, documento_versao_id, categoria_id, mes, cabecas)
    VALUES ('fc000000-0000-0000-0000-000000000005', %L, %L, 'ca000000-0000-0000-0000-000000000001', 2, 250)$s$, :'faz_a', :'ver_a')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.pan_rebanho_planejado (id, fazenda_id, documento_versao_id, categoria_id, mes, cabecas)
    VALUES ('fc000000-0000-0000-0000-000000000006', %L, %L, %L, 1, 260)$s$, :'faz_a', :'ver_a', :'garrote')));
SELECT pg_temp.confere('ADR 0009 · cabeças planejadas não entram em versão de PAN de outra fazenda', '23503',
  pg_temp.tenta(format($s$INSERT INTO central.pan_rebanho_planejado (id, fazenda_id, documento_versao_id, categoria_id, mes, cabecas)
    VALUES ('fc000000-0000-0000-0000-000000000007', %L, %L, %L, 2, 250)$s$, :'faz_b', :'ver_a', :'garrote')));

SELECT pg_temp.confere('R-08 · a versão do PAN guarda R$/kg, peso do saco e versão da fórmula de cada suplemento', 'ok',
  pg_temp.tenta(format($s$INSERT INTO central.pan_suplemento (id, fazenda_id, documento_versao_id, suplemento_id, formula_versao_id,
    custo_kg, peso_saco_kg) VALUES ('fd000000-0000-0000-0000-000000000001', %L, %L, %L, %L, 2.80, 25)$s$,
    :'faz_a', :'ver_a', :'mineral', :'fv_m1')));
SELECT pg_temp.confere('D-921 · suplemento sem preço e sem peso do saco entra na versão', 'ok',
  pg_temp.tenta(format($s$INSERT INTO central.pan_suplemento (id, fazenda_id, documento_versao_id, suplemento_id)
    VALUES ('fd000000-0000-0000-0000-000000000002', %L, %L, %L)$s$, :'faz_a', :'ver_a', :'protein')));
SELECT pg_temp.confere('D-921 · o vazio fica nulo para a tela mostrar "sem preço" e "sem peso do saco"', 'sem preço|sem peso do saco',
  (SELECT coalesce(custo_kg::text, 'sem preço') || '|' || coalesce(peso_saco_kg::text, 'sem peso do saco')
   FROM central.pan_suplemento WHERE id = 'fd000000-0000-0000-0000-000000000002'));
SELECT pg_temp.confere('D-043 · R$ 0,00/kg e saco de 0 kg são recusados na versão (o vazio é nulo)', '23514|23514',
  pg_temp.tenta(format($s$UPDATE central.pan_suplemento SET custo_kg = 0 WHERE id = %L$s$, 'fd000000-0000-0000-0000-000000000002')) || '|' ||
  pg_temp.tenta(format($s$UPDATE central.pan_suplemento SET peso_saco_kg = 0 WHERE id = %L$s$, 'fd000000-0000-0000-0000-000000000002')));
SELECT pg_temp.confere('R-08 · o mesmo suplemento duas vezes na versão e fórmula de outra fazenda são recusados', '23505|23503',
  pg_temp.tenta(format($s$INSERT INTO central.pan_suplemento (id, fazenda_id, documento_versao_id, suplemento_id, custo_kg)
    VALUES ('fd000000-0000-0000-0000-000000000003', %L, %L, %L, 3.10)$s$, :'faz_a', :'ver_a', :'mineral')) || '|' ||
  pg_temp.tenta(format($s$UPDATE central.pan_suplemento SET formula_versao_id = %L WHERE id = 'fd000000-0000-0000-0000-000000000002'$s$,
    :'fv_b1')));
SELECT pg_temp.confere('R-08 · PAN-13: o custo do núcleo mineral sobe de R$ 4,00 para R$ 4,50/kg', 'ok',
  pg_temp.tenta(format($s$UPDATE central.insumo_fazenda SET custo_kg = 4.50 WHERE id = %L$s$, :'nucleo')));
SELECT pg_temp.confere('R-08 · PAN-13: a versão continua com R$ 2,80/kg e a fórmula hoje custa R$ 3,10/kg', '2.8000|3.1000',
  (SELECT custo_kg::text FROM central.pan_suplemento WHERE id = 'fd000000-0000-0000-0000-000000000001') || '|' ||
  (SELECT sum(fi.inclusao * i.custo_kg)::numeric(14, 4)::text
   FROM central.formula_ingrediente fi JOIN central.insumo_fazenda i ON i.id = fi.insumo_fazenda_id
   WHERE fi.formula_versao_id = :'fv_m1'));

SELECT pg_temp.confere('D-826 · a Edge Function não apaga cadastro de nutrição nem conteúdo do PAN, ' || t.nome, '42501',
  pg_temp.tenta(format('DELETE FROM central.%I', t.nome)))
FROM (VALUES ('suplemento'), ('embalagem'), ('insumo_fazenda'), ('formula'), ('formula_versao'), ('formula_ingrediente'),
             ('pan_rebanho_planejado'), ('pan_suplemento')) t(nome) ORDER BY t.nome;

\ir replica_local/fim.sql
