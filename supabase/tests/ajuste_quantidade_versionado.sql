-- Teste de banco: ajustar_quantidade_lote versionado e idempotente (0047, issue #34).
-- Roda na réplica local, termina em ROLLBACK.

BEGIN;
\ir replica_local/fixtures.sql

\set l1 '20470000-0000-0000-0000-000000000001'
\set l2 '20470000-0000-0000-0000-000000000002'
\set lx '20470000-0000-0000-0000-000000000003'

INSERT INTO lots (id, farm_id, name, pasture_id, animal_count) VALUES
  (:'l1', :'farm_a', 'Lote A', :'p1', 100),
  (:'l2', :'farm_a', 'Lote B', :'p3', 20),
  (:'lx', :'farm_a', 'Antigo', :'p5', 0);
UPDATE lots SET arquivado_em = now() WHERE id = :'lx';

-- 1) base confere: ajusta
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('ok', ajustar_quantidade_lote(:'l1', 90, 'contagem', 100, 'k-1'));
RESET ROLE;
SELECT pg_temp.confere('base confere: ajusta e informa anterior/novo', 'QUANTIDADE_AJUSTADA|100|90|90',
  (pg_temp.r('ok')->>'code') || '|' || (pg_temp.r('ok')->>'quantidade_anterior') || '|' || (pg_temp.r('ok')->>'quantidade_nova')
  || '|' || (SELECT animal_count::text FROM lots WHERE id = :'l1'));

-- 2) reenvio com a mesma chave depois de OUTRO aparelho mover cabeças (morte de 5): idempotente, nada muda
SELECT set_config('app.ajuste_lotes', 'on', true);
UPDATE lots SET animal_count = 85 WHERE id = :'l1';
SELECT set_config('app.ajuste_lotes', '', true);
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('reenvio', ajustar_quantidade_lote(:'l1', 90, 'contagem', 100, 'k-1'));
RESET ROLE;
SELECT pg_temp.confere('reenvio (resposta perdida): IDEMPOTENT, não sobrescreve o movimento do outro aparelho', 'IDEMPOTENT|85',
  (pg_temp.r('reenvio')->>'code') || '|' || (SELECT animal_count::text FROM lots WHERE id = :'l1'));

-- 3) base antiga com chave nova: conflito claro, não grava e não registra a chave
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('conflito', ajustar_quantidade_lote(:'l1', 70, 'recontagem', 100, 'k-2'));
RESET ROLE;
SELECT pg_temp.confere('base diferente: CONFLITO_QUANTIDADE sem gravar', 'CONFLITO_QUANTIDADE|85|85|false',
  (pg_temp.r('conflito')->>'code') || '|' || (pg_temp.r('conflito')->>'quantidade_atual') || '|' || (SELECT animal_count::text FROM lots WHERE id = :'l1')
  || '|' || (pg_temp.r('conflito')->>'success'));
SELECT pg_temp.confere('conflito não registra a chave', '0',
  (SELECT count(*)::text FROM lot_ajustes_quantidade WHERE idempotency_key = 'k-2'));

-- 4) depois de rebasear na contagem atual, a mesma chave funciona
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('rebase', ajustar_quantidade_lote(:'l1', 70, 'recontagem', 85, 'k-2'));
RESET ROLE;
SELECT pg_temp.confere('rebaseado na contagem atual: ajusta', 'QUANTIDADE_AJUSTADA|70',
  (pg_temp.r('rebase')->>'code') || '|' || (SELECT animal_count::text FROM lots WHERE id = :'l1'));

-- 5) app antigo (sem base nem chave): comportamento de antes
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('antigo', ajustar_quantidade_lote(:'l2', 25, 'contagem'));
RESET ROLE;
SELECT pg_temp.confere('sem base nem chave: ajusta como antes', 'QUANTIDADE_AJUSTADA|25',
  (pg_temp.r('antigo')->>'code') || '|' || (SELECT animal_count::text FROM lots WHERE id = :'l2'));

-- 6) chave de um lote usada em outro
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('chave_outro', ajustar_quantidade_lote(:'l2', 30, NULL, NULL, 'k-1'));
RESET ROLE;
SELECT pg_temp.confere('chave já usada em outro lote', 'DADOS_INVALIDOS|25',
  (pg_temp.r('chave_outro')->>'code') || '|' || (SELECT animal_count::text FROM lots WHERE id = :'l2'));

-- 7) permissão vem antes da chave: capataz de outro retiro não descobre ajuste alheio
SELECT pg_temp.como(:'f2');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('alheio', ajustar_quantidade_lote(:'l2', 1, NULL, 25, 'k-1'));
RESET ROLE;
SELECT pg_temp.confere('capataz de outro retiro: PERMISSAO_NEGADA', 'PERMISSAO_NEGADA', pg_temp.r('alheio')->>'code');

-- 8) lote arquivado: recusa e não registra a chave
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('arq', ajustar_quantidade_lote(:'lx', 3, NULL, 0, 'k-3'));
RESET ROLE;
SELECT pg_temp.confere('arquivado: LOTE_ARQUIVADO sem registrar a chave', 'LOTE_ARQUIVADO|0',
  (pg_temp.r('arq')->>'code') || '|' || (SELECT count(*)::text FROM lot_ajustes_quantidade WHERE idempotency_key = 'k-3'));

-- 9) validações
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('neg', ajustar_quantidade_lote(:'l2', -1, NULL, 25, 'k-4'));
SELECT pg_temp.guarda('base_neg', ajustar_quantidade_lote(:'l2', 5, NULL, -3, 'k-5'));
RESET ROLE;
SELECT pg_temp.confere('quantidade negativa',  'DADOS_INVALIDOS', pg_temp.r('neg')->>'code');
SELECT pg_temp.confere('base negativa',        'DADOS_INVALIDOS', pg_temp.r('base_neg')->>'code');

-- 10) privilégios: a tabela de chaves só é acessível pela função; anon não executa
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('authenticated não lê a tabela de chaves', '42501', pg_temp.tenta('SELECT * FROM lot_ajustes_quantidade'));
SELECT pg_temp.confere('authenticated não escreve na tabela de chaves', '42501',
  pg_temp.tenta(format('DELETE FROM lot_ajustes_quantidade WHERE lot_id = %L', :'l1')));
RESET ROLE;
SELECT pg_temp.confere('anon não executa a função; authenticated executa', 'false|true',
  has_function_privilege('anon', 'public.ajustar_quantidade_lote(uuid,integer,text,integer,text)', 'EXECUTE')::text || '|' ||
  has_function_privilege('authenticated', 'public.ajustar_quantidade_lote(uuid,integer,text,integer,text)', 'EXECUTE')::text);
SELECT pg_temp.confere('a assinatura antiga (3 argumentos) deixou de existir', '0',
  (SELECT count(*)::text FROM pg_proc WHERE proname = 'ajustar_quantidade_lote' AND pronargs = 3));

-- 11) motivo gravado; reenvio vence o arquivamento posterior; excluir o lote leva as chaves junto
SELECT pg_temp.confere('motivo e quantidades registrados', 'contagem|90|100',
  (SELECT motivo || '|' || quantidade_nova || '|' || quantidade_anterior FROM lot_ajustes_quantidade WHERE idempotency_key = 'k-1'));
SELECT set_config('app.ajuste_lotes', 'on', true);
UPDATE lots SET animal_count = 0, arquivado_em = now() WHERE id = :'l1';
SELECT set_config('app.ajuste_lotes', '', true);
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('reenvio_arquivado', ajustar_quantidade_lote(:'l1', 90, 'contagem', 100, 'k-1'));
RESET ROLE;
SELECT pg_temp.confere('reenvio de ajuste já aplicado vence o arquivamento posterior', 'IDEMPOTENT', pg_temp.r('reenvio_arquivado')->>'code');
DELETE FROM lots WHERE id = :'l1';
SELECT pg_temp.confere('excluir o lote leva as chaves de ajuste (cascade)', '0',
  (SELECT count(*)::text FROM lot_ajustes_quantidade WHERE lot_id = :'l1'));

\ir replica_local/fim.sql
