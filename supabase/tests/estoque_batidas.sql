-- Teste de banco: criar_batida / excluir_batida e estoque (0036). Réplica local, ROLLBACK no fim.

BEGIN;
\ir replica_local/fixtures.sql

CREATE FUNCTION pg_temp.estoque() RETURNS text LANGUAGE sql AS $$
  SELECT string_agg(name || '=' || current_stock::numeric(12,0), '; ' ORDER BY name)
  FROM supplement_ingredients WHERE farm_id = 'fa000000-0000-0000-0000-000000000001'
$$;
CREATE FUNCTION pg_temp.batida(p_farm uuid, p_criador uuid, p_supl uuid, p_itens jsonb, p_chave text DEFAULT NULL) RETURNS jsonb LANGUAGE sql AS $$
  SELECT criar_batida(jsonb_strip_nulls(jsonb_build_object(
    'farm_id', p_farm, 'created_by', p_criador, 'supplement_id', p_supl, 'ingredients', p_itens,
    'bags_produced', 10, 'bag_weight_kg', 25.5, 'idempotency_key', p_chave)))
$$;
CREATE FUNCTION pg_temp.item(p_ing uuid, p_qtd numeric) RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_object('ingredient_id', p_ing, 'quantity_used', p_qtd, 'unit_cost_at_time', 2)
$$;

SELECT pg_temp.confere('estoque inicial',                         'Milho=1000; Ureia=500', pg_temp.estoque());

SELECT pg_temp.como(:'c1');
SET LOCAL ROLE authenticated;
-- ingrediente repetido (Milho 300 + 200) é somado
SELECT pg_temp.guarda('b1', pg_temp.batida(:'farm_a', :'c1', :'sup_a',
  jsonb_build_array(pg_temp.item(:'i1', 300), pg_temp.item(:'i1', 200), pg_temp.item(:'i2', 100)), 'batida-1'));
SELECT pg_temp.guarda('estoque_apos_b1', to_jsonb(pg_temp.estoque()));
SELECT pg_temp.guarda('b1_reenvio', pg_temp.batida(:'farm_a', :'c1', :'sup_a',
  jsonb_build_array(pg_temp.item(:'i1', 300)), 'batida-1'));
SELECT pg_temp.guarda('b_insuficiente', pg_temp.batida(:'farm_a', :'c1', :'sup_a',
  jsonb_build_array(pg_temp.item(:'i1', 100), pg_temp.item(:'i2', 401))));
SELECT pg_temp.guarda('b_outra_fazenda', pg_temp.batida(:'farm_b', :'c1', :'sup_b',
  jsonb_build_array(pg_temp.item(:'ib', 1))));
SELECT pg_temp.guarda('b_outro_criador', pg_temp.batida(:'farm_a', :'a1', :'sup_a',
  jsonb_build_array(pg_temp.item(:'i1', 1))));
SELECT pg_temp.guarda('b_ing_alheio', pg_temp.batida(:'farm_a', :'c1', :'sup_a',
  jsonb_build_array(pg_temp.item(:'ib', 1))));
SELECT pg_temp.guarda('b_supl_alheio', pg_temp.batida(:'farm_a', :'c1', :'sup_b',
  jsonb_build_array(pg_temp.item(:'i1', 1))));
SELECT pg_temp.guarda('b_qtd_zero', pg_temp.batida(:'farm_a', :'c1', :'sup_a',
  jsonb_build_array(pg_temp.item(:'i1', 0))));
SELECT pg_temp.guarda('b_qtd_negativa', pg_temp.batida(:'farm_a', :'c1', :'sup_a',
  jsonb_build_array(pg_temp.item(:'i1', -50))));
SELECT pg_temp.guarda('b_sem_itens', pg_temp.batida(:'farm_a', :'c1', :'sup_a', '[]'::jsonb));
SELECT pg_temp.guarda('b_sem_criador', pg_temp.batida(:'farm_a', NULL, :'sup_a', jsonb_build_array(pg_temp.item(:'i2', 50))));
SELECT pg_temp.confere('cliente não escreve estoque (0044 barra antes do CHECK)', '42501',
  pg_temp.tenta(format('UPDATE supplement_ingredients SET current_stock = -1 WHERE id = %L', :'i1')));
SELECT pg_temp.guarda('eb_vaqueiro', excluir_batida((pg_temp.r('b1')->>'batch_id')::uuid));
RESET ROLE;

SELECT pg_temp.confere('batida criada',                           'BATIDA_CRIADA|true', (pg_temp.r('b1')->>'code') || '|' || (pg_temp.r('b1')->>'success'));
SELECT pg_temp.confere('estoque baixado (repetidos somados)',     'Milho=500; Ureia=400', pg_temp.r('estoque_apos_b1') #>> '{}');
SELECT pg_temp.confere('itens gravados agrupados',                '2|500|25.5',
  (SELECT count(*)::text FROM supplement_batch_ingredients WHERE batch_id = (pg_temp.r('b1')->>'batch_id')::uuid) || '|'
  || (SELECT quantity_used::numeric(12,0)::text FROM supplement_batch_ingredients WHERE batch_id = (pg_temp.r('b1')->>'batch_id')::uuid AND ingredient_id = :'i1') || '|'
  || (SELECT bag_weight_kg::text FROM supplement_batches WHERE id = (pg_temp.r('b1')->>'batch_id')::uuid));
SELECT pg_temp.confere('reenvio idempotente não baixa de novo',   'IDEMPOTENT|true',
  (pg_temp.r('b1_reenvio')->>'code') || '|' || ((pg_temp.r('b1_reenvio')->>'batch_id') = (pg_temp.r('b1')->>'batch_id'))::text);
SELECT pg_temp.confere('estoque insuficiente: nada muda',         'ESTOQUE_INSUFICIENTE',
  pg_temp.r('b_insuficiente')->>'code');
SELECT pg_temp.confere('farm de outro usuário é recusada',        'PERMISSAO_NEGADA', pg_temp.r('b_outra_fazenda')->>'code');
SELECT pg_temp.confere('created_by de outro usuário é recusado',  'PERMISSAO_NEGADA', pg_temp.r('b_outro_criador')->>'code');
SELECT pg_temp.confere('ingrediente de outra fazenda',            'INGREDIENTE_NAO_ENCONTRADO', pg_temp.r('b_ing_alheio')->>'code');
SELECT pg_temp.confere('suplemento de outra fazenda',             'DADOS_INVALIDOS', pg_temp.r('b_supl_alheio')->>'code');
SELECT pg_temp.confere('quantidade zero',                         'DADOS_INVALIDOS', pg_temp.r('b_qtd_zero')->>'code');
SELECT pg_temp.confere('quantidade negativa (aumentaria estoque)', 'DADOS_INVALIDOS', pg_temp.r('b_qtd_negativa')->>'code');
SELECT pg_temp.confere('sem ingredientes',                        'INGREDIENTES_OBRIGATORIOS', pg_temp.r('b_sem_itens')->>'code');
SELECT pg_temp.confere('sem created_by usa o usuário logado',     'BATIDA_CRIADA|' || :'c1',
  (pg_temp.r('b_sem_criador')->>'code') || '|' || (SELECT created_by::text FROM supplement_batches WHERE id = (pg_temp.r('b_sem_criador')->>'batch_id')::uuid));
SELECT pg_temp.confere('estoque após as recusas',                 'Milho=500; Ureia=350', pg_temp.estoque());
SELECT pg_temp.confere('vaqueiro não exclui batida',              'PERMISSAO_NEGADA', pg_temp.r('eb_vaqueiro')->>'code');

SELECT pg_temp.como(:'b1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('eb_outra_fazenda', excluir_batida((pg_temp.r('b1')->>'batch_id')::uuid));
RESET ROLE;
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('eb_admin', excluir_batida((pg_temp.r('b1')->>'batch_id')::uuid));
RESET ROLE;
SELECT pg_temp.confere('admin de outra fazenda não exclui',       'NAO_ENCONTRADO', pg_temp.r('eb_outra_fazenda')->>'code');
SELECT pg_temp.confere('excluir batida devolve o estoque',        'BATIDA_EXCLUIDA|Milho=1000; Ureia=450|0',
  (pg_temp.r('eb_admin')->>'code') || '|' || pg_temp.estoque() || '|'
  || (SELECT count(*)::text FROM supplement_batches WHERE id = (pg_temp.r('b1')->>'batch_id')::uuid));

-- Estrutura
SELECT pg_temp.confere('unidade padrão kg',                       '''kg''::text',
  (SELECT column_default FROM information_schema.columns WHERE table_name = 'supplement_ingredients' AND column_name = 'unit'));
SELECT pg_temp.confere('CHECK de estoque é NOT VALID',            'false',
  (SELECT convalidated::text FROM pg_constraint WHERE conname = 'supplement_ingredients_estoque_nao_negativo'));
SELECT pg_temp.confere('anon não executa criar/excluir batida',   'false|false',
  has_function_privilege('anon', 'public.criar_batida(jsonb)', 'EXECUTE')::text || '|' ||
  has_function_privilege('anon', 'public.excluir_batida(uuid)', 'EXECUTE')::text);

\ir replica_local/fim.sql
