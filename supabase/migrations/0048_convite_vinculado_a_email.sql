-- 0048: convite vinculado ao e-mail de quem foi convidado (issue #21)
--
-- Problema: o convite era só um link. Quem o obtivesse entrava na fazenda com o
-- cargo do convite (inclusive admin, por até 90 dias), com qualquer e-mail.
--
-- O que muda:
-- * convites ganha `email` (destino) e `aceito_email` (e-mail de quem aceitou).
-- * criar_convite(p_role, p_validade_dias, p_email DEFAULT NULL):
--     - admin/foreman/controller EXIGEM e-mail; admin só vale por até 1 dia;
--     - no máximo 20 convites ativos por fazenda.
-- * handle_new_user (cadastro) e aceitar_convite: se o convite tem e-mail, só vale
--   para esse e-mail (comparação sem maiúsculas) e com o e-mail confirmado.
--   Divergência: o cadastro nasce SEM fazenda e o convite continua valendo;
--   aceitar_convite devolve CONVITE_EMAIL_DIVERGENTE e não altera nada.
--   Convite de admin/foreman/controller sem e-mail (formato antigo) não vale mais.
-- * Todo aceite grava aceito_email e notifica os admins da fazenda (tipo
--   'convite_aceito').
--
-- Retrocompatibilidade: o app antigo chama criar_convite(p_role, p_validade_dias);
-- o 3º parâmetro tem DEFAULT NULL, então cowboy/supplementer continuam funcionando
-- sem mudança. Para admin/foreman/controller o app antigo recebe a mensagem
-- "informe o e-mail" (é o objetivo da correção). Convites ativos hoje: nenhum.
-- Idempotente.

ALTER TABLE public.convites ADD COLUMN IF NOT EXISTS email text;
ALTER TABLE public.convites ADD COLUMN IF NOT EXISTS aceito_email text;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'convites_email_formato' AND conrelid = 'public.convites'::regclass) THEN
    ALTER TABLE public.convites ADD CONSTRAINT convites_email_formato
      CHECK (email IS NULL OR (email = lower(btrim(email)) AND email ~ '^[^@[:space:]]+@[^@[:space:]]+$'));
  END IF;
END $$;

COMMENT ON COLUMN public.convites.email IS 'E-mail (minúsculo) a quem o convite se destina. Obrigatório para admin/foreman/controller.';
COMMENT ON COLUMN public.convites.aceito_email IS 'E-mail da conta que aceitou o convite (auditoria).';

-- notificacoes.tipo tem CHECK: acrescenta 'convite_aceito' (mantém os 4 tipos atuais)
ALTER TABLE public.notificacoes DROP CONSTRAINT IF EXISTS notificacoes_tipo_check;
ALTER TABLE public.notificacoes ADD CONSTRAINT notificacoes_tipo_check
  CHECK (tipo::text = ANY (ARRAY['transferencia_pendente', 'transferencia_aprovada', 'transferencia_rejeitada',
                                 'transferencia_cancelada', 'convite_aceito']));

-- ─── Notifica os admins da fazenda quando um convite é aceito ───────────────
CREATE OR REPLACE FUNCTION public._notificar_convite_aceito(p_convite_id uuid, p_user_id uuid, p_email text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_convite record;
BEGIN
  SELECT * INTO v_convite FROM convites WHERE id = p_convite_id;
  IF NOT FOUND THEN RETURN; END IF;

  INSERT INTO notificacoes (usuario_id, tipo, titulo, mensagem, metadados)
  SELECT p.id, 'convite_aceito', 'Convite aceito',
         format('%s entrou na fazenda com o cargo %s.', COALESCE(p_email, 'Alguém'), v_convite.role),
         jsonb_build_object('convite_id', v_convite.id, 'usuario_id', p_user_id, 'email', p_email, 'cargo', v_convite.role)
  FROM profiles p
  WHERE p.farm_id = v_convite.farm_id AND p.role = 'admin' AND p.id <> p_user_id;
END;
$$;
REVOKE ALL ON FUNCTION public._notificar_convite_aceito(uuid, uuid, text) FROM PUBLIC, anon, authenticated;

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
  v_email   text  := lower(btrim(COALESCE(NEW.email, '')));
  v_convite record;
  v_farm_id uuid;
  v_vale    boolean;
BEGIN
  -- 1. Convite válido PARA ESTE E-MAIL: entra na fazenda com o papel do convite
  IF v_token IS NOT NULL THEN
    SELECT * INTO v_convite FROM convites
    WHERE token = v_token AND usado_em IS NULL AND revogado_em IS NULL AND expira_em > now()
    FOR UPDATE;

    IF FOUND THEN
      IF v_convite.email IS NOT NULL THEN
        v_vale := v_email = v_convite.email AND NEW.email_confirmed_at IS NOT NULL;
      ELSE
        -- sem e-mail só vale para cargos de campo (convites antigos de chefia não valem mais)
        v_vale := v_convite.role NOT IN ('admin', 'foreman', 'controller');
      END IF;

      IF v_vale THEN
        INSERT INTO profiles (id, full_name, role, farm_id)
        VALUES (NEW.id, v_nome, v_convite.role, v_convite.farm_id)
        ON CONFLICT (id) DO NOTHING;

        UPDATE convites SET usado_por = NEW.id, usado_em = now(), aceito_email = NULLIF(v_email, '')
        WHERE id = v_convite.id;
        PERFORM public._notificar_convite_aceito(v_convite.id, NEW.id, NULLIF(v_email, ''));
        RETURN NEW;
      END IF;
      -- e-mail diferente: segue o cadastro sem fazenda; o convite continua válido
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

-- ─── criar_convite ──────────────────────────────────────────────────────────
-- A assinatura antiga (text, integer) sai: com o 3º parâmetro opcional ela
-- viraria ambígua. Chamadas antigas (p_role, p_validade_dias) caem na nova.
DROP FUNCTION IF EXISTS public.criar_convite(text, integer);

CREATE OR REPLACE FUNCTION public.criar_convite(
  p_role text DEFAULT 'cowboy',
  p_validade_dias integer DEFAULT 7,
  p_email text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid    uuid := auth.uid();
  v_role   text;
  v_farm   uuid;
  v_papel  text := COALESCE(p_role, 'cowboy');
  v_dias   integer := COALESCE(p_validade_dias, 7);
  v_email  text := NULLIF(lower(btrim(COALESCE(p_email, ''))), '');
  v_novo   record;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_AUTENTICADO', 'message', 'Usuário não autenticado.');
  END IF;
  SELECT role, farm_id INTO v_role, v_farm FROM profiles WHERE id = v_uid;
  IF v_role IS DISTINCT FROM 'admin' OR v_farm IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Apenas administradores podem convidar.');
  END IF;
  IF v_papel NOT IN ('admin', 'foreman', 'cowboy', 'supplementer', 'controller') THEN
    RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'Cargo inválido.');
  END IF;
  IF v_dias NOT BETWEEN 1 AND 90 THEN
    RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'A validade precisa ser de 1 a 90 dias.');
  END IF;
  IF v_email IS NOT NULL AND v_email !~ '^[^@[:space:]]+@[^@[:space:]]+$' THEN
    RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'E-mail inválido.');
  END IF;
  IF v_papel IN ('admin', 'foreman', 'controller') AND v_email IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS',
      'message', 'Para convidar administrador, capataz ou controlador, informe o e-mail da pessoa.');
  END IF;
  IF v_papel = 'admin' AND v_dias > 1 THEN
    RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS',
      'message', 'Convite de administrador vale no máximo 1 dia.');
  END IF;

  -- trava a fazenda para o limite não ser furado por duas chamadas simultâneas
  PERFORM 1 FROM farms WHERE id = v_farm FOR UPDATE;
  IF (SELECT count(*) FROM convites
      WHERE farm_id = v_farm AND usado_em IS NULL AND revogado_em IS NULL AND expira_em > now()) >= 20 THEN
    RETURN jsonb_build_object('success', false, 'code', 'LIMITE_CONVITES',
      'message', 'Há convites demais em aberto. Revogue alguns antes de criar outro.');
  END IF;

  INSERT INTO convites (farm_id, role, created_by, expira_em, email)
  VALUES (v_farm, v_papel, v_uid, now() + make_interval(days => v_dias), v_email)
  RETURNING id, token, expira_em INTO v_novo;

  RETURN jsonb_build_object('success', true, 'code', 'CONVITE_CRIADO', 'message', 'Convite criado.',
    'convite_id', v_novo.id, 'token', v_novo.token, 'expira_em', v_novo.expira_em, 'email', v_email);
END;
$$;

REVOKE ALL ON FUNCTION public.criar_convite(text, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.criar_convite(text, integer, text) TO authenticated, service_role;

-- ─── aceitar_convite ────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.aceitar_convite(p_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid       uuid := auth.uid();
  v_perfil    record;
  v_convite   record;
  v_email     text;
  v_confirmou timestamptz;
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

  SELECT lower(btrim(COALESCE(email, ''))), email_confirmed_at INTO v_email, v_confirmou
  FROM auth.users WHERE id = v_uid;

  IF v_convite.email IS NULL AND v_convite.role IN ('admin', 'foreman', 'controller') THEN
    -- convite de chefia no formato antigo (sem e-mail): não vale mais
    RETURN jsonb_build_object('success', false, 'code', 'CONVITE_INVALIDO',
      'message', 'Convite inválido, expirado ou já usado. Peça um novo convite ao administrador.');
  END IF;

  IF v_convite.email IS NOT NULL AND (v_email IS DISTINCT FROM v_convite.email OR v_confirmou IS NULL) THEN
    RETURN jsonb_build_object('success', false, 'code', 'CONVITE_EMAIL_DIVERGENTE',
      'message', 'Este convite foi feito para outro e-mail. Entre com o e-mail que recebeu o convite ou peça um novo link ao administrador.');
  END IF;

  INSERT INTO profiles (id, role, farm_id) VALUES (v_uid, v_convite.role, v_convite.farm_id)
  ON CONFLICT (id) DO UPDATE SET role = EXCLUDED.role, farm_id = EXCLUDED.farm_id;

  -- Vínculos de capataz de uma fazenda antiga não valem na nova
  DELETE FROM retiro_capatazes WHERE profile_id = v_uid;

  UPDATE convites SET usado_por = v_uid, usado_em = now(), aceito_email = NULLIF(v_email, '')
  WHERE id = v_convite.id;
  PERFORM public._notificar_convite_aceito(v_convite.id, v_uid, NULLIF(v_email, ''));

  RETURN jsonb_build_object('success', true, 'code', 'CONVITE_ACEITO', 'message', 'Convite aceito. Bem-vindo à fazenda!',
    'farm_id', v_convite.farm_id, 'role', v_convite.role);
END;
$$;
REVOKE ALL ON FUNCTION public.aceitar_convite(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.aceitar_convite(text) TO authenticated, service_role;
