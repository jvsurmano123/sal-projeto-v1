-- 0043 — Fecha o DELETE direto em retiros (issue #40).
--
-- Problema: a policy "Users manage same-farm retiros" (FOR ALL, sem checar cargo) e o
-- GRANT DELETE ao authenticated deixavam qualquer membro da fazenda apagar um retiro
-- pela API, derrubando os pastos em cascata (pastures.retiro_id ON DELETE CASCADE) e
-- desligando os lotes (lots.pasture_id ON DELETE SET NULL), sem desfazer.
--
-- Correção mínima: tira o privilégio DELETE. A exclusão passa a ser só pela RPC
-- excluir_retiro() (0039: SECURITY DEFINER, só admin, recusa retiro com animais ou
-- histórico), que roda como dono da função e não depende desse privilégio.
--
-- Por que NÃO restringir a policy de escrita a admin: as rotas /pastos/* são abertas a
-- admin, controller, foreman e cowboy (permissoes.ts) e PastureRetirosPage/
-- PastureImportacaoPage fazem INSERT/UPDATE em retiros por esses papéis. Trocar a policy
-- por "só admin" quebraria criar/renomear retiro e a importação para eles.
--
-- Idempotente: REVOKE repetido é no-op.

SET search_path = public;

REVOKE DELETE ON public.retiros FROM authenticated;
REVOKE DELETE ON public.retiros FROM anon;
REVOKE DELETE ON public.retiros FROM PUBLIC;
