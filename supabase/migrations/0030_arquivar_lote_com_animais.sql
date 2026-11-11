-- 0030 — Arquivar lote com animais: zera a quantidade e guarda o número
-- Decisão registrada em docs/adr/0003-arquivar-lote-com-animais.md
-- (complementa a 0028 / ADR 0001; a 0029 e o ADR 0002 estão reservados pelo
-- trabalho de segurança da branch fix/fechar-acesso-anonimo)
--
-- Antes desta migração (0028):
--   * excluir_lote recusava lote com histórico e animais (LOTE_COM_ANIMAIS).
--     Em 11/11/2026 eram 171 lotes ativos nessa situação: não havia como
--     tirá-los das listas sem transferir ou registrar a saída dos animais.
--   * Lote sem histórico era apagado de vez, mesmo com animais.
--   * Nada impedia um lote arquivado de ter animal_count > 0.
--
-- Depois:
--   1. lots ganha animais_ao_arquivar: quantos animais o lote tinha quando foi
--      arquivado. Lote arquivado sempre tem animal_count = 0 (constraint), então
--      não soma em nenhum total de rebanho, nem fora do app.
--   2. excluir_lote(p_lot_id, p_motivo, p_zerar_animais):
--        - lote com animais nunca é apagado de vez;
--        - sem p_zerar_animais, lote com animais continua recusado
--          (LOTE_COM_ANIMAIS) — é o que versões antigas do app enviam;
--        - com p_zerar_animais = true, o lote é arquivado com animal_count = 0
--          e animais_ao_arquivar = quantidade anterior. Só admin ou capataz do
--          retiro do lote, a mesma regra de quem edita lotes (RLS);
--        - sem animais: sem histórico apaga, com histórico arquiva (como antes).
--   3. desarquivar_lote devolve os animais guardados em animais_ao_arquivar.

SET LOCAL lock_timeout = '10s';

-- ─── 1. Coluna e invariante ──────────────────────────────────────────────────

ALTER TABLE public.lots
  ADD COLUMN IF NOT EXISTS animais_ao_arquivar integer NOT NULL DEFAULT 0;

ALTER TABLE public.lots
  ADD CONSTRAINT lots_animais_ao_arquivar_nao_negativo CHECK (animais_ao_arquivar >= 0),
  ADD CONSTRAINT lots_arquivado_sem_animais CHECK (arquivado_em IS NULL OR COALESCE(animal_count, 0) = 0);

COMMENT ON COLUMN public.lots.animais_ao_arquivar IS
  'Quantos animais o lote tinha quando foi arquivado. O arquivamento zera animal_count e guarda o número aqui; desarquivar devolve. 0 para lote ativo.';
COMMENT ON CONSTRAINT lots_arquivado_sem_animais ON public.lots IS
  'Lote arquivado não tem animais: a quantidade fica em animais_ao_arquivar.';

-- ─── 2. excluir_lote com p_zerar_animais ─────────────────────────────────────
-- Assinatura nova: a antiga (uuid, text) sai para o PostgREST não ficar com
-- duas candidatas. Chamadas com {p_lot_id, p_motivo} continuam funcionando,
-- porque p_zerar_animais tem default false.

DROP FUNCTION IF EXISTS public.excluir_lote(uuid, text);

CREATE FUNCTION public.excluir_lote(
  p_lot_id uuid,
  p_motivo text DEFAULT NULL,
  p_zerar_animais boolean DEFAULT false
)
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
$function$;

COMMENT ON FUNCTION public.excluir_lote(uuid, text, boolean) IS
  'Exclui ou arquiva um lote. Sem animais e sem histórico: apaga. Com histórico: arquiva. Com animais: só arquiva com p_zerar_animais = true (admin ou capataz do retiro), zerando animal_count e guardando o número em animais_ao_arquivar. ADR 0001 e 0003.';

REVOKE ALL ON FUNCTION public.excluir_lote(uuid, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.excluir_lote(uuid, text, boolean) TO authenticated, service_role;

-- ─── 3. desarquivar_lote devolve os animais ──────────────────────────────────
-- Mesma assinatura: CREATE OR REPLACE mantém os grants da 0028 (só authenticated
-- e service_role).

CREATE OR REPLACE FUNCTION public.desarquivar_lote(p_lot_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_role text;
  v_user_farm uuid;
  v_lote record;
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

  IF v_user_role IS DISTINCT FROM 'admin' THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'PERMISSAO_NEGADA',
      'message', 'Apenas administradores podem desarquivar lotes.'
    );
  END IF;

  SELECT id, farm_id, arquivado_em, animais_ao_arquivar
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

  IF v_lote.arquivado_em IS NULL THEN
    RETURN jsonb_build_object(
      'success', true,
      'code', 'LOTE_JA_ATIVO',
      'message', 'Este lote já está ativo.',
      'animais_restaurados', 0
    );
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
END;
$function$;

NOTIFY pgrst, 'reload schema';
