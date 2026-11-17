-- =============================================================================
-- 0032a — Preparo dos dados de produção antes das regras novas (17/11/2026)
-- =============================================================================
-- Decisões tomadas com o dono do produto:
--   1. Pastos com mais de um lote ativo: os animais vão para o lote MAIS ANTIGO
--      do pasto (desempate pelo id) e os outros lotes são arquivados com
--      motivo explicando a unificação. O histórico (distribuições, mortes)
--      continua ligado aos lotes arquivados. Sem isso a 0033 aborta.
--   2. Estoque negativo de ingredientes vira 0 (o saldo real será lançado
--      depois pela fazenda). Sem isso, a CHECK da 0036 impede editar esses itens.
--   3. Unidade dos ingredientes: os números sempre foram kg (as batidas
--      descontam kg), então 'ton' passa a 'kg'.
-- Backup completo das tabelas afetadas: schema backup_20261117.
-- Idempotente: rodar de novo não muda nada.
-- =============================================================================

SET search_path = public;

-- ─── 1. Um lote ativo por pasto ──────────────────────────────────────────────
WITH ativos AS (
  SELECT l.*,
         row_number() OVER (PARTITION BY l.pasture_id ORDER BY l.created_at, l.id) AS ordem
  FROM lots l
  WHERE l.arquivado_em IS NULL AND l.pasture_id IS NOT NULL
),
duplicados AS (
  SELECT pasture_id FROM ativos GROUP BY pasture_id HAVING count(*) > 1
),
principal AS (
  SELECT a.* FROM ativos a JOIN duplicados d USING (pasture_id) WHERE a.ordem = 1
),
extras AS (
  SELECT a.* FROM ativos a JOIN duplicados d USING (pasture_id) WHERE a.ordem > 1
),
soma AS (
  SELECT e.pasture_id,
         sum(COALESCE(e.animal_count, 0)) AS animais,
         array_agg(DISTINCT b) FILTER (WHERE b IS NOT NULL) AS racas
  FROM extras e
  LEFT JOIN LATERAL unnest(e.breed_ids) AS b ON true
  GROUP BY e.pasture_id
),
atualiza_principal AS (
  UPDATE lots l
  SET animal_count = COALESCE(l.animal_count, 0) + s.animais,
      breed_ids = CASE
        WHEN s.racas IS NULL THEN l.breed_ids
        ELSE ARRAY(SELECT DISTINCT x FROM unnest(COALESCE(l.breed_ids, '{}') || s.racas) AS x)
      END
  FROM principal p JOIN soma s USING (pasture_id)
  WHERE l.id = p.id
  RETURNING l.id
)
UPDATE lots l
SET animal_count = 0,
    animais_ao_arquivar = 0,
    arquivado_em = now(),
    arquivado_por = NULL,
    motivo_arquivamento = format(
      'Unificado no lote "%s" do mesmo pasto (regra: 1 lote ativo por pasto). Tinha %s animais.',
      btrim(p.name), COALESCE(e.animal_count, 0))
FROM extras e
JOIN principal p USING (pasture_id)
WHERE l.id = e.id
  AND (SELECT count(*) FROM atualiza_principal) >= 0;

-- ─── 2. Estoque negativo → 0 ─────────────────────────────────────────────────
UPDATE supplement_ingredients
SET current_stock = 0, updated_at = now()
WHERE current_stock < 0;

-- ─── 3. Unidade dos ingredientes → kg ────────────────────────────────────────
UPDATE supplement_ingredients
SET unit = 'kg', updated_at = now()
WHERE unit = 'ton';
