-- =============================================================================
-- 0033 — Um lote ativo por pasto e animal_count nunca negativo
--        (CONTRATO.md, seção 1, regras 1 e 2)
-- =============================================================================
--
-- * CHECK lots.animal_count >= 0.
-- * Índice único parcial lots_um_ativo_por_pasto: no máximo um lote com
--   arquivado_em IS NULL por pasto. Violação → erro 23505 com o nome do índice;
--   o front mostra "Este pasto já tem um lote ativo. Transfira ou arquive o lote
--   atual antes."
--
-- ATENÇÃO — PRÉ-REQUISITO DE DEPLOY
--   Em 17/11/2026 havia 7 pastos com 2 lotes ativos em produção (lista no PR).
--   Este arquivo NÃO junta nem arquiva lotes sozinho: se ainda houver pastos
--   assim, ele PARA com uma mensagem listando pasto e lotes. Resolva cada caso
--   no app (transferir, juntar ou arquivar) e rode de novo.
-- =============================================================================

SET search_path = public;

-- ─── animal_count >= 0 ──────────────────────────────────────────────────────
DO $$
DECLARE v_neg int;
BEGIN
  SELECT count(*) INTO v_neg FROM lots WHERE animal_count < 0;
  IF v_neg > 0 THEN
    RAISE EXCEPTION 'Há % lote(s) com animal_count negativo. Corrija antes de aplicar a 0033.', v_neg;
  END IF;
END $$;

ALTER TABLE public.lots
  ADD CONSTRAINT lots_animal_count_nao_negativo CHECK (animal_count >= 0);

-- ─── Um lote ativo por pasto ────────────────────────────────────────────────
DO $$
DECLARE
  v_lista text;
  v_qtd   int;
BEGIN
  SELECT count(*),
         string_agg(format('  - pasto "%s" (%s): %s', pasto, pasture_id, lotes), E'\n' ORDER BY pasto)
  INTO v_qtd, v_lista
  FROM (
    SELECT p.name AS pasto, l.pasture_id,
           string_agg(format('"%s" [%s] %s animais', l.name, l.id, l.animal_count), '; ' ORDER BY l.created_at) AS lotes
    FROM lots l
    JOIN pastures p ON p.id = l.pasture_id
    WHERE l.arquivado_em IS NULL AND l.pasture_id IS NOT NULL
    GROUP BY p.name, l.pasture_id
    HAVING count(*) > 1
  ) dup;

  IF v_qtd > 0 THEN
    RAISE EXCEPTION E'0033 abortada: % pasto(s) com mais de um lote ativo. Resolva no app antes do deploy:\n%', v_qtd, v_lista;
  END IF;
END $$;

CREATE UNIQUE INDEX lots_um_ativo_por_pasto
  ON public.lots (pasture_id)
  WHERE arquivado_em IS NULL AND pasture_id IS NOT NULL;

COMMENT ON INDEX public.lots_um_ativo_por_pasto IS
  'Regra de negócio: um pasto tem no máximo um lote ativo (não arquivado). Ver CONTRATO.md, seção 1.';
