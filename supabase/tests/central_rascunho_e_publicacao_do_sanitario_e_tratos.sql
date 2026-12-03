BEGIN;

\set cons     'f0000000-0000-0000-0000-0000000000c1'
\set cli_a    'f1000000-0000-0000-0000-0000000000a1'
\set cli_b    'f1000000-0000-0000-0000-0000000000b1'
\set faz_a    'f2000000-0000-0000-0000-0000000000a1'
\set faz_b    'f2000000-0000-0000-0000-0000000000b1'
\set ret_a    'f3000000-0000-0000-0000-0000000000a1'
\set ret_b    'f3000000-0000-0000-0000-0000000000b1'
\set pas_a1   'f4000000-0000-0000-0000-0000000000a1'
\set pas_a2   'f4000000-0000-0000-0000-0000000000a2'
\set pas_ina  'f4000000-0000-0000-0000-0000000000a3'
\set pas_b    'f4000000-0000-0000-0000-0000000000b1'
\set aftosa   'f5000000-0000-0000-0000-0000000000a1'
\set calcario 'f5000000-0000-0000-0000-0000000000a2'
\set ureia_in 'f5000000-0000-0000-0000-0000000000a3'
\set vac_b    'f5000000-0000-0000-0000-0000000000b1'
\set op_1     'f9000000-0000-0000-0000-000000000001'
\set vaca     '5a000002-0000-4000-8000-000000000013'
\set bezerra  '5a000002-0000-4000-8000-000000000002'
\set revisar  '5a000002-0000-4000-8000-000000000099'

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

GRANT EXECUTE ON FUNCTION pg_temp.confere(text, text, text), pg_temp.tenta(text) TO authenticated, service_role;

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (:'cons', 'cons@planos-do-campo.teste', now());
INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'cons', 'Consultora Responsável', 'maxima', true);
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli_a', 'Agropecuária Boa Vista Ltda', '11222333000181', 'juridica'),
  (:'cli_b', 'João da Silva', '12345678909', 'fisica');
INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso) VALUES
  (:'faz_a', :'cli_a', 'Fazenda Boa Vista', 'Cáceres', 'MT', 'America/Cuiaba'),
  (:'faz_b', :'cli_b', 'Fazenda Santa Rita', 'Rio Verde', 'GO', 'America/Sao_Paulo');
INSERT INTO central.retiro (id, fazenda_id, nome) VALUES (:'ret_a', :'faz_a', 'Sede'), (:'ret_b', :'faz_b', 'Córrego');
INSERT INTO central.pasto (id, fazenda_id, retiro_id, nome, area_oficial_ha, ativo) VALUES
  (:'pas_a1', :'faz_a', :'ret_a', 'Pasto da Aroeira', 40, true),
  (:'pas_a2', :'faz_a', :'ret_a', 'Pasto do Ipê', 30, true),
  (:'pas_ina', :'faz_a', :'ret_a', 'Pasto Velho', 12, false),
  (:'pas_b', :'faz_b', :'ret_b', 'Pasto da Santa Rita', 50, true);
INSERT INTO central.insumo_fazenda (id, fazenda_id, nome, tipo, custo_kg, ativo) VALUES
  (:'aftosa', :'faz_a', 'Vacina contra aftosa', 'sanidade', 12, true),
  (:'calcario', :'faz_a', 'Calcário dolomítico', 'pastagem', 0.3, true),
  (:'ureia_in', :'faz_a', 'Ureia antiga', 'pastagem', 2.5, false),
  (:'vac_b', :'faz_b', 'Vacina contra aftosa', 'sanidade', 12, true);

\set padroes '{"categorias":1}'

SELECT format('{"itens":[{"categoriaId":"%s","mes":5,"produtoId":"%s","dose":2,"unidadeDose":"ml","obrigatorio":true},'
  '{"categoriaId":"%s","mes":3,"produtoId":"%s","dose":1.5,"unidadeDose":"ml","obrigatorio":false}]}',
  :'vaca', :'aftosa', :'bezerra', :'aftosa') AS calendario \gset

SELECT format('{"operacoes":[{"id":"%s","nome":"Calagem das águas","insumoId":"%s","doseKgHa":2000,"mes":9,'
  '"pastos":[{"pastoId":"%s","areaHa":40},{"pastoId":"%s","areaHa":12.5}]}]}',
  :'op_1', :'calcario', :'pas_a1', :'pas_a2') AS tratos \gset

SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('D-825 · usuário logado não grava o conteúdo do calendário nem dos tratos direto', '42501|42501',
  pg_temp.tenta('SELECT central.gravar_conteudo_do_calendario_sanitario(NULL::central.documento_versao, ''{}'', ''{}'')')
  || '|' || pg_temp.tenta('SELECT central.gravar_conteudo_dos_tratos(NULL::central.documento_versao, ''{}'')'));
RESET ROLE;

SET LOCAL ROLE service_role;

SELECT pg_temp.confere('D-353 · D-724 · o primeiro rascunho do calendário sanitário deixa o documento na revisão 1', '1',
  central.salvar_rascunho_de_documento(:'faz_a', 'calendario_sanitario', :'calendario', :'cons', 2027)::text);
SELECT pg_temp.confere('D-724 · o rascunho do calendário guarda a entrada inteira no documento do ano', 'rascunho|2',
  (SELECT v.estado || '|' || jsonb_array_length(v.entrada -> 'itens') FROM central.documento_versao v
   JOIN central.documento d ON d.id = v.documento_id
   WHERE d.fazenda_id = :'faz_a' AND d.tipo = 'calendario_sanitario' AND d.ano = 2027));

SELECT pg_temp.confere('D-724 · salvar o calendário sobre revisão desatualizada é conflito', '40001',
  pg_temp.tenta(format($s$SELECT central.salvar_rascunho_de_documento(%L, 'calendario_sanitario', '{"itens":[]}', %L,
    2027, 0)$s$, :'faz_a', :'cons')));

SELECT pg_temp.confere('D-722 · categoria técnica ou fora do padrão de categorias usado é recusada', '23503',
  pg_temp.tenta(format($s$SELECT central.publicar_documento(%L, 'calendario_sanitario', 1, '2027-01-10', %L, '1', %L,
    jsonb_build_object('itens', jsonb_build_array(jsonb_build_object('categoriaId', %L, 'mes', 1, 'produtoId', %L,
      'dose', 1, 'unidadeDose', 'dose', 'obrigatorio', true))), %L, 2027)$s$,
    :'faz_a', :'padroes', :'calendario', :'revisar', :'aftosa', :'cons')));

SELECT pg_temp.confere('D-353 · produto que não é sanitário, ou é de outra fazenda, é recusado', '23503|23503',
  pg_temp.tenta(format($s$SELECT central.publicar_documento(%L, 'calendario_sanitario', 1, '2027-01-10', %L, '1', %L,
    jsonb_build_object('itens', jsonb_build_array(jsonb_build_object('categoriaId', %L, 'mes', 1, 'produtoId', %L,
      'dose', 1, 'unidadeDose', 'dose', 'obrigatorio', true))), %L, 2027)$s$,
    :'faz_a', :'padroes', :'calendario', :'vaca', :'calcario', :'cons')) || '|' ||
  pg_temp.tenta(format($s$SELECT central.publicar_documento(%L, 'calendario_sanitario', 1, '2027-01-10', %L, '1', %L,
    jsonb_build_object('itens', jsonb_build_array(jsonb_build_object('categoriaId', %L, 'mes', 1, 'produtoId', %L,
      'dose', 1, 'unidadeDose', 'dose', 'obrigatorio', true))), %L, 2027)$s$,
    :'faz_a', :'padroes', :'calendario', :'vaca', :'vac_b', :'cons')));

SELECT pg_temp.confere('D-353 · o mesmo produto duas vezes na categoria e mês é recusado', '23505',
  pg_temp.tenta(format($s$SELECT central.publicar_documento(%L, 'calendario_sanitario', 1, '2027-01-10', %L, '1', %L,
    jsonb_build_object('itens', jsonb_build_array(
      jsonb_build_object('categoriaId', %L, 'mes', 1, 'produtoId', %L, 'dose', 1, 'unidadeDose', 'ml', 'obrigatorio', true),
      jsonb_build_object('categoriaId', %L, 'mes', 1, 'produtoId', %L, 'dose', 2, 'unidadeDose', 'ml', 'obrigatorio', true))),
    %L, 2027)$s$, :'faz_a', :'padroes', :'calendario', :'vaca', :'aftosa', :'vaca', :'aftosa', :'cons')));

SELECT pg_temp.confere('D-353 · D-722 · publicar o calendário v1 do ano', 'ok',
  pg_temp.tenta(format($s$SELECT central.publicar_documento(%L, 'calendario_sanitario', 1, '2027-01-10', %L, '1', %L, %L,
    %L, 2027, 1)$s$, :'faz_a', :'padroes', :'calendario', :'calendario', :'cons')));
SELECT pg_temp.confere('D-354 · o campo lê os itens publicados pela visão vigente, com dose, unidade e obrigatório',
  'publicado|1|2|2.0000 ml sim,1.5000 ml não',
  (SELECT d.estado || '|' || v.numero || '|' ||
     (SELECT count(*) FROM central.calendario_sanitario_item_vigente i WHERE i.fazenda_id = :'faz_a') || '|' ||
     (SELECT string_agg(i.dose || ' ' || i.unidade_dose || ' ' || CASE WHEN i.obrigatorio THEN 'sim' ELSE 'não' END, ','
        ORDER BY i.dose DESC)
      FROM central.calendario_sanitario_item_vigente i WHERE i.fazenda_id = :'faz_a')
   FROM central.documento d JOIN central.documento_versao v ON v.id = d.versao_publicada_id
   WHERE d.fazenda_id = :'faz_a' AND d.tipo = 'calendario_sanitario'));

SELECT pg_temp.confere('ENG-090 · publicar de novo a mesma versão do calendário devolve a versão e não duplica', 'ok|2',
  pg_temp.tenta(format($s$SELECT central.publicar_documento(%L, 'calendario_sanitario', 1, '2027-01-10', %L, '1', %L, %L,
    %L, 2027)$s$, :'faz_a', :'padroes', :'calendario', :'calendario', :'cons')) || '|' ||
  (SELECT count(*)::text FROM central.calendario_sanitario_item i WHERE i.fazenda_id = :'faz_a'));

SELECT pg_temp.confere('D-216 · a publicação do calendário entra na auditoria com a autora e a via api', :'cons' || '|api',
  (SELECT string_agg(DISTINCT a.autor_id || '|' || a.via, ',') FROM central.auditoria a
   WHERE a.tabela = 'calendario_sanitario_item' AND a.depois ->> 'fazenda_id' = :'faz_a'));

SELECT pg_temp.confere('D-327 · D-724 · o primeiro rascunho dos tratos cria o documento do ano', '1',
  central.salvar_rascunho_de_documento(:'faz_a', 'tratos', :'tratos', :'cons', 2027)::text);

SELECT pg_temp.confere('D-327 · insumo inativo é recusado', '23503',
  pg_temp.tenta(format($s$SELECT central.publicar_documento(%L, 'tratos', 1, '2027-01-10', '{}', '1', %L,
    jsonb_build_object('operacoes', jsonb_build_array(jsonb_build_object('id', %L, 'nome', 'Adubação', 'insumoId', %L,
      'doseKgHa', 150, 'mes', 12, 'pastos', jsonb_build_array(jsonb_build_object('pastoId', %L, 'areaHa', 10))))),
    %L, 2027)$s$, :'faz_a', :'tratos', :'op_1', :'ureia_in', :'pas_a1', :'cons')));

SELECT pg_temp.confere('D-099a · área acima da oficial, pasto inativo, de outra fazenda ou operação sem pasto são recusados',
  '23514|23514|23514|23514',
  (SELECT string_agg(pg_temp.tenta(format($s$SELECT central.publicar_documento(%L, 'tratos', 1, '2027-01-10', '{}', '1',
    %L, jsonb_build_object('operacoes', jsonb_build_array(jsonb_build_object('id', %L, 'nome', 'Calagem', 'insumoId', %L,
      'doseKgHa', 2000, 'mes', 9, 'pastos', %L::jsonb))), %L, 2027)$s$,
    :'faz_a', :'tratos', :'op_1', :'calcario', pastos, :'cons')), '|' ORDER BY ordem)
   FROM (VALUES
     (1, jsonb_build_array(jsonb_build_object('pastoId', :'pas_a1', 'areaHa', 40.01))),
     (2, jsonb_build_array(jsonb_build_object('pastoId', :'pas_ina', 'areaHa', 5))),
     (3, jsonb_build_array(jsonb_build_object('pastoId', :'pas_b', 'areaHa', 5))),
     (4, '[]'::jsonb)) AS casos (ordem, pastos)));

SELECT pg_temp.confere('D-327 · D-722 · publicar o plano de tratos v1 do ano', 'ok',
  pg_temp.tenta(format($s$SELECT central.publicar_documento(%L, 'tratos', 1, '2027-01-10', '{}', '1', %L, %L, %L, 2027,
    1)$s$, :'faz_a', :'tratos', :'tratos', :'cons')));
SELECT pg_temp.confere('D-327 · o campo lê uma linha por operação × pasto, com a área guardada na versão',
  'publicado|2|52.5000|Calagem das águas',
  (SELECT d.estado || '|' ||
     (SELECT count(*) FROM central.trato_operacao_vigente t WHERE t.fazenda_id = :'faz_a') || '|' ||
     (SELECT sum(t.area_ha) FROM central.trato_operacao_vigente t WHERE t.fazenda_id = :'faz_a') || '|' ||
     (SELECT DISTINCT t.nome FROM central.trato_operacao_vigente t WHERE t.fazenda_id = :'faz_a')
   FROM central.documento d WHERE d.fazenda_id = :'faz_a' AND d.tipo = 'tratos'));

SELECT pg_temp.confere('D-722 · a operação publicada ganha id novo e o id do aparelho fica só na entrada', 'false|true',
  (SELECT bool_or(o.id = :'op_1')::text FROM central.trato_operacao o WHERE o.fazenda_id = :'faz_a') || '|' ||
  (SELECT (v.entrada -> 'operacoes' -> 0 ->> 'id' = :'op_1')::text FROM central.documento d
   JOIN central.documento_versao v ON v.id = d.versao_publicada_id WHERE d.fazenda_id = :'faz_a' AND d.tipo = 'tratos'));

SELECT pg_temp.confere('D-724 · um rascunho novo dos tratos não muda o que o campo lê da v1', 'ok|1|2',
  pg_temp.tenta(format($s$SELECT central.salvar_rascunho_de_documento(%L, 'tratos', %L, %L, 2027)$s$, :'faz_a',
    format('{"operacoes":[{"id":"%s","nome":"Calagem das águas","insumoId":"%s","doseKgHa":1800,"mes":10,'
      '"pastos":[{"pastoId":"%s","areaHa":30}]}]}', :'op_1', :'calcario', :'pas_a1'), :'cons')) || '|' ||
  (SELECT string_agg(DISTINCT t.versao_numero::text, ',') || '|' || count(*)
   FROM central.trato_operacao_vigente t WHERE t.fazenda_id = :'faz_a'));

RESET ROLE;

\ir replica_local/fim.sql
