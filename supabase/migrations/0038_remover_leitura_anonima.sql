-- #############################################################################
-- #                                                                           #
-- #   0038 — OPCIONAL — VALIDAR O PAINEL EXTERNO ANTES DE APLICAR             #
-- #                                                                           #
-- #   Esta migração corta TODA leitura anônima (role anon) das tabelas e da   #
-- #   função listar_pastures_disponiveis. O Painel externo (painel_farm_id /  #
-- #   painel_profile_id) pode depender dessas leituras sem login.             #
-- #                                                                           #
-- #   Antes de aplicar:                                                       #
-- #     1. Confirme com quem mantém o Painel se ele usa a chave anon para     #
-- #        ler distributions, lots, mortes, pastures, retiros, supplements,   #
-- #        transferencias ou chamar listar_pastures_disponiveis.              #
-- #     2. Se usar, migre o Painel para usuário autenticado ou service_role.  #
-- #     3. Só então aplique este arquivo.                                     #
-- #                                                                           #
-- #   Se não for aplicar agora, MOVA este arquivo para fora de                #
-- #   supabase/migrations/ antes de rodar `supabase db push`.                 #
-- #                                                                           #
-- #############################################################################
--
-- Hoje (17/11/2026) qualquer pessoa com a chave anon (que vai no bundle do app)
-- lê todas as linhas destas tabelas, de todas as fazendas (policies USING true).

SET search_path = public;

DROP POLICY IF EXISTS distributions_anon_select ON public.distributions;
DROP POLICY IF EXISTS lots_anon_select ON public.lots;
DROP POLICY IF EXISTS allow_anon_read_mortes ON public.mortes;
DROP POLICY IF EXISTS pastures_anon_select ON public.pastures;
DROP POLICY IF EXISTS retiros_anon_select ON public.retiros;
DROP POLICY IF EXISTS supplements_anon_select ON public.supplements;
DROP POLICY IF EXISTS transferencias_anon_select ON public.transferencias;

-- Sem sessão, listar_pastures_disponiveis(NULL) devolvia os pastos de todas as fazendas
REVOKE EXECUTE ON FUNCTION public.listar_pastures_disponiveis(uuid) FROM PUBLIC, anon;

-- Funções antigas que alteram dados e ainda estavam abertas para PUBLIC/anon
-- (proacl NULL ou '=X'). Elas não checam sessão; sem login não devem rodar.
REVOKE EXECUTE ON FUNCTION public.registrar_morte(uuid, uuid, integer, date, text, uuid, text, text, text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.registrar_morte(uuid, uuid, integer, date, text, uuid, text, text, text, text, uuid, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.reverter_morte(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.registrar_morte(uuid, uuid, integer, date, text, uuid, text, text, text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.registrar_morte(uuid, uuid, integer, date, text, uuid, text, text, text, text, uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.reverter_morte(uuid) TO authenticated, service_role;
