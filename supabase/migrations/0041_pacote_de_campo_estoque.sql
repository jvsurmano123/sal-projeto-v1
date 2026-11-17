-- =============================================================================
-- 0041 — pacote_de_campo também leva fabricação e estoque de suplemento
-- =============================================================================
--
-- NÃO APLICADA EM PRODUÇÃO. Aplicar à mão, depois da 0040 (que já está em
-- produção desde 17/11/2026), só com o aval do usuário. Testada na réplica local:
--   supabase/tests/replica_local/montar.sh  (teste: supabase/tests/pacote_de_campo.sql)
--
-- Por que existe: as telas de Fabricação, Estoque e Fórmulas precisam abrir
-- sem sinal. A 0040 não levava insumos, fórmulas, batidas nem movimentos de
-- estoque, então essas telas dependiam do cache antigo do app.
--
-- O que muda: CREATE OR REPLACE de public.pacote_de_campo(uuid). Tudo da 0040
-- continua igual (SECURITY DEFINER, search_path, erros com o código no HINT,
-- conjuntos e janelas antigos, EXECUTE só para authenticated). Só ACRESCENTA
-- chaves; por isso `versao` continua 1 (nenhum app publicado lê o pacote ainda
-- e um app que não conhece as chaves novas simplesmente as ignora).
--
-- Chaves novas (cada uma é sempre um array, nunca null; colunas via to_jsonb):
--   * supplement_ingredients        insumos da fazenda (farm_id), completo
--   * supplement_formulas           fórmulas dos suplementos da fazenda, completo
--   * supplement_batches            batidas da fazenda com batch_date nos
--                                   últimos 365 dias
--   * supplement_batch_ingredients  insumos usados SÓ pelas batidas acima
--   * estoque_movimentos            movimentos da fazenda com created_at nos
--                                   últimos 90 dias
-- Janelas novas em `janelas`: batidas_desde (date) e estoque_movimentos_desde
-- (timestamptz).
--
-- Visibilidade = a das policies de SELECT: as cinco tabelas são da fazenda
-- inteira para qualquer papel (inclusive o capataz), como em
-- 03_rls_grants_triggers.sql e na 0039 (estoque_movimentos).
--
-- Contrato completo do pacote (0040 + 0041):
--   { versao: 1, gerado_em, farm_id, user_id,
--     perfil: {id, role, farm_id, full_name, retiro_ids: [...]},
--     janelas: {distribuicoes_desde, mortes_desde, nascimentos_desde,
--               transferencias_desde, batidas_desde, estoque_movimentos_desde},
--     farms, lots, pastures, retiros, supplements, breeds, profiles,
--     retiro_capatazes, distribuicoes, mortes, nascimentos, transferencias,
--     pastos_disponiveis, pasture_assessments, confinement_data, replacement_data,
--     supplement_ingredients, supplement_formulas, supplement_batches,
--     supplement_batch_ingredients, estoque_movimentos }
-- Detalhes de cada conjunto antigo (joins, capataz, janelas): ver a 0040.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.pacote_de_campo(p_farm_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid        uuid := auth.uid();
  v_perfil     record;
  v_capataz    boolean;
  v_adm        boolean;
  v_retiros    uuid[];
  v_dist_desde timestamptz := now() - interval '60 days';
  v_mort_desde date        := (now() - interval '365 days')::date;
  v_nasc_desde date        := (now() - interval '365 days')::date;
  v_tran_desde timestamptz := now() - interval '90 days';
  v_bat_desde  date        := (now() - interval '365 days')::date;
  v_mov_desde  timestamptz := now() - interval '90 days';
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Usuário não autenticado.' USING HINT = 'NAO_AUTENTICADO';
  END IF;

  SELECT id, role, farm_id, full_name INTO v_perfil FROM profiles WHERE id = v_uid;
  IF v_perfil.farm_id IS NULL OR p_farm_id IS NULL OR v_perfil.farm_id <> p_farm_id THEN
    RAISE EXCEPTION 'Você não tem permissão nesta fazenda.' USING HINT = 'PERMISSAO_NEGADA';
  END IF;

  -- Mesmo critério das policies: role nulo conta como "não é capataz"
  v_capataz := v_perfil.role IS NOT DISTINCT FROM 'foreman';
  v_adm     := v_perfil.role IN ('admin', 'controller');

  -- Retiros vinculados ao usuário (nesta fazenda)
  SELECT coalesce(array_agg(rc.retiro_id ORDER BY rc.retiro_id), '{}')
  INTO v_retiros
  FROM retiro_capatazes rc
  JOIN retiros r ON r.id = rc.retiro_id AND r.farm_id = p_farm_id
  WHERE rc.profile_id = v_uid;

  RETURN jsonb_build_object(
    'versao',    1,
    'gerado_em', now(),
    'farm_id',   p_farm_id,
    'user_id',   v_uid,
    'perfil', jsonb_build_object(
      'id',         v_perfil.id,
      'role',       v_perfil.role,
      'farm_id',    v_perfil.farm_id,
      'full_name',  v_perfil.full_name,
      'retiro_ids', to_jsonb(v_retiros)
    ),
    'janelas', jsonb_build_object(
      'distribuicoes_desde',  v_dist_desde,
      'mortes_desde',         v_mort_desde,
      'nascimentos_desde',    v_nasc_desde,
      'transferencias_desde', v_tran_desde,
      'batidas_desde',            v_bat_desde,
      'estoque_movimentos_desde', v_mov_desde
    ),

    'farms', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM farms t WHERE t.id = p_farm_id
    ),

    -- Inclui os arquivados
    'lots', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM lots t
      WHERE t.farm_id = p_farm_id
        AND (NOT v_capataz OR EXISTS (
          SELECT 1 FROM pastures p JOIN retiro_capatazes rc ON rc.retiro_id = p.retiro_id
          WHERE p.id = t.pasture_id AND rc.profile_id = v_uid))
    ),

    'pastures', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM pastures t
      JOIN retiros r ON r.id = t.retiro_id AND r.farm_id = p_farm_id
      WHERE NOT v_capataz OR EXISTS (
        SELECT 1 FROM retiro_capatazes rc WHERE rc.retiro_id = t.retiro_id AND rc.profile_id = v_uid)
    ),

    'retiros', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM retiros t WHERE t.farm_id = p_farm_id
    ),

    'supplements', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM supplements t WHERE t.farm_id = p_farm_id
    ),

    'breeds', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM breeds t WHERE t.farm_id = p_farm_id
    ),

    'profiles', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM (SELECT pr.id, pr.farm_id, pr.role, pr.full_name, pr.created_at
            FROM profiles pr WHERE pr.farm_id = p_farm_id) t
    ),

    'retiro_capatazes', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM retiro_capatazes t
      WHERE t.profile_id = v_uid
         OR EXISTS (SELECT 1 FROM retiros r WHERE r.id = t.retiro_id AND r.farm_id = p_farm_id)
    ),

    -- Segue o pasto atual do lote (como a policy); últimos 60 dias
    'distribuicoes', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM distributions t
      WHERE t.delivery_date >= v_dist_desde
        AND EXISTS (
          SELECT 1 FROM lots l LEFT JOIN pastures p ON p.id = l.pasture_id
          WHERE l.id = t.lot_id AND l.farm_id = p_farm_id
            AND (NOT v_capataz OR EXISTS (
              SELECT 1 FROM retiro_capatazes rc WHERE rc.retiro_id = p.retiro_id AND rc.profile_id = v_uid)))
    ),

    'mortes', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM mortes t WHERE t.farm_id = p_farm_id AND t.death_date >= v_mort_desde
    ),

    -- Cada nascimento leva as birth_details dele
    'nascimentos', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*) || jsonb_build_object('details', (
               SELECT coalesce(jsonb_agg(to_jsonb(d.*)), '[]'::jsonb)
               FROM birth_details d WHERE d.birth_id = t.id))), '[]'::jsonb)
      FROM births t WHERE t.farm_id = p_farm_id AND t.birth_date >= v_nasc_desde
    ),

    -- transferencias_select_policy; últimos 90 dias
    'transferencias', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM transferencias t
      WHERE t.farm_id = p_farm_id
        AND t.created_at >= v_tran_desde
        AND (
          v_adm
          OR t.usuario_id = v_uid
          OR EXISTS (SELECT 1 FROM pastures p JOIN retiro_capatazes rc ON rc.retiro_id = p.retiro_id
                     WHERE p.id = t.pasture_origem_id AND rc.profile_id = v_uid)
          OR EXISTS (SELECT 1 FROM jsonb_array_elements(t.destinos) d(value)
                     JOIN pastures p ON p.id = (d.value ->> 'pasture_destino_id')::uuid
                     JOIN retiro_capatazes rc ON rc.retiro_id = p.retiro_id
                     WHERE rc.profile_id = v_uid)
          OR EXISTS (SELECT 1 FROM retiro_capatazes rc
                     WHERE rc.retiro_id = t.retiro_destino_id AND rc.profile_id = v_uid)
        )
    ),

    -- Mesma função que o app chamava online (já filtra fazenda e capataz por auth.uid())
    'pastos_disponiveis', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM public.listar_pastures_disponiveis(p_farm_id) t
    ),

    'pasture_assessments', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM pasture_assessments t WHERE t.farm_id = p_farm_id
    ),

    'confinement_data', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM confinement_data t WHERE t.farm_id = p_farm_id
    ),

    'replacement_data', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM replacement_data t WHERE t.farm_id = p_farm_id
    ),

    -- ─── Fabricação e estoque (0041) ───────────────────────────────────────
    -- Insumos: completo
    'supplement_ingredients', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM supplement_ingredients t WHERE t.farm_id = p_farm_id
    ),

    -- Fórmulas dos suplementos da fazenda: completo
    'supplement_formulas', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM supplement_formulas t
      WHERE t.supplement_id IN (SELECT s.id FROM supplements s WHERE s.farm_id = p_farm_id)
    ),

    -- Batidas dos últimos 365 dias (batch_date)
    'supplement_batches', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM supplement_batches t
      WHERE t.farm_id = p_farm_id AND t.batch_date >= v_bat_desde
    ),

    -- Insumos usados só pelas batidas que entraram no pacote
    'supplement_batch_ingredients', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM supplement_batch_ingredients t
      JOIN supplement_batches b ON b.id = t.batch_id
      WHERE b.farm_id = p_farm_id AND b.batch_date >= v_bat_desde
    ),

    -- Movimentos de estoque dos últimos 90 dias (created_at)
    'estoque_movimentos', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM estoque_movimentos t
      WHERE t.farm_id = p_farm_id AND t.created_at >= v_mov_desde
    )
  );
END;
$$;

COMMENT ON FUNCTION public.pacote_de_campo(uuid) IS
  'Pacote de campo (versao 1, com fabricação e estoque desde a 0041): todos os dados que o app grava no banco local para trabalhar dias sem sinal. Mesma visibilidade das policies de SELECT.';

REVOKE ALL ON FUNCTION public.pacote_de_campo(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pacote_de_campo(uuid) TO authenticated;
