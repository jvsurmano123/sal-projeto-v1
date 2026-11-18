-- 0044_estoque_so_por_rpc.sql — o estoque só muda pelas funções do app (issue #43)
--
-- PROBLEMA
--   A 0036/0039 puseram o estoque dentro de RPCs (criar_batida, excluir_batida,
--   registrar_entrada_estoque, ajustar_estoque) com FOR UPDATE e livro-caixa
--   (estoque_movimentos). Mas `authenticated` ainda tinha INSERT/UPDATE/DELETE direto
--   em supplement_ingredients, supplement_batches e supplement_batch_ingredients:
--   qualquer membro da fazenda (inclusive vaqueiro) podia dar PATCH em current_stock
--   ou criar "batida" sem baixa, sem rastro e sem checagem de saldo.
--
-- DECISÃO (com base no que o app realmente grava, mapeado em src/)
--   * supplement_batches / supplement_batch_ingredients: o app NUNCA escreve direto
--     (criar_batida e excluir_batida são SECURITY DEFINER do postgres). REVOKE de
--     INSERT e DELETE de `authenticated` nas duas tabelas. UPDATE já não tinha policy.
--   * supplement_ingredients: o app ESCREVE direto no cadastro do insumo
--     (supplementsService.criarInsumo / atualizarInsumo / excluirInsumo: nome, custo,
--     mínimo, e o "estoque inicial" na criação). Por isso NÃO se revoga a tabela
--     inteira: o que se protege é a COLUNA current_stock, por trigger.
--       - BEFORE UPDATE OF current_stock: quem chama como `authenticated`/`anon`
--         (PostgREST) é barrado (42501). As RPCs são SECURITY DEFINER, rodam como o
--         dono (postgres) e passam; migrations e service_role também.
--         A função do trigger NÃO pode ser SECURITY DEFINER: current_user precisa
--         ser o papel efetivo de quem escreve.
--       - BEFORE INSERT: estoque inicial <> 0 só passa para admin/controller (os mesmos
--         cargos de registrar_entrada_estoque/ajustar_estoque). Antes, qualquer membro
--         (inclusive vaqueiro) criava insumo já com saldo arbitrário, contornando essa regra.
--         Estoque negativo já é barrado por CHECK da tabela (23514). A tela só oferece o campo
--         "Estoque inicial" a esses cargos.
--       - AFTER INSERT: se o insumo nasce com estoque inicial <> 0 por um usuário logado
--         (tela de cadastro), grava a entrada correspondente em estoque_movimentos, para o livro-caixa
--         fechar com current_stock desde o início.
--   * DELETE de insumo (só admin, policy existente) fica como está: apagar insumo
--     leva o histórico por cascata, tema da issue do histórico, fora desta migração.
--
-- Nada disto foi aplicado em produção ainda, por isso a migração foi editada (não há 0044b).
-- Idempotente: pode ser reaplicada. Rollback: DROP TRIGGER/FUNCTION abaixo e
-- GRANT INSERT, DELETE nas duas tabelas de batida.

SET search_path = public;

-- 1. Batidas: só pelas RPCs ---------------------------------------------------
REVOKE INSERT, DELETE ON public.supplement_batches           FROM authenticated;
REVOKE INSERT, DELETE ON public.supplement_batch_ingredients FROM authenticated;
-- anon já só tem SELECT; reforça sem efeito colateral.
REVOKE INSERT, UPDATE, DELETE ON public.supplement_batches, public.supplement_batch_ingredients FROM anon;
-- SELECT permanece: as telas de Estoque/Fabricação leem direto.

-- 2. Guarda de current_stock ---------------------------------------------------
CREATE OR REPLACE FUNCTION public._proteger_estoque()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  -- Sem SECURITY DEFINER de propósito: dentro das RPCs (definer postgres)
  -- current_user = postgres e passa; no PostgREST = authenticated/anon e é barrado.
  IF current_user IN ('authenticated', 'anon') THEN
    RAISE EXCEPTION 'O estoque só muda pelas funções do app (batida, entrada e ajuste).'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public._proteger_estoque() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS supplement_ingredients_estoque_so_por_rpc ON public.supplement_ingredients;
CREATE TRIGGER supplement_ingredients_estoque_so_por_rpc
  BEFORE UPDATE OF current_stock ON public.supplement_ingredients
  FOR EACH ROW
  WHEN (OLD.current_stock IS DISTINCT FROM NEW.current_stock)
  EXECUTE FUNCTION public._proteger_estoque();

-- 2b. Estoque inicial só para quem pode dar entrada de estoque -----------------
-- Sem SECURITY DEFINER (current_user = papel de quem escreve). get_user_role é a mesma
-- função usada pelas policies. service_role/postgres/migrations passam.
CREATE OR REPLACE FUNCTION public._proteger_estoque_inicial()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon')
     AND COALESCE(NEW.current_stock, 0) <> 0
     AND COALESCE(get_user_role(auth.uid()), '') NOT IN ('admin', 'controller') THEN
    RAISE EXCEPTION 'Só admin ou controlador define estoque inicial; use a entrada de estoque.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public._proteger_estoque_inicial() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS supplement_ingredients_estoque_inicial_guarda ON public.supplement_ingredients;
CREATE TRIGGER supplement_ingredients_estoque_inicial_guarda
  BEFORE INSERT ON public.supplement_ingredients
  FOR EACH ROW
  EXECUTE FUNCTION public._proteger_estoque_inicial();

-- 3. Estoque inicial no cadastro vira movimento de entrada ----------------------
CREATE OR REPLACE FUNCTION public._registrar_estoque_inicial()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  -- Só quando há usuário logado (cadastro pelo app). Cargas de migração/service_role
  -- (auth.uid() nulo) não inventam movimento.
  IF COALESCE(NEW.current_stock, 0) <> 0 AND auth.uid() IS NOT NULL THEN
    INSERT INTO estoque_movimentos (farm_id, ingredient_id, tipo, quantidade, saldo_apos, observacao, created_by)
    VALUES (NEW.farm_id, NEW.id, 'entrada', NEW.current_stock, NEW.current_stock, 'Estoque inicial do cadastro', auth.uid());
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public._registrar_estoque_inicial() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS supplement_ingredients_estoque_inicial ON public.supplement_ingredients;
CREATE TRIGGER supplement_ingredients_estoque_inicial
  AFTER INSERT ON public.supplement_ingredients
  FOR EACH ROW
  EXECUTE FUNCTION public._registrar_estoque_inicial();
