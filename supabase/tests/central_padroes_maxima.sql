BEGIN;

\set sup_a   'e0000000-0000-0000-0000-0000000000a1'
\set adm_b   'e0000000-0000-0000-0000-0000000000b1'
\set diretor 'e0000000-0000-0000-0000-0000000000c1'
\set ex_max  'e0000000-0000-0000-0000-0000000000c2'
\set sem     'e0000000-0000-0000-0000-0000000000d1'
\set cli_a   'e1000000-0000-0000-0000-0000000000a1'
\set cli_b   'e1000000-0000-0000-0000-0000000000b1'
\set faz_a   'e2000000-0000-0000-0000-0000000000a1'
\set faz_b   'e2000000-0000-0000-0000-0000000000b1'
\set ret_a   'e3000000-0000-0000-0000-0000000000a1'
\set pas_a   'e4000000-0000-0000-0000-0000000000a1'
\set evt_a   'e6000000-0000-0000-0000-0000000000a1'
\set lot_a   'e7000000-0000-0000-0000-0000000000a1'
\set doc_a   'e8000000-0000-0000-0000-0000000000a1'
\set ver_a   'e9000000-0000-0000-0000-0000000000a1'
\set supl    'eb000000-0000-0000-0000-000000000001'
\set rasc    'ec000000-0000-0000-0000-000000000001'
\set v_cat   '5a000001-0000-4000-8000-000000000001'
\set v_forr  '5a000001-0000-4000-8000-000000000002'
\set v_manej '5a000001-0000-4000-8000-000000000003'
\set garrote '5a000002-0000-4000-8000-000000000005'
\set revisar '5a000002-0000-4000-8000-000000000099'
\set braq    '5a000003-0000-4000-8000-000000000001'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;

CREATE FUNCTION pg_temp.como(p_uid text) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'session_id', p_uid, 'role', 'authenticated', 'aal', 'aal2')::text, true);
$$;

CREATE FUNCTION pg_temp.tenta(p_sql text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE p_sql;
  RETURN 'ok';
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;

CREATE FUNCTION pg_temp.conta(p_tabela text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE v bigint;
BEGIN
  EXECUTE format('SELECT count(*) FROM central.%I', p_tabela) INTO v;
  RETURN v::text;
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;

CREATE TEMP TABLE tabela_de_padrao (nome text PRIMARY KEY, linhas_v1 int) ON COMMIT DROP;
GRANT SELECT ON tabela_de_padrao TO anon, authenticated, service_role;
INSERT INTO tabela_de_padrao VALUES
  ('padrao_versao', 18), ('categoria_animal', 19), ('forrageira', 14), ('parametro_manejo', 1),
  ('tamanho_maximo_lote', 5), ('curva_ganho', 5);

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES
  (:'sup_a', 'sup_a@padroes.teste', now()),
  (:'adm_b', 'adm_b@padroes.teste', now()),
  (:'diretor', 'diretor@padroes.teste', now()),
  (:'ex_max', 'ex_max@padroes.teste', now()),
  (:'sem', 'sem@padroes.teste', now());

INSERT INTO central.usuario (id, nome, tipo, ativo) VALUES
  (:'sup_a', 'Suplementador da Fazenda Boa Vista', 'fazenda', true),
  (:'adm_b', 'Gerente da Fazenda Santa Rita', 'fazenda', true),
  (:'diretor', 'Diretora Técnica', 'maxima', true),
  (:'ex_max', 'Ex-consultor da Máxima', 'maxima', false),
  (:'sem', 'Pessoa sem vínculo', 'fazenda', true);

INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli_a', 'Agropecuária Boa Vista Ltda', '11222333000181', 'juridica'),
  (:'cli_b', 'João da Silva', '12345678909', 'fisica');

INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso) VALUES
  (:'faz_a', :'cli_a', 'Fazenda Boa Vista', 'Cáceres', 'MT', 'America/Cuiaba'),
  (:'faz_b', :'cli_b', 'Fazenda Santa Rita', 'Rio Verde', 'GO', 'America/Sao_Paulo');

INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem) VALUES
  ('ed000000-0000-0000-0000-0000000000a1', :'sup_a', :'faz_a', 'usuario_fazenda', 'usuario_fazenda'),
  ('ed000000-0000-0000-0000-0000000000b1', :'adm_b', :'faz_b', 'usuario_fazenda', 'usuario_fazenda');

INSERT INTO central.retiro (id, fazenda_id, nome) VALUES (:'ret_a', :'faz_a', 'Único');
INSERT INTO central.pasto (id, fazenda_id, retiro_id, nome, area_oficial_ha) VALUES
  (:'pas_a', :'faz_a', :'ret_a', 'Pasto 21', 48.5);

INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao, situacao, regra_versao) VALUES
  (:'evt_a', :'faz_a', 'lote_criado', '2026-11-28', '2026-11-28 10:15:00+00', :'sup_a', 'central', '{"nome":"Importado"}', 1, 'aceito', '1.0.0');
INSERT INTO central.lote (id, fazenda_id, codigo, nome, local_tipo, local_id, criado_por_evento_id) VALUES
  (:'lot_a', :'faz_a', 'L-0001', 'Importado', 'pasto', :'pas_a', :'evt_a');
INSERT INTO central.documento (id, fazenda_id, tipo, ano) VALUES (:'doc_a', :'faz_a', 'pan', 2026);
INSERT INTO central.documento_versao (id, fazenda_id, documento_id, numero) VALUES (:'ver_a', :'faz_a', :'doc_a', 1);
INSERT INTO central.suplemento (id, fazenda_id, nome, tipo, consumo_referencia_g) VALUES
  (:'supl', :'faz_a', 'Sal mineral 80', 'mineral', 80);

INSERT INTO central.padrao_ajuste_fazenda (id, fazenda_id, padrao_versao_id, padrao_tipo, pasto_id, chave, valor, justificativa, autor_id) VALUES
  ('ee000000-0000-0000-0000-0000000000a1', :'faz_a', :'v_forr', 'forrageiras', :'pas_a', 'decumbens.diferimento_kg_ms_ha', 3200,
   'Pasto 21 com solo arenoso, guarda menos capim na seca', :'diretor'),
  ('ee000000-0000-0000-0000-0000000000b1', :'faz_b', :'v_manej', 'parametros_manejo', NULL, 'oferta_forragem_seca', 0.06,
   'Seca mais longa no sudoeste goiano', :'diretor');

SELECT pg_temp.confere('D-047 · versão 1 publicada de categorias, forrageiras e parâmetros de manejo',
  'categorias:1:publicada:2026-12-01,forrageiras:1:publicada:2026-12-01,parametros_manejo:1:publicada:2026-12-01',
  (SELECT string_agg(tipo || ':' || numero || ':' || estado || ':' || vigente_desde, ',' ORDER BY tipo) FROM central.padrao_versao
   WHERE tipo IN ('categorias', 'forrageiras', 'parametros_manejo')));

SELECT pg_temp.confere('D-906 · as 18 categorias com a UA de referência, na ordem da lista',
  'bezerro_mamando:macho:0.25:bezerros,bezerra_mamando:femea:0.25:bezerras,bezerro_desmamado:macho:0.45:bezerros,'
  'bezerra_desmamada:femea:0.45:bezerras,garrote:macho:0.70:garrotes,tourinho:macho:0.75:garrotes,'
  'novilha:femea:0.65:novilhas_vacas,boi_magro:macho:0.95:engorda,novilha_erada:femea:0.80:novilhas_vacas,'
  'boi_terminacao:macho:1.15:engorda,vaca_solteira:femea:1.00:novilhas_vacas,vaca_prenhe:femea:1.05:novilhas_vacas,'
  'vaca_com_cria:femea:1.00:novilhas_vacas,primipara:femea:0.95:novilhas_vacas,vaca_descarte:femea:1.00:novilhas_vacas,'
  'touro:macho:1.60:engorda,touro_descarte:macho:1.60:engorda,rufiao:macho:1.10:engorda',
  (SELECT string_agg(codigo || ':' || sexo || ':' || ua_referencia || ':' || classe_tamanho_lote, ',' ORDER BY ordem)
   FROM central.categoria_animal WHERE padrao_versao_id = :'v_cat' AND NOT tecnica));

SELECT pg_temp.confere('D-906 · a_revisar é técnica, sem UA, sexo nem tamanho de lote e fora da lista', 'a_revisar|true|true',
  (SELECT string_agg(codigo || '|' || tecnica || '|' || (ua_referencia IS NULL AND sexo IS NULL AND classe_tamanho_lote IS NULL), ',')
   FROM central.categoria_animal WHERE tecnica));

SELECT pg_temp.confere('spec 0005 P-08 · 14 forrageiras, sem as repetidas Bra/Col e Col', '14|14|1|1',
  (SELECT count(*) || '|' || count(DISTINCT sigla) || '|' || count(*) FILTER (WHERE sigla = 'Bra/Col') || '|'
          || count(*) FILTER (WHERE sigla = 'Col')
   FROM central.forrageira WHERE padrao_versao_id = :'v_forr'));

SELECT pg_temp.confere('spec 0005 §4.1 · alturas de entrada e saída por forrageira (angola sem altura)',
  'Bra:45/25,Dec:30/15,Mom:80/40,Bra/Dec:35/20,Mom/Bra:70/35,Col/Dec:60/30,Col:80/40,Tob/Bra:45/30,Jar:60/30,'
  'Bra/Col:70/35,MG5/Col:70/35,Ang:-,Ang/Bra:-,Bra/MG5/Tanz/Col:-',
  (SELECT string_agg(sigla || ':' || coalesce(altura_entrada_cm::int || '/' || altura_saida_cm::int, '-'), ',' ORDER BY ordem)
   FROM central.forrageira WHERE padrao_versao_id = :'v_forr'));

SELECT pg_temp.confere('spec 0005 §4.2 · produção, diferimento, densidade e safra da planilha, todos provisórios', '11000|6500|90|150|14',
  (SELECT string_agg(DISTINCT producao_potencial_kg_ms_ha::int || '|' || diferimento_kg_ms_ha::int || '|'
          || densidade_kg_ms_cm::int || '|' || dias_safra, ',') || '|' || count(*) FILTER (WHERE provisorio)
   FROM central.forrageira WHERE padrao_versao_id = :'v_forr'));

SELECT pg_temp.confere('D-916 · OF 5% nas águas e na seca, consumo 2,5% do PV', '0.0500|0.0500|0.0250',
  (SELECT oferta_forragem_aguas || '|' || oferta_forragem_seca || '|' || consumo_pv FROM central.parametro_manejo
   WHERE padrao_versao_id = :'v_manej'));
SELECT pg_temp.confere('D-912 · faixas de lotação 1,00 e 1,10 do suporte', '1.00|1.10',
  (SELECT relacao_limite_na_meta || '|' || relacao_limite_atencao FROM central.parametro_manejo WHERE padrao_versao_id = :'v_manej'));
SELECT pg_temp.confere('spec 0006 F-01 e F-05 · águas começam em novembro; silagem 33% MS e 40 t/ha', '11|0.3300|40.00',
  (SELECT mes_inicio_aguas || '|' || silagem_materia_seca || '|' || silagem_produtividade_t_ha FROM central.parametro_manejo
   WHERE padrao_versao_id = :'v_manej'));

SELECT pg_temp.confere('D-918 · tamanho máximo de lote: 240, 120, 80, 360 e 180',
  'bezerros:macho:240,garrotes:macho:120,engorda:macho:80,bezerras:femea:360,novilhas_vacas:femea:180',
  (SELECT string_agg(classe || ':' || sexo || ':' || maximo_cabecas, ',' ORDER BY ordem) FROM central.tamanho_maximo_lote
   WHERE padrao_versao_id = :'v_manej'));

SELECT pg_temp.confere('spec 0005 §4.3 · curvas B, G, BZO, DP e RP com ganho, peso de saída e 12 frações que somam 1',
  'B:5.50:525:1.0000,G:5.50:300:1.0000,BZO:5.50:420:1.0000,DP:7.50:525:1.0000,RP:6.00:525:1.0000',
  (SELECT string_agg(grupo || ':' || ganho_arrobas_ano || ':' || peso_saida_kg::int || ':'
          || (fracao_jan + fracao_fev + fracao_mar + fracao_abr + fracao_mai + fracao_jun
              + fracao_jul + fracao_ago + fracao_set + fracao_out + fracao_nov + fracao_dez), ',' ORDER BY ordem)
   FROM central.curva_ganho WHERE padrao_versao_id = :'v_manej'));

SELECT pg_temp.confere('ENG-075 · toda FK dos padrões e do ajuste tem índice começando pelas suas colunas', '',
  (SELECT coalesce(string_agg(c.conname, ',' ORDER BY c.conname), '') FROM pg_constraint c
   WHERE c.contype = 'f' AND c.connamespace = 'central'::regnamespace
     AND c.conrelid::regclass::text IN ('central.padrao_versao', 'central.categoria_animal', 'central.forrageira',
       'central.parametro_manejo', 'central.tamanho_maximo_lote', 'central.curva_ganho', 'central.padrao_ajuste_fazenda',
       'central.lote_composicao', 'central.pan_item')
     AND NOT EXISTS (
       SELECT 1 FROM pg_index i
       WHERE i.indrelid = c.conrelid
         AND (SELECT array_agg(k ORDER BY k) FROM unnest((string_to_array(i.indkey::text, ' ')::int2[])[1:cardinality(c.conkey)]) k)
           = (SELECT array_agg(k ORDER BY k) FROM unnest(c.conkey) k))));

SET LOCAL ROLE authenticated;

SELECT pg_temp.como(:'sup_a');
SELECT pg_temp.confere('D-046 · usuário de fazenda com vínculo lê o padrão ' || t.nome, t.linhas_v1::text, pg_temp.conta(t.nome))
FROM tabela_de_padrao t ORDER BY t.nome;
SELECT pg_temp.confere('D-048 · usuário da fazenda A lê os ajustes da A e não os da B', :'faz_a',
  (SELECT string_agg(fazenda_id::text, ',') FROM central.padrao_ajuste_fazenda));
SELECT pg_temp.confere('D-825 · usuário de fazenda não altera forrageira (update, insert, delete)', '42501|42501|42501',
  pg_temp.tenta(format('UPDATE central.forrageira SET diferimento_kg_ms_ha = 5000 WHERE id = %L', :'braq')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.forrageira (id, padrao_versao_id, codigo, sigla, nome, producao_potencial_kg_ms_ha,
    diferimento_kg_ms_ha, densidade_kg_ms_cm, dias_safra, ordem) VALUES ('ef000000-0000-0000-0000-000000000001', %L, 'capim_novo',
    'Nov', 'Capim novo', 9000, 4000, 90, 150, 15)$s$, :'v_forr')) || '|' ||
  pg_temp.tenta(format('DELETE FROM central.forrageira WHERE id = %L', :'braq')));
SELECT pg_temp.confere('D-825 · usuário de fazenda não escreve direto, ' || t.nome || ': insert|update|delete', '42501|42501|42501',
  pg_temp.tenta(format('INSERT INTO central.%I DEFAULT VALUES', t.nome)) || '|' ||
  pg_temp.tenta(format('UPDATE central.%I SET id = id', t.nome)) || '|' ||
  pg_temp.tenta(format('DELETE FROM central.%I', t.nome)))
FROM (SELECT nome FROM tabela_de_padrao UNION ALL SELECT 'padrao_ajuste_fazenda') t ORDER BY t.nome;
SELECT pg_temp.confere('D-825 · usuário de fazenda não grava ajuste local direto', '42501',
  pg_temp.tenta(format($s$INSERT INTO central.padrao_ajuste_fazenda (id, fazenda_id, padrao_versao_id, padrao_tipo, chave, valor,
    justificativa, autor_id) VALUES ('ef000000-0000-0000-0000-000000000002', %L, %L, 'parametros_manejo', 'consumo_pv', 0.03,
    'teste', %L)$s$, :'faz_a', :'v_manej', :'sup_a')));

SELECT pg_temp.como(:'diretor');
SELECT pg_temp.confere('D-046 · equipe Máxima sem vínculo lê o padrão ' || t.nome, t.linhas_v1::text, pg_temp.conta(t.nome))
FROM tabela_de_padrao t ORDER BY t.nome;
SELECT pg_temp.confere('D-715 · equipe Máxima sem vínculo não lê ajuste local de fazenda', '0', pg_temp.conta('padrao_ajuste_fazenda'));
SELECT pg_temp.confere('D-825 · equipe Máxima também não altera forrageira direto (só pela Edge Function)', '42501',
  pg_temp.tenta(format('UPDATE central.forrageira SET diferimento_kg_ms_ha = 5000 WHERE id = %L', :'braq')));

SELECT pg_temp.como(:'ex_max');
SELECT pg_temp.confere('D-046 · usuário Máxima inativo e sem vínculo não lê o padrão ' || t.nome, '0', pg_temp.conta(t.nome))
FROM tabela_de_padrao t ORDER BY t.nome;

SELECT pg_temp.como(:'sem');
SELECT pg_temp.confere('D-046 · usuário de fazenda sem vínculo não lê o padrão ' || t.nome, '0', pg_temp.conta(t.nome))
FROM tabela_de_padrao t ORDER BY t.nome;

RESET ROLE;
SET LOCAL ROLE anon;
SELECT pg_temp.confere('D-825 · anônimo não lê o padrão ' || t.nome, '42501', pg_temp.conta(t.nome))
FROM (SELECT nome FROM tabela_de_padrao UNION ALL SELECT 'padrao_ajuste_fazenda') t ORDER BY t.nome;

RESET ROLE;
SET LOCAL ROLE service_role;

SELECT pg_temp.confere('D-047 · versão publicada não muda: update em padrao_versao', '23001',
  pg_temp.tenta(format($s$UPDATE central.padrao_versao SET notas = 'outra' WHERE id = %L$s$, :'v_forr')));
SELECT pg_temp.confere('D-047 · versão publicada não volta a rascunho', '23001',
  pg_temp.tenta(format($s$UPDATE central.padrao_versao SET estado = 'rascunho', vigente_desde = NULL, publicado_em = NULL
    WHERE id = %L$s$, :'v_forr')));
SELECT pg_temp.confere('D-047 · versão publicada não muda: update em forrageira', '23001',
  pg_temp.tenta(format('UPDATE central.forrageira SET diferimento_kg_ms_ha = 5000 WHERE id = %L', :'braq')));
SELECT pg_temp.confere('D-047 · versão publicada não muda: update em categoria_animal', '23001',
  pg_temp.tenta(format('UPDATE central.categoria_animal SET ua_referencia = 0.8 WHERE id = %L', :'garrote')));
SELECT pg_temp.confere('D-047 · versão publicada não muda: update em ' || t.nome, '23001',
  pg_temp.tenta(format('UPDATE central.%I SET padrao_versao_id = padrao_versao_id WHERE padrao_versao_id = %L', t.nome, :'v_manej')))
FROM (VALUES ('parametro_manejo'), ('tamanho_maximo_lote'), ('curva_ganho')) t(nome) ORDER BY t.nome;
SELECT pg_temp.confere('D-047 · versão publicada não ganha linha nova', '23001',
  pg_temp.tenta(format($s$INSERT INTO central.forrageira (id, padrao_versao_id, codigo, sigla, nome, producao_potencial_kg_ms_ha,
    diferimento_kg_ms_ha, densidade_kg_ms_cm, dias_safra, ordem) VALUES ('ef000000-0000-0000-0000-000000000003', %L, 'capim_novo',
    'Nov', 'Capim novo', 9000, 4000, 90, 150, 15)$s$, :'v_forr')));
SELECT pg_temp.confere('D-826 · ninguém apaga padrão, ' || t.nome, '42501',
  pg_temp.tenta(format('DELETE FROM central.%I', t.nome)))
FROM (SELECT nome FROM tabela_de_padrao UNION ALL SELECT 'padrao_ajuste_fazenda') t ORDER BY t.nome;

SELECT pg_temp.confere('D-047 · a Edge Function cria a versão 2 em rascunho', 'ok',
  pg_temp.tenta(format($s$INSERT INTO central.padrao_versao (id, tipo, numero) VALUES (%L, 'parametros_manejo', 2)$s$, :'rasc')));
SELECT pg_temp.confere('ENG-079 · OF acima de 1 é recusada', '23514',
  pg_temp.tenta(format($s$INSERT INTO central.parametro_manejo (id, padrao_versao_id, oferta_forragem_aguas, oferta_forragem_seca,
    consumo_pv, relacao_limite_na_meta, relacao_limite_atencao, mes_inicio_aguas, silagem_materia_seca, silagem_produtividade_t_ha)
    VALUES ('ef000000-0000-0000-0000-000000000010', %L, 5, 0.05, 0.025, 1, 1.1, 11, 0.33, 40)$s$, :'rasc')));
SELECT pg_temp.confere('ENG-079 · consumo % PV zero é recusado', '23514',
  pg_temp.tenta(format($s$INSERT INTO central.parametro_manejo (id, padrao_versao_id, oferta_forragem_aguas, oferta_forragem_seca,
    consumo_pv, relacao_limite_na_meta, relacao_limite_atencao, mes_inicio_aguas, silagem_materia_seca, silagem_produtividade_t_ha)
    VALUES ('ef000000-0000-0000-0000-000000000011', %L, 0.05, 0.05, 0, 1, 1.1, 11, 0.33, 40)$s$, :'rasc')));
SELECT pg_temp.confere('D-912 · limite de atenção menor que o da meta é recusado', '23514',
  pg_temp.tenta(format($s$INSERT INTO central.parametro_manejo (id, padrao_versao_id, oferta_forragem_aguas, oferta_forragem_seca,
    consumo_pv, relacao_limite_na_meta, relacao_limite_atencao, mes_inicio_aguas, silagem_materia_seca, silagem_produtividade_t_ha)
    VALUES ('ef000000-0000-0000-0000-000000000012', %L, 0.05, 0.05, 0.025, 1.1, 1.0, 11, 0.33, 40)$s$, :'rasc')));
SELECT pg_temp.confere('ENG-079 · silagem com matéria seca acima de 1 é recusada', '23514',
  pg_temp.tenta(format($s$INSERT INTO central.parametro_manejo (id, padrao_versao_id, oferta_forragem_aguas, oferta_forragem_seca,
    consumo_pv, relacao_limite_na_meta, relacao_limite_atencao, mes_inicio_aguas, silagem_materia_seca, silagem_produtividade_t_ha)
    VALUES ('ef000000-0000-0000-0000-000000000013', %L, 0.05, 0.05, 0.025, 1, 1.1, 11, 33, 40)$s$, :'rasc')));
SELECT pg_temp.confere('spec 0005 §4.3 · curva cujos 12 % somam 0,99 é recusada', '23514',
  pg_temp.tenta(format($s$INSERT INTO central.curva_ganho (id, padrao_versao_id, grupo, nome, ganho_arrobas_ano, peso_saida_kg,
    fracao_jan, fracao_fev, fracao_mar, fracao_abr, fracao_mai, fracao_jun, fracao_jul, fracao_ago, fracao_set, fracao_out,
    fracao_nov, fracao_dez, ordem) VALUES ('ef000000-0000-0000-0000-000000000014', %L, 'RP', 'Repasse', 6, 525,
    0.15, 0.18, 0.15, 0.09, 0.06, 0.05, 0.02, 0.01, 0, 0.04, 0.09, 0.15, 1)$s$, :'rasc')));
SELECT pg_temp.confere('spec 0005 §4.3 · fração mensal negativa é recusada mesmo somando 1', '23514',
  pg_temp.tenta(format($s$INSERT INTO central.curva_ganho (id, padrao_versao_id, grupo, nome, ganho_arrobas_ano, peso_saida_kg,
    fracao_jan, fracao_fev, fracao_mar, fracao_abr, fracao_mai, fracao_jun, fracao_jul, fracao_ago, fracao_set, fracao_out,
    fracao_nov, fracao_dez, ordem) VALUES ('ef000000-0000-0000-0000-000000000015', %L, 'RP', 'Repasse', 6, 525,
    0.17, 0.18, 0.15, 0.09, 0.06, 0.05, 0.02, 0.01, -0.01, 0.04, 0.09, 0.15, 1)$s$, :'rasc')));
SELECT pg_temp.confere('spec 0005 §4.3 · curva cujos 12 % somam 1 é aceita no rascunho', 'ok',
  pg_temp.tenta(format($s$INSERT INTO central.curva_ganho (id, padrao_versao_id, grupo, nome, ganho_arrobas_ano, peso_saida_kg,
    fracao_jan, fracao_fev, fracao_mar, fracao_abr, fracao_mai, fracao_jun, fracao_jul, fracao_ago, fracao_set, fracao_out,
    fracao_nov, fracao_dez, ordem) VALUES ('ef000000-0000-0000-0000-000000000016', %L, 'DP', 'Desponte', 7.5, 525,
    0.10, 0.10, 0.10, 0.08, 0.08, 0.08, 0.08, 0.08, 0.08, 0.07, 0.07, 0.08, 1)$s$, :'rasc')));
SELECT pg_temp.confere('D-918 · tamanho máximo de lote zero é recusado', '23514',
  pg_temp.tenta(format($s$INSERT INTO central.tamanho_maximo_lote (id, padrao_versao_id, classe, nome, sexo, peso_minimo_kg,
    maximo_cabecas, ordem) VALUES ('ef000000-0000-0000-0000-000000000017', %L, 'garrotes', 'Garrotes', 'macho', 300, 0, 1)$s$, :'rasc')));
SELECT pg_temp.confere('D-047 · linha de padrão não aponta para versão de outro tipo', '23503',
  pg_temp.tenta(format($s$INSERT INTO central.forrageira (id, padrao_versao_id, codigo, sigla, nome, producao_potencial_kg_ms_ha,
    diferimento_kg_ms_ha, densidade_kg_ms_cm, dias_safra, ordem) VALUES ('ef000000-0000-0000-0000-000000000018', %L, 'capim_novo',
    'Nov', 'Capim novo', 9000, 4000, 90, 150, 15)$s$, :'rasc')));
SELECT pg_temp.confere('D-047 · rascunho muda antes de publicar', 'ok',
  pg_temp.tenta(format($s$UPDATE central.curva_ganho SET ganho_arrobas_ano = 7.0 WHERE id = 'ef000000-0000-0000-0000-000000000016'$s$)));
SELECT pg_temp.confere('D-047 · publicar a versão 2 e depois ela não muda mais', 'ok|23001|23001',
  pg_temp.tenta(format($s$UPDATE central.padrao_versao SET estado = 'publicada', vigente_desde = '2026-12-02',
    publicado_em = now(), publicado_por = %L WHERE id = %L$s$, :'diretor', :'rasc')) || '|' ||
  pg_temp.tenta($s$UPDATE central.curva_ganho SET ganho_arrobas_ano = 8.0 WHERE id = 'ef000000-0000-0000-0000-000000000016'$s$) || '|' ||
  pg_temp.tenta(format($s$UPDATE central.padrao_versao SET notas = 'outra' WHERE id = %L$s$, :'rasc')));

SELECT pg_temp.confere('D-048 · ajuste sem justificativa é recusado', '23502',
  pg_temp.tenta(format($s$INSERT INTO central.padrao_ajuste_fazenda (id, fazenda_id, padrao_versao_id, padrao_tipo, chave, valor,
    autor_id) VALUES ('ef000000-0000-0000-0000-000000000020', %L, %L, 'parametros_manejo', 'consumo_pv', 0.03, %L)$s$,
    :'faz_a', :'v_manej', :'diretor')));
SELECT pg_temp.confere('D-048 · ajuste com justificativa em branco é recusado', '23514',
  pg_temp.tenta(format($s$INSERT INTO central.padrao_ajuste_fazenda (id, fazenda_id, padrao_versao_id, padrao_tipo, chave, valor,
    justificativa, autor_id) VALUES ('ef000000-0000-0000-0000-000000000021', %L, %L, 'parametros_manejo', 'consumo_pv', 0.03,
    '   ', %L)$s$, :'faz_a', :'v_manej', :'diretor')));
SELECT pg_temp.confere('D-048 · ajuste sem autor é recusado', '23502',
  pg_temp.tenta(format($s$INSERT INTO central.padrao_ajuste_fazenda (id, fazenda_id, padrao_versao_id, padrao_tipo, chave, valor,
    justificativa) VALUES ('ef000000-0000-0000-0000-000000000022', %L, %L, 'parametros_manejo', 'consumo_pv', 0.03,
    'Gado mais pesado')$s$, :'faz_a', :'v_manej')));
SELECT pg_temp.confere('D-048 · ajuste com justificativa e autor é gravado pela Edge Function', 'ok',
  pg_temp.tenta(format($s$INSERT INTO central.padrao_ajuste_fazenda (id, fazenda_id, padrao_versao_id, padrao_tipo, chave, valor,
    justificativa, autor_id) VALUES ('ef000000-0000-0000-0000-000000000023', %L, %L, 'parametros_manejo', 'consumo_pv', 0.03,
    'Gado mais pesado, consome mais', %L)$s$, :'faz_a', :'v_manej', :'diretor')));
SELECT pg_temp.confere('D-048 · só um ajuste ativo por chave na fazenda', '23505',
  pg_temp.tenta(format($s$INSERT INTO central.padrao_ajuste_fazenda (id, fazenda_id, padrao_versao_id, padrao_tipo, chave, valor,
    justificativa, autor_id) VALUES ('ef000000-0000-0000-0000-000000000024', %L, %L, 'parametros_manejo', 'consumo_pv', 0.028,
    'Outro valor', %L)$s$, :'faz_a', :'v_manej', :'diretor')));
SELECT pg_temp.confere('D-048 · ajuste é inativado, nunca editado', 'ok|42501',
  pg_temp.tenta($s$UPDATE central.padrao_ajuste_fazenda SET ativo = false WHERE id = 'ef000000-0000-0000-0000-000000000023'$s$) || '|' ||
  pg_temp.tenta($s$UPDATE central.padrao_ajuste_fazenda SET valor = 0.04 WHERE id = 'ef000000-0000-0000-0000-000000000023'$s$));
SELECT pg_temp.confere('D-913 · ajuste por pasto não aponta para pasto de outra fazenda', '23503',
  pg_temp.tenta(format($s$INSERT INTO central.padrao_ajuste_fazenda (id, fazenda_id, padrao_versao_id, padrao_tipo, pasto_id, chave,
    valor, justificativa, autor_id) VALUES ('ef000000-0000-0000-0000-000000000025', %L, %L, 'forrageiras', %L,
    'braquiarao.producao_potencial_kg_ms_ha', 9000, 'Pasto degradado', %L)$s$, :'faz_b', :'v_forr', :'pas_a', :'diretor')));

SELECT pg_temp.confere('D-906 · composição de lote recusa categoria que não existe', '23503',
  pg_temp.tenta(format($s$INSERT INTO central.lote_composicao (id, fazenda_id, lote_id, categoria_id, sexo, era, cabecas) VALUES
    ('ef000000-0000-0000-0000-000000000030', %L, %L, 'ca000000-0000-0000-0000-000000000001', 'macho', '2025-09-01', 10)$s$,
    :'faz_a', :'lot_a')));
SELECT pg_temp.confere('D-906 · lote importado sem categoria entra na linha a_revisar', 'ok',
  pg_temp.tenta(format($s$INSERT INTO central.lote_composicao (id, fazenda_id, lote_id, categoria_id, sexo, era, cabecas) VALUES
    ('ef000000-0000-0000-0000-000000000031', %L, %L, %L, 'macho', '2025-09-01', 37)$s$, :'faz_a', :'lot_a', :'revisar')));
SELECT pg_temp.confere('D-906 · composição de lote aceita categoria da lista', 'ok',
  pg_temp.tenta(format($s$INSERT INTO central.lote_composicao (id, fazenda_id, lote_id, categoria_id, sexo, era, cabecas) VALUES
    ('ef000000-0000-0000-0000-000000000032', %L, %L, %L, 'macho', '2025-09-01', 412)$s$, :'faz_a', :'lot_a', :'garrote')));
SELECT pg_temp.confere('D-906 · item do PAN recusa categoria que não existe', '23503',
  pg_temp.tenta(format($s$INSERT INTO central.pan_item (id, fazenda_id, documento_versao_id, categoria_id, mes, suplemento_id, g_cab_dia)
    VALUES ('ef000000-0000-0000-0000-000000000033', %L, %L, 'ca000000-0000-0000-0000-000000000001', 10, %L, 200)$s$,
    :'faz_a', :'ver_a', :'supl')));
SELECT pg_temp.confere('D-906 · item do PAN aceita categoria da lista', 'ok',
  pg_temp.tenta(format($s$INSERT INTO central.pan_item (id, fazenda_id, documento_versao_id, categoria_id, mes, suplemento_id, g_cab_dia)
    VALUES ('ef000000-0000-0000-0000-000000000034', %L, %L, %L, 10, %L, 200)$s$, :'faz_a', :'ver_a', :'garrote', :'supl')));

RESET ROLE;
SELECT pg_temp.confere('D-047 · trigger recusa mudar versão publicada até para o dono das tabelas', '23001|23001',
  pg_temp.tenta(format('UPDATE central.forrageira SET dias_safra = 210 WHERE id = %L', :'braq')) || '|' ||
  pg_temp.tenta(format('UPDATE central.categoria_animal SET nome = %L WHERE id = %L', 'Garrote', :'garrote')));
SELECT pg_temp.confere('D-826 · trigger recusa DELETE de padrão até para o dono das tabelas, ' || t.nome, '23001',
  pg_temp.tenta(format('DELETE FROM central.%I', t.nome)))
FROM (SELECT nome FROM tabela_de_padrao UNION ALL SELECT 'padrao_ajuste_fazenda') t ORDER BY t.nome;

\ir replica_local/fim.sql
