-- 0045 — farms: versiona as policies que só existiam no banco e deixa o admin da
-- fazenda (não dono) salvar as configurações. Issue #47.
--
-- Problema: a única policy de escrita em `farms` era "Owners can manage their farms"
-- (owner_id = auth.uid()), então um admin que não é o dono recebia "Sem permissão".
-- As duas policies de `farms` também não estavam em nenhuma migration.
--
-- Decisão:
--   1. Versionar as duas policies existentes, idênticas às de produção (idempotente).
--   2. Nova policy de UPDATE para o admin da própria fazenda.
--   3. Privilégio de UPDATE só em name, bag_weight_kg e vehicle_capacity_kg
--      (name conforme a issue #47; o app hoje só grava as duas últimas). Assim ninguém, nem o dono, troca
--      owner_id/painel_farm_id/id pela API (erro 42501). `criar_fazenda` e
--      `handle_new_user` são SECURITY DEFINER e continuam gravando normalmente.
--      INSERT/DELETE seguem como estão (só o dono, pela policy ALL).
-- Nada foi aplicado em produção: a migração foi editada em vez de criar uma nova.
-- Idempotente: pode ser reaplicada.

SET search_path = public;

ALTER TABLE public.farms ENABLE ROW LEVEL SECURITY;

-- 1. Policies existentes em produção (definição idêntica)
DROP POLICY IF EXISTS "Owners and members can view farms" ON public.farms;
CREATE POLICY "Owners and members can view farms" ON public.farms
  AS PERMISSIVE FOR SELECT TO authenticated
  USING (
    owner_id = auth.uid()
    OR id IN (SELECT profiles.farm_id FROM public.profiles WHERE profiles.id = auth.uid())
  );

DROP POLICY IF EXISTS "Owners can manage their farms" ON public.farms;
CREATE POLICY "Owners can manage their farms" ON public.farms
  AS PERMISSIVE FOR ALL TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

-- 2. Admin da própria fazenda atualiza (as colunas são limitadas pelos grants abaixo)
DROP POLICY IF EXISTS "Admins update same-farm farm" ON public.farms;
CREATE POLICY "Admins update same-farm farm" ON public.farms
  AS PERMISSIVE FOR UPDATE TO authenticated
  USING (id = public.get_user_farm_id(auth.uid()) AND public.get_user_role(auth.uid()) = 'admin')
  WITH CHECK (id = public.get_user_farm_id(auth.uid()) AND public.get_user_role(auth.uid()) = 'admin');

-- 3. UPDATE por coluna. O app hoje só envia bag_weight_kg e vehicle_capacity_kg; `name` entra
--    porque a issue #47 propôs (admin pode renomear a fazenda; vaqueiro/capataz não, a policy filtra).
REVOKE UPDATE ON public.farms FROM authenticated;
REVOKE UPDATE ON public.farms FROM anon;
GRANT UPDATE (name, bag_weight_kg, vehicle_capacity_kg) ON public.farms TO authenticated;
