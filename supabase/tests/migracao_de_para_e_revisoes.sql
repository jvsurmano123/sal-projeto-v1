BEGIN;

\set cons_a  'e0000000-0000-0000-0000-0000000000a1'
\set sup_a   'e0000000-0000-0000-0000-0000000000a2'
\set diret   'e0000000-0000-0000-0000-0000000000d1'
\set deslig  'e0000000-0000-0000-0000-0000000000c1'
\set cli_a   'e1000000-0000-0000-0000-0000000000a1'
\set cli_b   'e1000000-0000-0000-0000-0000000000b1'
\set faz_a   'e2000000-0000-0000-0000-0000000000a1'
\set faz_b   'e2000000-0000-0000-0000-0000000000b1'
\set exe_1   'e3000000-0000-0000-0000-000000000001'
\set exe_2   'e3000000-0000-0000-0000-000000000002'
\set lot_a   'e4000000-0000-0000-0000-0000000000a1'
\set lot_b   'e4000000-0000-0000-0000-0000000000b1'
\set pas_a   'e5000000-0000-0000-0000-0000000000a1'
\set pas_b   'e5000000-0000-0000-0000-0000000000b1'
\set novo_1  'e6000000-0000-0000-0000-000000000001'
\set novo_2  'e6000000-0000-0000-0000-000000000002'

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

CREATE FUNCTION pg_temp.categoria_de(p_texto text) RETURNS text LANGUAGE sql AS $$
  SELECT coalesce(
    (SELECT d.categoria_codigo FROM migracao.de_para_categoria d
     WHERE d.texto_normalizado = migracao.normalizar_texto(p_texto)),
    'sem de-para');
$$;

CREATE FUNCTION pg_temp.forrageira_de(p_campo text, p_texto text) RETURNS text LANGUAGE sql AS $$
  SELECT coalesce(
    (SELECT coalesce(d.forrageira_codigo, 'revisar') FROM migracao.de_para_forrageira d
     WHERE d.campo_origem = p_campo AND d.texto_normalizado = migracao.normalizar_texto(p_texto)),
    'sem de-para');
$$;

CREATE FUNCTION pg_temp.revisa_lote(
  p_id text, p_fazenda text, p_lote text, p_linha int, p_categoria text, p_sexo text, p_era text, p_cabecas int, p_revisor text
) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.tenta(format(
    $s$INSERT INTO migracao.revisao_categoria_lote
      (id, fazenda_id, lote_origem_id, linha, categoria_codigo, sexo, era, raca, cabecas, revisor_id)
      VALUES (%L, %L, %L, %s, %L, %L, %L, 'Nelore', %s, %L)$s$,
    p_id, p_fazenda, p_lote, p_linha, p_categoria, p_sexo, p_era, p_cabecas, p_revisor));
$$;

CREATE FUNCTION pg_temp.revisa_pasto(p_id text, p_fazenda text, p_pasto text, p_forrageira text, p_revisor text)
RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.tenta(format(
    $s$INSERT INTO migracao.revisao_forrageira_pasto (id, fazenda_id, pasto_origem_id, forrageira_codigo, revisor_id)
      VALUES (%L, %L, %L, %L, %L)$s$, p_id, p_fazenda, p_pasto, p_forrageira, p_revisor));
$$;

SELECT pg_temp.confere('D-830 · o schema migracao tem as nove tabelas (P-02 guarda o suplemento atual do lote, #321 a revisão de consultor, a conclusão da revisão), todas com RLS ligado',
  'de_para:true,de_para_categoria:true,de_para_forrageira:true,execucao:true,revisao_categoria_lote:true,revisao_concluida:true,revisao_consultor:true,revisao_forrageira_pasto:true,suplemento_atual_lote:true',
  (SELECT string_agg(c.relname || ':' || c.relrowsecurity, ',' ORDER BY c.relname)
   FROM pg_class c WHERE c.relnamespace = 'migracao'::regnamespace AND c.relkind = 'r'));

SELECT pg_temp.confere('D-701 · nenhuma chave estrangeira do migracao nem do central aponta para o schema public', '0',
  (SELECT count(*)::text FROM pg_constraint k
   WHERE k.contype = 'f'
     AND k.connamespace IN ('migracao'::regnamespace, 'central'::regnamespace)
     AND k.confrelid IN (SELECT c.oid FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace)));

SELECT pg_temp.confere('D-830 · de-para de categoria: "Garrote" vira garrote e "vaca c/ bez" vira vaca_com_cria',
  'garrote|vaca_com_cria|vaca_com_cria',
  pg_temp.categoria_de('Garrote') || '|' || pg_temp.categoria_de('vaca c/ bez') || '|' || pg_temp.categoria_de('  VACA   C/ BEZ '));

SELECT pg_temp.confere('D-830 · de-para de categoria compara sem acento, caixa nem sublinhado',
  'boi_magro|boi_magro|primipara|rufiao',
  pg_temp.categoria_de('boi_magro') || '|' || pg_temp.categoria_de('Boi Magro') || '|'
  || pg_temp.categoria_de('PRIMIPARA') || '|' || pg_temp.categoria_de('rufião'));

SELECT pg_temp.confere('D-830 · todas as opções de categoria do app atual (valor e rótulo) têm de-para',
  '0',
  (SELECT count(*)::text FROM unnest(ARRAY[
     'vaca', 'Vaca', 'novilha', 'Novilha', 'garrote', 'Garrote', 'touro', 'Touro', 'bezerro', 'Bezerro(a)',
     'boi_magro', 'Boi Magro', 'boi', 'Boi'
   ]) AS t(texto) WHERE pg_temp.categoria_de(t.texto) = 'sem de-para'));

SELECT pg_temp.confere('D-830 · texto ambíguo do app atual (vaca, bezerro, boi) cai em a_revisar para o consultor decidir',
  'a_revisar|a_revisar|a_revisar|a_revisar',
  pg_temp.categoria_de('vaca') || '|' || pg_temp.categoria_de('bezerro') || '|'
  || pg_temp.categoria_de('Bezerro(a)') || '|' || pg_temp.categoria_de('boi'));

SELECT pg_temp.confere('D-906 · todo código do de-para de categoria existe na versão 1 publicada do padrão', '0',
  (SELECT count(*)::text FROM migracao.de_para_categoria d
   WHERE NOT EXISTS (
     SELECT 1 FROM central.categoria_animal c
     JOIN central.padrao_versao v ON v.id = c.padrao_versao_id
     WHERE c.codigo = d.categoria_codigo AND v.tipo = 'categorias' AND v.numero = 1 AND v.estado = 'publicada')));

SELECT pg_temp.confere('D-830 · de-para de capim: Marandu vira braquiarão, decumbens vira decumbens, Mombaça vira mombaça',
  'braquiarao|decumbens|mombaca|braquiarao',
  pg_temp.forrageira_de('grass_type', 'brachiaria_brizantha') || '|' || pg_temp.forrageira_de('grass_type', 'brachiaria_decumbens')
  || '|' || pg_temp.forrageira_de('grass_type', 'panicum_maximum') || '|' || pg_temp.forrageira_de('grass_species', 'Brachiaria brizantha'));

SELECT pg_temp.confere('D-830 · capim sem par no catálogo (Panicum maximum sem cultivar, Tifton, Outra) fica para revisão do consultor',
  'revisar|revisar|revisar|sem de-para',
  pg_temp.forrageira_de('grass_species', 'Panicum maximum') || '|' || pg_temp.forrageira_de('grass_type', 'cynodon_dactylon')
  || '|' || pg_temp.forrageira_de('grass_species', 'Outra') || '|' || pg_temp.forrageira_de('grass_species', 'Capim inventado'));

SELECT pg_temp.confere('D-830 · todas as opções de capim do app atual (grass_type e grass_species) têm de-para', '0',
  (SELECT count(*)::text FROM (
     SELECT 'grass_type' AS campo, t FROM unnest(ARRAY[
       'brachiaria_brizantha', 'brachiaria_decumbens', 'panicum_maximum', 'panicum_maximum_tanzania', 'andropogon_gayanus',
       'brachiaria_humidicola', 'brachiaria_ruziziensis', 'cynodon_dactylon', 'cynodon_nlemfuensis', 'paspalum_notatum',
       'axonopus_compressus', 'stenotaphrum_secundatum', 'misto_brachiaria_panicum', 'misto_nativas']) AS t
     UNION ALL
     SELECT 'grass_species', t FROM unnest(ARRAY[
       'Brachiaria brizantha', 'Brachiaria decumbens', 'Brachiaria humidicola', 'Panicum maximum', 'Andropogon gayanus',
       'Cynodon spp.', 'Outra']) AS t
   ) o WHERE pg_temp.forrageira_de(o.campo, o.t) = 'sem de-para'));

SELECT pg_temp.confere('D-916 · todo código do de-para de capim existe na versão 1 publicada do padrão de forrageiras', '0',
  (SELECT count(*)::text FROM migracao.de_para_forrageira d
   WHERE d.forrageira_codigo IS NOT NULL AND NOT EXISTS (
     SELECT 1 FROM central.forrageira f
     JOIN central.padrao_versao v ON v.id = f.padrao_versao_id
     WHERE f.codigo = d.forrageira_codigo AND v.tipo = 'forrageiras' AND v.numero = 1 AND v.estado = 'publicada')));

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES
  (:'cons_a', 'cons_a@migracao.teste', now()),
  (:'sup_a', 'sup_a@migracao.teste', now()),
  (:'diret', 'diret@migracao.teste', now()),
  (:'deslig', 'deslig@migracao.teste', now());

INSERT INTO central.usuario (id, nome, tipo, ativo) VALUES
  (:'cons_a', 'Consultora da Fazenda Boa Vista', 'maxima', true),
  (:'sup_a', 'Suplementador da Fazenda Boa Vista', 'fazenda', true),
  (:'diret', 'Diretora Técnica', 'maxima', true),
  (:'deslig', 'Consultor desligado', 'maxima', false);

INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli_a', 'Agropecuária Boa Vista Ltda', '11222333000181', 'juridica'),
  (:'cli_b', 'João da Silva', '12345678909', 'fisica');

INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso) VALUES
  (:'faz_a', :'cli_a', 'Fazenda Boa Vista', 'Cáceres', 'MT', 'America/Cuiaba'),
  (:'faz_b', :'cli_b', 'Fazenda Santa Rita', 'Rio Verde', 'GO', 'America/Sao_Paulo');

INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem) VALUES
  ('e7000000-0000-0000-0000-000000000001', :'cons_a', :'faz_a', 'consultor_responsavel', 'atribuicao_cliente'),
  ('e7000000-0000-0000-0000-000000000002', :'sup_a', :'faz_a', 'usuario_fazenda', 'usuario_fazenda'),
  ('e7000000-0000-0000-0000-000000000003', :'diret', :'faz_a', 'diretoria_tecnica', 'equipe_maxima'),
  ('e7000000-0000-0000-0000-000000000004', :'diret', :'faz_b', 'diretoria_tecnica', 'equipe_maxima'),
  ('e7000000-0000-0000-0000-000000000005', :'deslig', :'faz_b', 'consultor_responsavel', 'atribuicao_cliente');

SET LOCAL ROLE service_role;

SELECT pg_temp.confere('D-839 · a execução nasce rodando, com quem rodou e a versão do script', 'ok',
  pg_temp.tenta(format(
    $s$INSERT INTO migracao.execucao (id, ambiente, executada_por, versao_script) VALUES (%L, 'homologacao', 'pipeline de ensaio', '0.1.0')$s$,
    :'exe_1')));

SELECT pg_temp.confere('D-839 · só uma execução rodando por vez', '23505',
  pg_temp.tenta(format(
    $s$INSERT INTO migracao.execucao (id, ambiente, executada_por, versao_script) VALUES (%L, 'homologacao', 'outra pessoa', '0.1.0')$s$,
    :'exe_2')));

SELECT pg_temp.confere('D-839 · execução não termina sem a hora do fim e falha não termina sem o erro', '23514|23514',
  pg_temp.tenta(format($s$UPDATE migracao.execucao SET situacao = 'concluida' WHERE id = %L$s$, :'exe_1')) || '|' ||
  pg_temp.tenta(format($s$UPDATE migracao.execucao SET situacao = 'falhou', terminada_em = now() WHERE id = %L$s$, :'exe_1')));

SELECT pg_temp.confere('D-839 · de-para de id liga o id antigo ao novo, registrando a execução', 'ok|ok',
  pg_temp.tenta(format(
    $s$INSERT INTO migracao.de_para (id, tabela_origem, id_origem, tabela_destino, id_destino, execucao_id)
      VALUES (gen_random_uuid(), 'pastures', %L, 'pasto', %L, %L)$s$, :'pas_a', :'novo_1', :'exe_1')) || '|' ||
  pg_temp.tenta(format(
    $s$INSERT INTO migracao.de_para (id, tabela_origem, id_origem, tabela_destino, id_destino, execucao_id)
      VALUES (gen_random_uuid(), 'pastures', %L, 'cocho', %L, %L)$s$, :'pas_a', :'novo_2', :'exe_1')));

SELECT pg_temp.confere('D-839 · rodar de novo não duplica o de-para (C10) e um id novo não vem de dois antigos', 'ok|23505',
  pg_temp.tenta(format(
    $s$INSERT INTO migracao.de_para (id, tabela_origem, id_origem, tabela_destino, id_destino, execucao_id)
      VALUES (gen_random_uuid(), 'pastures', %L, 'pasto', %L, %L) ON CONFLICT DO NOTHING$s$, :'pas_a', :'novo_1', :'exe_1')) || '|' ||
  pg_temp.tenta(format(
    $s$INSERT INTO migracao.de_para (id, tabela_origem, id_origem, tabela_destino, id_destino, execucao_id)
      VALUES (gen_random_uuid(), 'pastures', %L, 'pasto', %L, %L)$s$, :'pas_b', :'novo_1', :'exe_1')));

SELECT pg_temp.confere('D-839 · depois de regravar, o pasto antigo continua com um só de-para para pasto', '1',
  (SELECT count(*)::text FROM migracao.de_para WHERE tabela_origem = 'pastures' AND id_origem = :'pas_a' AND tabela_destino = 'pasto'));

SELECT pg_temp.confere('D-839 · a execução termina com as contagens', 'ok',
  pg_temp.tenta(format(
    $s$UPDATE migracao.execucao SET situacao = 'concluida', terminada_em = now(), contagens = '{"pasto": 1}' WHERE id = %L$s$,
    :'exe_1')));
SELECT pg_temp.confere('D-839 · a execução concluída guarda início, fim e contagens', 'concluida|true|{"pasto": 1}',
  (SELECT situacao || '|' || (terminada_em >= iniciada_em) || '|' || contagens::text FROM migracao.execucao WHERE id = :'exe_1'));

SELECT pg_temp.confere('D-839 · com a anterior concluída, a próxima execução pode começar', 'ok',
  pg_temp.tenta(format(
    $s$INSERT INTO migracao.execucao (id, ambiente, executada_por, versao_script) VALUES (%L, 'local', 'agente de ensaio', '0.1.0')$s$,
    :'exe_2')));

SELECT pg_temp.confere('D-830 · lote misturado é dividido em linhas na revisão', 'ok|ok|ok',
  pg_temp.revisa_lote('e8000000-0000-0000-0000-000000000001', :'faz_a', :'lot_a', 1, 'vaca_com_cria', 'femea', '2021-10-01', 120, :'cons_a')
  || '|' ||
  pg_temp.revisa_lote('e8000000-0000-0000-0000-000000000002', :'faz_a', :'lot_a', 2, 'bezerro_mamando', 'macho', '2026-08-01', 58, :'cons_a')
  || '|' ||
  pg_temp.revisa_lote('e8000000-0000-0000-0000-000000000003', :'faz_b', :'lot_b', 1, 'garrote', 'macho', '2025-05-01', 210, :'diret'));

SELECT pg_temp.confere('D-830 · revisão não aceita a_revisar, era fora do dia 1, cabeças zero nem linha repetida',
  '23514|23514|23514|23505',
  pg_temp.revisa_lote('e8000000-0000-0000-0000-000000000004', :'faz_a', :'lot_a', 3, 'a_revisar', 'macho', '2025-05-01', 10, :'cons_a')
  || '|' ||
  pg_temp.revisa_lote('e8000000-0000-0000-0000-000000000005', :'faz_a', :'lot_a', 3, 'garrote', 'macho', '2025-05-15', 10, :'cons_a')
  || '|' ||
  pg_temp.revisa_lote('e8000000-0000-0000-0000-000000000006', :'faz_a', :'lot_a', 3, 'garrote', 'macho', '2025-05-01', 0, :'cons_a')
  || '|' ||
  pg_temp.revisa_lote('e8000000-0000-0000-0000-000000000007', :'faz_a', :'lot_a', 1, 'garrote', 'macho', '2025-05-01', 10, :'cons_a'));

SELECT pg_temp.confere('D-830 · revisão de capim: uma por pasto antigo, reaplicada a cada ensaio', 'ok|ok|23505|ok',
  pg_temp.revisa_pasto('e9000000-0000-0000-0000-000000000001', :'faz_a', :'pas_a', 'mombaca', :'cons_a') || '|' ||
  pg_temp.revisa_pasto('e9000000-0000-0000-0000-000000000002', :'faz_b', :'pas_b', 'decumbens', :'diret') || '|' ||
  pg_temp.revisa_pasto('e9000000-0000-0000-0000-000000000003', :'faz_a', :'pas_a', 'coloniao', :'cons_a') || '|' ||
  pg_temp.tenta(format(
    $s$UPDATE migracao.revisao_forrageira_pasto SET forrageira_codigo = 'coloniao', revisado_em = now() WHERE pasto_origem_id = %L$s$,
    :'pas_a')));

SELECT pg_temp.confere('D-826 · o serviço não tem permissão de apagar revisão, execução nem de-para', '42501|42501|42501|42501',
  pg_temp.tenta('DELETE FROM migracao.revisao_categoria_lote') || '|' ||
  pg_temp.tenta('DELETE FROM migracao.revisao_forrageira_pasto') || '|' ||
  pg_temp.tenta('DELETE FROM migracao.execucao') || '|' ||
  pg_temp.tenta('DELETE FROM migracao.de_para'));

RESET ROLE;
SET LOCAL ROLE authenticated;

SELECT pg_temp.como(:'cons_a');
SELECT pg_temp.confere('ADR 0009 · consultora lê as revisões das fazendas da carteira e não as das outras', '2:0|1:0',
  (SELECT count(*) FILTER (WHERE fazenda_id = :'faz_a') || ':' || count(*) FILTER (WHERE fazenda_id = :'faz_b')
   FROM migracao.revisao_categoria_lote) || '|' ||
  (SELECT count(*) FILTER (WHERE fazenda_id = :'faz_a') || ':' || count(*) FILTER (WHERE fazenda_id = :'faz_b')
   FROM migracao.revisao_forrageira_pasto));

SELECT pg_temp.confere('D-825 · consultora não grava nem altera revisão direto (só pelo serviço)', '42501|42501|42501',
  pg_temp.revisa_lote('e8000000-0000-0000-0000-000000000010', :'faz_a', :'lot_a', 9, 'garrote', 'macho', '2025-05-01', 10, :'cons_a')
  || '|' ||
  pg_temp.revisa_pasto('e9000000-0000-0000-0000-000000000010', :'faz_a', :'pas_b', 'mombaca', :'cons_a') || '|' ||
  pg_temp.tenta($s$UPDATE migracao.revisao_categoria_lote SET cabecas = 1$s$));

SELECT pg_temp.confere('D-825 · de-para e execuções são só do serviço: a equipe Máxima não lê', '42501|42501|42501|42501',
  pg_temp.tenta('SELECT 1 FROM migracao.de_para') || '|' ||
  pg_temp.tenta('SELECT 1 FROM migracao.de_para_categoria') || '|' ||
  pg_temp.tenta('SELECT 1 FROM migracao.de_para_forrageira') || '|' ||
  pg_temp.tenta('SELECT 1 FROM migracao.execucao'));

SELECT pg_temp.como(:'diret');
SELECT pg_temp.confere('ADR 0009 · diretoria técnica lê as revisões de todas as fazendas a que tem vínculo', '2:1|1:1',
  (SELECT count(*) FILTER (WHERE fazenda_id = :'faz_a') || ':' || count(*) FILTER (WHERE fazenda_id = :'faz_b')
   FROM migracao.revisao_categoria_lote) || '|' ||
  (SELECT count(*) FILTER (WHERE fazenda_id = :'faz_a') || ':' || count(*) FILTER (WHERE fazenda_id = :'faz_b')
   FROM migracao.revisao_forrageira_pasto));

SELECT pg_temp.como(:'sup_a');
SELECT pg_temp.confere('D-830 · usuário da fazenda não lê a revisão da importação, nem da própria fazenda', '0|0',
  (SELECT count(*)::text FROM migracao.revisao_categoria_lote) || '|' ||
  (SELECT count(*)::text FROM migracao.revisao_forrageira_pasto));

SELECT pg_temp.como(:'deslig');
SELECT pg_temp.confere('D-715 · consultor desligado não lê revisão, mesmo com vínculo antigo', '0|0',
  (SELECT count(*)::text FROM migracao.revisao_categoria_lote) || '|' ||
  (SELECT count(*)::text FROM migracao.revisao_forrageira_pasto));

RESET ROLE;
SET LOCAL ROLE anon;
SELECT pg_temp.confere('D-825 · anônimo não enxerga o schema migracao', '42501|42501',
  pg_temp.tenta('SELECT 1 FROM migracao.revisao_categoria_lote') || '|' || pg_temp.tenta('SELECT 1 FROM migracao.execucao'));

RESET ROLE;
\ir ../seed/app_atual.sql

SELECT pg_temp.confere('D-830 · nos lotes do app atual (seed #313), o de-para resolve 8, manda 2 para a_revisar e 1 fica sem categoria',
  '8|2|1',
  (SELECT count(*) FILTER (WHERE r.categoria NOT IN ('a_revisar', 'sem de-para')) || '|'
     || count(*) FILTER (WHERE r.categoria = 'a_revisar') || '|'
     || count(*) FILTER (WHERE r.categoria = 'sem de-para')
   FROM public.lots l
   CROSS JOIN LATERAL (SELECT coalesce(pg_temp.categoria_de(l.animal_category), 'sem de-para') AS categoria) r
   WHERE l.id::text LIKE 'a7a1%'));

SELECT pg_temp.confere('D-830 · "VACA PARIDA", "garrote " e "Bois gordos" do app atual caem na categoria certa',
  'boi_terminacao|garrote|vaca_com_cria',
  (SELECT string_agg(pg_temp.categoria_de(l.animal_category), '|' ORDER BY pg_temp.categoria_de(l.animal_category))
   FROM public.lots l WHERE l.id::text LIKE 'a7a1%' AND l.animal_category IN ('VACA PARIDA', 'garrote ', 'Bois gordos')));

SELECT pg_temp.confere('D-830 · nos pastos do app atual (seed #313), Marandu e "Braquiarão" viram braquiarão; Xaraés e capim desconhecido ficam para revisão',
  'Aroeira:braquiarao/revisar|Buriti:sem de-para/sem de-para|Manga dos Bezerros:sem de-para/sem de-para|Mangueira:braquiarao/braquiarao|Pasto do Rio:braquiarao/sem de-para',
  (SELECT string_agg(
     p.name || ':' || pg_temp.forrageira_de('grass_type', coalesce(p.grass_type, '')) || '/'
       || pg_temp.forrageira_de('grass_species', coalesce(p.grass_species, '')),
     '|' ORDER BY p.name)
   FROM public.pastures p
   WHERE p.id::text LIKE 'a7a1%' AND p.name IN ('Aroeira', 'Buriti', 'Manga dos Bezerros', 'Mangueira', 'Pasto do Rio')));

SELECT pg_temp.confere('D-830 · todo capim do app atual com par no catálogo resolve; os demais aparecem como revisar ou sem de-para', '0',
  (SELECT count(*)::text FROM public.pastures p
   WHERE p.id::text LIKE 'a7a1%' AND p.grass_type IS NOT NULL
     AND pg_temp.forrageira_de('grass_type', p.grass_type) NOT IN (
       SELECT f.codigo FROM central.forrageira f UNION ALL SELECT 'revisar' UNION ALL SELECT 'sem de-para')));

SELECT pg_temp.confere('D-826 · trigger recusa DELETE de revisão e execução até para o dono das tabelas', '23001|23001|23001',
  pg_temp.tenta('DELETE FROM migracao.revisao_categoria_lote') || '|' ||
  pg_temp.tenta('DELETE FROM migracao.revisao_forrageira_pasto') || '|' ||
  pg_temp.tenta('DELETE FROM migracao.execucao'));

\ir replica_local/fim.sql
