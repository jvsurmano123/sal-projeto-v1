BEGIN;

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;

\set exemplo 'a7a10002-0000-4000-8000-000000000001'
\set boavista 'a7a10002-0000-4000-8000-000000000002'

INSERT INTO auth.users (id, email) VALUES ('0b0b0313-0000-4000-8000-000000000001', 'fora.do.seed@teste.test');
INSERT INTO public.farms (id, name) VALUES ('0b0b0313-0000-4000-8000-000000000002', 'Fazenda criada fora do seed');

\ir ../seed/app_atual.sql

CREATE TEMP TABLE foto_1 ON COMMIT DROP AS
SELECT 'farms' AS tabela, id FROM public.farms WHERE id::text LIKE 'a7a1%'
UNION ALL SELECT 'profiles', id FROM public.profiles WHERE id::text LIKE 'a7a1%'
UNION ALL SELECT 'retiros', id FROM public.retiros WHERE id::text LIKE 'a7a1%'
UNION ALL SELECT 'pastures', id FROM public.pastures WHERE id::text LIKE 'a7a1%'
UNION ALL SELECT 'lots', id FROM public.lots WHERE id::text LIKE 'a7a1%'
UNION ALL SELECT 'supplements', id FROM public.supplements WHERE id::text LIKE 'a7a1%'
UNION ALL SELECT 'supplement_ingredients', id FROM public.supplement_ingredients WHERE id::text LIKE 'a7a1%'
UNION ALL SELECT 'supplement_formulas', id FROM public.supplement_formulas WHERE id::text LIKE 'a7a1%';

INSERT INTO public.retiros (id, farm_id, name) VALUES ('a7a100ff-0000-4000-8000-000000000001', :'exemplo', 'Retiro sobrando de um teste manual');
UPDATE public.pastures SET name = 'Nome mexido à mão' WHERE id = 'a7a10004-0000-4000-8000-000000000001';

\ir ../seed/app_atual.sql

SELECT pg_temp.confere('ENG-081 · semear de novo apaga o que sobrou e recria os mesmos ids e valores', '0|0|0|Sede',
  (SELECT count(*) FROM ((SELECT tabela, id FROM foto_1) EXCEPT (
     SELECT 'farms', id FROM public.farms WHERE id::text LIKE 'a7a1%'
     UNION ALL SELECT 'profiles', id FROM public.profiles WHERE id::text LIKE 'a7a1%'
     UNION ALL SELECT 'retiros', id FROM public.retiros WHERE id::text LIKE 'a7a1%'
     UNION ALL SELECT 'pastures', id FROM public.pastures WHERE id::text LIKE 'a7a1%'
     UNION ALL SELECT 'lots', id FROM public.lots WHERE id::text LIKE 'a7a1%'
     UNION ALL SELECT 'supplements', id FROM public.supplements WHERE id::text LIKE 'a7a1%'
     UNION ALL SELECT 'supplement_ingredients', id FROM public.supplement_ingredients WHERE id::text LIKE 'a7a1%'
     UNION ALL SELECT 'supplement_formulas', id FROM public.supplement_formulas WHERE id::text LIKE 'a7a1%')) d)::text || '|' ||
  ((SELECT count(*) FROM public.farms WHERE id::text LIKE 'a7a1%') + (SELECT count(*) FROM public.profiles WHERE id::text LIKE 'a7a1%')
   + (SELECT count(*) FROM public.retiros WHERE id::text LIKE 'a7a1%') + (SELECT count(*) FROM public.pastures WHERE id::text LIKE 'a7a1%')
   + (SELECT count(*) FROM public.lots WHERE id::text LIKE 'a7a1%') + (SELECT count(*) FROM public.supplements WHERE id::text LIKE 'a7a1%')
   + (SELECT count(*) FROM public.supplement_ingredients WHERE id::text LIKE 'a7a1%')
   + (SELECT count(*) FROM public.supplement_formulas WHERE id::text LIKE 'a7a1%') - (SELECT count(*) FROM foto_1))::text || '|' ||
  (SELECT count(*) FROM public.retiros WHERE id = 'a7a100ff-0000-4000-8000-000000000001')::text || '|' ||
  (SELECT name FROM public.pastures WHERE id = 'a7a10004-0000-4000-8000-000000000001'));

SELECT pg_temp.confere('ENG-082 · semear não apaga fazenda nem usuário que não é do seed', '1|1',
  (SELECT count(*) FROM public.farms WHERE id = '0b0b0313-0000-4000-8000-000000000002')::text || '|' ||
  (SELECT count(*) FROM auth.users WHERE id = '0b0b0313-0000-4000-8000-000000000001')::text);

SELECT pg_temp.confere('ENG-081 · duas fazendas fictícias no schema public, de consultores diferentes', 'Fazenda Exemplo|Sítio Boa Vista|2',
  (SELECT string_agg(name, '|' ORDER BY name) FROM public.farms WHERE id::text LIKE 'a7a1%') || '|' ||
  (SELECT count(DISTINCT p.id) FROM public.profiles p WHERE p.role = 'controller' AND p.id::text LIKE 'a7a1%')::text);

SELECT pg_temp.confere('CD-15 · Fazenda Exemplo com 36 pastos e AEE total de 323,695 ha', '36|323.695',
  (SELECT count(*) FROM public.pastures p JOIN public.retiros r ON r.id = p.retiro_id WHERE r.farm_id = :'exemplo')::text || '|' ||
  (SELECT trim_scale(sum(p.total_area_ha * p.effective_area_pct / 100))::text
   FROM public.pastures p JOIN public.retiros r ON r.id = p.retiro_id WHERE r.farm_id = :'exemplo'));

SELECT pg_temp.confere('CD-07 · 447 cabeças em 7 lotes ativos, 145.314 kg de PV e peso médio da fazenda de 325,087 kg', '7|447|145314|325.087248',
  (SELECT count(*) FROM public.lots WHERE farm_id = :'exemplo' AND arquivado_em IS NULL)::text || '|' ||
  (SELECT sum(animal_count) FROM public.lots WHERE farm_id = :'exemplo' AND arquivado_em IS NULL)::text || '|' ||
  (SELECT trim_scale(sum(animal_count * average_weight_kg)) FROM public.lots WHERE farm_id = :'exemplo' AND arquivado_em IS NULL)::text || '|' ||
  (SELECT round(sum(animal_count * average_weight_kg) / sum(animal_count), 6)
   FROM public.lots WHERE farm_id = :'exemplo' AND arquivado_em IS NULL)::text);

SELECT pg_temp.confere('CD-15 e CD-16 · lotação de 0,997606 UA/ha e carga de 448,922597 kg PV/ha AEE na Fazenda Exemplo', '0.997606|448.922597',
  (SELECT round(l.pv / 450 / a.aee, 6)::text || '|' || round(l.pv / a.aee, 6)::text
   FROM (SELECT sum(animal_count * average_weight_kg) AS pv FROM public.lots WHERE farm_id = :'exemplo' AND arquivado_em IS NULL) l,
        (SELECT sum(p.total_area_ha * p.effective_area_pct / 100) AS aee
         FROM public.pastures p JOIN public.retiros r ON r.id = p.retiro_id WHERE r.farm_id = :'exemplo') a));

SELECT pg_temp.confere('ENG-081 · a segunda fazenda é pequena: 1 retiro, 4 pastos e 49 cabeças ativas', '1|4|49',
  (SELECT count(*) FROM public.retiros WHERE farm_id = :'boavista')::text || '|' ||
  (SELECT count(*) FROM public.pastures p JOIN public.retiros r ON r.id = p.retiro_id WHERE r.farm_id = :'boavista')::text || '|' ||
  (SELECT sum(animal_count) FROM public.lots WHERE farm_id = :'boavista' AND arquivado_em IS NULL)::text);

SELECT pg_temp.confere('D-830 · lote ativo sem categoria para a revisão do consultor', 'Rebanho misto',
  (SELECT string_agg(name, '|' ORDER BY name) FROM public.lots
   WHERE id::text LIKE 'a7a1%' AND arquivado_em IS NULL AND animal_category IS NULL));

SELECT pg_temp.confere('D-830 · categorias em texto livre, fora da lista do app atual', 'Boi|Bois gordos|Garrote|VACA PARIDA|garrote |vaca c/ bez',
  (SELECT string_agg(animal_category, '|' ORDER BY animal_category COLLATE "C") FROM public.lots
   WHERE id::text LIKE 'a7a1%' AND animal_category NOT IN ('vaca', 'novilha', 'garrote', 'touro', 'bezerro', 'boi_magro', 'boi')));

SELECT pg_temp.confere('D-837 · lote arquivado com cabeças zeradas, animais ao arquivar e motivo', 'Lote vendido|0|12|Venda para frigorífico|true',
  (SELECT name || '|' || animal_count || '|' || animais_ao_arquivar || '|' || motivo_arquivamento || '|' || (arquivado_por IS NOT NULL)
   FROM public.lots WHERE id::text LIKE 'a7a1%' AND arquivado_em IS NOT NULL));

SELECT pg_temp.confere('CD-07 · lotes ativos sem peso médio ficam só no Sítio Boa Vista', 'Touro emprestado|Vacas paridas|0',
  (SELECT string_agg(name, '|' ORDER BY name) FROM public.lots
   WHERE farm_id = :'boavista' AND arquivado_em IS NULL AND average_weight_kg IS NULL) || '|' ||
  (SELECT count(*) FROM public.lots WHERE farm_id = :'exemplo' AND average_weight_kg IS NULL)::text);

SELECT pg_temp.confere('ENG-081 · lote ativo sem pasto', 'Touro emprestado',
  (SELECT string_agg(name, '|') FROM public.lots WHERE id::text LIKE 'a7a1%' AND arquivado_em IS NULL AND pasture_id IS NULL));

SELECT pg_temp.confere('spec 0004 · pastos sem polígono ficam com a área oficial', 'Barreiro|Pasto do Rio',
  (SELECT string_agg(name, '|' ORDER BY name) FROM public.pastures WHERE id::text LIKE 'a7a1%' AND geometry IS NULL));

SELECT pg_temp.confere('spec 0004 · grass_type fora da lista do app atual e pasto sem capim', 'Braquiarão|capim gordura|capim_do_vizinho|Estrada|Pasto Novo',
  (SELECT string_agg(grass_type, '|' ORDER BY grass_type COLLATE "C") FROM public.pastures
   WHERE id::text LIKE 'a7a1%' AND grass_type NOT IN (
     'brachiaria_brizantha', 'brachiaria_decumbens', 'panicum_maximum', 'panicum_maximum_tanzania', 'andropogon_gayanus',
     'brachiaria_humidicola', 'brachiaria_ruziziensis', 'cynodon_dactylon', 'cynodon_nlemfuensis', 'paspalum_notatum',
     'axonopus_compressus', 'stenotaphrum_secundatum', 'misto_brachiaria_panicum', 'misto_nativas')) || '|' ||
  (SELECT string_agg(name, '|' ORDER BY name) FROM public.pastures WHERE id::text LIKE 'a7a1%' AND grass_type IS NULL));

SELECT pg_temp.confere('spec 0004 · pastos sem AEE % só no Sítio Boa Vista', 'Manga dos Bezerros|Pasto do Rio|0',
  (SELECT string_agg(p.name, '|' ORDER BY p.name) FROM public.pastures p JOIN public.retiros r ON r.id = p.retiro_id
   WHERE r.farm_id = :'boavista' AND p.effective_area_pct IS NULL) || '|' ||
  (SELECT count(*) FROM public.pastures p JOIN public.retiros r ON r.id = p.retiro_id
   WHERE r.farm_id = :'exemplo' AND p.effective_area_pct IS NULL)::text);

SELECT pg_temp.confere('spec 0004 · insumo com unidade ton e saldo já em kg', 'Milho grão|ton|1250',
  (SELECT name || '|' || unit || '|' || trim_scale(current_stock) FROM public.supplement_ingredients
   WHERE id::text LIKE 'a7a1%' AND unit = 'ton'));

SELECT pg_temp.confere('spec 0004 · suplemento sem fórmula', 'Sal pronto da loja',
  (SELECT string_agg(s.name, '|') FROM public.supplements s
   WHERE s.id::text LIKE 'a7a1%' AND NOT EXISTS (SELECT 1 FROM public.supplement_formulas f WHERE f.supplement_id = s.id)));

SELECT pg_temp.confere('spec 0004 · fazenda sem bag_weight_kg', 'Sítio Boa Vista',
  (SELECT string_agg(name, '|') FROM public.farms WHERE id::text LIKE 'a7a1%' AND bag_weight_kg IS NULL));

SELECT pg_temp.confere('spec 0004 · um perfil controller em cada fazenda, de pessoas diferentes', 'Fazenda Exemplo:Renata Campos Albuquerque|Sítio Boa Vista:Fábio Lacerda Pinto',
  (SELECT string_agg(f.name || ':' || p.full_name, '|' ORDER BY f.name) FROM public.profiles p JOIN public.farms f ON f.id = p.farm_id
   WHERE p.id::text LIKE 'a7a1%' AND p.role = 'controller'));

SELECT pg_temp.confere('spec 0004 · usuários de fazenda sem papel Máxima e um perfil sem fazenda', 'admin:2|cowboy:1|foreman:1|sem fazenda:1',
  (SELECT string_agg(papel || ':' || n, '|' ORDER BY papel) FROM (
     SELECT CASE WHEN farm_id IS NULL THEN 'sem fazenda' ELSE role END AS papel, count(*) AS n
     FROM public.profiles WHERE id::text LIKE 'a7a1%' AND role IS DISTINCT FROM 'controller' GROUP BY 1) d));

SELECT pg_temp.confere('spec 0004 · o capataz tem retiro em retiro_capatazes', 'Domingos Ribeiro Paes:Retiro Córrego Fundo',
  (SELECT string_agg(p.full_name || ':' || r.name, '|') FROM public.retiro_capatazes rc
   JOIN public.profiles p ON p.id = rc.profile_id JOIN public.retiros r ON r.id = rc.retiro_id WHERE rc.id::text LIKE 'a7a1%'));

SELECT pg_temp.confere('ENG-176 · e-mails só no domínio reservado .test e login local com senha do seed', '0|7',
  (SELECT count(*) FROM auth.users WHERE id::text LIKE 'a7a1%' AND email !~ '@[a-z0-9-]+\.test$')::text || '|' ||
  (SELECT count(*) FROM auth.users WHERE id::text LIKE 'a7a1%' AND encrypted_password = crypt('semente-local-313', encrypted_password))::text);

SELECT pg_temp.confere('ENG-081 · o seed respeita as travas do app atual: um lote ativo por pasto (0033) e estoque não negativo (0036)', '0|0',
  (SELECT count(*) FROM (SELECT pasture_id FROM public.lots WHERE id::text LIKE 'a7a1%' AND arquivado_em IS NULL AND pasture_id IS NOT NULL
                         GROUP BY 1 HAVING count(*) > 1) d)::text || '|' ||
  (SELECT count(*) FROM public.supplement_ingredients WHERE id::text LIKE 'a7a1%' AND current_stock < 0)::text);

\ir replica_local/fim.sql
