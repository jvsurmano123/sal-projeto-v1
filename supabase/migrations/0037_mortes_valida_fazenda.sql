-- =============================================================================
-- 0037 — Mortes validam a fazenda e o usuário
-- =============================================================================
--
-- Problema (produção, 17/11/2026): registrar_morte (as duas assinaturas) não
-- conferia quem chamava. Qualquer usuário, e até anon (EXECUTE para PUBLIC),
-- podia descontar animais de um lote de QUALQUER fazenda informando p_farm_id e
-- p_lot_id, e gravar p_registered_by com o id de outra pessoa. reverter_morte
-- conferia o admin, mas não tinha search_path fixo nem conferia a fazenda do lote.
--
-- Agora:
--   * registrar_morte (10 e 12 parâmetros, mesma assinatura e mesmos códigos):
--       - sem sessão                                                 → NAO_AUTENTICADO
--       - p_farm_id = get_user_farm_id(auth.uid())                    → senão PERMISSAO_NEGADA
--       - lote da mesma fazenda (travado com FOR UPDATE)            → LOT_NOT_FOUND
--       - capataz só registra em lote de pasto do retiro dele       → PERMISSAO_NEGADA
--       - p_registered_by é ignorado: grava auth.uid() (o nome vem
--         de p_registered_by_name ou do perfil)
--       - chave de idempotência de outra fazenda                     → PERMISSAO_NEGADA
--       - resto igual: IDEMPOTENT, LOTE_ARQUIVADO, MORTE_REGISTRADA e,
--         em erro de banco (ex.: lote ficaria negativo), success:false com o SQLSTATE.
--     A versão de 10 parâmetros só repassa para a de 12.
--   * reverter_morte (mesma assinatura e códigos): admin da fazenda da morte E do
--     lote; search_path fixo; trava morte e lote.
--   * EXECUTE só para authenticated e service_role (anon e PUBLIC revogados).
--
-- As definições atuais de produção estão logo abaixo, comentadas, como
-- referência (a 0031 não foi alterada).
-- =============================================================================

-- =============================================================================
-- REFERÊNCIA — definições de produção ANTES desta migração (pg_get_functiondef,
-- 17/11/2026; md5 conferido em supabase/tests/replica_local/md5_producao.txt).
-- Só comentário: nada neste bloco é executado.
-- =============================================================================
--
-- CREATE OR REPLACE FUNCTION public.registrar_morte(p_farm_id uuid, p_lot_id uuid, p_quantity integer, p_death_date date, p_cause text, p_registered_by uuid, p_registered_by_name text, p_cause_details text DEFAULT NULL::text, p_notes text DEFAULT NULL::text, p_idempotency_key text DEFAULT NULL::text)
--  RETURNS jsonb
--  LANGUAGE plpgsql
--  SECURITY DEFINER
--  SET search_path TO 'public'
-- AS $function$
-- DECLARE
--   v_existing record;
--   v_death_id uuid;
-- BEGIN
--   IF p_idempotency_key IS NOT NULL THEN
--     SELECT id, cause INTO v_existing
--     FROM mortes
--     WHERE idempotency_key = p_idempotency_key
--     LIMIT 1;
--
--     IF FOUND THEN
--       RETURN jsonb_build_object(
--         'success', true,
--         'code', 'IDEMPOTENT',
--         'message', 'Registro de morte ja processado anteriormente',
--         'id', v_existing.id
--       );
--     END IF;
--   END IF;
--
--   IF NOT EXISTS (
--     SELECT 1 FROM lots
--     WHERE id = p_lot_id AND farm_id = p_farm_id
--   ) THEN
--     RETURN jsonb_build_object(
--       'success', false,
--       'code', 'LOT_NOT_FOUND',
--       'message', 'Lote nao encontrado nesta fazenda'
--     );
--   END IF;
--
--   IF EXISTS (SELECT 1 FROM lots WHERE id = p_lot_id AND arquivado_em IS NOT NULL) THEN
--     RETURN jsonb_build_object(
--       'success', false,
--       'code', 'LOTE_ARQUIVADO',
--       'message', 'Este lote está arquivado. Desarquive o lote antes de registrar mortes.'
--     );
--   END IF;
--
--   -- Lote ativo: desconta os animais
--   UPDATE lots
--   SET animal_count = animal_count - p_quantity
--   WHERE id = p_lot_id AND farm_id = p_farm_id;
--
--   IF NOT FOUND THEN
--     RETURN jsonb_build_object(
--       'success', false,
--       'code', 'LOT_NOT_FOUND',
--       'message', 'Lote nao encontrado nesta fazenda'
--     );
--   END IF;
--
--   INSERT INTO mortes (
--     farm_id, lot_id, quantity, death_date,
--     cause, cause_details, notes,
--     registered_by, registered_by_name,
--     idempotency_key
--   ) VALUES (
--     p_farm_id, p_lot_id, p_quantity, p_death_date,
--     p_cause, p_cause_details, p_notes,
--     p_registered_by, p_registered_by_name,
--     p_idempotency_key
--   )
--   RETURNING id INTO v_death_id;
--
--   RETURN jsonb_build_object(
--     'success', true,
--     'code', 'MORTE_REGISTRADA',
--     'message', 'Morte registrada com sucesso',
--     'id', v_death_id
--   );
--
-- EXCEPTION
--   WHEN unique_violation THEN
--     RETURN jsonb_build_object(
--       'success', true,
--       'code', 'IDEMPOTENT',
--       'message', 'Registro ja processado (concorrencia)'
--     );
--   WHEN OTHERS THEN
--     RETURN jsonb_build_object(
--       'success', false,
--       'code', SQLSTATE,
--       'message', SQLERRM
--     );
-- END;
-- $function$
-- ;
-- CREATE OR REPLACE FUNCTION public.registrar_morte(p_farm_id uuid, p_lot_id uuid, p_quantity integer, p_death_date date, p_cause text, p_registered_by uuid, p_registered_by_name text, p_cause_details text DEFAULT NULL::text, p_notes text DEFAULT NULL::text, p_idempotency_key text DEFAULT NULL::text, p_breed_id uuid DEFAULT NULL::uuid, p_sex text DEFAULT NULL::text)
--  RETURNS jsonb
--  LANGUAGE plpgsql
--  SECURITY DEFINER
--  SET search_path TO 'public'
-- AS $function$
-- DECLARE
--   v_existing record;
--   v_death_id uuid;
-- BEGIN
--   IF p_idempotency_key IS NOT NULL THEN
--     SELECT id, cause INTO v_existing
--     FROM mortes
--     WHERE idempotency_key = p_idempotency_key
--     LIMIT 1;
--
--     IF FOUND THEN
--       RETURN jsonb_build_object(
--         'success', true,
--         'code', 'IDEMPOTENT',
--         'message', 'Registro de morte ja processado anteriormente',
--         'id', v_existing.id
--       );
--     END IF;
--   END IF;
--
--   IF NOT EXISTS (
--     SELECT 1 FROM lots
--     WHERE id = p_lot_id AND farm_id = p_farm_id
--   ) THEN
--     RETURN jsonb_build_object(
--       'success', false,
--       'code', 'LOT_NOT_FOUND',
--       'message', 'Lote nao encontrado nesta fazenda'
--     );
--   END IF;
--
--   IF EXISTS (SELECT 1 FROM lots WHERE id = p_lot_id AND arquivado_em IS NOT NULL) THEN
--     RETURN jsonb_build_object(
--       'success', false,
--       'code', 'LOTE_ARQUIVADO',
--       'message', 'Este lote está arquivado. Desarquive o lote antes de registrar mortes.'
--     );
--   END IF;
--
--   -- Lote ativo: desconta os animais
--   UPDATE lots
--   SET animal_count = animal_count - p_quantity
--   WHERE id = p_lot_id AND farm_id = p_farm_id;
--
--   IF NOT FOUND THEN
--     RETURN jsonb_build_object(
--       'success', false,
--       'code', 'LOT_NOT_FOUND',
--       'message', 'Lote nao encontrado nesta fazenda'
--     );
--   END IF;
--
--   INSERT INTO mortes (
--     farm_id, lot_id, quantity, death_date,
--     cause, cause_details, notes,
--     registered_by, registered_by_name,
--     idempotency_key, breed_id, sex
--   ) VALUES (
--     p_farm_id, p_lot_id, p_quantity, p_death_date,
--     p_cause, p_cause_details, p_notes,
--     p_registered_by, p_registered_by_name,
--     p_idempotency_key, p_breed_id, p_sex
--   )
--   RETURNING id INTO v_death_id;
--
--   RETURN jsonb_build_object(
--     'success', true,
--     'code', 'MORTE_REGISTRADA',
--     'message', 'Morte registrada com sucesso',
--     'id', v_death_id
--   );
--
-- EXCEPTION
--   WHEN unique_violation THEN
--     RETURN jsonb_build_object(
--       'success', true,
--       'code', 'IDEMPOTENT',
--       'message', 'Registro ja processado (concorrencia)'
--     );
--   WHEN OTHERS THEN
--     RETURN jsonb_build_object(
--       'success', false,
--       'code', SQLSTATE,
--       'message', SQLERRM
--     );
-- END;
-- $function$
-- ;
-- CREATE OR REPLACE FUNCTION public.reverter_morte(p_morte_id uuid)
--  RETURNS jsonb
--  LANGUAGE plpgsql
--  SECURITY DEFINER
-- AS $function$
-- DECLARE
--   v_morte RECORD;
--   v_user_role VARCHAR;
--   v_user_farm UUID;
-- BEGIN
--   SELECT get_user_role(auth.uid()), get_user_farm_id(auth.uid())
--   INTO v_user_role, v_user_farm;
--
--   IF v_user_role != 'admin' THEN
--     RETURN jsonb_build_object(
--       'success', false,
--       'code', 'PERMISSAO_NEGADA',
--       'message', 'Apenas administradores podem reverter mortes'
--     );
--   END IF;
--
--   SELECT * INTO v_morte FROM mortes WHERE id = p_morte_id;
--
--   IF v_morte IS NULL THEN
--     RETURN jsonb_build_object(
--       'success', false,
--       'code', 'MORTE_NAO_ENCONTRADA',
--       'message', 'Registro de morte nao encontrado'
--     );
--   END IF;
--
--   IF v_morte.farm_id != v_user_farm THEN
--     RETURN jsonb_build_object(
--       'success', false,
--       'code', 'PERMISSAO_NEGADA',
--       'message', 'Voce nao tem permissao nesta fazenda'
--     );
--   END IF;
--
--   IF EXISTS (SELECT 1 FROM lots WHERE id = v_morte.lot_id AND arquivado_em IS NOT NULL) THEN
--     RETURN jsonb_build_object(
--       'success', false,
--       'code', 'LOTE_ARQUIVADO',
--       'message', 'O lote desta morte está arquivado. Desarquive o lote antes de reverter.'
--     );
--   END IF;
--
--   -- Lote ativo: devolve os animais
--   UPDATE lots
--   SET animal_count = animal_count + v_morte.quantity
--   WHERE id = v_morte.lot_id;
--
--   DELETE FROM mortes WHERE id = p_morte_id;
--
--   RETURN jsonb_build_object(
--     'success', true,
--     'code', 'MORTE_REVERTIDA',
--     'message', 'Morte revertida com sucesso'
--   );
-- END;
-- $function$
-- ;
-- ============================ fim da referência ==============================

SET search_path = public;

-- ─── registrar_morte (12 parâmetros) ────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.registrar_morte(
  p_farm_id uuid,
  p_lot_id uuid,
  p_quantity integer,
  p_death_date date,
  p_cause text,
  p_registered_by uuid,
  p_registered_by_name text,
  p_cause_details text DEFAULT NULL,
  p_notes text DEFAULT NULL,
  p_idempotency_key text DEFAULT NULL,
  p_breed_id uuid DEFAULT NULL,
  p_sex text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid      uuid := auth.uid();
  v_role     text;
  v_farm     uuid;
  v_nome     text;
  v_existing record;
  v_lote     record;
  v_death_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_AUTENTICADO', 'message', 'Usuário não autenticado.');
  END IF;
  SELECT role, farm_id, full_name INTO v_role, v_farm, v_nome FROM profiles WHERE id = v_uid;

  IF v_uid IS NULL OR v_farm IS NULL OR p_farm_id IS DISTINCT FROM v_farm THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA',
      'message', 'Você não tem permissão para registrar mortes nesta fazenda.');
  END IF;

  IF p_idempotency_key IS NOT NULL THEN
    SELECT id, farm_id INTO v_existing FROM mortes WHERE idempotency_key = p_idempotency_key LIMIT 1;
    IF FOUND THEN
      IF v_existing.farm_id IS DISTINCT FROM v_farm THEN
        RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Registro de outra fazenda.');
      END IF;
      RETURN jsonb_build_object('success', true, 'code', 'IDEMPOTENT',
        'message', 'Registro de morte ja processado anteriormente', 'id', v_existing.id);
    END IF;
  END IF;

  SELECT l.id, l.arquivado_em, p.retiro_id INTO v_lote
  FROM lots l LEFT JOIN pastures p ON p.id = l.pasture_id
  WHERE l.id = p_lot_id AND l.farm_id = v_farm
  FOR UPDATE OF l;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'code', 'LOT_NOT_FOUND', 'message', 'Lote nao encontrado nesta fazenda');
  END IF;

  IF v_role = 'foreman' AND NOT EXISTS (
    SELECT 1 FROM retiro_capatazes WHERE profile_id = v_uid AND retiro_id = v_lote.retiro_id
  ) THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA',
      'message', 'Você só pode registrar mortes em lotes dos retiros em que é capataz.');
  END IF;

  IF v_lote.arquivado_em IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'LOTE_ARQUIVADO',
      'message', 'Este lote está arquivado. Desarquive o lote antes de registrar mortes.');
  END IF;

  -- Lote ativo: desconta os animais (o CHECK da 0033 impede ficar negativo)
  UPDATE lots SET animal_count = animal_count - p_quantity WHERE id = p_lot_id;

  INSERT INTO mortes (
    farm_id, lot_id, quantity, death_date,
    cause, cause_details, notes,
    registered_by, registered_by_name,
    idempotency_key, breed_id, sex
  ) VALUES (
    v_farm, p_lot_id, p_quantity, p_death_date,
    p_cause, p_cause_details, p_notes,
    v_uid, COALESCE(NULLIF(btrim(p_registered_by_name), ''), v_nome, 'Usuário'),
    p_idempotency_key, p_breed_id, p_sex
  )
  RETURNING id INTO v_death_id;

  RETURN jsonb_build_object('success', true, 'code', 'MORTE_REGISTRADA',
    'message', 'Morte registrada com sucesso', 'id', v_death_id);
EXCEPTION
  WHEN unique_violation THEN
    RETURN jsonb_build_object('success', true, 'code', 'IDEMPOTENT', 'message', 'Registro ja processado (concorrencia)');
  WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'code', SQLSTATE, 'message', SQLERRM);
END;
$$;

-- ─── registrar_morte (10 parâmetros, versão antiga): repassa ────────────────
CREATE OR REPLACE FUNCTION public.registrar_morte(
  p_farm_id uuid,
  p_lot_id uuid,
  p_quantity integer,
  p_death_date date,
  p_cause text,
  p_registered_by uuid,
  p_registered_by_name text,
  p_cause_details text DEFAULT NULL,
  p_notes text DEFAULT NULL,
  p_idempotency_key text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.registrar_morte(p_farm_id, p_lot_id, p_quantity, p_death_date, p_cause,
                                p_registered_by, p_registered_by_name, p_cause_details,
                                p_notes, p_idempotency_key, NULL::uuid, NULL::text);
$$;

-- ─── reverter_morte ─────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.reverter_morte(p_morte_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid   uuid := auth.uid();
  v_role  text;
  v_farm  uuid;
  v_morte record;
  v_lote  record;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_AUTENTICADO', 'message', 'Usuário não autenticado.');
  END IF;
  SELECT role, farm_id INTO v_role, v_farm FROM profiles WHERE id = v_uid;

  IF v_role IS DISTINCT FROM 'admin' OR v_farm IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA',
      'message', 'Apenas administradores podem reverter mortes');
  END IF;

  SELECT * INTO v_morte FROM mortes WHERE id = p_morte_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'code', 'MORTE_NAO_ENCONTRADA', 'message', 'Registro de morte nao encontrado');
  END IF;

  SELECT id, farm_id, arquivado_em INTO v_lote FROM lots WHERE id = v_morte.lot_id FOR UPDATE;

  IF v_morte.farm_id IS DISTINCT FROM v_farm OR v_lote.farm_id IS DISTINCT FROM v_farm THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Voce nao tem permissao nesta fazenda');
  END IF;

  IF v_lote.arquivado_em IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'LOTE_ARQUIVADO',
      'message', 'O lote desta morte está arquivado. Desarquive o lote antes de reverter.');
  END IF;

  -- Lote ativo: devolve os animais
  UPDATE lots SET animal_count = COALESCE(animal_count, 0) + v_morte.quantity WHERE id = v_lote.id;
  DELETE FROM mortes WHERE id = p_morte_id;

  RETURN jsonb_build_object('success', true, 'code', 'MORTE_REVERTIDA', 'message', 'Morte revertida com sucesso');
END;
$$;

-- ─── Privilégios ────────────────────────────────────────────────────────────
REVOKE ALL ON FUNCTION public.registrar_morte(uuid, uuid, integer, date, text, uuid, text, text, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.registrar_morte(uuid, uuid, integer, date, text, uuid, text, text, text, text, uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.reverter_morte(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.registrar_morte(uuid, uuid, integer, date, text, uuid, text, text, text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.registrar_morte(uuid, uuid, integer, date, text, uuid, text, text, text, text, uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.reverter_morte(uuid) TO authenticated, service_role;
