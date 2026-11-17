-- =============================================================================
-- 0032 — Transferência preserva o lote (CONTRATO.md, seção 3)
-- =============================================================================
--
-- O que muda:
--   * transferencias ganha lote_origem_id, lote_origem_nome e lote_origem_arquivado.
--   * Nova função interna _aplicar_transferencia(uuid), usada pela execução imediata
--     e pela aprovação. Regras:
--       - destino com lote ativo  → soma (acao = 'somado');
--       - destino vazio, tipo 'total', destino único e todos os animais do lote
--         → o próprio lote muda de pasto (acao = 'movido'; mantém id, nome,
--           suplemento, categoria, sexo, peso, raças e histórico);
--       - outros destinos vazios  → lote novo copiando os atributos da origem,
--         com o nome da origem ou o nome_lote informado (acao = 'criado').
--         Nunca mais "Lote Transferido".
--       - origem zerada sem ter sido movida → arquivada com
--         motivo 'Transferido para <pastos>'.
--     Os destinos gravados em transferencias.destinos são enriquecidos com
--     lote_destino_id, lote_destino_nome e acao — é isso que o reverter usa.
--   * executar_transferencia: nova assinatura com p_lote_origem_id (a de 12
--     parâmetros é removida). Autorização por auth.uid(), não por p_usuario_id.
--     Reenvio offline de transferência já processada devolve success:true +
--     ja_processada:true (antes devolvia success:false).
--   * responder_aprovacao_transferencia: autoriza por auth.uid(), revalida a
--     quantidade com o lote travado; se faltar animal a transferência vira 'falha'.
--     Se outra sessão ocupar o pasto de destino no meio da aprovação, devolve
--     CONFLITO_TENTE_NOVAMENTE e não grava nada (a aprovação continua pendente).
--   * "Capataz do retiro" (aprovar, escolher aprovadores, dispensar aprovação) só
--     vale para perfis com role 'foreman' da mesma fazenda; sem nenhum, os admins
--     da fazenda aprovam.
--   * reverter_transferencia: desfaz conforme a acao de cada destino.
--   * listar_pastures_disponiveis: ganha lote_nome; lote_tipo_animal passa a ser
--     animal_category (ou o nome do lote). Também passa a mostrar o lote ativo
--     mesmo com 0 animais (é nele que a transferência vai somar) e, para usuário
--     logado, só os pastos da fazenda dele.
--   * Remove a função legada solicitar_transferencia (o app não chama; ela usa
--     ON CONFLICT (pasture_id), que não existe).
--
-- Todas as funções: SECURITY DEFINER + search_path = public, EXECUTE só para
-- authenticated (a interna _aplicar_transferencia não é executável por clientes).
--
-- Erros no meio da execução são levantados com RAISE ... USING HINT = '<CODIGO>'
-- dentro de um sub-bloco e convertidos em jsonb. Assim nada fica pela metade:
-- o sub-bloco desfaz tudo o que ele mudou antes de devolver o erro.
-- =============================================================================

SET search_path = public;

-- ─── Colunas novas ──────────────────────────────────────────────────────────
ALTER TABLE public.transferencias
  ADD COLUMN IF NOT EXISTS lote_origem_id uuid REFERENCES public.lots(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS lote_origem_nome text,
  ADD COLUMN IF NOT EXISTS lote_origem_arquivado boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.transferencias.lote_origem_id IS 'Lote que saiu do pasto de origem (escolhido no app ou o lote ativo do pasto).';
COMMENT ON COLUMN public.transferencias.lote_origem_nome IS 'Nome do lote de origem no momento da transferência.';
COMMENT ON COLUMN public.transferencias.lote_origem_arquivado IS 'true quando a transferência zerou e arquivou o lote de origem (o reverter desarquiva).';

-- ─── Remoção das versões antigas ────────────────────────────────────────────
DROP FUNCTION IF EXISTS public.solicitar_transferencia(uuid, uuid, character varying, integer, jsonb, uuid, text, uuid);
DROP FUNCTION IF EXISTS public.executar_transferencia(uuid, uuid, text, integer, jsonb, uuid, text, uuid, text, text, uuid, text);

-- =============================================================================
-- _aplicar_transferencia: executa uma transferência já gravada em transferencias
-- (status 'pendente' ou 'aguardando_aprovacao'). Em caso de erro levanta exceção
-- com HINT = código; quem chama decide o que fazer.
-- =============================================================================
CREATE OR REPLACE FUNCTION public._aplicar_transferencia(p_transferencia_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_t          record;
  v_lote       record;
  v_destino    jsonb;
  v_dest_id    uuid;
  v_qtd        integer;
  v_nome_lote  text;
  v_dest_lote  record;
  v_novo_id    uuid;
  v_n          integer;
  v_mover      boolean := false;
  v_movido     boolean := false;
  v_arquivado  boolean := false;
  v_destinos   jsonb := '[]'::jsonb;
  v_pastos     text;
  v_lote_nome_original text;
BEGIN
  SELECT * INTO v_t FROM transferencias WHERE id = p_transferencia_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Transferência não encontrada.' USING HINT = 'NAO_ENCONTRADO';
  END IF;

  IF v_t.status NOT IN ('pendente', 'aguardando_aprovacao') THEN
    RAISE EXCEPTION 'Esta transferência já foi processada (status %).', v_t.status
      USING HINT = 'TRANSFERENCIA_JA_PROCESSADA';
  END IF;

  IF v_t.destinos IS NULL OR jsonb_typeof(v_t.destinos) <> 'array' OR jsonb_array_length(v_t.destinos) = 0 THEN
    RAISE EXCEPTION 'Selecione os pastos de destino para concluir a transferência.'
      USING HINT = 'DESTINOS_NAO_FORNECIDOS';
  END IF;

  -- 1. Lote de origem, travado
  IF v_t.lote_origem_id IS NOT NULL THEN
    SELECT * INTO v_lote FROM lots
    WHERE id = v_t.lote_origem_id
      AND pasture_id = v_t.pasture_origem_id
      AND arquivado_em IS NULL
    FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'O lote de origem não está mais ativo neste pasto.' USING HINT = 'LOTE_ORIGEM_INVALIDO';
    END IF;
  ELSE
    SELECT * INTO v_lote FROM lots
    WHERE pasture_id = v_t.pasture_origem_id AND arquivado_em IS NULL
    ORDER BY created_at DESC
    LIMIT 1
    FOR UPDATE;
  END IF;

  IF v_lote.id IS NULL OR COALESCE(v_lote.animal_count, 0) < v_t.quantidade_total THEN
    RAISE EXCEPTION 'Quantidade insuficiente no pasto de origem: há % e a transferência pede %.',
      COALESCE(v_lote.animal_count, 0), v_t.quantidade_total
      USING HINT = 'QUANTIDADE_INSUFICIENTE';
  END IF;

  v_lote_nome_original := v_lote.name;
  v_n := jsonb_array_length(v_t.destinos);

  -- 2. O lote inteiro muda de pasto? (total, destino único, vazio, todos os animais)
  IF v_t.tipo = 'total' AND v_n = 1 AND v_lote.animal_count = v_t.quantidade_total THEN
    v_dest_id := (v_t.destinos->0->>'pasture_destino_id')::uuid;
    v_mover := NOT EXISTS (
      SELECT 1 FROM lots WHERE pasture_id = v_dest_id AND arquivado_em IS NULL
    );
  END IF;

  -- 3. Tira da origem (quando o lote não vai junto)
  IF NOT v_mover THEN
    UPDATE lots SET animal_count = animal_count - v_t.quantidade_total WHERE id = v_lote.id;
  END IF;

  -- 4. Destinos
  FOR v_destino IN SELECT value FROM jsonb_array_elements(v_t.destinos)
  LOOP
    v_dest_id := (v_destino->>'pasture_destino_id')::uuid;
    v_qtd := (v_destino->>'quantidade')::integer;
    v_nome_lote := NULLIF(btrim(COALESCE(v_destino->>'nome_lote', '')), '');

    IF v_dest_id IS NULL OR v_qtd IS NULL OR v_qtd <= 0 THEN
      RAISE EXCEPTION 'Destino inválido na transferência.' USING HINT = 'DADOS_INVALIDOS';
    END IF;
    IF v_dest_id = v_t.pasture_origem_id THEN
      RAISE EXCEPTION 'O pasto de destino não pode ser o mesmo de origem.' USING HINT = 'DESTINO_IGUAL_ORIGEM';
    END IF;

    SELECT id, name INTO v_dest_lote FROM lots
    WHERE pasture_id = v_dest_id AND arquivado_em IS NULL
    ORDER BY created_at DESC
    LIMIT 1
    FOR UPDATE;

    IF v_dest_lote.id IS NOT NULL THEN
      UPDATE lots SET animal_count = COALESCE(animal_count, 0) + v_qtd WHERE id = v_dest_lote.id;
      v_destino := v_destino || jsonb_build_object(
        'lote_destino_id', v_dest_lote.id, 'lote_destino_nome', v_dest_lote.name, 'acao', 'somado');
    ELSIF v_mover THEN
      UPDATE lots
      SET pasture_id = v_dest_id,
          name = COALESCE(v_nome_lote, name)
      WHERE id = v_lote.id;
      v_movido := true;
      v_destino := v_destino || jsonb_build_object(
        'lote_destino_id', v_lote.id, 'lote_destino_nome', COALESCE(v_nome_lote, v_lote.name), 'acao', 'movido');
    ELSE
      v_novo_id := gen_random_uuid();
      INSERT INTO lots (id, farm_id, name, pasture_id, supplement_id, animal_count,
                        animal_category, animal_sex, average_weight_kg, breed_ids)
      VALUES (v_novo_id, v_lote.farm_id, COALESCE(v_nome_lote, v_lote.name), v_dest_id, v_lote.supplement_id, v_qtd,
              v_lote.animal_category, v_lote.animal_sex, v_lote.average_weight_kg, v_lote.breed_ids);
      v_destino := v_destino || jsonb_build_object(
        'lote_destino_id', v_novo_id, 'lote_destino_nome', COALESCE(v_nome_lote, v_lote.name), 'acao', 'criado');
    END IF;

    v_destinos := v_destinos || jsonb_build_array(v_destino);
  END LOOP;

  -- 5. Origem zerada e não movida: arquiva para não sobrar lote vazio nas listas
  IF NOT v_movido THEN
    IF (SELECT animal_count FROM lots WHERE id = v_lote.id) = 0 THEN
      SELECT string_agg(p.name, ', ' ORDER BY d.ord) INTO v_pastos
      FROM jsonb_array_elements(v_t.destinos) WITH ORDINALITY AS d(value, ord)
      JOIN pastures p ON p.id = (d.value->>'pasture_destino_id')::uuid;

      UPDATE lots
      SET arquivado_em = now(),
          arquivado_por = auth.uid(),
          motivo_arquivamento = 'Transferido para ' || COALESCE(v_pastos, 'outro pasto'),
          animais_ao_arquivar = 0
      WHERE id = v_lote.id;
      v_arquivado := true;
    END IF;
  END IF;

  UPDATE transferencias
  SET status = 'concluida',
      synced_at = now(),
      erro_mensagem = NULL,
      destinos = v_destinos,
      lote_origem_id = v_lote.id,
      lote_origem_nome = v_lote_nome_original,
      lote_origem_arquivado = v_arquivado
  WHERE id = p_transferencia_id;

  RETURN jsonb_build_object(
    'success', true,
    'code', 'TRANSFERENCIA_CONCLUIDA',
    'message', 'Transferência concluída com sucesso.',
    'status', 'concluida',
    'lote_origem_id', v_lote.id,
    'lote_origem_arquivado', v_arquivado,
    'destinos', v_destinos
  );
END;
$$;

REVOKE ALL ON FUNCTION public._aplicar_transferencia(uuid) FROM PUBLIC, anon, authenticated;

-- =============================================================================
-- executar_transferencia (assinatura nova, com p_lote_origem_id)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.executar_transferencia(
  p_transferencia_id uuid,
  p_pasture_origem_id uuid,
  p_tipo text,
  p_quantidade_total integer,
  p_destinos jsonb,
  p_usuario_id uuid,
  p_usuario_nome text,
  p_farm_id uuid,
  p_retiro_origem_nome text DEFAULT NULL,
  p_pasture_origem_nome text DEFAULT NULL,
  p_retiro_destino_id uuid DEFAULT NULL,
  p_retiro_destino_nome text DEFAULT NULL,
  p_lote_origem_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid            uuid := auth.uid();
  v_role           text;
  v_farm           uuid;
  v_nome_usuario   text;
  v_t              record;
  v_origem_retiro  uuid;
  v_lote           record;
  v_destinos       jsonb;
  v_destino        jsonb;
  v_dest_id        uuid;
  v_dest_retiro    uuid;
  v_qtd            integer;
  v_soma           integer := 0;
  v_precisa_aprov  boolean := false;
  v_retiros_aprov  uuid[] := '{}';
  v_retiro         uuid;
  v_aprovador      uuid;
  v_res            jsonb;
  v_msg            text;
  v_code           text;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_AUTENTICADO', 'message', 'Usuário não autenticado.');
  END IF;

  SELECT role, farm_id, full_name INTO v_role, v_farm, v_nome_usuario FROM profiles WHERE id = v_uid;

  IF v_farm IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Seu usuário não está vinculado a uma fazenda.');
  END IF;
  IF v_role IS NULL OR v_role = 'supplementer' THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Seu cargo não pode fazer transferências.');
  END IF;
  IF p_farm_id IS NOT NULL AND p_farm_id <> v_farm THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'A transferência é de outra fazenda.');
  END IF;
  IF p_transferencia_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'Identificador da transferência não informado.');
  END IF;

  -- Reenvio (fila offline): devolve o que já aconteceu, sem repetir
  SELECT * INTO v_t FROM transferencias WHERE id = p_transferencia_id FOR UPDATE;
  IF FOUND THEN
    IF v_t.farm_id IS DISTINCT FROM v_farm THEN
      RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'A transferência é de outra fazenda.');
    END IF;
    IF v_t.status = 'aguardando_aprovacao' THEN
      RETURN jsonb_build_object(
        'success', true, 'code', 'TRANSFERENCIA_AGUARDANDO_APROVACAO', 'ja_processada', true,
        'message', 'Esta transferência já foi enviada e aguarda aprovação.',
        'status', v_t.status, 'lote_origem_id', v_t.lote_origem_id);
    END IF;
    IF v_t.status <> 'pendente' THEN
      RETURN jsonb_build_object(
        'success', true, 'code', 'TRANSFERENCIA_JA_PROCESSADA', 'ja_processada', true,
        'message', format('Esta transferência já foi processada (status: %s).', v_t.status),
        'status', v_t.status, 'lote_origem_id', v_t.lote_origem_id);
    END IF;
  END IF;

  -- Validações de entrada
  IF p_tipo IS NULL OR p_tipo NOT IN ('total', 'parcial') THEN
    RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'Tipo de transferência inválido.');
  END IF;
  IF p_quantidade_total IS NULL OR p_quantidade_total <= 0 THEN
    RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'Informe uma quantidade maior que zero.');
  END IF;

  SELECT p.retiro_id INTO v_origem_retiro
  FROM pastures p JOIN retiros r ON r.id = p.retiro_id
  WHERE p.id = p_pasture_origem_id AND r.farm_id = v_farm;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_ENCONTRADO', 'message', 'Pasto de origem não encontrado nesta fazenda.');
  END IF;

  IF v_role = 'foreman' AND NOT EXISTS (
    SELECT 1 FROM retiro_capatazes WHERE profile_id = v_uid AND retiro_id = v_origem_retiro
  ) THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Você só pode transferir animais dos retiros em que é capataz.');
  END IF;

  -- Lote de origem, travado
  IF p_lote_origem_id IS NOT NULL THEN
    SELECT * INTO v_lote FROM lots
    WHERE id = p_lote_origem_id AND pasture_id = p_pasture_origem_id
      AND farm_id = v_farm AND arquivado_em IS NULL
    FOR UPDATE;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('success', false, 'code', 'LOTE_ORIGEM_INVALIDO',
        'message', 'O lote escolhido não está ativo no pasto de origem.');
    END IF;
  ELSE
    SELECT * INTO v_lote FROM lots
    WHERE pasture_id = p_pasture_origem_id AND arquivado_em IS NULL
    ORDER BY created_at DESC LIMIT 1
    FOR UPDATE;
  END IF;

  IF v_lote.id IS NULL OR COALESCE(v_lote.animal_count, 0) < p_quantidade_total THEN
    RETURN jsonb_build_object('success', false, 'code', 'QUANTIDADE_INSUFICIENTE',
      'message', format('Quantidade insuficiente no pasto de origem: há %s e a transferência pede %s.',
                        COALESCE(v_lote.animal_count, 0), p_quantidade_total),
      'lote_origem_id', v_lote.id);
  END IF;

  -- Destinos
  v_destinos := CASE WHEN p_destinos IS NULL OR jsonb_typeof(p_destinos) <> 'array' THEN '[]'::jsonb ELSE p_destinos END;

  FOR v_destino IN SELECT value FROM jsonb_array_elements(v_destinos)
  LOOP
    BEGIN
      v_dest_id := (v_destino->>'pasture_destino_id')::uuid;
      v_qtd := (v_destino->>'quantidade')::integer;
    EXCEPTION WHEN others THEN
      RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'Destino com dados inválidos.');
    END;

    IF v_dest_id IS NULL OR v_qtd IS NULL OR v_qtd <= 0 THEN
      RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'Cada destino precisa de pasto e quantidade maior que zero.');
    END IF;
    IF v_dest_id = p_pasture_origem_id THEN
      RETURN jsonb_build_object('success', false, 'code', 'DESTINO_IGUAL_ORIGEM', 'message', 'O pasto de destino não pode ser o mesmo de origem.');
    END IF;

    SELECT p.retiro_id INTO v_dest_retiro
    FROM pastures p JOIN retiros r ON r.id = p.retiro_id
    WHERE p.id = v_dest_id AND r.farm_id = v_farm;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('success', false, 'code', 'NAO_ENCONTRADO', 'message', 'Pasto de destino não encontrado nesta fazenda.');
    END IF;

    v_soma := v_soma + v_qtd;

    IF v_role NOT IN ('admin', 'controller')
       AND v_dest_retiro IS DISTINCT FROM v_origem_retiro
       AND NOT (v_role = 'foreman' AND EXISTS (SELECT 1 FROM retiro_capatazes WHERE profile_id = v_uid AND retiro_id = v_dest_retiro)) THEN
      v_precisa_aprov := true;
      IF NOT v_dest_retiro = ANY (v_retiros_aprov) THEN
        v_retiros_aprov := array_append(v_retiros_aprov, v_dest_retiro);
      END IF;
    END IF;
  END LOOP;

  IF jsonb_array_length(v_destinos) > 0 AND v_soma <> p_quantidade_total THEN
    RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS',
      'message', format('A soma dos destinos (%s) precisa ser igual à quantidade transferida (%s).', v_soma, p_quantidade_total));
  END IF;

  -- Sem destinos, só com retiro de destino: o capataz do destino escolhe os pastos
  IF jsonb_array_length(v_destinos) = 0 THEN
    IF p_retiro_destino_id IS NULL THEN
      RETURN jsonb_build_object('success', false, 'code', 'DESTINOS_NAO_FORNECIDOS',
        'message', 'Selecione os pastos de destino para concluir a transferência.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM retiros WHERE id = p_retiro_destino_id AND farm_id = v_farm) THEN
      RETURN jsonb_build_object('success', false, 'code', 'NAO_ENCONTRADO', 'message', 'Retiro de destino não encontrado nesta fazenda.');
    END IF;
    IF v_role IN ('admin', 'controller')
       OR p_retiro_destino_id = v_origem_retiro
       OR (v_role = 'foreman' AND EXISTS (SELECT 1 FROM retiro_capatazes WHERE profile_id = v_uid AND retiro_id = p_retiro_destino_id)) THEN
      RETURN jsonb_build_object('success', false, 'code', 'DESTINOS_NAO_FORNECIDOS',
        'message', 'Selecione os pastos de destino para concluir a transferência.');
    END IF;
    v_precisa_aprov := true;
    v_retiros_aprov := ARRAY[p_retiro_destino_id];
  END IF;

  -- Grava (ou atualiza o registro 'pendente' de um envio anterior)
  IF v_t.id IS NULL THEN
    INSERT INTO transferencias (
      id, pasture_origem_id, farm_id, tipo, quantidade_total, destinos,
      usuario_id, usuario_nome, status, created_at,
      retiro_destino_id, retiro_destino_nome, retiro_origem_nome, pasture_origem_nome,
      lote_origem_id, lote_origem_nome
    ) VALUES (
      p_transferencia_id, p_pasture_origem_id, v_farm, p_tipo, p_quantidade_total, v_destinos,
      v_uid, COALESCE(NULLIF(btrim(p_usuario_nome), ''), v_nome_usuario, 'Usuário'),
      CASE WHEN v_precisa_aprov THEN 'aguardando_aprovacao' ELSE 'pendente' END, now(),
      p_retiro_destino_id, p_retiro_destino_nome, p_retiro_origem_nome, p_pasture_origem_nome,
      v_lote.id, v_lote.name
    );
  ELSE
    UPDATE transferencias
    SET pasture_origem_id = p_pasture_origem_id, tipo = p_tipo, quantidade_total = p_quantidade_total,
        destinos = v_destinos,
        status = CASE WHEN v_precisa_aprov THEN 'aguardando_aprovacao' ELSE 'pendente' END,
        retiro_destino_id = p_retiro_destino_id, retiro_destino_nome = p_retiro_destino_nome,
        retiro_origem_nome = p_retiro_origem_nome, pasture_origem_nome = p_pasture_origem_nome,
        lote_origem_id = v_lote.id, lote_origem_nome = v_lote.name
    WHERE id = p_transferencia_id;
  END IF;

  -- Precisa de aprovação: cria pedidos e notifica
  IF v_precisa_aprov THEN
    FOREACH v_retiro IN ARRAY v_retiros_aprov
    LOOP
      -- Aprovadores: capatazes (role foreman) da mesma fazenda vinculados ao retiro
      IF EXISTS (
        SELECT 1 FROM retiro_capatazes rc JOIN profiles pr ON pr.id = rc.profile_id
        WHERE rc.retiro_id = v_retiro AND rc.profile_id <> v_uid AND pr.role = 'foreman' AND pr.farm_id = v_farm
      ) THEN
        FOR v_aprovador IN
          SELECT rc.profile_id FROM retiro_capatazes rc JOIN profiles pr ON pr.id = rc.profile_id
          WHERE rc.retiro_id = v_retiro AND rc.profile_id <> v_uid AND pr.role = 'foreman' AND pr.farm_id = v_farm
        LOOP
          INSERT INTO transferencias_aprovacoes (transferencia_id, retiro_destino_id, capataz_id, status)
          SELECT p_transferencia_id, v_retiro, v_aprovador, 'pendente'
          WHERE NOT EXISTS (
            SELECT 1 FROM transferencias_aprovacoes
            WHERE transferencia_id = p_transferencia_id AND retiro_destino_id = v_retiro AND capataz_id = v_aprovador);
        END LOOP;
      ELSE
        -- Retiro sem capataz válido: os admins da fazenda aprovam (senão ficaria parada para sempre)
        FOR v_aprovador IN
          SELECT id FROM profiles WHERE farm_id = v_farm AND role = 'admin' AND id <> v_uid
        LOOP
          INSERT INTO transferencias_aprovacoes (transferencia_id, retiro_destino_id, capataz_id, status)
          SELECT p_transferencia_id, v_retiro, v_aprovador, 'pendente'
          WHERE NOT EXISTS (
            SELECT 1 FROM transferencias_aprovacoes
            WHERE transferencia_id = p_transferencia_id AND retiro_destino_id = v_retiro AND capataz_id = v_aprovador);
        END LOOP;
      END IF;
    END LOOP;

    IF NOT EXISTS (SELECT 1 FROM transferencias_aprovacoes WHERE transferencia_id = p_transferencia_id) THEN
      RAISE EXCEPTION 'Não há ninguém para aprovar esta transferência no retiro de destino.'
        USING HINT = 'SEM_APROVADOR';
    END IF;

    INSERT INTO notificacoes (usuario_id, tipo, titulo, mensagem, metadados)
    SELECT DISTINCT capataz_id, 'transferencia_pendente', 'Nova transferência aguardando aprovação',
           format('%s pediu a entrada de %s animais (%s) no %s.',
                  COALESCE(NULLIF(btrim(p_usuario_nome), ''), v_nome_usuario, 'Um usuário'),
                  p_quantidade_total, v_lote.name, COALESCE(p_retiro_destino_nome, 'seu retiro')),
           jsonb_build_object('transferencia_id', p_transferencia_id)
    FROM transferencias_aprovacoes
    WHERE transferencia_id = p_transferencia_id AND status = 'pendente';

    RETURN jsonb_build_object(
      'success', true,
      'code', 'TRANSFERENCIA_AGUARDANDO_APROVACAO',
      'message', 'A transferência foi enviada para aprovação. Os animais só mudam de pasto depois de aprovada.',
      'status', 'aguardando_aprovacao',
      'lote_origem_id', v_lote.id
    );
  END IF;

  -- Execução imediata (tudo ou nada)
  BEGIN
    v_res := _aplicar_transferencia(p_transferencia_id);
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_msg = MESSAGE_TEXT, v_code = PG_EXCEPTION_HINT;
    RAISE EXCEPTION '%', v_msg USING HINT = COALESCE(NULLIF(v_code, ''), 'ERRO');
  END;

  RETURN v_res;
EXCEPTION
  WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_msg = MESSAGE_TEXT, v_code = PG_EXCEPTION_HINT;
    RETURN jsonb_build_object('success', false, 'code', COALESCE(NULLIF(v_code, ''), 'ERRO'), 'message', v_msg);
END;
$$;

REVOKE ALL ON FUNCTION public.executar_transferencia(uuid, uuid, text, integer, jsonb, uuid, text, uuid, text, text, uuid, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.executar_transferencia(uuid, uuid, text, integer, jsonb, uuid, text, uuid, text, text, uuid, text, uuid) TO authenticated, service_role;

-- =============================================================================
-- responder_aprovacao_transferencia (mesma assinatura)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.responder_aprovacao_transferencia(
  p_aprovacao_id uuid,
  p_status text,
  p_motivo text,
  p_respondido_por uuid,
  p_destinos_alocados jsonb DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid          uuid := auth.uid();
  v_role         text;
  v_farm         uuid;
  v_aprov        record;
  v_t            record;
  v_destino      jsonb;
  v_dest_id      uuid;
  v_qtd          integer;
  v_soma         integer := 0;
  v_pendentes    integer;
  v_rejeitadas   integer;
  v_aprovadas    integer;
  v_total        integer;
  v_res          jsonb;
  v_msg          text;
  v_code         text;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_AUTENTICADO', 'message', 'Usuário não autenticado.');
  END IF;
  SELECT role, farm_id INTO v_role, v_farm FROM profiles WHERE id = v_uid;

  IF p_status IS NULL OR p_status NOT IN ('aprovada', 'rejeitada') THEN
    RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'Resposta inválida: use aprovada ou rejeitada.');
  END IF;

  SELECT * INTO v_aprov FROM transferencias_aprovacoes WHERE id = p_aprovacao_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'code', 'APROVACAO_NAO_ENCONTRADA', 'message', 'Pedido de aprovação não encontrado.');
  END IF;

  SELECT * INTO v_t FROM transferencias WHERE id = v_aprov.transferencia_id FOR UPDATE;

  -- Quem pode responder: o aprovador indicado, um capataz do retiro de destino,
  -- ou admin/controller da mesma fazenda.
  -- (só conta como capataz quem tem role 'foreman' e é da fazenda da transferência)
  IF v_farm IS NULL OR v_farm IS DISTINCT FROM v_t.farm_id OR NOT (
       (v_aprov.capataz_id = v_uid AND v_role IN ('foreman', 'admin'))
    OR (v_role = 'foreman' AND EXISTS (
          SELECT 1 FROM retiro_capatazes WHERE profile_id = v_uid AND retiro_id = v_aprov.retiro_destino_id))
    OR v_role IN ('admin', 'controller')
  ) THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Você não pode responder a este pedido de aprovação.');
  END IF;

  IF v_aprov.status <> 'pendente' THEN
    RETURN jsonb_build_object('success', false, 'code', 'APROVACAO_JA_RESPONDIDA', 'message', 'Este pedido de aprovação já foi respondido.');
  END IF;

  IF v_t.status <> 'aguardando_aprovacao' THEN
    RETURN jsonb_build_object('success', true, 'code', 'TRANSFERENCIA_JA_PROCESSADA', 'ja_processada', true,
      'message', format('Esta transferência já foi processada (status: %s).', v_t.status),
      'status', v_t.status, 'lote_origem_id', v_t.lote_origem_id);
  END IF;

  -- Daqui em diante tudo fica num sub-bloco: se outra sessão ocupar o pasto de
  -- destino no meio (unique_violation em lots_um_ativo_por_pasto), nada desta
  -- resposta é gravado e a aprovação continua pendente.
  BEGIN

  -- Alocação feita por quem aprova (mesmo formato do executar_transferencia)
  IF p_status = 'aprovada' AND p_destinos_alocados IS NOT NULL
     AND jsonb_typeof(p_destinos_alocados) = 'array' AND jsonb_array_length(p_destinos_alocados) > 0 THEN
    FOR v_destino IN SELECT value FROM jsonb_array_elements(p_destinos_alocados)
    LOOP
      BEGIN
        v_dest_id := (v_destino->>'pasture_destino_id')::uuid;
        v_qtd := (v_destino->>'quantidade')::integer;
      EXCEPTION WHEN others THEN
        RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'Destino com dados inválidos.');
      END;
      IF v_dest_id IS NULL OR v_qtd IS NULL OR v_qtd <= 0 THEN
        RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'Cada destino precisa de pasto e quantidade maior que zero.');
      END IF;
      IF v_dest_id = v_t.pasture_origem_id THEN
        RETURN jsonb_build_object('success', false, 'code', 'DESTINO_IGUAL_ORIGEM', 'message', 'O pasto de destino não pode ser o mesmo de origem.');
      END IF;
      IF NOT EXISTS (
        SELECT 1 FROM pastures p JOIN retiros r ON r.id = p.retiro_id
        WHERE p.id = v_dest_id AND r.farm_id = v_t.farm_id
      ) THEN
        RETURN jsonb_build_object('success', false, 'code', 'NAO_ENCONTRADO', 'message', 'Pasto de destino não encontrado nesta fazenda.');
      END IF;
      v_soma := v_soma + v_qtd;
    END LOOP;

    IF v_soma <> v_t.quantidade_total THEN
      RETURN jsonb_build_object('success', false, 'code', 'ALOCACAO_INVALIDA',
        'message', format('A soma da alocação (%s) deve ser igual ao total da transferência (%s).', v_soma, v_t.quantidade_total));
    END IF;

    UPDATE transferencias SET destinos = p_destinos_alocados WHERE id = v_t.id;
    v_t.destinos := p_destinos_alocados;
  END IF;

  IF p_status = 'aprovada' AND (v_t.destinos IS NULL OR jsonb_array_length(v_t.destinos) = 0) THEN
    RETURN jsonb_build_object('success', false, 'code', 'DESTINOS_NAO_FORNECIDOS',
      'message', 'Escolha os pastos de destino para aprovar a transferência.');
  END IF;

  UPDATE transferencias_aprovacoes
  SET status = p_status, resposta_motivo = p_motivo, respondido_em = now(), respondido_por = v_uid
  WHERE id = p_aprovacao_id;

  SELECT count(*) FILTER (WHERE status = 'pendente'),
         count(*) FILTER (WHERE status = 'rejeitada'),
         count(*) FILTER (WHERE status = 'aprovada'),
         count(*)
  INTO v_pendentes, v_rejeitadas, v_aprovadas, v_total
  FROM transferencias_aprovacoes WHERE transferencia_id = v_t.id;

  -- Uma rejeição basta
  IF v_rejeitadas > 0 THEN
    UPDATE transferencias
    SET status = 'rejeitada',
        erro_mensagem = format('Transferência rejeitada por um capataz do destino. Motivo: %s', COALESCE(p_motivo, 'não informado'))
    WHERE id = v_t.id;

    UPDATE transferencias_aprovacoes
    SET status = 'rejeitada', resposta_motivo = 'Cancelada devido a rejeição anterior', respondido_em = now()
    WHERE transferencia_id = v_t.id AND status = 'pendente';

    INSERT INTO notificacoes (usuario_id, tipo, titulo, mensagem, metadados)
    VALUES (v_t.usuario_id, 'transferencia_rejeitada', 'Transferência rejeitada',
            format('Sua transferência foi rejeitada. Motivo: %s', COALESCE(p_motivo, 'não informado')),
            jsonb_build_object('transferencia_id', v_t.id));

    RETURN jsonb_build_object('success', true, 'code', 'TRANSFERENCIA_REJEITADA',
      'message', 'Resposta registrada. Transferência rejeitada e cancelada.',
      'status', 'rejeitada', 'lote_origem_id', v_t.lote_origem_id);
  END IF;

  IF v_pendentes = 0 AND v_aprovadas = v_total THEN
    BEGIN
      v_res := _aplicar_transferencia(v_t.id);
    EXCEPTION WHEN raise_exception THEN
      GET STACKED DIAGNOSTICS v_msg = MESSAGE_TEXT, v_code = PG_EXCEPTION_HINT;
      v_res := NULL;
    END;

    IF v_res IS NULL THEN
      -- Não deu para executar (ex.: o lote perdeu animais enquanto esperava)
      UPDATE transferencias SET status = 'falha', erro_mensagem = v_msg WHERE id = v_t.id;

      INSERT INTO notificacoes (usuario_id, tipo, titulo, mensagem, metadados)
      VALUES (v_t.usuario_id, 'transferencia_cancelada', 'Transferência não executada',
              format('Sua transferência foi aprovada, mas não pôde ser executada: %s', v_msg),
              jsonb_build_object('transferencia_id', v_t.id));

      RETURN jsonb_build_object('success', false, 'code', COALESCE(NULLIF(v_code, ''), 'ERRO'),
        'message', format('A transferência foi aprovada, mas não pôde ser executada: %s', v_msg),
        'status', 'falha', 'lote_origem_id', v_t.lote_origem_id);
    END IF;

    INSERT INTO notificacoes (usuario_id, tipo, titulo, mensagem, metadados)
    SELECT DISTINCT capataz_id, 'transferencia_aprovada', 'Transferência concluída',
           'A transferência foi executada com sucesso.', jsonb_build_object('transferencia_id', v_t.id)
    FROM transferencias_aprovacoes WHERE transferencia_id = v_t.id;

    INSERT INTO notificacoes (usuario_id, tipo, titulo, mensagem, metadados)
    VALUES (v_t.usuario_id, 'transferencia_aprovada', 'Transferência concluída',
            'Sua transferência foi aprovada e executada.', jsonb_build_object('transferencia_id', v_t.id));

    RETURN v_res || jsonb_build_object('message', 'Transferência aprovada e concluída.');
  END IF;

  RETURN jsonb_build_object('success', true, 'code', 'APROVACAO_REGISTRADA',
    'message', 'Resposta registrada. Aguardando as outras aprovações.',
    'status', 'aguardando_aprovacao', 'lote_origem_id', v_t.lote_origem_id);

  EXCEPTION WHEN unique_violation THEN
    RETURN jsonb_build_object('success', false, 'code', 'CONFLITO_TENTE_NOVAMENTE',
      'message', 'O pasto de destino mudou enquanto você aprovava. Tente de novo.',
      'status', 'aguardando_aprovacao', 'lote_origem_id', v_t.lote_origem_id);
  END;
END;
$$;

REVOKE ALL ON FUNCTION public.responder_aprovacao_transferencia(uuid, text, text, uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.responder_aprovacao_transferencia(uuid, text, text, uuid, jsonb) TO authenticated, service_role;

-- =============================================================================
-- reverter_transferencia (mesma assinatura)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.reverter_transferencia(p_transferencia_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid       uuid := auth.uid();
  v_role      text;
  v_farm      uuid;
  v_t         record;
  v_elem      jsonb;
  v_acao      text;
  v_pid       uuid;
  v_qtd       integer;
  v_sum       integer;
  v_lote      record;
  v_origem    record;
  v_msg       text;
  v_code      text;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_AUTENTICADO', 'message', 'Usuário não autenticado.');
  END IF;
  SELECT role, farm_id INTO v_role, v_farm FROM profiles WHERE id = v_uid;

  IF v_role IS DISTINCT FROM 'admin' THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Apenas administradores podem desfazer transferências.');
  END IF;

  SELECT * INTO v_t FROM transferencias WHERE id = p_transferencia_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_ENCONTRADO', 'message', 'Transferência não encontrada.');
  END IF;
  IF v_t.farm_id IS DISTINCT FROM v_farm THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Transferência de outra fazenda.');
  END IF;
  IF v_t.reverted_at IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'JA_DESFEITA', 'message', 'Esta transferência já foi desfeita.');
  END IF;
  IF v_t.status <> 'concluida' THEN
    RETURN jsonb_build_object('success', false, 'code', 'STATUS', 'message', 'Só é possível desfazer transferências concluídas.');
  END IF;

  SELECT COALESCE(sum((e->>'quantidade')::integer), 0) INTO v_sum FROM jsonb_array_elements(v_t.destinos) e;
  IF v_sum <> v_t.quantidade_total THEN
    RETURN jsonb_build_object('success', false, 'code', 'DESTINOS_INCONSISTENTES',
      'message', 'A soma dos destinos não confere com a quantidade total; não é seguro desfazer automaticamente.');
  END IF;

  -- Tudo ou nada: qualquer erro abaixo desfaz o que já foi mexido
  BEGIN
    -- 1. Destinos
    FOR v_elem IN SELECT value FROM jsonb_array_elements(v_t.destinos)
    LOOP
      v_pid  := (v_elem->>'pasture_destino_id')::uuid;
      v_qtd  := (v_elem->>'quantidade')::integer;
      v_acao := COALESCE(v_elem->>'acao', 'legado');

      IF v_acao = 'legado' THEN
        -- Transferência antiga (sem acao gravada): tira do lote ativo do pasto
        SELECT * INTO v_lote FROM lots
        WHERE pasture_id = v_pid AND arquivado_em IS NULL
        ORDER BY created_at DESC LIMIT 1 FOR UPDATE;
      ELSE
        SELECT * INTO v_lote FROM lots WHERE id = (v_elem->>'lote_destino_id')::uuid FOR UPDATE;
      END IF;

      IF v_lote.id IS NULL OR v_lote.arquivado_em IS NOT NULL THEN
        RAISE EXCEPTION 'O lote que recebeu os animais não está mais ativo.' USING HINT = 'LOTE_DESTINO';
      END IF;

      IF v_acao = 'movido' THEN
        IF v_lote.pasture_id IS DISTINCT FROM v_pid THEN
          RAISE EXCEPTION 'O lote "%" não está mais no pasto de destino.', v_lote.name USING HINT = 'LOTE_DESTINO';
        END IF;
        IF EXISTS (SELECT 1 FROM lots WHERE pasture_id = v_t.pasture_origem_id AND arquivado_em IS NULL AND id <> v_lote.id) THEN
          RAISE EXCEPTION 'O pasto de origem já tem outro lote ativo. Transfira ou arquive esse lote antes de desfazer.'
            USING HINT = 'PASTO_ORIGEM_OCUPADO';
        END IF;
        UPDATE lots
        SET pasture_id = v_t.pasture_origem_id,
            name = COALESCE(v_t.lote_origem_nome, name)
        WHERE id = v_lote.id;
      ELSE
        IF COALESCE(v_lote.animal_count, 0) < v_qtd THEN
          RAISE EXCEPTION 'Não há animais suficientes no lote "%" para desfazer (há %, precisa de %).',
            v_lote.name, COALESCE(v_lote.animal_count, 0), v_qtd USING HINT = 'QUANTIDADE_DESTINO';
        END IF;

        UPDATE lots SET animal_count = animal_count - v_qtd WHERE id = v_lote.id;

        -- Lote criado por esta transferência, que ficou vazio e não tem outro histórico: arquiva
        IF v_acao = 'criado' AND v_lote.animal_count - v_qtd = 0
           AND NOT EXISTS (SELECT 1 FROM distributions WHERE lot_id = v_lote.id)
           AND NOT EXISTS (SELECT 1 FROM mortes WHERE lot_id = v_lote.id)
           AND NOT EXISTS (SELECT 1 FROM births WHERE lot_id = v_lote.id)
           AND NOT EXISTS (
             SELECT 1 FROM transferencias o
             WHERE o.id <> v_t.id AND (
               o.lote_origem_id = v_lote.id
               OR EXISTS (SELECT 1 FROM jsonb_array_elements(o.destinos) d WHERE d->>'lote_destino_id' = v_lote.id::text)))
        THEN
          UPDATE lots
          SET arquivado_em = now(), arquivado_por = v_uid, animais_ao_arquivar = 0,
              motivo_arquivamento = 'Transferência desfeita'
          WHERE id = v_lote.id;
        END IF;
      END IF;
    END LOOP;

    -- 2. Origem (se o lote foi movido, ele já voltou acima)
    IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_t.destinos) d WHERE d->>'acao' = 'movido') THEN
      IF v_t.lote_origem_id IS NOT NULL THEN
        SELECT * INTO v_origem FROM lots WHERE id = v_t.lote_origem_id FOR UPDATE;
        IF v_origem.id IS NULL THEN
          RAISE EXCEPTION 'O lote de origem não existe mais.' USING HINT = 'LOTE_ORIGEM_INVALIDO';
        END IF;

        IF v_origem.arquivado_em IS NOT NULL THEN
          IF NOT v_t.lote_origem_arquivado THEN
            RAISE EXCEPTION 'O lote de origem "%" foi arquivado depois da transferência. Desarquive-o antes de desfazer.', v_origem.name
              USING HINT = 'LOTE_ARQUIVADO';
          END IF;
          IF v_origem.pasture_id IS DISTINCT FROM v_t.pasture_origem_id THEN
            RAISE EXCEPTION 'O lote de origem não está mais no pasto de origem.' USING HINT = 'LOTE_ORIGEM_INVALIDO';
          END IF;
          IF EXISTS (SELECT 1 FROM lots WHERE pasture_id = v_t.pasture_origem_id AND arquivado_em IS NULL AND id <> v_origem.id) THEN
            RAISE EXCEPTION 'O pasto de origem já tem outro lote ativo. Transfira ou arquive esse lote antes de desfazer.'
              USING HINT = 'PASTO_ORIGEM_OCUPADO';
          END IF;
          UPDATE lots
          SET arquivado_em = NULL, arquivado_por = NULL, motivo_arquivamento = NULL,
              animal_count = v_origem.animais_ao_arquivar + v_t.quantidade_total,
              animais_ao_arquivar = 0
          WHERE id = v_origem.id;
        ELSE
          UPDATE lots SET animal_count = COALESCE(animal_count, 0) + v_t.quantidade_total WHERE id = v_origem.id;
        END IF;
      ELSE
        -- Transferência antiga: devolve ao lote ativo do pasto, ou cria um
        SELECT * INTO v_origem FROM lots
        WHERE pasture_id = v_t.pasture_origem_id AND arquivado_em IS NULL
        ORDER BY created_at DESC LIMIT 1 FOR UPDATE;
        IF v_origem.id IS NULL THEN
          INSERT INTO lots (pasture_id, animal_count, farm_id, name)
          SELECT p.id, v_t.quantidade_total, r.farm_id, 'Lote'
          FROM pastures p JOIN retiros r ON r.id = p.retiro_id
          WHERE p.id = v_t.pasture_origem_id;
        ELSE
          UPDATE lots SET animal_count = COALESCE(animal_count, 0) + v_t.quantidade_total WHERE id = v_origem.id;
        END IF;
      END IF;
    END IF;

    UPDATE transferencias SET reverted_at = now() WHERE id = p_transferencia_id;
  EXCEPTION
    WHEN raise_exception THEN
      GET STACKED DIAGNOSTICS v_msg = MESSAGE_TEXT, v_code = PG_EXCEPTION_HINT;
      RETURN jsonb_build_object('success', false, 'code', COALESCE(NULLIF(v_code, ''), 'ERRO'), 'message', v_msg);
    WHEN unique_violation THEN
      RETURN jsonb_build_object('success', false, 'code', 'PASTO_ORIGEM_OCUPADO',
        'message', 'O pasto de origem já tem outro lote ativo. Transfira ou arquive esse lote antes de desfazer.');
  END;

  RETURN jsonb_build_object(
    'success', true,
    'code', 'TRANSFERENCIA_DESFEITA',
    'message', 'Transferência desfeita com sucesso.',
    'transferencia_id', p_transferencia_id,
    'lote_origem_id', v_t.lote_origem_id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.reverter_transferencia(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reverter_transferencia(uuid) TO authenticated, service_role;

-- =============================================================================
-- listar_pastures_disponiveis: + lote_nome (muda o tipo de retorno → DROP/CREATE)
-- =============================================================================
DROP FUNCTION IF EXISTS public.listar_pastures_disponiveis(uuid);

CREATE FUNCTION public.listar_pastures_disponiveis(p_farm_id uuid DEFAULT NULL)
RETURNS TABLE(
  id uuid, nome text, capacidade integer, localizacao jsonb,
  lote_id uuid, lote_quantidade integer, lote_tipo_animal text,
  bloqueado_por uuid, bloqueado_nome character varying, bloqueio_expira timestamp with time zone,
  retiro_id uuid, retiro_nome text, farm_id uuid,
  lote_nome text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    p.id,
    p.name,
    p.capacity,
    p.geometry,
    l.id AS lote_id,
    l.animal_count AS lote_quantidade,
    COALESCE(l.animal_category, l.name) AS lote_tipo_animal,
    pb.usuario_id AS bloqueado_por,
    pb.usuario_nome AS bloqueado_nome,
    pb.expira_em AS bloqueio_expira,
    p.retiro_id,
    r.name AS retiro_nome,
    r.farm_id AS farm_id,
    l.name AS lote_nome
  FROM pastures p
  LEFT JOIN retiros r ON r.id = p.retiro_id
  -- Lote ativo do pasto (no máximo um; ver 0033). Aparece mesmo com 0 animais,
  -- porque é nele que uma transferência para este pasto vai somar.
  LEFT JOIN LATERAL (
    SELECT lo.id, lo.animal_count, lo.animal_category, lo.name
    FROM lots lo
    WHERE lo.pasture_id = p.id AND lo.arquivado_em IS NULL
    ORDER BY lo.created_at DESC
    LIMIT 1
  ) l ON true
  LEFT JOIN pasture_bloqueios pb ON p.id = pb.pasture_id AND pb.expira_em > now()
  WHERE (p_farm_id IS NULL OR r.farm_id = p_farm_id)
    -- Usuário logado só vê a própria fazenda
    AND (auth.uid() IS NULL OR r.farm_id = get_user_farm_id(auth.uid()))
    AND (
      -- Admin/controller/demais cargos veem todos os pastos da fazenda
      COALESCE(get_user_role(auth.uid()), '') <> 'foreman'
      -- Capataz vê apenas pastos dos retiros aos quais pertence
      OR EXISTS (
        SELECT 1 FROM retiro_capatazes rc
        WHERE rc.profile_id = auth.uid() AND rc.retiro_id = p.retiro_id
      )
    )
  ORDER BY p.name ASC;
$$;

-- Mesmos privilégios de antes (anon continua até a 0038, que é opcional)
REVOKE ALL ON FUNCTION public.listar_pastures_disponiveis(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.listar_pastures_disponiveis(uuid) TO anon, authenticated, service_role;
