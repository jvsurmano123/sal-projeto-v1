-- =============================================================================
-- 0035 — Segurança de perfis, fazendas e convites (CONTRATO.md, seções 5 e 7)
-- =============================================================================
--
-- * profiles: o cliente só faz UPDATE em full_name e theme_preference. INSERT
--   direto é revogado (o trigger handle_new_user cria o perfil). Papel e fazenda
--   só mudam por RPC (criar_fazenda, aceitar_convite, atualizar_cargo_membro,
--   remover_membro_equipe).
--   Policies removidas: "Users insert own profile" (sem INSERT não serve) e
--   "Admins update same-farm profiles" (com o REVOKE de colunas ela só deixaria o
--   admin renomear outros membros; cargo muda pela RPC).
-- * handle_new_user: lê full_name, invite_token e farm_name do raw_user_meta_data.
--   Sem convite nem fazenda, o perfil nasce com role 'cowboy' e sem fazenda
--   (antes nascia 'admin').
-- * Tabela convites + RLS (só o admin da fazenda vê e revoga).
-- * RPCs: criar_fazenda, criar_convite, revogar_convite, aceitar_convite.
-- * atualizar_cargo_membro valida o cargo e, se o novo cargo não for 'foreman',
--   apaga os vínculos do usuário em retiro_capatazes; remover_membro_equipe
--   limpa retiro_capatazes. Sem sessão, todas as RPCs devolvem NAO_AUTENTICADO.
-- * Remove a policy "System insert notificacoes" (WITH CHECK true).
-- * Policy de admin em retiro_capatazes passa a exigir retiro (e perfil) da
--   fazenda do admin.
-- * Limpeza: apaga vínculos em retiro_capatazes cujo perfil não é da fazenda do
--   retiro (em 17/11/2026 eram 12: 11 capatazes já sem fazenda e 1 admin de outra
--   fazenda). São vínculos que sobraram de remoções antigas.
-- =============================================================================

SET search_path = public;

-- ─── Privilégios de profiles ────────────────────────────────────────────────
REVOKE INSERT, UPDATE ON public.profiles FROM anon, authenticated;
GRANT UPDATE (full_name, theme_preference) ON public.profiles TO authenticated;

DROP POLICY IF EXISTS "Users insert own profile" ON public.profiles;
DROP POLICY IF EXISTS "Admins update same-farm profiles" ON public.profiles;
-- Fica: "Users update own profile" (id = auth.uid()), limitada às duas colunas acima.

-- ─── Convites ───────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.convites (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  farm_id     uuid NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
  -- 64 caracteres hex (dois UUID v4 aleatórios): não dá para adivinhar
  token       text NOT NULL UNIQUE
              DEFAULT replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
  role        text NOT NULL DEFAULT 'cowboy'
              CHECK (role IN ('admin', 'foreman', 'cowboy', 'supplementer', 'controller')),
  created_by  uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  expira_em   timestamptz NOT NULL DEFAULT now() + interval '7 days',
  usado_por   uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  usado_em    timestamptz,
  revogado_em timestamptz
);

CREATE INDEX IF NOT EXISTS convites_farm_idx ON public.convites (farm_id, created_at DESC);

ALTER TABLE public.convites ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.convites FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.convites TO authenticated;
GRANT UPDATE (revogado_em) ON public.convites TO authenticated;
GRANT ALL ON public.convites TO service_role;

CREATE POLICY "Admin vê convites da fazenda" ON public.convites
  FOR SELECT TO authenticated
  USING (farm_id = get_user_farm_id(auth.uid()) AND get_user_role(auth.uid()) = 'admin');

CREATE POLICY "Admin revoga convites da fazenda" ON public.convites
  FOR UPDATE TO authenticated
  USING (farm_id = get_user_farm_id(auth.uid()) AND get_user_role(auth.uid()) = 'admin')
  WITH CHECK (farm_id = get_user_farm_id(auth.uid()) AND get_user_role(auth.uid()) = 'admin');

-- ─── handle_new_user ────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_meta    jsonb := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
  v_nome    text  := NULLIF(btrim(v_meta->>'full_name'), '');
  v_token   text  := NULLIF(btrim(v_meta->>'invite_token'), '');
  v_fazenda text  := NULLIF(btrim(v_meta->>'farm_name'), '');
  v_convite record;
  v_farm_id uuid;
BEGIN
  -- 1. Convite válido: entra na fazenda do convite com o papel do convite
  IF v_token IS NOT NULL THEN
    SELECT * INTO v_convite FROM convites
    WHERE token = v_token AND usado_em IS NULL AND revogado_em IS NULL AND expira_em > now()
    FOR UPDATE;

    IF FOUND THEN
      INSERT INTO profiles (id, full_name, role, farm_id)
      VALUES (NEW.id, v_nome, v_convite.role, v_convite.farm_id)
      ON CONFLICT (id) DO NOTHING;

      UPDATE convites SET usado_por = NEW.id, usado_em = now() WHERE id = v_convite.id;
      RETURN NEW;
    END IF;
  END IF;

  -- 2. Pediu para criar a fazenda no cadastro: vira admin dela
  IF v_fazenda IS NOT NULL THEN
    INSERT INTO farms (name, owner_id) VALUES (v_fazenda, NEW.id) RETURNING id INTO v_farm_id;
    INSERT INTO profiles (id, full_name, role, farm_id)
    VALUES (NEW.id, v_nome, 'admin', v_farm_id)
    ON CONFLICT (id) DO NOTHING;
    RETURN NEW;
  END IF;

  -- 3. Sem convite nem fazenda: perfil sem fazenda, com o menor papel
  INSERT INTO profiles (id, full_name, role)
  VALUES (NEW.id, v_nome, 'cowboy')
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- ─── criar_fazenda ──────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.criar_fazenda(p_nome text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid     uuid := auth.uid();
  v_perfil  record;
  v_nome    text := NULLIF(btrim(COALESCE(p_nome, '')), '');
  v_farm_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_AUTENTICADO', 'message', 'Usuário não autenticado.');
  END IF;
  IF v_nome IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'Informe o nome da fazenda.');
  END IF;

  SELECT * INTO v_perfil FROM profiles WHERE id = v_uid FOR UPDATE;
  IF FOUND AND v_perfil.farm_id IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'JA_TEM_FAZENDA', 'message', 'Você já faz parte de uma fazenda.');
  END IF;

  INSERT INTO farms (name, owner_id) VALUES (v_nome, v_uid) RETURNING id INTO v_farm_id;

  INSERT INTO profiles (id, role, farm_id) VALUES (v_uid, 'admin', v_farm_id)
  ON CONFLICT (id) DO UPDATE SET role = 'admin', farm_id = EXCLUDED.farm_id;

  -- Vínculos de capataz de uma fazenda antiga não valem na nova
  DELETE FROM retiro_capatazes WHERE profile_id = v_uid;

  RETURN jsonb_build_object('success', true, 'code', 'FAZENDA_CRIADA', 'message', 'Fazenda criada.', 'farm_id', v_farm_id);
END;
$$;

REVOKE ALL ON FUNCTION public.criar_fazenda(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.criar_fazenda(text) TO authenticated, service_role;

-- ─── criar_convite ──────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.criar_convite(p_role text DEFAULT 'cowboy', p_validade_dias integer DEFAULT 7)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid   uuid := auth.uid();
  v_role  text;
  v_farm  uuid;
  v_novo  record;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_AUTENTICADO', 'message', 'Usuário não autenticado.');
  END IF;
  SELECT role, farm_id INTO v_role, v_farm FROM profiles WHERE id = v_uid;
  IF v_role IS DISTINCT FROM 'admin' OR v_farm IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Apenas administradores podem convidar.');
  END IF;
  IF COALESCE(p_role, 'cowboy') NOT IN ('admin', 'foreman', 'cowboy', 'supplementer', 'controller') THEN
    RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'Cargo inválido.');
  END IF;
  IF COALESCE(p_validade_dias, 7) NOT BETWEEN 1 AND 90 THEN
    RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'A validade precisa ser de 1 a 90 dias.');
  END IF;

  INSERT INTO convites (farm_id, role, created_by, expira_em)
  VALUES (v_farm, COALESCE(p_role, 'cowboy'), v_uid, now() + make_interval(days => COALESCE(p_validade_dias, 7)))
  RETURNING id, token, expira_em INTO v_novo;

  RETURN jsonb_build_object('success', true, 'code', 'CONVITE_CRIADO', 'message', 'Convite criado.',
    'convite_id', v_novo.id, 'token', v_novo.token, 'expira_em', v_novo.expira_em);
END;
$$;

REVOKE ALL ON FUNCTION public.criar_convite(text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.criar_convite(text, integer) TO authenticated, service_role;

-- ─── revogar_convite ────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.revogar_convite(p_convite_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid     uuid := auth.uid();
  v_role    text;
  v_farm    uuid;
  v_convite record;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_AUTENTICADO', 'message', 'Usuário não autenticado.');
  END IF;
  SELECT role, farm_id INTO v_role, v_farm FROM profiles WHERE id = v_uid;
  IF v_role IS DISTINCT FROM 'admin' OR v_farm IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Apenas administradores podem revogar convites.');
  END IF;

  SELECT * INTO v_convite FROM convites WHERE id = p_convite_id FOR UPDATE;
  IF NOT FOUND OR v_convite.farm_id IS DISTINCT FROM v_farm THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_ENCONTRADO', 'message', 'Convite não encontrado.');
  END IF;
  IF v_convite.usado_em IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'CONVITE_INVALIDO', 'message', 'Este convite já foi usado.');
  END IF;

  UPDATE convites SET revogado_em = COALESCE(revogado_em, now()) WHERE id = p_convite_id;

  RETURN jsonb_build_object('success', true, 'code', 'CONVITE_REVOGADO', 'message', 'Convite revogado.');
END;
$$;

REVOKE ALL ON FUNCTION public.revogar_convite(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.revogar_convite(uuid) TO authenticated, service_role;

-- ─── aceitar_convite ────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.aceitar_convite(p_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid     uuid := auth.uid();
  v_perfil  record;
  v_convite record;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_AUTENTICADO', 'message', 'Usuário não autenticado.');
  END IF;

  SELECT * INTO v_perfil FROM profiles WHERE id = v_uid FOR UPDATE;
  IF FOUND AND v_perfil.farm_id IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'JA_TEM_FAZENDA', 'message', 'Você já faz parte de uma fazenda.');
  END IF;

  SELECT * INTO v_convite FROM convites
  WHERE token = btrim(COALESCE(p_token, ''))
  FOR UPDATE;

  IF NOT FOUND OR v_convite.usado_em IS NOT NULL OR v_convite.revogado_em IS NOT NULL OR v_convite.expira_em <= now() THEN
    RETURN jsonb_build_object('success', false, 'code', 'CONVITE_INVALIDO',
      'message', 'Convite inválido, expirado ou já usado. Peça um novo convite ao administrador.');
  END IF;

  INSERT INTO profiles (id, role, farm_id) VALUES (v_uid, v_convite.role, v_convite.farm_id)
  ON CONFLICT (id) DO UPDATE SET role = EXCLUDED.role, farm_id = EXCLUDED.farm_id;

  -- Vínculos de capataz de uma fazenda antiga não valem na nova
  DELETE FROM retiro_capatazes WHERE profile_id = v_uid;

  UPDATE convites SET usado_por = v_uid, usado_em = now() WHERE id = v_convite.id;

  RETURN jsonb_build_object('success', true, 'code', 'CONVITE_ACEITO', 'message', 'Convite aceito. Bem-vindo à fazenda!',
    'farm_id', v_convite.farm_id, 'role', v_convite.role);
END;
$$;

REVOKE ALL ON FUNCTION public.aceitar_convite(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.aceitar_convite(text) TO authenticated, service_role;

-- ─── atualizar_cargo_membro (mesma assinatura e retorno json) ───────────────
CREATE OR REPLACE FUNCTION public.atualizar_cargo_membro(p_user_id uuid, p_novo_cargo text)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_farm_id  uuid;
  v_admin_role     text;
  v_target_farm_id uuid;
  v_target_role    text;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN json_build_object('success', false, 'code', 'NAO_AUTENTICADO', 'message', 'Usuário não autenticado.');
  END IF;
  SELECT farm_id, role INTO v_admin_farm_id, v_admin_role FROM profiles WHERE id = auth.uid();

  IF v_admin_role IS DISTINCT FROM 'admin' OR v_admin_farm_id IS NULL THEN
    RETURN json_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Apenas administradores podem alterar cargos.');
  END IF;

  IF p_novo_cargo IS NULL OR p_novo_cargo NOT IN ('admin', 'foreman', 'cowboy', 'supplementer', 'controller') THEN
    RETURN json_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'Cargo inválido.');
  END IF;

  SELECT farm_id, role INTO v_target_farm_id, v_target_role FROM profiles WHERE id = p_user_id FOR UPDATE;

  IF v_target_farm_id IS NULL OR v_target_farm_id <> v_admin_farm_id THEN
    RETURN json_build_object('success', false, 'code', 'NAO_ENCONTRADO', 'message', 'Usuário não pertence à sua fazenda.');
  END IF;

  -- A fazenda não pode ficar sem administrador
  IF v_target_role = 'admin' AND p_novo_cargo <> 'admin' AND NOT EXISTS (
    SELECT 1 FROM profiles WHERE farm_id = v_admin_farm_id AND role = 'admin' AND id <> p_user_id
  ) THEN
    RETURN json_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'A fazenda precisa ter pelo menos um administrador.');
  END IF;

  UPDATE profiles SET role = p_novo_cargo WHERE id = p_user_id;

  -- Só capataz (foreman) fica vinculado a retiros
  IF p_novo_cargo <> 'foreman' THEN
    DELETE FROM retiro_capatazes WHERE profile_id = p_user_id;
  END IF;

  RETURN json_build_object('success', true, 'code', 'CARGO_ATUALIZADO', 'message', 'Cargo atualizado com sucesso.');
END;
$$;

REVOKE ALL ON FUNCTION public.atualizar_cargo_membro(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.atualizar_cargo_membro(uuid, text) TO authenticated, service_role;

-- ─── remover_membro_equipe (mesma assinatura e retorno json) ────────────────
CREATE OR REPLACE FUNCTION public.remover_membro_equipe(p_user_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_farm_id  uuid;
  v_admin_role     text;
  v_target_farm_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN json_build_object('success', false, 'code', 'NAO_AUTENTICADO', 'message', 'Usuário não autenticado.');
  END IF;
  SELECT farm_id, role INTO v_admin_farm_id, v_admin_role FROM profiles WHERE id = auth.uid();

  IF v_admin_role IS DISTINCT FROM 'admin' OR v_admin_farm_id IS NULL THEN
    RETURN json_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Apenas administradores podem remover membros.');
  END IF;

  SELECT farm_id INTO v_target_farm_id FROM profiles WHERE id = p_user_id FOR UPDATE;

  IF v_target_farm_id IS NULL OR v_target_farm_id <> v_admin_farm_id THEN
    RETURN json_build_object('success', false, 'code', 'NAO_ENCONTRADO', 'message', 'Usuário não encontrado ou não pertence à sua fazenda.');
  END IF;

  IF p_user_id = auth.uid() THEN
    RETURN json_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'Você não pode se remover da própria fazenda.');
  END IF;

  DELETE FROM retiro_capatazes WHERE profile_id = p_user_id;
  UPDATE profiles SET farm_id = NULL WHERE id = p_user_id;

  RETURN json_build_object('success', true, 'code', 'MEMBRO_REMOVIDO', 'message', 'Membro removido com sucesso.');
END;
$$;

REVOKE ALL ON FUNCTION public.remover_membro_equipe(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.remover_membro_equipe(uuid) TO authenticated, service_role;

-- ─── Notificações: só as RPCs inserem ───────────────────────────────────────
DROP POLICY IF EXISTS "System insert notificacoes" ON public.notificacoes;

-- ─── retiro_capatazes: admin só mexe nos retiros (e perfis) da própria fazenda
DROP POLICY IF EXISTS "Admins manage same-farm vinculations" ON public.retiro_capatazes;

CREATE POLICY "Admins manage same-farm vinculations" ON public.retiro_capatazes
  AS PERMISSIVE FOR ALL TO authenticated
  USING (
    get_user_role(auth.uid()) = 'admin'
    AND EXISTS (SELECT 1 FROM retiros r WHERE r.id = retiro_capatazes.retiro_id AND r.farm_id = get_user_farm_id(auth.uid()))
  )
  WITH CHECK (
    get_user_role(auth.uid()) = 'admin'
    AND EXISTS (SELECT 1 FROM retiros r WHERE r.id = retiro_capatazes.retiro_id AND r.farm_id = get_user_farm_id(auth.uid()))
    AND EXISTS (SELECT 1 FROM profiles p WHERE p.id = retiro_capatazes.profile_id AND p.farm_id = get_user_farm_id(auth.uid()))
  );

-- ─── Limpeza de vínculos órfãos (perfil fora da fazenda do retiro) ──────────
DELETE FROM public.retiro_capatazes rc
USING public.profiles p, public.retiros r
WHERE p.id = rc.profile_id
  AND r.id = rc.retiro_id
  AND p.farm_id IS DISTINCT FROM r.farm_id;
