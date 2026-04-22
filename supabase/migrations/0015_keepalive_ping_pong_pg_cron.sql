-- Keepalive: escrita e limpeza 2x/dia (pg_cron) para manter atividade no projeto

CREATE EXTENSION IF NOT EXISTS pg_cron;

CREATE TABLE IF NOT EXISTS public._supabase_keepalive (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pinged_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public._supabase_keepalive ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public._supabase_keepalive FROM PUBLIC;

COMMENT ON TABLE public._supabase_keepalive IS 'Uso interno: ping de keepalive (sem dados de negócio).';

CREATE OR REPLACE FUNCTION public.keepalive_ping_pong()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public._supabase_keepalive;
  INSERT INTO public._supabase_keepalive DEFAULT VALUES;
END;
$$;

REVOKE ALL ON FUNCTION public.keepalive_ping_pong() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.keepalive_ping_pong() TO service_role;

-- 06:00 e 18:00 UTC diariamente
SELECT cron.schedule(
  'supabase_keepalive_ping_pong',
  '0 6,18 * * *',
  $$SELECT public.keepalive_ping_pong()$$
);
