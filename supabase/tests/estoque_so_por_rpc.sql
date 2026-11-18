-- Teste de banco: o estoque só muda por RPC (0044, issue #43). Réplica local, ROLLBACK no fim.

BEGIN;
\ir replica_local/fixtures.sql

CREATE FUNCTION pg_temp.estoque() RETURNS text LANGUAGE sql AS $$
  SELECT string_agg(name || '=' || current_stock::numeric(12,0), '; ' ORDER BY name)
  FROM supplement_ingredients WHERE farm_id = 'fa000000-0000-0000-0000-000000000001'
$$;
CREATE FUNCTION pg_temp.batida(p_chave text, p_itens jsonb) RETURNS jsonb LANGUAGE sql AS $$
  SELECT criar_batida(jsonb_build_object(
    'farm_id', 'fa000000-0000-0000-0000-000000000001', 'supplement_id', '5a000000-0000-0000-0000-000000000001',
    'ingredients', p_itens, 'bags_produced', 10, 'bag_weight_kg', 25.5, 'idempotency_key', p_chave))
$$;
-- Dentro da transação do teste now() é o mesmo para todos os movimentos; recua os
-- anteriores para que "última movimentação" tenha ordem definida (em produção cada RPC é uma transação).
CREATE FUNCTION pg_temp.recuar() RETURNS void LANGUAGE sql AS $$
  UPDATE estoque_movimentos SET created_at = created_at - interval '1 minute'
$$;
-- Divergências entre o saldo da última movimentação e o estoque (insumos com movimento)
CREATE FUNCTION pg_temp.divergencias() RETURNS text LANGUAGE sql AS $$
  SELECT count(*)::text FROM supplement_ingredients i
  WHERE EXISTS (SELECT 1 FROM estoque_movimentos m WHERE m.ingredient_id = i.id)
    AND i.current_stock IS DISTINCT FROM (
      SELECT m.saldo_apos FROM estoque_movimentos m WHERE m.ingredient_id = i.id
      ORDER BY m.created_at DESC LIMIT 1)
$$;

-- ─── Vaqueiro (cowboy) não mexe no estoque pelo PostgREST ───────────────────
SELECT pg_temp.como(:'c1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('cowboy não altera current_stock',          '42501',
  pg_temp.tenta(format('UPDATE supplement_ingredients SET current_stock = 999999 WHERE id = %L', :'i1')));
SELECT pg_temp.confere('cowboy não zera o estoque de todos',       '42501',
  pg_temp.tenta('UPDATE supplement_ingredients SET current_stock = 0'));
SELECT pg_temp.confere('cowboy não cria batida direta',            '42501',
  pg_temp.tenta(format('INSERT INTO supplement_batches (farm_id, supplement_id, bags_produced, bag_weight_kg) VALUES (%L, %L, 1, 25)', :'farm_a', :'sup_a')));
SELECT pg_temp.confere('cowboy não cria item de batida direto',    '42501',
  pg_temp.tenta(format('INSERT INTO supplement_batch_ingredients (batch_id, ingredient_id, quantity_used) VALUES (gen_random_uuid(), %L, 1)', :'i1')));
-- Edição de cadastro (nome, custo, mínimo) segue funcionando como a tela faz
SELECT pg_temp.confere('cadastro do insumo continua editável',     'ok',
  pg_temp.tenta(format('UPDATE supplement_ingredients SET name = %L, unit_cost = 3, min_stock = 10, updated_at = now() WHERE id = %L', 'Milho moído', :'i1')));
-- Regravar o mesmo saldo não é mudança de estoque
SELECT pg_temp.confere('regravar o mesmo saldo é aceito',          'ok',
  pg_temp.tenta(format('UPDATE supplement_ingredients SET current_stock = current_stock WHERE id = %L', :'i1')));
RESET ROLE;
SELECT pg_temp.confere('estoque intacto após as tentativas',       'Milho moído=1000; Ureia=500', pg_temp.estoque());
SELECT pg_temp.confere('nenhuma batida criada por fora',           '0', (SELECT count(*)::text FROM supplement_batches));

-- ─── Admin: exclusão direta de batida também fechada ────────────────────────
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('admin não apaga batida direto',            '42501',
  pg_temp.tenta('DELETE FROM supplement_batches'));

-- ─── Cadastro de insumo novo (tela "Estoque inicial") ───────────────────────
SELECT pg_temp.confere('insumo novo com estoque 0',                'ok',
  pg_temp.tenta(format('INSERT INTO supplement_ingredients (id, farm_id, name, unit, unit_cost, current_stock, min_stock) VALUES (%L, %L, %L, %L, 1, 0, 0)',
    '11000000-0000-0000-0000-0000000000a1', :'farm_a', 'Calcário', 'kg')));
SELECT pg_temp.confere('insumo novo com estoque inicial',          'ok',
  pg_temp.tenta(format('INSERT INTO supplement_ingredients (id, farm_id, name, unit, unit_cost, current_stock, min_stock) VALUES (%L, %L, %L, %L, 1, 80, 0)',
    '11000000-0000-0000-0000-0000000000a2', :'farm_a', 'Fosfato', 'kg')));
SELECT pg_temp.confere('insumo novo com estoque negativo é barrado (CHECK)', '23514',
  pg_temp.tenta(format('INSERT INTO supplement_ingredients (id, farm_id, name, unit, unit_cost, current_stock, min_stock) VALUES (%L, %L, %L, %L, 1, -50, 0)',
    '11000000-0000-0000-0000-0000000000a3', :'farm_a', 'Negativo', 'kg')));
SELECT pg_temp.confere('upsert não contorna a guarda do estoque', '42501',
  pg_temp.tenta(format('INSERT INTO supplement_ingredients (id, farm_id, name, unit, current_stock) VALUES (%L, %L, %L, %L, 777) ON CONFLICT (id) DO UPDATE SET current_stock = EXCLUDED.current_stock',
    :'i1', :'farm_a', 'Milho moído', 'kg')));
-- Entrada de estoque é de admin/controller (como registrar_entrada_estoque): estoque inicial idem
SELECT pg_temp.como(:'c1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('cowboy não cria insumo com estoque inicial', '42501',
  pg_temp.tenta(format('INSERT INTO supplement_ingredients (id, farm_id, name, unit, unit_cost, current_stock, min_stock) VALUES (%L, %L, %L, %L, 1, 999999, 0)',
    '11000000-0000-0000-0000-0000000000a4', :'farm_a', 'Inflado', 'kg')));
SELECT pg_temp.confere('cowboy ainda cadastra insumo sem estoque', 'ok',
  pg_temp.tenta(format('INSERT INTO supplement_ingredients (id, farm_id, name, unit, unit_cost, current_stock, min_stock) VALUES (%L, %L, %L, %L, 1, 0, 5)',
    '11000000-0000-0000-0000-0000000000a5', :'farm_a', 'Sal mineral', 'kg')));
SELECT pg_temp.confere('cowboy sem informar estoque (default) também passa', 'ok',
  pg_temp.tenta(format('INSERT INTO supplement_ingredients (id, farm_id, name, unit) VALUES (%L, %L, %L, %L)',
    '11000000-0000-0000-0000-0000000000a6', :'farm_a', 'Núcleo', 'kg')));
RESET ROLE;
SELECT pg_temp.como(:'k1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('controller cria insumo com estoque inicial', 'ok',
  pg_temp.tenta(format('INSERT INTO supplement_ingredients (id, farm_id, name, unit, unit_cost, current_stock, min_stock) VALUES (%L, %L, %L, %L, 1, 40, 0)',
    '11000000-0000-0000-0000-0000000000a7', :'farm_a', 'Premix', 'kg')));
RESET ROLE;
SELECT pg_temp.confere('nenhum insumo novo ficou sem movimento correspondente', '0',
  (SELECT count(*)::text FROM supplement_ingredients i WHERE i.current_stock <> 0 AND i.id::text LIKE '110000%a_'
     AND NOT EXISTS (SELECT 1 FROM estoque_movimentos m WHERE m.ingredient_id = i.id AND m.saldo_apos = i.current_stock)));
SELECT pg_temp.confere('estoque inicial vira movimento de entrada', 'entrada|80|80',
  (SELECT tipo || '|' || quantidade::numeric(12,0) || '|' || saldo_apos::numeric(12,0) FROM estoque_movimentos
   WHERE ingredient_id = '11000000-0000-0000-0000-0000000000a2'));
SELECT pg_temp.confere('insumo com estoque 0 não gera movimento', '0',
  (SELECT count(*)::text FROM estoque_movimentos WHERE ingredient_id = '11000000-0000-0000-0000-0000000000a1'));

-- ─── As RPCs continuam passando pelo trigger e gravando o livro-caixa ───────
SELECT pg_temp.recuar();
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('entrada', registrar_entrada_estoque(:'i1', 200, 'compra'));
RESET ROLE;
SELECT pg_temp.recuar();
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('ajuste',  ajustar_estoque(:'i2', 450, 'inventário'));
RESET ROLE;
SELECT pg_temp.recuar();
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('batida',  pg_temp.batida('so-rpc-1', jsonb_build_array(
  jsonb_build_object('ingredient_id', :'i1', 'quantity_used', 300, 'unit_cost_at_time', 2),
  jsonb_build_object('ingredient_id', :'i2', 'quantity_used', 100, 'unit_cost_at_time', 2))));
SELECT pg_temp.confere('entrada via RPC',                          'ESTOQUE_ATUALIZADO', pg_temp.r('entrada')->>'code');
SELECT pg_temp.confere('ajuste via RPC',                           'ESTOQUE_ATUALIZADO', pg_temp.r('ajuste')->>'code');
SELECT pg_temp.confere('batida via RPC',                           'BATIDA_CRIADA', pg_temp.r('batida')->>'code');
SELECT pg_temp.confere('estoque após entrada, ajuste e batida',    'Calcário=0; Fosfato=80; Milho moído=900; Núcleo=0; Premix=40; Sal mineral=0; Ureia=350', pg_temp.estoque());
SELECT pg_temp.confere('livro-caixa fecha com o estoque (3 movimentos)', '0', pg_temp.divergencias());
RESET ROLE;
SELECT pg_temp.recuar();
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('estorno', excluir_batida((pg_temp.r('batida')->>'batch_id')::uuid));
RESET ROLE;
SELECT pg_temp.confere('excluir batida via RPC',                   'BATIDA_EXCLUIDA', pg_temp.r('estorno')->>'code');
SELECT pg_temp.confere('estoque após o estorno',                   'Calcário=0; Fosfato=80; Milho moído=1200; Núcleo=0; Premix=40; Sal mineral=0; Ureia=450', pg_temp.estoque());
SELECT pg_temp.confere('tipos gravados no livro-caixa',            'ajuste,batida,batida,entrada,entrada,entrada,estorno,estorno',
  (SELECT string_agg(tipo, ',' ORDER BY tipo) FROM estoque_movimentos WHERE farm_id = :'farm_a'));
SELECT pg_temp.confere('livro-caixa fecha com o estoque (final)',  '0', pg_temp.divergencias());

-- ─── Defesa em profundidade ─────────────────────────────────────────────────
SELECT pg_temp.confere('postgres (migrations) segue podendo corrigir', 'ok',
  pg_temp.tenta(format('UPDATE supplement_ingredients SET current_stock = 1 WHERE id = %L', :'ib')));
-- Mesmo com o GRANT de volta, o trigger barra
GRANT UPDATE, INSERT, DELETE ON supplement_ingredients TO authenticated;
SELECT pg_temp.como(:'c1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('trigger barra mesmo com GRANT regravado', '42501',
  pg_temp.tenta(format('UPDATE supplement_ingredients SET current_stock = 5 WHERE id = %L', :'i1')));
RESET ROLE;
SELECT pg_temp.confere('anon não escreve em batidas',              'false|false|false',
  has_table_privilege('anon', 'public.supplement_batches', 'INSERT')::text || '|' ||
  has_table_privilege('anon', 'public.supplement_batch_ingredients', 'INSERT')::text || '|' ||
  has_table_privilege('anon', 'public.supplement_ingredients', 'UPDATE')::text);

\ir replica_local/fim.sql
