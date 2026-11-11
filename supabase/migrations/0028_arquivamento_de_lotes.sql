-- 0028 — Arquivamento de lotes: excluir lote sem apagar o histórico
-- Decisão registrada em docs/adr/0001-arquivar-lotes-em-vez-de-apagar.md
--
-- Antes desta migração:
--   * excluir_lote recusava qualquer lote com distribuições, porque
--     distributions.lot_id e mortes.lot_id estavam com ON DELETE CASCADE:
--     apagar o lote apagaria o histórico junto. Lote que já recebeu sal
--     nunca podia sair da lista.
--   * A própria excluir_lote apagava mortes e nascimentos do lote.
--   * O DELETE direto em lots pela API continuava liberado (admin/capataz).
--   * A leitura de distribuições exigia lote -> pasto -> retiro: distribuições
--     de lotes que ficaram sem pasto sumiam do app.
--
-- Depois:
--   1. lots ganha arquivado_em, arquivado_por e motivo_arquivamento.
--   2. excluir_lote apaga de verdade só o lote sem histórico; o lote com
--      histórico e 0 animais é arquivado (mantém o pasto). Com animais, recusa.
--   3. desarquivar_lote (só admin) devolve o lote às listas.
--   4. Blindagem: histórico não é apagado em cascata e o DELETE direto em lots
--      deixa de ser aceito pela API.
--   5. Leitura de distribuições usa a fazenda do lote, com pasto opcional.
--   6. Funções que escolhem "o lote do pasto" ignoram lotes arquivados.

-- ─── 1. Colunas de arquivamento ──────────────────────────────────────────────

ALTER TABLE public.lots
  ADD COLUMN IF NOT EXISTS arquivado_em timestamptz,
  ADD COLUMN IF NOT EXISTS arquivado_por uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS motivo_arquivamento text;

COMMENT ON COLUMN public.lots.arquivado_em IS
  'Preenchido quando o lote foi arquivado (excluído com histórico). O lote sai das listas operacionais; distribuições, mortes e nascimentos continuam ligados a ele.';
COMMENT ON COLUMN public.lots.arquivado_por IS 'Perfil que arquivou o lote.';
COMMENT ON COLUMN public.lots.motivo_arquivamento IS 'Motivo informado ao arquivar (opcional).';

CREATE INDEX IF NOT EXISTS lots_pasture_ativos_idx
  ON public.lots (pasture_id, created_at DESC)
  WHERE arquivado_em IS NULL;

-- ─── 2. Blindagem do histórico ───────────────────────────────────────────────

-- Apagar um lote nunca mais leva distribuições ou mortes junto.
ALTER TABLE public.distributions DROP CONSTRAINT IF EXISTS distributions_lot_id_fkey;
ALTER TABLE public.distributions ADD CONSTRAINT distributions_lot_id_fkey
  FOREIGN KEY (lot_id) REFERENCES public.lots(id) ON DELETE RESTRICT;

ALTER TABLE public.mortes DROP CONSTRAINT IF EXISTS mortes_lot_id_fkey;
ALTER TABLE public.mortes ADD CONSTRAINT mortes_lot_id_fkey
  FOREIGN KEY (lot_id) REFERENCES public.lots(id) ON DELETE RESTRICT;

-- Excluir um pasto apagava seus reservatórios e, em cascata, as distribuições
-- ligadas a eles. Agora a distribuição fica e só perde o vínculo.
ALTER TABLE public.distributions DROP CONSTRAINT IF EXISTS distributions_reservoir_id_fkey;
ALTER TABLE public.distributions ADD CONSTRAINT distributions_reservoir_id_fkey
  FOREIGN KEY (reservoir_id) REFERENCES public.reservoirs(id) ON DELETE SET NULL;

-- Exclusão de lote só pela função excluir_lote (SECURITY DEFINER).
REVOKE DELETE ON public.lots FROM anon, authenticated;

-- ─── 3. Leitura de distribuições: fazenda do lote, pasto opcional ────────────
-- Mesma regra de antes para capataz (só retiros dele). Para os demais perfis
-- da fazenda, a distribuição continua visível mesmo que o lote fique sem pasto.

DROP POLICY IF EXISTS "Users view same-farm distributions" ON public.distributions;
CREATE POLICY "Users view same-farm distributions" ON public.distributions
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.lots l
      LEFT JOIN public.pastures p ON p.id = l.pasture_id
      WHERE l.id = distributions.lot_id
        AND l.farm_id = get_user_farm_id(auth.uid())
        AND (
          get_user_role(auth.uid()) = ANY (ARRAY['admin'::text, 'controller'::text])
          OR NOT EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid() AND profiles.role = 'foreman'::text
          )
          OR EXISTS (
            SELECT 1 FROM public.retiro_capatazes rc
            WHERE rc.retiro_id = p.retiro_id AND rc.profile_id = auth.uid()
          )
        )
    )
  );

-- ─── 4. excluir_lote: apaga o que não tem histórico, arquiva o resto ─────────

DROP FUNCTION IF EXISTS public.excluir_lote(uuid);

CREATE FUNCTION public.excluir_lote(p_lot_id uuid, p_motivo text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_role text;
  v_user_farm uuid;
  v_lote record;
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

  -- Capataz: só lotes de pastos do seu retiro (mesma regra de antes)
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
      'arquivado', true
    );
  END IF;

  SELECT count(*) INTO v_dist_count FROM distributions WHERE lot_id = p_lot_id;
  SELECT count(*) INTO v_mortes_count FROM mortes WHERE lot_id = p_lot_id;
  SELECT count(*) INTO v_births_count FROM births WHERE lot_id = p_lot_id;

  -- Sem nenhum histórico: pode apagar de verdade (lote criado por engano)
  IF v_dist_count = 0 AND v_mortes_count = 0 AND v_births_count = 0 THEN
    DELETE FROM lots WHERE id = p_lot_id;
    RETURN jsonb_build_object(
      'success', true,
      'code', 'LOTE_EXCLUIDO',
      'message', 'Lote excluído.',
      'arquivado', false
    );
  END IF;

  -- Com histórico: só arquiva se o lote não tiver mais animais
  IF COALESCE(v_lote.animal_count, 0) > 0 THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'LOTE_COM_ANIMAIS',
      'message', format(
        'O lote ainda tem %s animal(is). Transfira os animais ou registre a saída antes de excluir.',
        v_lote.animal_count
      )
    );
  END IF;

  UPDATE lots
  SET arquivado_em = now(),
      arquivado_por = auth.uid(),
      motivo_arquivamento = NULLIF(btrim(p_motivo), '')
  WHERE id = p_lot_id;

  RETURN jsonb_build_object(
    'success', true,
    'code', 'LOTE_ARQUIVADO',
    'message', 'Lote arquivado: saiu das listas, mas o histórico continua nos relatórios.',
    'arquivado', true,
    'distribuicoes', v_dist_count,
    'mortes', v_mortes_count,
    'nascimentos', v_births_count
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.excluir_lote(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.excluir_lote(uuid, text) TO authenticated, service_role;

-- ─── 5. desarquivar_lote: só admin da fazenda ────────────────────────────────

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

  SELECT id, farm_id, arquivado_em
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
      'message', 'Este lote já está ativo.'
    );
  END IF;

  UPDATE lots
  SET arquivado_em = NULL,
      arquivado_por = NULL,
      motivo_arquivamento = NULL
  WHERE id = p_lot_id;

  RETURN jsonb_build_object(
    'success', true,
    'code', 'LOTE_DESARQUIVADO',
    'message', 'Lote desarquivado: voltou para as listas.'
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.desarquivar_lote(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.desarquivar_lote(uuid) TO authenticated, service_role;

-- ─── 6. Funções que escolhem "o lote do pasto" ignoram arquivados ────────────
-- As funções abaixo são longas e só mudam em poucos trechos. Em vez de
-- recopiá-las, cada trecho antigo é trocado pelo novo, com a garantia de que
-- o trecho antigo aparece exatamente uma vez (senão a migração aborta).

CREATE TEMP TABLE _patches_lote_arquivado (
  ordem int PRIMARY KEY,
  fn regprocedure NOT NULL,
  antigo text NOT NULL,
  novo text NOT NULL
) ON COMMIT DROP;

INSERT INTO _patches_lote_arquivado (ordem, fn, antigo, novo) VALUES
  -- executar_transferencia: lote de origem e lote de destino
  (1, 'public.executar_transferencia(uuid,uuid,text,integer,jsonb,uuid,text,uuid,text,text,uuid,text)',
      E'WHERE pasture_id = p_pasture_origem_id\n  ORDER BY created_at DESC LIMIT 1;',
      E'WHERE pasture_id = p_pasture_origem_id AND arquivado_em IS NULL\n  ORDER BY created_at DESC LIMIT 1;'),
  (2, 'public.executar_transferencia(uuid,uuid,text,integer,jsonb,uuid,text,uuid,text,text,uuid,text)',
      'WHERE pasture_id = v_dest_pasture_id ORDER BY',
      'WHERE pasture_id = v_dest_pasture_id AND arquivado_em IS NULL ORDER BY'),
  -- responder_aprovacao_transferencia: execução após aprovação
  (3, 'public.responder_aprovacao_transferencia(uuid,text,text,uuid,jsonb)',
      'WHERE pasture_id = v_transferencia.pasture_origem_id ORDER BY',
      'WHERE pasture_id = v_transferencia.pasture_origem_id AND arquivado_em IS NULL ORDER BY'),
  (4, 'public.responder_aprovacao_transferencia(uuid,text,text,uuid,jsonb)',
      'WHERE pasture_id = v_dest_pasture_id ORDER BY',
      'WHERE pasture_id = v_dest_pasture_id AND arquivado_em IS NULL ORDER BY'),
  -- reverter_transferencia: lote de destino e lote de origem
  (5, 'public.reverter_transferencia(uuid)',
      E'WHERE pasture_id = v_pid\n',
      E'WHERE pasture_id = v_pid AND arquivado_em IS NULL\n'),
  (6, 'public.reverter_transferencia(uuid)',
      E'WHERE pasture_id = v_t.pasture_origem_id\n',
      E'WHERE pasture_id = v_t.pasture_origem_id AND arquivado_em IS NULL\n'),
  -- listar_pastures_disponiveis: ocupação do pasto
  (7, 'public.listar_pastures_disponiveis(uuid)',
      E'AND l.animal_count > 0\n',
      E'AND l.animal_count > 0 AND l.arquivado_em IS NULL\n'),
  -- registrar_morte (as duas assinaturas): recusa lote arquivado
  (8, 'public.registrar_morte(uuid,uuid,integer,date,text,uuid,text,text,text,text)',
      E'  END IF;\n\n  UPDATE lots\n  SET animal_count = animal_count - p_quantity',
      $novo$  END IF;

  IF EXISTS (SELECT 1 FROM lots WHERE id = p_lot_id AND arquivado_em IS NOT NULL) THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'LOTE_ARQUIVADO',
      'message', 'Este lote está arquivado. Desarquive o lote antes de registrar mortes.'
    );
  END IF;

  -- Lote ativo: desconta os animais
  UPDATE lots
  SET animal_count = animal_count - p_quantity$novo$),
  (9, 'public.registrar_morte(uuid,uuid,integer,date,text,uuid,text,text,text,text,uuid,text)',
      E'  END IF;\n\n  UPDATE lots\n  SET animal_count = animal_count - p_quantity',
      $novo$  END IF;

  IF EXISTS (SELECT 1 FROM lots WHERE id = p_lot_id AND arquivado_em IS NOT NULL) THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'LOTE_ARQUIVADO',
      'message', 'Este lote está arquivado. Desarquive o lote antes de registrar mortes.'
    );
  END IF;

  -- Lote ativo: desconta os animais
  UPDATE lots
  SET animal_count = animal_count - p_quantity$novo$),
  -- reverter_morte: não devolve animais para lote arquivado
  (10, 'public.reverter_morte(uuid)',
      E'  END IF;\n\n  UPDATE lots\n  SET animal_count = animal_count + v_morte.quantity',
      $novo$  END IF;

  IF EXISTS (SELECT 1 FROM lots WHERE id = v_morte.lot_id AND arquivado_em IS NOT NULL) THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'LOTE_ARQUIVADO',
      'message', 'O lote desta morte está arquivado. Desarquive o lote antes de reverter.'
    );
  END IF;

  -- Lote ativo: devolve os animais
  UPDATE lots
  SET animal_count = animal_count + v_morte.quantity$novo$);

DO $patch$
DECLARE
  v_fn regprocedure;
  v_def text;
  v_p record;
  v_ocorrencias int;
BEGIN
  FOR v_fn IN SELECT DISTINCT fn FROM _patches_lote_arquivado LOOP
    v_def := pg_get_functiondef(v_fn);
    FOR v_p IN SELECT * FROM _patches_lote_arquivado WHERE fn = v_fn ORDER BY ordem LOOP
      v_ocorrencias := (length(v_def) - length(replace(v_def, v_p.antigo, ''))) / length(v_p.antigo);
      IF v_ocorrencias <> 1 THEN
        RAISE EXCEPTION 'Trecho % de %: esperado 1, encontrado %', v_p.ordem, v_fn, v_ocorrencias;
      END IF;
      v_def := replace(v_def, v_p.antigo, v_p.novo);
    END LOOP;
    EXECUTE v_def;
  END LOOP;
END
$patch$;

NOTIFY pgrst, 'reload schema';
