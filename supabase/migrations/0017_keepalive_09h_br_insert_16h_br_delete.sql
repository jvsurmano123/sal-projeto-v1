-- Keepalive: INSERT ~9h (Brasília) e DELETE ~16h (Brasília) — crons em UTC: 12:00 e 19:00

SELECT cron.unschedule('supabase_keepalive_ping_pong');

CREATE OR REPLACE FUNCTION public.keepalive_ping_insert()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public._supabase_keepalive DEFAULT VALUES;
END;
$$;

CREATE OR REPLACE FUNCTION public.keepalive_ping_delete()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public._supabase_keepalive;
END;
$$;

REVOKE ALL ON FUNCTION public.keepalive_ping_insert() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.keepalive_ping_delete() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.keepalive_ping_insert() TO service_role;
GRANT EXECUTE ON FUNCTION public.keepalive_ping_delete() TO service_role;

DROP FUNCTION IF EXISTS public.keepalive_ping_pong();

-- 9h America/Sao_Paulo = 12:00 UTC; 16h = 19:00 UTC (sem horário de verão no BR)
SELECT cron.schedule(
  'supabase_keepalive_br_insert_09',
  '0 12 * * *',
  $$SELECT public.keepalive_ping_insert()$$
);

SELECT cron.schedule(
  'supabase_keepalive_br_delete_16',
  '0 19 * * *',
  $$SELECT public.keepalive_ping_delete()$$
);

COMMENT ON FUNCTION public.keepalive_ping_insert() IS 'Keepalive: uma linha por dia ~9h (horário de Brasília, cron em UTC 12:00).';
COMMENT ON FUNCTION public.keepalive_ping_delete() IS 'Keepalive: limpeza diária ~16h (horário de Brasília, cron em UTC 19:00).';
