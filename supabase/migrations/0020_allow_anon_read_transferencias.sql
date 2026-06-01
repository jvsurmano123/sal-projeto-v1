-- Permite que usuários anônimos (painel de gestão) leiam a tabela transferencias.

GRANT SELECT ON TABLE public.transferencias TO anon;

DROP POLICY IF EXISTS "transferencias_anon_select" ON public.transferencias;

CREATE POLICY "transferencias_anon_select"
  ON public.transferencias FOR SELECT
  TO anon
  USING (true);
