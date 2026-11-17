-- Funções de produção que NÃO estão na 0031 mas são usadas por policies,
-- triggers ou pelos testes. Copiadas via pg_get_functiondef em 17/11/2026.
-- Ficaram de fora (não usadas nos testes): listar_mortes, criar_bloqueio_pasture,
-- remover_bloqueio_pasture, keepalive_*, _migration_export_*.
-- Só para testes locais. NÃO rodar em produção.

SET search_path = public;

CREATE OR REPLACE FUNCTION public.get_user_farm_id(user_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN (SELECT farm_id FROM public.profiles WHERE id = user_id LIMIT 1);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.get_user_role(user_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN (SELECT role FROM public.profiles WHERE id = user_id LIMIT 1);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.get_farm_name(p_farm_id uuid)
 RETURNS TABLE(id uuid, name text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
AS $function$
  SELECT id, name FROM public.farms WHERE id = p_farm_id;
$function$
;

CREATE OR REPLACE FUNCTION public.limpar_bloqueios_expirados()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  DELETE FROM pasture_bloqueios WHERE expira_em < NOW();
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.update_pasture_assessments_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.excluir_lote(p_lot_id uuid, p_motivo text DEFAULT NULL::text, p_zerar_animais boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user_role text;
  v_user_farm uuid;
  v_lote record;
  v_animais int;
  v_rotulo text;
  v_dist_count int;
  v_mortes_count int;
  v_births_count int;
BEGIN
  SELECT get_user_role(auth.uid()), get_user_farm_id(auth.uid())
  INTO v_user_role, v_user_farm;

  IF v_user_farm IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'NAO_AUTENTICADO',
      'message', 'Usuário não autenticado.'
    );
  END IF;

  SELECT id, farm_id, pasture_id, animal_count, arquivado_em
  INTO v_lote
  FROM lots
  WHERE id = p_lot_id
  FOR UPDATE;

  IF v_lote.id IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'LOTE_NAO_ENCONTRADO',
      'message', 'Lote não encontrado.'
    );
  END IF;

  IF v_lote.farm_id IS DISTINCT FROM v_user_farm THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'PERMISSAO_NEGADA',
      'message', 'Você não tem permissão nesta fazenda.'
    );
  END IF;

  -- Capataz: só lotes de pastos do seu retiro
  IF v_user_role = 'foreman' AND NOT EXISTS (
    SELECT 1
    FROM pastures p
    JOIN retiro_capatazes rc ON rc.retiro_id = p.retiro_id
    WHERE p.id = v_lote.pasture_id AND rc.profile_id = auth.uid()
  ) THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'PERMISSAO_NEGADA',
      'message', 'Você não tem permissão para excluir este lote.'
    );
  END IF;

  IF v_lote.arquivado_em IS NOT NULL THEN
    RETURN jsonb_build_object(
      'success', true,
      'code', 'LOTE_JA_ARQUIVADO',
      'message', 'Este lote já estava arquivado.',
      'arquivado', true,
      'animais_zerados', 0
    );
  END IF;

  v_animais := GREATEST(COALESCE(v_lote.animal_count, 0), 0);
  v_rotulo := CASE WHEN v_animais = 1 THEN 'animal' ELSE 'animais' END;

  -- Lote com animais nunca é apagado de vez: só sai zerado e arquivado,
  -- e só com a confirmação explícita de quem pediu.
  IF v_animais > 0 THEN
    IF NOT COALESCE(p_zerar_animais, false) THEN
      RETURN jsonb_build_object(
        'success', false,
        'code', 'LOTE_COM_ANIMAIS',
        'message', format(
          'O lote ainda tem %s %s. Para arquivar, confirme que a quantidade será zerada.',
          v_animais, v_rotulo
        ),
        'animais', v_animais
      );
    END IF;

    -- Zerar animais muda o rebanho: mesma regra de quem edita lotes (RLS)
    IF v_user_role IS NULL OR v_user_role NOT IN ('admin', 'foreman') THEN
      RETURN jsonb_build_object(
        'success', false,
        'code', 'PERMISSAO_NEGADA',
        'message', 'Só administrador ou capataz do retiro pode zerar os animais e arquivar o lote.'
      );
    END IF;
  END IF;

  SELECT count(*) INTO v_dist_count FROM distributions WHERE lot_id = p_lot_id;
  SELECT count(*) INTO v_mortes_count FROM mortes WHERE lot_id = p_lot_id;
  SELECT count(*) INTO v_births_count FROM births WHERE lot_id = p_lot_id;

  -- Sem animais e sem histórico: apaga de verdade (lote criado por engano)
  IF v_animais = 0 AND v_dist_count = 0 AND v_mortes_count = 0 AND v_births_count = 0 THEN
    DELETE FROM lots WHERE id = p_lot_id;
    RETURN jsonb_build_object(
      'success', true,
      'code', 'LOTE_EXCLUIDO',
      'message', 'Lote excluído.',
      'arquivado', false,
      'animais_zerados', 0
    );
  END IF;

  UPDATE lots
  SET animal_count = 0,
      animais_ao_arquivar = v_animais,
      arquivado_em = now(),
      arquivado_por = auth.uid(),
      motivo_arquivamento = NULLIF(btrim(p_motivo), '')
  WHERE id = p_lot_id;

  RETURN jsonb_build_object(
    'success', true,
    'code', 'LOTE_ARQUIVADO',
    'message', CASE
      WHEN v_animais > 0 THEN format(
        'Lote arquivado e quantidade zerada (%s %s). O histórico continua nos relatórios.',
        v_animais, v_rotulo
      )
      ELSE 'Lote arquivado: saiu das listas, mas o histórico continua nos relatórios.'
    END,
    'arquivado', true,
    'animais_zerados', v_animais,
    'distribuicoes', v_dist_count,
    'mortes', v_mortes_count,
    'nascimentos', v_births_count
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.registrar_morte(p_farm_id uuid, p_lot_id uuid, p_quantity integer, p_death_date date, p_cause text, p_registered_by uuid, p_registered_by_name text, p_cause_details text DEFAULT NULL::text, p_notes text DEFAULT NULL::text, p_idempotency_key text DEFAULT NULL::text, p_breed_id uuid DEFAULT NULL::uuid, p_sex text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_existing record;
  v_death_id uuid;
BEGIN
  IF p_idempotency_key IS NOT NULL THEN
    SELECT id, cause INTO v_existing
    FROM mortes
    WHERE idempotency_key = p_idempotency_key
    LIMIT 1;

    IF FOUND THEN
      RETURN jsonb_build_object(
        'success', true,
        'code', 'IDEMPOTENT',
        'message', 'Registro de morte ja processado anteriormente',
        'id', v_existing.id
      );
    END IF;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM lots
    WHERE id = p_lot_id AND farm_id = p_farm_id
  ) THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'LOT_NOT_FOUND',
      'message', 'Lote nao encontrado nesta fazenda'
    );
  END IF;

  IF EXISTS (SELECT 1 FROM lots WHERE id = p_lot_id AND arquivado_em IS NOT NULL) THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'LOTE_ARQUIVADO',
      'message', 'Este lote está arquivado. Desarquive o lote antes de registrar mortes.'
    );
  END IF;

  -- Lote ativo: desconta os animais
  UPDATE lots
  SET animal_count = animal_count - p_quantity
  WHERE id = p_lot_id AND farm_id = p_farm_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'LOT_NOT_FOUND',
      'message', 'Lote nao encontrado nesta fazenda'
    );
  END IF;

  INSERT INTO mortes (
    farm_id, lot_id, quantity, death_date,
    cause, cause_details, notes,
    registered_by, registered_by_name,
    idempotency_key, breed_id, sex
  ) VALUES (
    p_farm_id, p_lot_id, p_quantity, p_death_date,
    p_cause, p_cause_details, p_notes,
    p_registered_by, p_registered_by_name,
    p_idempotency_key, p_breed_id, p_sex
  )
  RETURNING id INTO v_death_id;

  RETURN jsonb_build_object(
    'success', true,
    'code', 'MORTE_REGISTRADA',
    'message', 'Morte registrada com sucesso',
    'id', v_death_id
  );

EXCEPTION
  WHEN unique_violation THEN
    RETURN jsonb_build_object(
      'success', true,
      'code', 'IDEMPOTENT',
      'message', 'Registro ja processado (concorrencia)'
    );
  WHEN OTHERS THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', SQLSTATE,
      'message', SQLERRM
    );
END;
$function$
;

-- Sobrecarga antiga (10 parâmetros), ainda existente em produção
CREATE OR REPLACE FUNCTION public.registrar_morte(p_farm_id uuid, p_lot_id uuid, p_quantity integer, p_death_date date, p_cause text, p_registered_by uuid, p_registered_by_name text, p_cause_details text DEFAULT NULL::text, p_notes text DEFAULT NULL::text, p_idempotency_key text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_existing record;
  v_death_id uuid;
BEGIN
  IF p_idempotency_key IS NOT NULL THEN
    SELECT id, cause INTO v_existing
    FROM mortes
    WHERE idempotency_key = p_idempotency_key
    LIMIT 1;

    IF FOUND THEN
      RETURN jsonb_build_object(
        'success', true,
        'code', 'IDEMPOTENT',
        'message', 'Registro de morte ja processado anteriormente',
        'id', v_existing.id
      );
    END IF;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM lots
    WHERE id = p_lot_id AND farm_id = p_farm_id
  ) THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'LOT_NOT_FOUND',
      'message', 'Lote nao encontrado nesta fazenda'
    );
  END IF;

  IF EXISTS (SELECT 1 FROM lots WHERE id = p_lot_id AND arquivado_em IS NOT NULL) THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'LOTE_ARQUIVADO',
      'message', 'Este lote está arquivado. Desarquive o lote antes de registrar mortes.'
    );
  END IF;

  -- Lote ativo: desconta os animais
  UPDATE lots
  SET animal_count = animal_count - p_quantity
  WHERE id = p_lot_id AND farm_id = p_farm_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'LOT_NOT_FOUND',
      'message', 'Lote nao encontrado nesta fazenda'
    );
  END IF;

  INSERT INTO mortes (
    farm_id, lot_id, quantity, death_date,
    cause, cause_details, notes,
    registered_by, registered_by_name,
    idempotency_key
  ) VALUES (
    p_farm_id, p_lot_id, p_quantity, p_death_date,
    p_cause, p_cause_details, p_notes,
    p_registered_by, p_registered_by_name,
    p_idempotency_key
  )
  RETURNING id INTO v_death_id;

  RETURN jsonb_build_object(
    'success', true,
    'code', 'MORTE_REGISTRADA',
    'message', 'Morte registrada com sucesso',
    'id', v_death_id
  );

EXCEPTION
  WHEN unique_violation THEN
    RETURN jsonb_build_object(
      'success', true,
      'code', 'IDEMPOTENT',
      'message', 'Registro ja processado (concorrencia)'
    );
  WHEN OTHERS THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', SQLSTATE,
      'message', SQLERRM
    );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.reverter_morte(p_morte_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_morte RECORD;
  v_user_role VARCHAR;
  v_user_farm UUID;
BEGIN
  SELECT get_user_role(auth.uid()), get_user_farm_id(auth.uid())
  INTO v_user_role, v_user_farm;

  IF v_user_role != 'admin' THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'PERMISSAO_NEGADA',
      'message', 'Apenas administradores podem reverter mortes'
    );
  END IF;

  SELECT * INTO v_morte FROM mortes WHERE id = p_morte_id;

  IF v_morte IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'MORTE_NAO_ENCONTRADA',
      'message', 'Registro de morte nao encontrado'
    );
  END IF;

  IF v_morte.farm_id != v_user_farm THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'PERMISSAO_NEGADA',
      'message', 'Voce nao tem permissao nesta fazenda'
    );
  END IF;

  IF EXISTS (SELECT 1 FROM lots WHERE id = v_morte.lot_id AND arquivado_em IS NOT NULL) THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'LOTE_ARQUIVADO',
      'message', 'O lote desta morte está arquivado. Desarquive o lote antes de reverter.'
    );
  END IF;

  -- Lote ativo: devolve os animais
  UPDATE lots
  SET animal_count = animal_count + v_morte.quantity
  WHERE id = v_morte.lot_id;

  DELETE FROM mortes WHERE id = p_morte_id;

  RETURN jsonb_build_object(
    'success', true,
    'code', 'MORTE_REVERTIDA',
    'message', 'Morte revertida com sucesso'
  );
END;
$function$
;
