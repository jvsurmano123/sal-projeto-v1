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
-- Relação com a 0029 (branch local fix/fechar-acesso-anonimo; NÃO foi publicada nem aplicada):
-- Essa branch tem supabase/migrations/0029_fechar_acesso_anonimo.sql (+ ADR 0002) e o número
-- 0029 está reservado a ela. Ela é mais ampla que esta migração. O que a 0029 faz:
--   (1) DROP POLICY IF EXISTS das 7 policies de leitura anônima (*_anon_select, allow_anon_read_mortes);
--   (2) REVOKE ALL em TODAS as tabelas e sequências de public para anon;
--   (3) DROP das 3 funções _migration_export_*;
--   (4) REVOKE EXECUTE de PUBLIC/anon + GRANT a authenticated/service_role em 20 funções de public;
--   (5) remove as policies "Public Insert/Read Access" do bucket field_photos.
-- Sobreposição exata com esta 0042: só o item (4) para get_farm_name, listar_mortes,
-- get_user_farm_id e get_user_role (mesmos REVOKE/GRANT; repetir é inofensivo, nesta ordem
-- ou na inversa). A 0029 NÃO troca as policies TO public por TO authenticated e NÃO mexe em
-- _contexto_privilegiado; isso é exclusivo desta 0042.
-- ATENÇÃO: as duas NÃO são equivalentes. A 0029 (item 2) revoga o SELECT que o anon tem hoje nas
-- tabelas, o que derruba qualquer leitura feita com a chave pública, como a do Painel-Maxima-V2
-- (se ele ainda lê pelo anon). Esta 0042 NÃO revoga SELECT de tabela: o anon continua com GRANT e a
-- RLS devolve 0 linhas, sem erro. Antes de aplicar a 0029, confirmar com o dono do Painel; esta
-- 0042 não depende dela. (Se as 7 policies do item 1 já tiverem sumido, o DROP IF EXISTS é no-op;
-- não verificado aqui.) Conferir a 0029 antes de mesclar as duas: se ela recriar policies
-- sem TO authenticated, o teste "nenhuma policy TO public" volta a falhar.
-- Sobre o app: listDeaths (mortalityService) não é chamado por nenhuma tela; o histórico de mortes
-- lê o banco local, então o REVOKE de anon não afeta o app. Para usuário logado nada muda.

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
