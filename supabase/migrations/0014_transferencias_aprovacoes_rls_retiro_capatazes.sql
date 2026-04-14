-- Permite que qualquer perfil vinculado ao retiro destino (retiro_capatazes)
-- veja e atualize aprovações, não apenas o usuário gravado em capataz_id.

DROP POLICY IF EXISTS "transferencias_aprovacoes_select" ON public.transferencias_aprovacoes;
CREATE POLICY "transferencias_aprovacoes_select"
  ON public.transferencias_aprovacoes
  FOR SELECT
  TO authenticated
  USING (
    (capataz_id = auth.uid())
    OR (
      EXISTS (
        SELECT 1
        FROM public.retiro_capatazes rc
        WHERE rc.profile_id = auth.uid()
          AND rc.retiro_id = transferencias_aprovacoes.retiro_destino_id
      )
    )
    OR (
      EXISTS (
        SELECT 1
        FROM public.transferencias t
        WHERE t.id = transferencias_aprovacoes.transferencia_id
          AND t.usuario_id = auth.uid()
      )
    )
    OR (
      (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
        = ANY (ARRAY['admin'::text, 'controller'::text])
    )
  );

DROP POLICY IF EXISTS "transferencias_aprovacoes_update" ON public.transferencias_aprovacoes;
CREATE POLICY "transferencias_aprovacoes_update"
  ON public.transferencias_aprovacoes
  FOR UPDATE
  TO authenticated
  USING (
    (capataz_id = auth.uid())
    OR (
      EXISTS (
        SELECT 1
        FROM public.retiro_capatazes rc
        WHERE rc.profile_id = auth.uid()
          AND rc.retiro_id = transferencias_aprovacoes.retiro_destino_id
      )
    )
    OR (
      (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
        = ANY (ARRAY['admin'::text, 'controller'::text])
    )
  )
  WITH CHECK (
    (capataz_id = auth.uid())
    OR (
      EXISTS (
        SELECT 1
        FROM public.retiro_capatazes rc
        WHERE rc.profile_id = auth.uid()
          AND rc.retiro_id = transferencias_aprovacoes.retiro_destino_id
      )
    )
    OR (
      (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
        = ANY (ARRAY['admin'::text, 'controller'::text])
    )
  );
