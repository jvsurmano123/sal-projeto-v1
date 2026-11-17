-- Teste de banco: sem sessão (auth.uid() NULL), todas as RPCs novas ou alteradas
-- devolvem NAO_AUTENTICADO. Chamadas com o papel authenticated e JWT sem "sub".
-- Réplica local, ROLLBACK no fim.

BEGIN;
\ir replica_local/fixtures.sql

SELECT set_config('request.jwt.claims', '{"role":"authenticated"}', true);
SET LOCAL ROLE authenticated;

SELECT pg_temp.guarda('executar_transferencia', executar_transferencia(gen_random_uuid(), :'p1', 'parcial', 1,
  jsonb_build_array(jsonb_build_object('pasture_destino_id', :'p2'::text, 'quantidade', 1)), NULL, NULL, :'farm_a', NULL, NULL, NULL, NULL, NULL));
SELECT pg_temp.guarda('responder_aprovacao_transferencia', responder_aprovacao_transferencia(gen_random_uuid(), 'aprovada', NULL, NULL, NULL));
SELECT pg_temp.guarda('reverter_transferencia', reverter_transferencia(gen_random_uuid()));
SELECT pg_temp.guarda('registrar_nascimento', registrar_nascimento('k', :'farm_a', :'p1', current_date,
  jsonb_build_array(jsonb_build_object('breed_id', :'br1'::text, 'sex', 'macho', 'quantity', 1))));
SELECT pg_temp.guarda('reverter_nascimento', reverter_nascimento(gen_random_uuid()));
SELECT pg_temp.guarda('ajustar_quantidade_lote', ajustar_quantidade_lote(gen_random_uuid(), 1, NULL));
SELECT pg_temp.guarda('excluir_pastures', excluir_pastures(ARRAY[:'p1']::uuid[]));
SELECT pg_temp.guarda('desarquivar_lote', desarquivar_lote(gen_random_uuid()));
SELECT pg_temp.guarda('criar_fazenda', criar_fazenda('X'));
SELECT pg_temp.guarda('criar_convite', criar_convite());
SELECT pg_temp.guarda('revogar_convite', revogar_convite(gen_random_uuid()));
SELECT pg_temp.guarda('aceitar_convite', aceitar_convite('x'));
SELECT pg_temp.guarda('atualizar_cargo_membro', atualizar_cargo_membro(:'c1', 'admin')::jsonb);
SELECT pg_temp.guarda('remover_membro_equipe', remover_membro_equipe(:'c1')::jsonb);
SELECT pg_temp.guarda('criar_batida', criar_batida(jsonb_build_object('farm_id', :'farm_a'::text, 'supplement_id', :'sup_a'::text,
  'ingredients', jsonb_build_array(jsonb_build_object('ingredient_id', :'i1'::text, 'quantity_used', 1)))));
SELECT pg_temp.guarda('excluir_batida', excluir_batida(gen_random_uuid()));
SELECT pg_temp.guarda('registrar_morte', registrar_morte(p_farm_id => :'farm_a', p_lot_id => gen_random_uuid(), p_quantity => 1,
  p_death_date => current_date, p_cause => 'x', p_registered_by => :'a1', p_registered_by_name => 'x', p_breed_id => NULL::uuid));
SELECT pg_temp.guarda('reverter_morte', reverter_morte(gen_random_uuid()));
-- 0039
SELECT pg_temp.guarda('registrar_entrada_estoque', registrar_entrada_estoque(:'i1', 1, NULL));
SELECT pg_temp.guarda('ajustar_estoque', ajustar_estoque(:'i1', 1, 'x'));
SELECT pg_temp.guarda('excluir_retiro', excluir_retiro(:'r1'));
SELECT pg_temp.guarda('criar_bloqueio_pasture', criar_bloqueio_pasture(:'p1', :'a1', 'x'));
SELECT pg_temp.guarda('remover_bloqueio_pasture', remover_bloqueio_pasture(:'p1', :'a1'));
RESET ROLE;

SELECT pg_temp.confere(chave || ' sem sessão', 'false|NAO_AUTENTICADO', (valor->>'success') || '|' || (valor->>'code'))
FROM resp ORDER BY chave;

SELECT pg_temp.confere('todas as RPCs foram chamadas', '23', (SELECT count(*)::text FROM resp));

\ir replica_local/fim.sql
