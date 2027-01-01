BEGIN;

\set diretor   'e0000000-0000-0000-0000-0000000000c1'
\set consultor 'e0000000-0000-0000-0000-0000000000c3'
\set sup_a     'e0000000-0000-0000-0000-0000000000a1'
\set cli_a     'e1000000-0000-0000-0000-0000000000a1'
\set faz_a     'e2000000-0000-0000-0000-0000000000a1'
\set v_manej   '5a000001-0000-4000-8000-000000000003'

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

CREATE TEMP TABLE padrao_editado (conteudo jsonb) ON COMMIT DROP;
GRANT SELECT ON padrao_editado TO service_role;
INSERT INTO padrao_editado VALUES ('{
  "parametros": {
    "ofertaDeForragemNasAguas": 0.06, "ofertaDeForragemNaSeca": 0.05, "consumoDoPesoVivo": 0.025,
    "faixasDeLotacao": {"limiteDoVerde": 1, "limiteDoAmarelo": 1.15}, "mesDeInicioDasAguas": 10,
    "materiaSecaDaSilagem": 0.33, "toneladasDeSilagemPorHectare": 42
  },
  "tamanhoMaximoDeLote": {"bezerros": 250, "garrotes": 120, "engorda": 80, "bezerras": 360, "novilhas_vacas": 180},
  "curvasDeGanho": [
    {"grupo": "RP", "curva": {"ganhoAnualPorCabeca": 6.5, "pesoDeSaidaEmQuilos": 530,
      "distribuicaoMensal": [0.16, 0.18, 0.15, 0.09, 0.06, 0.05, 0.02, 0.01, 0, 0.04, 0.09, 0.15]}},
    {"grupo": "NOVO", "curva": {"ganhoAnualPorCabeca": 4, "pesoDeSaidaEmQuilos": 400,
      "distribuicaoMensal": [0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.05, 0.05, 0.05, 0.05, 0.1, 0.1]}}
  ]
}');

CREATE TEMP TABLE foto_da_v1 (foto text) ON COMMIT DROP;
INSERT INTO foto_da_v1
SELECT md5(
  (SELECT to_jsonb(v) FROM central.padrao_versao v WHERE v.id = :'v_manej')::text
  || (SELECT jsonb_agg(to_jsonb(p)) FROM central.parametro_manejo p WHERE p.padrao_versao_id = :'v_manej')::text
  || (SELECT jsonb_agg(to_jsonb(t) ORDER BY t.ordem) FROM central.tamanho_maximo_lote t WHERE t.padrao_versao_id = :'v_manej')::text
  || (SELECT jsonb_agg(to_jsonb(c) ORDER BY c.ordem) FROM central.curva_ganho c WHERE c.padrao_versao_id = :'v_manej')::text);
GRANT SELECT ON foto_da_v1 TO service_role;

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES
  (:'diretor', 'diretor@auditoria.teste', now()),
  (:'consultor', 'consultor@auditoria.teste', now()),
  (:'sup_a', 'sup_a@auditoria.teste', now());

INSERT INTO central.usuario (id, nome, tipo, ativo) VALUES
  (:'diretor', 'Diretora Técnica', 'maxima', true),
  (:'consultor', 'Consultor da carteira', 'maxima', true),
  (:'sup_a', 'Suplementador da Fazenda Boa Vista', 'fazenda', true);
INSERT INTO central.equipe_maxima (id, usuario_id, papel) VALUES
  (gen_random_uuid(), :'consultor', 'consultor');

INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli_a', 'Agropecuária Boa Vista Ltda', '11222333000181', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso) VALUES
  (:'faz_a', :'cli_a', 'Fazenda Boa Vista', 'Cáceres', 'MT', 'America/Cuiaba');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem) VALUES
  ('ed000000-0000-0000-0000-0000000000a1', :'sup_a', :'faz_a', 'usuario_fazenda', 'usuario_fazenda'),
  ('ed000000-0000-0000-0000-0000000000c3', :'consultor', :'faz_a', 'consultor_responsavel', 'atribuicao_cliente');

SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'diretor');
SELECT pg_temp.confere('ENG-072 · sessão de usuário não chama as gravações dos padrões, só a Edge Function', '42501|42501|42501',
  pg_temp.tenta(format('SELECT central.salvar_rascunho_do_padrao(%L, %L, %L, 1)', 'parametros_manejo', '{}', :'diretor'))
  || '|' || pg_temp.tenta(format('SELECT central.publicar_padrao_de_manejo(2, %L, %L, %L)', '{}', '2027-01-10', :'diretor'))
  || '|' || pg_temp.tenta(format('SELECT central.registrar_ajuste_do_padrao_da_fazenda(%L, %L, %L, %L)',
    :'faz_a', '{"consumo_pv": 0.03}', 'Seca longa', :'diretor')));
SELECT pg_temp.confere('ENG-177 · sessão de usuário não grava na auditoria', '42501',
  pg_temp.tenta(format($s$INSERT INTO central.auditoria (tabela, registro_id, operacao, depois, autor_id, via)
    VALUES ('lote', %L, 'insert', '{}', %L, 'app')$s$, :'faz_a', :'diretor')));

RESET ROLE;
SET LOCAL ROLE service_role;

SELECT pg_temp.confere('D-047 · editar grava o rascunho do padrão de manejo, baseado na versão vigente', 'ok',
  pg_temp.tenta(format('SELECT central.salvar_rascunho_do_padrao(%L, %L, %L, 1)',
    'parametros_manejo', (SELECT conteudo FROM padrao_editado), :'diretor')));
SELECT pg_temp.confere('D-216 · editar o rascunho gera a linha de auditoria com autor e via api', 'padrao_rascunho:insert:api:true:1',
  (SELECT string_agg(tabela || ':' || operacao || ':' || via || ':' || (autor_id = :'diretor') || ':' || (depois ->> 'baseado_na'), ',')
   FROM central.auditoria WHERE tabela LIKE 'padrao%' AND depois ->> 'tipo' = 'parametros_manejo'));
SELECT pg_temp.confere('ENG-090 · salvar o mesmo rascunho de novo não gera outra auditoria', 'ok|1',
  pg_temp.tenta(format('SELECT central.salvar_rascunho_do_padrao(%L, %L, %L, 1)',
    'parametros_manejo', (SELECT conteudo FROM padrao_editado), :'diretor'))
  || '|' || (SELECT count(*) FROM central.auditoria WHERE tabela LIKE 'padrao%' AND depois ->> 'tipo' = 'parametros_manejo'));

SELECT pg_temp.confere('D-047 · publicar fora da ordem é recusado', '40001',
  pg_temp.tenta(format('SELECT central.publicar_padrao_de_manejo(4, %L, %L, %L)',
    (SELECT conteudo FROM padrao_editado), '2027-01-10', :'diretor')));
SELECT pg_temp.confere('D-047 · publicar cria a versão 2 do padrão de manejo', 'ok',
  pg_temp.tenta(format('SELECT central.publicar_padrao_de_manejo(2, %L, %L, %L)',
    (SELECT conteudo FROM padrao_editado), '2027-01-10', :'diretor')));
SELECT pg_temp.confere('D-047 · a versão 2 fica publicada, com quem publicou e a vigência',
  '1:publicada:2026-12-01:false,2:publicada:2027-01-10:true',
  (SELECT string_agg(numero || ':' || estado || ':' || vigente_desde || ':' || (publicado_por IS NOT DISTINCT FROM :'diretor'), ','
   ORDER BY numero) FROM central.padrao_versao WHERE tipo = 'parametros_manejo'));
SELECT pg_temp.confere('D-916 · D-912 · parâmetros da versão 2 vêm do rascunho', '0.0600|0.0500|0.0250|1.00|1.15|10|0.3300|42.00',
  (SELECT concat_ws('|', p.oferta_forragem_aguas, p.oferta_forragem_seca, p.consumo_pv, p.relacao_limite_na_meta,
     p.relacao_limite_atencao, p.mes_inicio_aguas, p.silagem_materia_seca, p.silagem_produtividade_t_ha)
   FROM central.parametro_manejo p JOIN central.padrao_versao v ON v.id = p.padrao_versao_id
   WHERE v.tipo = 'parametros_manejo' AND v.numero = 2));
SELECT pg_temp.confere('D-918 · tamanho máximo da versão 2 mantém nome, sexo e pesos da classe',
  'bezerros:Bezerros:macho:250,garrotes:Garrotes:macho:120,engorda:Engorda:macho:80,bezerras:Bezerras:femea:360,'
  'novilhas_vacas:Novilhas e vacas:femea:180',
  (SELECT string_agg(t.classe || ':' || t.nome || ':' || t.sexo || ':' || t.maximo_cabecas, ',' ORDER BY t.ordem)
   FROM central.tamanho_maximo_lote t JOIN central.padrao_versao v ON v.id = t.padrao_versao_id
   WHERE v.tipo = 'parametros_manejo' AND v.numero = 2));
SELECT pg_temp.confere('D-915 · curvas da versão 2 mantêm o nome do grupo e aceitam grupo novo',
  'RP:Repasse:6.50:530.00:0.1600:1,NOVO:NOVO:4.00:400.00:0.1000:2',
  (SELECT string_agg(c.grupo || ':' || c.nome || ':' || c.ganho_arrobas_ano || ':' || c.peso_saida_kg || ':' || c.fracao_jan
     || ':' || c.ordem, ',' ORDER BY c.ordem)
   FROM central.curva_ganho c JOIN central.padrao_versao v ON v.id = c.padrao_versao_id
   WHERE v.tipo = 'parametros_manejo' AND v.numero = 2));
SELECT pg_temp.confere('D-047 · a versão 1 fica igual depois da publicação', 'true',
  (SELECT (md5(
     (SELECT to_jsonb(v) FROM central.padrao_versao v WHERE v.id = :'v_manej')::text
     || (SELECT jsonb_agg(to_jsonb(p)) FROM central.parametro_manejo p WHERE p.padrao_versao_id = :'v_manej')::text
     || (SELECT jsonb_agg(to_jsonb(t) ORDER BY t.ordem) FROM central.tamanho_maximo_lote t WHERE t.padrao_versao_id = :'v_manej')::text
     || (SELECT jsonb_agg(to_jsonb(c) ORDER BY c.ordem) FROM central.curva_ganho c WHERE c.padrao_versao_id = :'v_manej')::text
   ) = (SELECT foto FROM foto_da_v1))::text));
SELECT pg_temp.confere('D-047 · publicar esvazia o rascunho', 'null|null',
  (SELECT coalesce(conteudo::text, 'null') || '|' || coalesce(baseado_na::text, 'null') FROM central.padrao_rascunho
   WHERE tipo = 'parametros_manejo'));
SELECT pg_temp.confere('D-216 · publicar audita a versão nova, com o conteúdo, e o rascunho esvaziado',
  'padrao_rascunho:insert:1,padrao_rascunho:update:1,padrao_versao:insert:1|2:42',
  (SELECT string_agg(tabela || ':' || operacao || ':' || count, ',' ORDER BY tabela, operacao)
   FROM (SELECT tabela, operacao, count(*) FROM central.auditoria
     WHERE tabela LIKE 'padrao%' AND depois ->> 'tipo' = 'parametros_manejo' GROUP BY tabela, operacao) t)
  || '|' || (SELECT (depois ->> 'numero') || ':' || (depois -> 'conteudo' -> 'parametros' ->> 'toneladasDeSilagemPorHectare')
             FROM central.auditoria WHERE tabela = 'padrao_versao'
              AND depois ->> 'tipo' = 'parametros_manejo'));
SELECT pg_temp.confere('ENG-090 · repetir a publicação da versão 2 não cria outra versão nem outra auditoria', 'true|2|3',
  ((SELECT central.publicar_padrao_de_manejo(2, (SELECT conteudo FROM padrao_editado), '2027-01-10', :'diretor'))
     = (SELECT id FROM central.padrao_versao WHERE tipo = 'parametros_manejo' AND numero = 2))::text
  || '|' || (SELECT count(*) FROM central.padrao_versao WHERE tipo = 'parametros_manejo')
  || '|' || (SELECT count(*) FROM central.auditoria WHERE tabela LIKE 'padrao%' AND depois ->> 'tipo' = 'parametros_manejo'));

SELECT pg_temp.confere('D-048 · ajuste da fazenda sem valor é recusado', '23514',
  pg_temp.tenta(format('SELECT central.registrar_ajuste_do_padrao_da_fazenda(%L, %L, %L, %L)',
    :'faz_a', '{}', 'Seca longa', :'consultor')));
SELECT pg_temp.confere('D-048 · ajuste da fazenda grava uma linha por campo, com justificativa e autor', 'ok',
  pg_temp.tenta(format('SELECT central.registrar_ajuste_do_padrao_da_fazenda(%L, %L, %L, %L)',
    :'faz_a', '{"consumo_pv": 0.03, "oferta_forragem_seca": 0.06}', 'Seca longa no Pantanal', :'consultor')));
SELECT pg_temp.confere('D-048 · o ajuste aponta para a versão vigente do padrão de manejo',
  'consumo_pv:0.0300:2:true,oferta_forragem_seca:0.0600:2:true',
  (SELECT string_agg(a.chave || ':' || a.valor || ':' || v.numero || ':' || a.ativo, ',' ORDER BY a.chave)
   FROM central.padrao_ajuste_fazenda a JOIN central.padrao_versao v ON v.id = a.padrao_versao_id
   WHERE a.fazenda_id = :'faz_a'));
SELECT pg_temp.confere('D-048 · ajuste com valor diferente do publicado afeta o benchmark', 'true|2',
  (SELECT bool_and(afeta_benchmark)::text FROM central.padrao_ajuste_fazenda
   WHERE fazenda_id = :'faz_a' AND ativo)
  || '|' || (SELECT count(*) FROM central.padrao_ajuste_fazenda WHERE fazenda_id = :'faz_a' AND ativo));
SELECT pg_temp.confere('ENG-090 · repetir o mesmo ajuste devolve o mesmo registro e não grava de novo', 'true|2|5',
  ((SELECT central.registrar_ajuste_do_padrao_da_fazenda(:'faz_a', '{"oferta_forragem_seca": 0.060, "consumo_pv": 0.03}',
      'Seca longa no Pantanal', :'consultor'))
     = (SELECT max(criado_em) FROM central.padrao_ajuste_fazenda WHERE fazenda_id = :'faz_a'))::text
  || '|' || (SELECT count(*) FROM central.padrao_ajuste_fazenda WHERE fazenda_id = :'faz_a')
  || '|' || (SELECT count(*) FROM central.auditoria WHERE tabela = 'padrao_ajuste_fazenda'
     OR (tabela LIKE 'padrao%' AND depois ->> 'tipo' = 'parametros_manejo')));
SELECT pg_temp.confere('D-216 · novo ajuste inativa o anterior e guarda o histórico', 'ok',
  pg_temp.tenta(format('SELECT central.registrar_ajuste_do_padrao_da_fazenda(%L, %L, %L, %L)',
    :'faz_a', '{"consumo_pv": 0.028}', 'Rebanho mais leve depois da desmama', :'consultor')));
SELECT pg_temp.confere('D-216 · histórico do ajuste: os antigos inativos e só o novo ativo',
  'consumo_pv:0.0280:true:Rebanho mais leve depois da desmama,consumo_pv:0.0300:false:Seca longa no Pantanal,'
  'oferta_forragem_seca:0.0600:false:Seca longa no Pantanal',
  (SELECT string_agg(chave || ':' || valor || ':' || ativo || ':' || justificativa, ',' ORDER BY chave, ativo DESC)
   FROM central.padrao_ajuste_fazenda WHERE fazenda_id = :'faz_a'));
SELECT pg_temp.confere('D-216 · cada inativação e cada ajuste novo tem a sua auditoria, com antes e depois',
  'insert:3:3,update:2:2',
  (SELECT string_agg(operacao || ':' || total || ':' || coerentes, ',' ORDER BY operacao) FROM (
     SELECT operacao, count(*) AS total,
       count(*) FILTER (WHERE autor_id = :'consultor' AND via = 'api' AND (operacao = 'insert'
         OR ((antes ->> 'ativo')::boolean AND NOT (depois ->> 'ativo')::boolean AND antes ->> 'id' = depois ->> 'id'))) AS coerentes
     FROM central.auditoria WHERE tabela = 'padrao_ajuste_fazenda'
     GROUP BY operacao) t));

SELECT pg_temp.confere('D-048 · ajuste igual ao publicado é gravado com o valor do padrão', 'ok',
  pg_temp.tenta(format('SELECT central.registrar_ajuste_do_padrao_da_fazenda(%L, %L, %L, %L)', :'faz_a',
    (SELECT jsonb_build_object('oferta_forragem_aguas', oferta_forragem_aguas,
       'oferta_forragem_seca', oferta_forragem_seca, 'consumo_pv', consumo_pv,
       'mes_inicio_aguas', mes_inicio_aguas)::text
     FROM central.parametro_manejo pm JOIN central.padrao_versao v ON v.id = pm.padrao_versao_id
     WHERE v.tipo = 'parametros_manejo' AND v.estado = 'publicada' ORDER BY v.numero DESC LIMIT 1),
    'Igual ao padrão publicado', :'consultor')));
SELECT pg_temp.confere('D-048 · ajuste igual ao publicado fica sem efeito no benchmark', 'false|4',
  (SELECT bool_or(afeta_benchmark)::text FROM central.padrao_ajuste_fazenda WHERE fazenda_id = :'faz_a' AND ativo)
  || '|' || (SELECT count(*) FROM central.padrao_ajuste_fazenda WHERE fazenda_id = :'faz_a' AND ativo));
SELECT pg_temp.confere('ENG-177 · nem a Edge Function altera ou apaga a auditoria', '42501|42501',
  pg_temp.tenta('UPDATE central.auditoria SET via = ''sistema''')
  || '|' || pg_temp.tenta('DELETE FROM central.auditoria'));

RESET ROLE;
SELECT pg_temp.confere('ENG-177 · a auditoria recusa UPDATE, DELETE e TRUNCATE até para o dono das tabelas', '23001|23001|23001',
  pg_temp.tenta('UPDATE central.auditoria SET via = ''sistema''')
  || '|' || pg_temp.tenta('DELETE FROM central.auditoria')
  || '|' || pg_temp.tenta('TRUNCATE central.auditoria'));
SELECT pg_temp.confere('D-826 · o rascunho do padrão não é apagado', '23001',
  pg_temp.tenta('DELETE FROM central.padrao_rascunho'));

SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'consultor');
SELECT pg_temp.confere('D-216 · a equipe Máxima lê a auditoria e o rascunho do padrão', 'true|1',
  ((SELECT count(*) FROM central.auditoria) > 0)::text || '|' || (SELECT count(*) FROM central.padrao_rascunho));
SELECT pg_temp.como(:'sup_a');
SELECT pg_temp.confere('ENG-071 · usuário da fazenda não lê a auditoria nem o rascunho do padrão', '0|0',
  (SELECT count(*) FROM central.auditoria) || '|' || (SELECT count(*) FROM central.padrao_rascunho));
SELECT pg_temp.confere('ENG-072 · usuário não escreve direto no rascunho do padrão', '42501',
  pg_temp.tenta(format($s$INSERT INTO central.padrao_rascunho (id, tipo, editado_por)
    VALUES (gen_random_uuid(), 'forrageiras', %L)$s$, :'sup_a')));

\ir replica_local/fim.sql
