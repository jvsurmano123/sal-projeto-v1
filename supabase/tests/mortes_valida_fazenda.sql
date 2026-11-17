-- Teste de banco: registrar_morte / reverter_morte validam fazenda e usuário (0037).
-- Réplica local, ROLLBACK no fim.

BEGIN;
\ir replica_local/fixtures.sql

\set lm1 '50500000-0000-0000-0000-000000000001'
\set lm2 '50500000-0000-0000-0000-000000000002'
\set lma '50500000-0000-0000-0000-000000000003'
\set lmb '50500000-0000-0000-0000-000000000004'

INSERT INTO lots (id, farm_id, name, pasture_id, animal_count) VALUES
  (:'lm1', :'farm_a', 'Lote R1', :'p1', 20),
  (:'lm2', :'farm_a', 'Lote R2', :'q1', 10),
  (:'lmb', :'farm_b', 'Lote B',  :'pb1', 5);
INSERT INTO lots (id, farm_id, name, pasture_id, animal_count, arquivado_em) VALUES
  (:'lma', :'farm_a', 'Arquivado', :'p2', 0, now());

-- Atalho: chamada nomeada da versão de 12 parâmetros
CREATE FUNCTION pg_temp.morte(p_farm uuid, p_lot uuid, p_qtd int, p_quem uuid, p_chave text DEFAULT NULL) RETURNS jsonb LANGUAGE sql AS $$
  SELECT registrar_morte(p_farm_id => p_farm, p_lot_id => p_lot, p_quantity => p_qtd, p_death_date => current_date,
                         p_cause => 'doenca', p_registered_by => p_quem, p_registered_by_name => NULL,
                         p_idempotency_key => p_chave, p_breed_id => NULL::uuid, p_sex => NULL::text)
$$;

-- ═══ registrar_morte ═════════════════════════════════════════════════════════
SELECT pg_temp.como(:'b1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('b_farm_a', pg_temp.morte(:'farm_a', :'lm1', 1, :'a1'));
SELECT pg_temp.guarda('b_lote_a', pg_temp.morte(:'farm_b', :'lm1', 1, :'b1'));
SELECT pg_temp.guarda('b_proprio', pg_temp.morte(:'farm_b', :'lmb', 1, :'b1'));
RESET ROLE;

SELECT pg_temp.como(:'n1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('sem_fazenda', pg_temp.morte(:'farm_a', :'lm1', 1, :'n1'));
RESET ROLE;

SELECT pg_temp.como(:'f2');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('capataz_alheio', pg_temp.morte(:'farm_a', :'lm1', 1, :'f2'));
SELECT pg_temp.guarda('capataz_proprio', pg_temp.morte(:'farm_a', :'lm2', 2, :'f2'));
RESET ROLE;

SELECT pg_temp.como(:'c1');
SET LOCAL ROLE authenticated;
-- vaqueiro informa outra pessoa em p_registered_by: grava quem está logado
SELECT pg_temp.guarda('vaqueiro', pg_temp.morte(:'farm_a', :'lm1', 3, :'a1', 'morte-c1'));
SELECT pg_temp.guarda('vaqueiro_reenvio', pg_temp.morte(:'farm_a', :'lm1', 3, :'a1', 'morte-c1'));
SELECT pg_temp.guarda('vaqueiro_nome', registrar_morte(p_farm_id => :'farm_a', p_lot_id => :'lm1', p_quantity => 1,
  p_death_date => current_date, p_cause => 'x', p_registered_by => :'a1', p_registered_by_name => 'Nome',
  p_idempotency_key => 'morte-c1-nome', p_sex => 'macho'));
SELECT pg_temp.guarda('arquivado', pg_temp.morte(:'farm_a', :'lma', 1, :'c1'));
SELECT pg_temp.guarda('demais', pg_temp.morte(:'farm_a', :'lm1', 500, :'c1'));
RESET ROLE;

SELECT pg_temp.como(:'b1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('b_chave_alheia', pg_temp.morte(:'farm_b', :'lmb', 1, :'b1', 'morte-c1'));
RESET ROLE;

SELECT pg_temp.confere('outra fazenda (p_farm_id alheio) é recusada', 'PERMISSAO_NEGADA', pg_temp.r('b_farm_a')->>'code');
SELECT pg_temp.confere('lote de outra fazenda não é encontrado',  'LOT_NOT_FOUND', pg_temp.r('b_lote_a')->>'code');
-- A versão de 10 parâmetros não pode ser chamada sem ambiguidade em SQL (a de 12
-- tem defaults e cobre a mesma lista); já era assim em produção. Conferimos que ela
-- só repassa para a de 12, que é a que valida.
SELECT pg_temp.confere('versão de 10 parâmetros repassa para a de 12', 'true|true',
  (SELECT (prosrc LIKE '%public.registrar_morte(%NULL::uuid, NULL::text)%')::text || '|' || prosecdef::text
   FROM pg_proc WHERE oid = 'public.registrar_morte(uuid,uuid,integer,date,text,uuid,text,text,text,text)'::regprocedure));
SELECT pg_temp.confere('admin B registra na própria fazenda',     'MORTE_REGISTRADA|Lote B=4', (pg_temp.r('b_proprio')->>'code') || '|' || pg_temp.pasto(:'pb1'));
SELECT pg_temp.confere('usuário sem fazenda é recusado',          'PERMISSAO_NEGADA', pg_temp.r('sem_fazenda')->>'code');
SELECT pg_temp.confere('capataz em lote de outro retiro',         'PERMISSAO_NEGADA', pg_temp.r('capataz_alheio')->>'code');
SELECT pg_temp.confere('capataz em lote do próprio retiro',       'MORTE_REGISTRADA|Lote R2=8', (pg_temp.r('capataz_proprio')->>'code') || '|' || pg_temp.pasto(:'q1'));
SELECT pg_temp.confere('p_registered_by ignorado: grava o logado', 'MORTE_REGISTRADA|' || :'c1' || '|Vaqueiro',
  (pg_temp.r('vaqueiro')->>'code') || '|' || (SELECT registered_by || '|' || registered_by_name FROM mortes WHERE idempotency_key = 'morte-c1'));
SELECT pg_temp.confere('reenvio idempotente (mesmo id)',          'IDEMPOTENT|true',
  (pg_temp.r('vaqueiro_reenvio')->>'code') || '|' || ((pg_temp.r('vaqueiro_reenvio')->>'id') = (pg_temp.r('vaqueiro')->>'id'))::text);
SELECT pg_temp.confere('nome informado é gravado com o logado',   'MORTE_REGISTRADA|' || :'c1' || '|Nome|macho',
  (pg_temp.r('vaqueiro_nome')->>'code') || '|' || (SELECT registered_by || '|' || registered_by_name || '|' || sex FROM mortes WHERE idempotency_key = 'morte-c1-nome'));
SELECT pg_temp.confere('lote arquivado',                          'LOTE_ARQUIVADO', pg_temp.r('arquivado')->>'code');
SELECT pg_temp.confere('morte maior que o lote: nada muda',       'false|23514|Lote R1=16',
  (pg_temp.r('demais')->>'success') || '|' || (pg_temp.r('demais')->>'code') || '|' || pg_temp.pasto(:'p1'));
SELECT pg_temp.confere('chave de idempotência de outra fazenda',  'PERMISSAO_NEGADA', pg_temp.r('b_chave_alheia')->>'code');
SELECT pg_temp.confere('nada gravado nas tentativas recusadas',   '4', (SELECT count(*)::text FROM mortes));

-- ═══ reverter_morte ══════════════════════════════════════════════════════════
SELECT set_config('t.morte_c1', pg_temp.r('vaqueiro')->>'id', true);
SELECT set_config('t.morte_f2', pg_temp.r('capataz_proprio')->>'id', true);

SELECT pg_temp.como(:'b1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('rv_b1', reverter_morte(current_setting('t.morte_c1')::uuid));
RESET ROLE;
SELECT pg_temp.como(:'f1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('rv_capataz', reverter_morte(current_setting('t.morte_c1')::uuid));
RESET ROLE;
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('rv_admin', reverter_morte(current_setting('t.morte_c1')::uuid));
SELECT pg_temp.guarda('rv_inexistente', reverter_morte(gen_random_uuid()));
RESET ROLE;
-- morte da fazenda A cujo lote passou para outra fazenda (dado inconsistente)
UPDATE lots SET farm_id = :'farm_b' WHERE id = :'lm2';
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('rv_lote_alheio', reverter_morte(current_setting('t.morte_f2')::uuid));
RESET ROLE;

SELECT pg_temp.confere('admin de outra fazenda não reverte',      'PERMISSAO_NEGADA', pg_temp.r('rv_b1')->>'code');
SELECT pg_temp.confere('capataz não reverte',                     'PERMISSAO_NEGADA', pg_temp.r('rv_capataz')->>'code');
SELECT pg_temp.confere('admin reverte e devolve os animais',      'MORTE_REVERTIDA|Lote R1=19|0',
  (pg_temp.r('rv_admin')->>'code') || '|' || pg_temp.pasto(:'p1') || '|' || (SELECT count(*)::text FROM mortes WHERE id = current_setting('t.morte_c1')::uuid));
SELECT pg_temp.confere('morte inexistente',                       'MORTE_NAO_ENCONTRADA', pg_temp.r('rv_inexistente')->>'code');
SELECT pg_temp.confere('lote de outra fazenda: não reverte',      'PERMISSAO_NEGADA|1',
  (pg_temp.r('rv_lote_alheio')->>'code') || '|' || (SELECT count(*)::text FROM mortes WHERE id = current_setting('t.morte_f2')::uuid));

SELECT pg_temp.confere('anon não executa as funções de morte',    'false|false|false',
  has_function_privilege('anon', 'public.registrar_morte(uuid,uuid,integer,date,text,uuid,text,text,text,text)', 'EXECUTE')::text || '|' ||
  has_function_privilege('anon', 'public.registrar_morte(uuid,uuid,integer,date,text,uuid,text,text,text,text,uuid,text)', 'EXECUTE')::text || '|' ||
  has_function_privilege('anon', 'public.reverter_morte(uuid)', 'EXECUTE')::text);

\ir replica_local/fim.sql
