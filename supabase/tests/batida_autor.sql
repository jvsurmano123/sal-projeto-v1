-- Teste de banco: criar_batida grava o autor original sem exigir que seja quem sincroniza (0046, issue #41).
-- Réplica local, ROLLBACK no fim.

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

-- B (admin a1) sincroniza batida registrada por A (vaqueiro c1), mesma fazenda
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('b_outro_autor', pg_temp.batida(:'farm_a', :'c1', :'sup_a', jsonb_build_array(pg_temp.item(:'i1', 100)), 'autor-1'));
SELECT pg_temp.guarda('estoque_apos', to_jsonb(pg_temp.estoque()));
SELECT pg_temp.guarda('b_reenvio', pg_temp.batida(:'farm_a', :'c1', :'sup_a', jsonb_build_array(pg_temp.item(:'i1', 100)), 'autor-1'));
SELECT pg_temp.guarda('estoque_reenvio', to_jsonb(pg_temp.estoque()));
-- reenvio por outro membro também é idempotente
SELECT pg_temp.como(:'s1');
SELECT pg_temp.guarda('b_reenvio_s1', pg_temp.batida(:'farm_a', :'c1', :'sup_a', jsonb_build_array(pg_temp.item(:'i1', 100)), 'autor-1'));
-- autor de outra fazenda não é gravado como autor: cai para quem sincroniza
SELECT pg_temp.guarda('b_autor_alheio', pg_temp.batida(:'farm_a', :'b1', :'sup_a', jsonb_build_array(pg_temp.item(:'i2', 10)), 'autor-2'));
-- sem autor: quem sincroniza
SELECT pg_temp.guarda('b_sem_autor', pg_temp.batida(:'farm_a', NULL, :'sup_a', jsonb_build_array(pg_temp.item(:'i2', 10)), 'autor-3'));
-- fazenda de outro usuário continua recusada
SELECT pg_temp.guarda('b_outra_fazenda', pg_temp.batida(:'farm_b', :'c1', :'sup_b', jsonb_build_array(pg_temp.item(:'ib', 1)), 'autor-4'));
RESET ROLE;

SELECT pg_temp.confere('batida de outro autor é criada',          'BATIDA_CRIADA|true', (pg_temp.r('b_outro_autor')->>'code') || '|' || (pg_temp.r('b_outro_autor')->>'success'));
SELECT pg_temp.confere('created_by = quem sincronizou, autor = original', :'a1' || '|' || :'c1',
  (SELECT created_by::text || '|' || autor_id::text FROM supplement_batches WHERE id = (pg_temp.r('b_outro_autor')->>'batch_id')::uuid));
SELECT pg_temp.confere('estoque debitado',                        'Milho=900; Ureia=500', pg_temp.r('estoque_apos') #>> '{}');
SELECT pg_temp.confere('reenvio IDEMPOTENT',                      'IDEMPOTENT|true',
  (pg_temp.r('b_reenvio')->>'code') || '|' || ((pg_temp.r('b_reenvio')->>'batch_id') = (pg_temp.r('b_outro_autor')->>'batch_id'))::text);
SELECT pg_temp.confere('reenvio não debita de novo',              'Milho=900; Ureia=500', pg_temp.r('estoque_reenvio') #>> '{}');
SELECT pg_temp.confere('reenvio por outro membro idempotente',    'IDEMPOTENT', pg_temp.r('b_reenvio_s1')->>'code');
SELECT pg_temp.confere('uma só batida com a chave',               '1',
  (SELECT count(*)::text FROM supplement_batches WHERE idempotency_key = 'autor-1'));
SELECT pg_temp.confere('autor de outra fazenda vira quem sincronizou', :'s1' || '|' || :'s1',
  (SELECT created_by::text || '|' || autor_id::text FROM supplement_batches WHERE id = (pg_temp.r('b_autor_alheio')->>'batch_id')::uuid));
SELECT pg_temp.confere('sem autor = quem sincroniza',             :'s1' || '|' || :'s1',
  (SELECT created_by::text || '|' || autor_id::text FROM supplement_batches WHERE id = (pg_temp.r('b_sem_autor')->>'batch_id')::uuid));
SELECT pg_temp.confere('outra fazenda recusada',                  'PERMISSAO_NEGADA', pg_temp.r('b_outra_fazenda')->>'code');
SELECT pg_temp.confere('estoque final (movimentos por quem sincronizou)', 'Milho=900; Ureia=480', pg_temp.estoque());
SELECT pg_temp.confere('movimento com created_by de quem sincronizou', :'a1',
  (SELECT created_by::text FROM estoque_movimentos WHERE batch_id = (pg_temp.r('b_outro_autor')->>'batch_id')::uuid));

\ir replica_local/fim.sql
