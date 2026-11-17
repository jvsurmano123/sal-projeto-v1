-- =============================================================================
-- 0040 — RPC pacote_de_campo: tudo o que o app precisa para trabalhar sem sinal
-- =============================================================================
--
-- APLICADA EM PRODUÇÃO em 17/11/2026, como 0040_rpc_pacote_de_campo (à mão,
-- depois da 0039, com autorização do usuário). Não aplique de novo.
-- Conferido em produção: com um admin real, o pacote volta com as 22 chaves
-- do contrato; sem sessão dá erro; EXECUTE só para authenticated (anon revogado).
-- Testada também na réplica local:
--   supabase/tests/replica_local/montar.sh  (teste: supabase/tests/pacote_de_campo.sql)
--
-- Por que existe: o peão conecta uma vez na sede, vai para o pasto e trabalha
-- DIAS sem sinal. O cache antigo do app tinha validade de 24h e só guardava as
-- telas já abertas naquele aparelho. Agora o app baixa, numa chamada só, um
-- "pacote de campo" com todos os dados que as telas de campo leem e grava tudo
-- no banco local do aparelho (src/lib/bancoLocal.ts → gravarPacote).
--
-- public.pacote_de_campo(p_farm_id uuid) RETURNS jsonb
--   * Sem sessão (auth.uid() nulo)                → erro, HINT 'NAO_AUTENTICADO'
--   * Perfil sem fazenda ou de outra fazenda      → erro, HINT 'PERMISSAO_NEGADA'
--     (RAISE EXCEPTION com o código no HINT, como as RPCs da 0039; no app o
--      código chega em error.hint)
--   * Formato (as chaves são o contrato com o app; cada conjunto é um array,
--     nunca null, com as colunas da tabela via to_jsonb, sem joins embutidos):
--       { versao: 1, gerado_em, farm_id, user_id,
--         perfil: {id, role, farm_id, full_name, retiro_ids: [...]},
--         janelas: {distribuicoes_desde, mortes_desde, nascimentos_desde, transferencias_desde},
--         farms, lots, pastures, retiros, supplements, breeds, profiles,
--         retiro_capatazes, distribuicoes, mortes, nascimentos, transferencias,
--         pastos_disponiveis, pasture_assessments, confinement_data, replacement_data }
--     Exceção: cada nascimento leva `details` = array das birth_details dele.
--     lots inclui os arquivados (a tela de arquivados usa).
--     profiles só leva id, farm_id, role, full_name e created_at.
--     pastos_disponiveis = linhas de listar_pastures_disponiveis(p_farm_id)
--     (versão da 0032, com lote_nome), que lê auth.uid() do JWT da requisição e
--     por isso continua respeitando o capataz quando chamada daqui.
--   * Janelas: distribuições com delivery_date nos últimos 60 dias; mortes
--     (death_date) e nascimentos (birth_date) dos últimos 365 dias;
--     transferências (created_at) dos últimos 90 dias. O resto vem completo.
--
-- Visibilidade = a das policies de SELECT (03_rls_grants_triggers.sql + 0035–0039):
--   * lots, pastures, distributions: quem não é capataz (foreman) vê tudo da
--     fazenda; o capataz vê só o que está nos retiros vinculados a ele em
--     retiro_capatazes (sem vínculo, nada). Distribuição segue o pasto ATUAL do
--     lote, como a policy.
--   * transferencias (transferencias_select_policy): admin/controller veem tudo
--     da fazenda; os demais só as que criaram ou que tocam um retiro deles
--     (pasto de origem, pastos de destino ou retiro de destino).
--   * retiro_capatazes: vínculos dos retiros da fazenda + os do próprio usuário.
--   * farms, retiros, supplements, breeds, profiles, mortes, births/birth_details,
--     pasture_assessments, confinement_data, replacement_data: tudo da fazenda.
--
-- EXECUTE só para authenticated (PUBLIC e anon revogados).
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
      'transferencias_desde', v_tran_desde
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
    )
  );
END;
$$;

COMMENT ON FUNCTION public.pacote_de_campo(uuid) IS
  'Pacote de campo (versao 1): todos os dados que o app grava no banco local para trabalhar dias sem sinal. Mesma visibilidade das policies de SELECT.';

REVOKE ALL ON FUNCTION public.pacote_de_campo(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pacote_de_campo(uuid) TO authenticated;
