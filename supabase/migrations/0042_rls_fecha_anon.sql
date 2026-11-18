-- =============================================================================
-- 0042 — Fecha o acesso anônimo às funções-guarda (issue #45)
-- =============================================================================
--
-- Problema (verificado só com SELECTs no banco real em 18/11/2026):
--   * get_farm_name e listar_mortes estavam com proacl NULL (EXECUTE para PUBLIC);
--     get_user_farm_id e get_user_role com "=X" (PUBLIC) — todas SECURITY DEFINER,
--     portanto executáveis por anon (advisor anon_security_definer_function_executable).
--   * 36 das 87 policies de public eram TO public (chamam get_user_farm_id /
--     get_user_role), o que impedia o REVOKE simples: o SELECT do anon passaria a
--     falhar com "permission denied for function" em vez de devolver 0 linhas.
--   * _contexto_privilegiado() tratava "sem request.jwt.claims" como privilegiado.
--     Como listar_mortes e get_farm_name usam esse atalho para autorizar, uma chamada
--     sem claims enxergaria mortes/nome de qualquer fazenda. Nenhum chamador legítimo
--     depende disso: as policies sempre passam auth.uid(); os 2 jobs do pg_cron só
--     chamam keepalive_ping_*.
--
-- Ordem (importa): 1) policies -> authenticated; 2) REVOKE; 3) endurecer o atalho.
--
-- Relação com a 0029 (branch fix/fechar-acesso-anonimo, ainda NÃO aplicada, Painel-Maxima-V2):
-- a 0029 também revoga EXECUTE de anon nestas 4 funções (e mais 16) e revoga tabelas de anon.
-- Esta migração é idempotente e compatível: os REVOKE/GRANT são os mesmos; a 0029 não troca
-- policies TO public nem mexe em _contexto_privilegiado. Não altera nada que a 0029 faria.
-- Efeito para o Painel: nenhum além do que a 0029 já previa (anon já não tem policy de leitura desde a 0038).

SET search_path = public;

-- 1) Toda policy de public que vale para PUBLIC passa a valer só para authenticated.
--    Dinâmico para pegar as 36 atuais (e qualquer uma criada depois); reaplicar não faz nada.
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND roles = '{public}'::name[]
  LOOP
    EXECUTE format('ALTER POLICY %I ON %I.%I TO authenticated', r.policyname, r.schemaname, r.tablename);
  END LOOP;
END $$;

-- 2) Só agora fecha as funções (PUBLIC inclusive: duas estavam com proacl NULL).
REVOKE EXECUTE ON FUNCTION public.get_farm_name(uuid)    FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.listar_mortes(uuid)    FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_user_farm_id(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_user_role(uuid)    FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_farm_name(uuid)    TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.listar_mortes(uuid)    TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_user_farm_id(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_user_role(uuid)    TO authenticated, service_role;

-- 3) Atalho privilegiado: só service_role (claim explícita). Sem JWT, claims vazias,
--    {} ou role anon/authenticated => falso. Mantém o ACL (só o dono executa).
CREATE OR REPLACE FUNCTION public._contexto_privilegiado()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT coalesce(
    (NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role') = 'service_role',
    false);
$$;
REVOKE ALL ON FUNCTION public._contexto_privilegiado() FROM PUBLIC, anon, authenticated;

-- Garantia: nenhuma policy de public ficou TO public
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND 'public' = ANY (roles)) THEN
    RAISE EXCEPTION '0042: ainda existem policies TO public em public';
  END IF;
END $$;
