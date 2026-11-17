-- Fecha um teste: mostra a tabela de resultados, falha se algum cenário não bateu
-- e desfaz tudo (ROLLBACK). Incluído (\ir) no fim de cada teste.
RESET ROLE;

SELECT n, teste, esperado, obtido, (esperado IS NOT DISTINCT FROM obtido) AS ok
FROM resultado ORDER BY n;

DO $$
DECLARE v_falhas int; v_total int;
BEGIN
  SELECT count(*) FILTER (WHERE esperado IS DISTINCT FROM obtido), count(*) INTO v_falhas, v_total FROM resultado;
  IF v_falhas > 0 THEN
    RAISE EXCEPTION 'FALHOU: % de % cenário(s)', v_falhas, v_total;
  END IF;
  RAISE NOTICE 'OK: % cenário(s) passaram', v_total;
END $$;

ROLLBACK;
