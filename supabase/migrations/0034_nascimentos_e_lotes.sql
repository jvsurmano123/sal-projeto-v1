-- =============================================================================
-- 0034 — Nascimentos, ajuste de quantidade, exclusão de pastos e desarquivar
--        (CONTRATO.md, seção 4)
-- =============================================================================
--
-- * births.idempotency_key (única) e registrar_nascimento idempotente: soma no
--   lote ativo do pasto (ou cria "Bezerros - <pasto>"), junta raças em breed_ids,
--   grava births + birth_details na mesma transação. Registram: admin,
--   capataz do retiro do pasto, vaqueiro e controlador.
-- * reverter_nascimento: só admin; tira do lote e apaga o nascimento.
-- * ajustar_quantidade_lote: ajuste manual (admin ou capataz do retiro).
--   Observação: não há tabela de auditoria; o motivo só volta na resposta.
-- * excluir_pastures: recusa se algum pasto tiver lote ativo com animais;
--   arquiva lotes ativos zerados; apaga cochos (reservoirs) e pastos.
--   Também recusa (PASTO_COM_HISTORICO) pastos citados em transferencias ou
--   births, porque essas FKs não deixam apagar o pasto.
-- * desarquivar_lote: recusa com PASTO_OCUPADO se o pasto já tiver outro lote ativo.
-- =============================================================================

SET search_path = public;

-- ─── births.idempotency_key ─────────────────────────────────────────────────
ALTER TABLE public.births ADD COLUMN IF NOT EXISTS idempotency_key text;
ALTER TABLE public.births ADD CONSTRAINT births_idempotency_key_key UNIQUE (idempotency_key);

-- =============================================================================
-- registrar_nascimento
-- =============================================================================
CREATE OR REPLACE FUNCTION public.registrar_nascimento(
  p_idempotency_key text,
  p_farm_id uuid,
  p_pasture_id uuid,
  p_birth_date date,
  p_details jsonb,
  p_notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid       uuid := auth.uid();
  v_role      text;
  v_farm      uuid;
  v_nome      text;
  v_pasto     record;
  v_existente record;
  v_total     integer;
  v_breeds    uuid[];
  v_sexos     text[];
  v_lote      record;
  v_lot_id    uuid;
  v_birth_id  uuid;
  v_item      jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_AUTENTICADO', 'message', 'Usuário não autenticado.');
  END IF;
  SELECT role, farm_id, full_name INTO v_role, v_farm, v_nome FROM profiles WHERE id = v_uid;

  IF NULLIF(btrim(COALESCE(p_idempotency_key, '')), '') IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'Chave de idempotência não informada.');
  END IF;

  -- Reenvio: devolve o registro já gravado
  SELECT id, lot_id, farm_id INTO v_existente FROM births WHERE idempotency_key = p_idempotency_key;
  IF FOUND THEN
    IF v_existente.farm_id IS DISTINCT FROM v_farm THEN
      RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Registro de outra fazenda.');
    END IF;
    RETURN jsonb_build_object('success', true, 'code', 'IDEMPOTENT',
      'message', 'Nascimento já registrado anteriormente.',
      'birth_id', v_existente.id, 'lot_id', v_existente.lot_id);
  END IF;

  IF v_farm IS NULL OR p_farm_id IS DISTINCT FROM v_farm THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Você não tem permissão nesta fazenda.');
  END IF;
  IF v_role IS NULL OR v_role NOT IN ('admin', 'foreman', 'cowboy', 'controller') THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Seu cargo não pode registrar nascimentos.');
  END IF;
  IF p_birth_date IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'Informe a data do nascimento.');
  END IF;

  SELECT p.id, p.name, p.retiro_id INTO v_pasto
  FROM pastures p JOIN retiros r ON r.id = p.retiro_id
  WHERE p.id = p_pasture_id AND r.farm_id = v_farm;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_ENCONTRADO', 'message', 'Pasto não encontrado nesta fazenda.');
  END IF;

  IF v_role = 'foreman' AND NOT EXISTS (
    SELECT 1 FROM retiro_capatazes WHERE profile_id = v_uid AND retiro_id = v_pasto.retiro_id
  ) THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Você só pode registrar nascimentos nos retiros em que é capataz.');
  END IF;

  -- Detalhes: [{breed_id, sex:'macho'|'femea', quantity}]
  IF p_details IS NULL OR jsonb_typeof(p_details) <> 'array' OR jsonb_array_length(p_details) = 0 THEN
    RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'Informe ao menos uma raça, sexo e quantidade.');
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_details)
  LOOP
    BEGIN
      IF (v_item->>'breed_id')::uuid IS NULL
         OR COALESCE(v_item->>'sex', '') NOT IN ('macho', 'femea')
         OR (v_item->>'quantity')::integer IS NULL
         OR (v_item->>'quantity')::integer <= 0 THEN
        RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS',
          'message', 'Cada item precisa de raça, sexo (macho ou femea) e quantidade maior que zero.');
      END IF;
    EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN
      RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'Detalhe do nascimento com valor inválido.');
    END;
    IF NOT EXISTS (SELECT 1 FROM breeds WHERE id = (v_item->>'breed_id')::uuid AND farm_id = v_farm) THEN
      RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'Raça não encontrada nesta fazenda.');
    END IF;
  END LOOP;

  SELECT sum((value->>'quantity')::integer),
         array_agg(DISTINCT (value->>'breed_id')::uuid),
         array_agg(DISTINCT value->>'sex')
  INTO v_total, v_breeds, v_sexos
  FROM jsonb_array_elements(p_details);

  -- Lote ativo do pasto, travado
  SELECT * INTO v_lote FROM lots
  WHERE pasture_id = p_pasture_id AND arquivado_em IS NULL
  ORDER BY created_at DESC LIMIT 1
  FOR UPDATE;

  IF v_lote.id IS NOT NULL THEN
    UPDATE lots
    SET animal_count = COALESCE(animal_count, 0) + v_total,
        breed_ids = ARRAY(SELECT DISTINCT b FROM unnest(COALESCE(breed_ids, '{}'::uuid[]) || v_breeds) AS b ORDER BY b)
    WHERE id = v_lote.id;
    v_lot_id := v_lote.id;
  ELSE
    INSERT INTO lots (farm_id, name, pasture_id, animal_count, animal_category, animal_sex, breed_ids)
    VALUES (v_farm, 'Bezerros - ' || v_pasto.name, p_pasture_id, v_total, 'bezerro',
            CASE WHEN array_length(v_sexos, 1) = 1 THEN v_sexos[1] END,
            ARRAY(SELECT DISTINCT b FROM unnest(v_breeds) AS b ORDER BY b))
    RETURNING id INTO v_lot_id;
  END IF;

  INSERT INTO births (farm_id, lot_id, pasture_id, birth_date, quantity, notes,
                      registered_by, registered_by_name, synced_at, idempotency_key)
  VALUES (v_farm, v_lot_id, p_pasture_id, p_birth_date, v_total, NULLIF(btrim(p_notes), ''),
          v_uid, COALESCE(NULLIF(btrim(v_nome), ''), 'Usuário'), now(), p_idempotency_key)
  RETURNING id INTO v_birth_id;

  -- Itens repetidos (mesma raça e sexo) são somados
  INSERT INTO birth_details (birth_id, breed_id, sex, quantity)
  SELECT v_birth_id, (value->>'breed_id')::uuid, value->>'sex', sum((value->>'quantity')::integer)
  FROM jsonb_array_elements(p_details)
  GROUP BY (value->>'breed_id')::uuid, value->>'sex';

  RETURN jsonb_build_object('success', true, 'code', 'NASCIMENTO_REGISTRADO',
    'message', format('Nascimento registrado: %s %s.', v_total, CASE WHEN v_total = 1 THEN 'bezerro' ELSE 'bezerros' END),
    'birth_id', v_birth_id, 'lot_id', v_lot_id);
EXCEPTION
  WHEN unique_violation THEN
    -- Corrida entre dois envios com a mesma chave
    SELECT id, lot_id INTO v_existente FROM births WHERE idempotency_key = p_idempotency_key;
    IF FOUND THEN
      RETURN jsonb_build_object('success', true, 'code', 'IDEMPOTENT',
        'message', 'Nascimento já registrado anteriormente.',
        'birth_id', v_existente.id, 'lot_id', v_existente.lot_id);
    END IF;
    RAISE;
END;
$$;

REVOKE ALL ON FUNCTION public.registrar_nascimento(text, uuid, uuid, date, jsonb, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.registrar_nascimento(text, uuid, uuid, date, jsonb, text) TO authenticated, service_role;

-- =============================================================================
-- reverter_nascimento
-- =============================================================================
CREATE OR REPLACE FUNCTION public.reverter_nascimento(p_birth_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid   uuid := auth.uid();
  v_role  text;
  v_farm  uuid;
  v_birth record;
  v_lote  record;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_AUTENTICADO', 'message', 'Usuário não autenticado.');
  END IF;
  SELECT role, farm_id INTO v_role, v_farm FROM profiles WHERE id = v_uid;
  IF v_role IS DISTINCT FROM 'admin' THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Apenas administradores podem reverter nascimentos.');
  END IF;

  SELECT * INTO v_birth FROM births WHERE id = p_birth_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_ENCONTRADO', 'message', 'Nascimento não encontrado.');
  END IF;
  IF v_birth.farm_id IS DISTINCT FROM v_farm THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Você não tem permissão nesta fazenda.');
  END IF;

  IF v_birth.lot_id IS NOT NULL THEN
    SELECT * INTO v_lote FROM lots WHERE id = v_birth.lot_id FOR UPDATE;
    IF v_lote.arquivado_em IS NOT NULL THEN
      RETURN jsonb_build_object('success', false, 'code', 'LOTE_ARQUIVADO',
        'message', 'O lote deste nascimento está arquivado. Desarquive o lote antes de reverter.');
    END IF;
    IF COALESCE(v_lote.animal_count, 0) < v_birth.quantity THEN
      RETURN jsonb_build_object('success', false, 'code', 'QUANTIDADE_INSUFICIENTE',
        'message', format('O lote tem %s animais e o nascimento registrou %s. Não dá para reverter.',
                          COALESCE(v_lote.animal_count, 0), v_birth.quantity));
    END IF;
    UPDATE lots SET animal_count = animal_count - v_birth.quantity WHERE id = v_lote.id;
  END IF;

  DELETE FROM births WHERE id = p_birth_id;  -- birth_details sai em cascata

  RETURN jsonb_build_object('success', true, 'code', 'NASCIMENTO_REVERTIDO',
    'message', 'Nascimento revertido.', 'lot_id', v_birth.lot_id);
END;
$$;

REVOKE ALL ON FUNCTION public.reverter_nascimento(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reverter_nascimento(uuid) TO authenticated, service_role;

-- =============================================================================
-- ajustar_quantidade_lote
-- =============================================================================
CREATE OR REPLACE FUNCTION public.ajustar_quantidade_lote(p_lot_id uuid, p_nova_quantidade integer, p_motivo text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid  uuid := auth.uid();
  v_role text;
  v_farm uuid;
  v_lote record;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_AUTENTICADO', 'message', 'Usuário não autenticado.');
  END IF;
  SELECT role, farm_id INTO v_role, v_farm FROM profiles WHERE id = v_uid;

  IF p_nova_quantidade IS NULL OR p_nova_quantidade < 0 THEN
    RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'A quantidade precisa ser zero ou mais.');
  END IF;

  SELECT * INTO v_lote FROM lots WHERE id = p_lot_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_ENCONTRADO', 'message', 'Lote não encontrado.');
  END IF;
  IF v_farm IS NULL OR v_lote.farm_id IS DISTINCT FROM v_farm THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Você não tem permissão nesta fazenda.');
  END IF;
  IF NOT (
       v_role = 'admin'
    OR (v_role = 'foreman' AND EXISTS (
          SELECT 1 FROM pastures p JOIN retiro_capatazes rc ON rc.retiro_id = p.retiro_id
          WHERE p.id = v_lote.pasture_id AND rc.profile_id = v_uid))
  ) THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA',
      'message', 'Só administrador ou capataz do retiro pode ajustar a quantidade.');
  END IF;
  IF v_lote.arquivado_em IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'LOTE_ARQUIVADO',
      'message', 'Este lote está arquivado. Desarquive o lote antes de ajustar a quantidade.');
  END IF;

  UPDATE lots SET animal_count = p_nova_quantidade WHERE id = p_lot_id;

  RETURN jsonb_build_object('success', true, 'code', 'QUANTIDADE_AJUSTADA',
    'message', format('Quantidade ajustada de %s para %s.', COALESCE(v_lote.animal_count, 0), p_nova_quantidade),
    'quantidade_anterior', COALESCE(v_lote.animal_count, 0),
    'quantidade_nova', p_nova_quantidade,
    'motivo', NULLIF(btrim(p_motivo), ''));
END;
$$;

REVOKE ALL ON FUNCTION public.ajustar_quantidade_lote(uuid, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ajustar_quantidade_lote(uuid, integer, text) TO authenticated, service_role;

-- =============================================================================
-- excluir_pastures
-- =============================================================================
CREATE OR REPLACE FUNCTION public.excluir_pastures(p_pasture_ids uuid[])
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid        uuid := auth.uid();
  v_role       text;
  v_farm       uuid;
  v_ids        uuid[];
  v_achados    integer;
  v_com_animais text[];
  v_com_hist   text[];
  v_arquivados integer;
  v_excluidos  integer;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_AUTENTICADO', 'message', 'Usuário não autenticado.');
  END IF;
  SELECT role, farm_id INTO v_role, v_farm FROM profiles WHERE id = v_uid;

  v_ids := ARRAY(SELECT DISTINCT x FROM unnest(COALESCE(p_pasture_ids, '{}'::uuid[])) AS x WHERE x IS NOT NULL);
  IF array_length(v_ids, 1) IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'Nenhum pasto informado.');
  END IF;

  IF v_farm IS NULL OR v_role NOT IN ('admin', 'foreman') THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Só administrador ou capataz do retiro pode excluir pastos.');
  END IF;

  -- Trava os pastos e confere a fazenda
  PERFORM 1 FROM pastures WHERE id = ANY (v_ids) FOR UPDATE;
  SELECT count(*) INTO v_achados
  FROM pastures p JOIN retiros r ON r.id = p.retiro_id
  WHERE p.id = ANY (v_ids) AND r.farm_id = v_farm;
  IF v_achados <> array_length(v_ids, 1) THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Algum pasto não existe ou é de outra fazenda.');
  END IF;

  IF v_role = 'foreman' AND EXISTS (
    SELECT 1 FROM pastures p
    WHERE p.id = ANY (v_ids)
      AND NOT EXISTS (SELECT 1 FROM retiro_capatazes rc WHERE rc.retiro_id = p.retiro_id AND rc.profile_id = v_uid)
  ) THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Você só pode excluir pastos dos retiros em que é capataz.');
  END IF;

  -- Lotes ativos travados
  PERFORM 1 FROM lots WHERE pasture_id = ANY (v_ids) AND arquivado_em IS NULL FOR UPDATE;

  SELECT array_agg(DISTINCT p.name ORDER BY p.name) INTO v_com_animais
  FROM lots l JOIN pastures p ON p.id = l.pasture_id
  WHERE l.pasture_id = ANY (v_ids) AND l.arquivado_em IS NULL AND COALESCE(l.animal_count, 0) > 0;

  IF v_com_animais IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'PASTO_COM_ANIMAIS',
      'message', 'Estes pastos ainda têm animais: ' || array_to_string(v_com_animais, ', ') || '. Transfira os animais antes de excluir.',
      'pastos_com_animais', to_jsonb(v_com_animais));
  END IF;

  -- Pastos citados em transferências ou nascimentos não podem ser apagados (FK)
  SELECT array_agg(DISTINCT p.name ORDER BY p.name) INTO v_com_hist
  FROM pastures p
  WHERE p.id = ANY (v_ids)
    AND (EXISTS (SELECT 1 FROM transferencias t WHERE t.pasture_origem_id = p.id)
         OR EXISTS (SELECT 1 FROM births b WHERE b.pasture_id = p.id));

  IF v_com_hist IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'PASTO_COM_HISTORICO',
      'message', 'Estes pastos têm transferências ou nascimentos registrados e não podem ser excluídos: ' || array_to_string(v_com_hist, ', ') || '.',
      'pastos_com_historico', to_jsonb(v_com_hist));
  END IF;

  UPDATE lots
  SET arquivado_em = now(), arquivado_por = v_uid, animal_count = 0, animais_ao_arquivar = 0,
      motivo_arquivamento = 'Pasto excluído'
  WHERE pasture_id = ANY (v_ids) AND arquivado_em IS NULL;
  GET DIAGNOSTICS v_arquivados = ROW_COUNT;

  DELETE FROM reservoirs WHERE pasture_id = ANY (v_ids);
  DELETE FROM pastures WHERE id = ANY (v_ids);
  GET DIAGNOSTICS v_excluidos = ROW_COUNT;

  RETURN jsonb_build_object('success', true, 'code', 'PASTOS_EXCLUIDOS',
    'message', format('%s %s excluído(s).', v_excluidos, CASE WHEN v_excluidos = 1 THEN 'pasto' ELSE 'pastos' END),
    'pastos_excluidos', v_excluidos,
    'lotes_arquivados', v_arquivados);
END;
$$;

REVOKE ALL ON FUNCTION public.excluir_pastures(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.excluir_pastures(uuid[]) TO authenticated, service_role;

-- =============================================================================
-- desarquivar_lote (mesma assinatura) + PASTO_OCUPADO
-- =============================================================================
CREATE OR REPLACE FUNCTION public.desarquivar_lote(p_lot_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_role text;
  v_user_farm uuid;
  v_lote record;
  v_ocupante text;
BEGIN
  SELECT get_user_role(auth.uid()), get_user_farm_id(auth.uid())
  INTO v_user_role, v_user_farm;

  IF v_user_farm IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_AUTENTICADO', 'message', 'Usuário não autenticado.');
  END IF;

  IF v_user_role IS DISTINCT FROM 'admin' THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Apenas administradores podem desarquivar lotes.');
  END IF;

  SELECT id, farm_id, pasture_id, arquivado_em, animais_ao_arquivar
  INTO v_lote
  FROM lots
  WHERE id = p_lot_id
  FOR UPDATE;

  IF v_lote.id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'LOTE_NAO_ENCONTRADO', 'message', 'Lote não encontrado.');
  END IF;

  IF v_lote.farm_id IS DISTINCT FROM v_user_farm THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Você não tem permissão nesta fazenda.');
  END IF;

  IF v_lote.arquivado_em IS NULL THEN
    RETURN jsonb_build_object('success', true, 'code', 'LOTE_JA_ATIVO', 'message', 'Este lote já está ativo.', 'animais_restaurados', 0);
  END IF;

  -- Um lote ativo por pasto
  IF v_lote.pasture_id IS NOT NULL THEN
    SELECT name INTO v_ocupante FROM lots
    WHERE pasture_id = v_lote.pasture_id AND arquivado_em IS NULL AND id <> v_lote.id
    LIMIT 1;
    IF FOUND THEN
      RETURN jsonb_build_object('success', false, 'code', 'PASTO_OCUPADO',
        'message', format('O pasto deste lote já tem o lote ativo "%s". Transfira ou arquive esse lote antes de desarquivar.', v_ocupante));
    END IF;
  END IF;

  UPDATE lots
  SET arquivado_em = NULL,
      arquivado_por = NULL,
      motivo_arquivamento = NULL,
      animal_count = v_lote.animais_ao_arquivar,
      animais_ao_arquivar = 0
  WHERE id = p_lot_id;

  RETURN jsonb_build_object(
    'success', true,
    'code', 'LOTE_DESARQUIVADO',
    'message', CASE
      WHEN v_lote.animais_ao_arquivar > 0 THEN format(
        'Lote desarquivado: voltou para as listas com %s %s.',
        v_lote.animais_ao_arquivar,
        CASE WHEN v_lote.animais_ao_arquivar = 1 THEN 'animal' ELSE 'animais' END
      )
      ELSE 'Lote desarquivado: voltou para as listas.'
    END,
    'animais_restaurados', v_lote.animais_ao_arquivar
  );
EXCEPTION
  WHEN unique_violation THEN
    RETURN jsonb_build_object('success', false, 'code', 'PASTO_OCUPADO',
      'message', 'O pasto deste lote já tem outro lote ativo. Transfira ou arquive esse lote antes de desarquivar.');
END;
$$;
