-- Keepalive: apenas INSERT (atividade de escrita, sem DELETE)

CREATE OR REPLACE FUNCTION public.keepalive_ping_pong()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public._supabase_keepalive DEFAULT VALUES;
END;
$$;

COMMENT ON FUNCTION public.keepalive_ping_pong() IS 'Apenas insere um ping; evita crescimento sem controle: limpeza manual ou migração futura se necessário.';
