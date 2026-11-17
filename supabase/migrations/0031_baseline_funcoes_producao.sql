-- =============================================================================
-- 0031 — Linha de base: funções e policies como estão HOJE em produção
-- =============================================================================
--
-- POR QUE ESTE ARQUIVO EXISTE
--   As migrations 0000–0030 deste repositório NÃO refletem o banco de produção:
--   produção (projeto vyqhrmmhimrrmdufnzdn) tem ~146 migrations aplicadas por fora
--   do repo (SQL Editor, MCP, painel). Sem uma linha de base, o diff das migrations
--   0032+ no PR mostraria só o código novo, sem o código que ele substitui.
--
-- O QUE TEM AQUI
--   Cópia literal (pg_get_functiondef / pg_policies, lida em 17/11/2026) das
--   funções e policies que as migrations 0032–0038 alteram ou removem:
--     funções : executar_transferencia (assinatura de 12 parâmetros),
--               responder_aprovacao_transferencia, reverter_transferencia,
--               solicitar_transferencia (legada), listar_pastures_disponiveis,
--               desarquivar_lote, handle_new_user, atualizar_cargo_membro,
--               remover_membro_equipe, criar_batida
--     policies: "System insert notificacoes", "Admins manage same-farm vinculations",
--               "Admins update same-farm profiles", "Users insert own profile",
--               "Users update own profile", *_anon_select, allow_anon_read_mortes
--
-- APLICAR ESTE ARQUIVO EM PRODUÇÃO É NO-OP
--   Funções: CREATE OR REPLACE com o mesmo corpo (conferido por md5 do
--   pg_get_functiondef entre produção e a réplica local).
--   Policies: só são criadas se ainda não existirem (bloco DO com IF NOT EXISTS),
--   então nada muda num banco que já as tem.
--   Privilégios (GRANT/REVOKE) não são tocados aqui.
--
-- NÃO EDITE as funções deste arquivo: ele é um retrato. Mudanças vão nas 0032+.
-- =============================================================================

SET search_path = public;

-- ─── Transferências ─────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.executar_transferencia(p_transferencia_id uuid, p_pasture_origem_id uuid, p_tipo text, p_quantidade_total integer, p_destinos jsonb, p_usuario_id uuid, p_usuario_nome text, p_farm_id uuid, p_retiro_origem_nome text DEFAULT NULL::text, p_pasture_origem_nome text DEFAULT NULL::text, p_retiro_destino_id uuid DEFAULT NULL::uuid, p_retiro_destino_nome text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_lote RECORD;
  v_destino jsonb;
  v_pasture_origem_retiro_id uuid;
  v_dest_pasture_id uuid;
  v_dest_retiro_id uuid;
  v_dest_capataz_id uuid;
  v_needs_approval boolean := false;
  v_user_role text;
  v_lot_destino_id uuid;
  v_transferencia RECORD;
BEGIN
  -- 0. Verificar permissão de role
  v_user_role := public.get_user_role(auth.uid());
  IF v_user_role = 'supplementer' THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'PERMISSION_DENIED',
      'message', 'Acesso negado: Distribuidores nao podem realizar transferencias.'
    );
  END IF;

  -- 1. Verificar se a transferencia já existe ou está processada
  SELECT * INTO v_transferencia FROM public.transferencias WHERE id = p_transferencia_id;
  IF v_transferencia IS NOT NULL THEN
    IF v_transferencia.status IN ('concluida', 'falha') THEN
      RETURN jsonb_build_object(
        'success', false,
        'code', 'TRANSFERENCIA_JA_PROCESSADA',
        'message', format('Transferencia ja esta com status %s', v_transferencia.status)
      );
    END IF;
  END IF;

  -- 2. Obter retiro da origem se não fornecido
  SELECT retiro_id INTO v_pasture_origem_retiro_id FROM public.pastures WHERE id = p_pasture_origem_id;
  
  -- 3. Identificar se precisa de aprovação
  IF v_user_role NOT IN ('admin', 'controller') THEN
    -- Caso 1: Destinos específicos foram fornecidos
    IF p_destinos IS NOT NULL AND jsonb_array_length(p_destinos) > 0 THEN
      FOR v_destino IN SELECT jsonb_array_elements(p_destinos)
      LOOP
        v_dest_pasture_id := (v_destino->>'pasture_destino_id')::uuid;
        SELECT retiro_id INTO v_dest_retiro_id FROM public.pastures WHERE id = v_dest_pasture_id;
        
        IF v_dest_retiro_id != v_pasture_origem_retiro_id THEN
          IF NOT EXISTS (
            SELECT 1 FROM public.retiro_capatazes 
            WHERE profile_id = auth.uid() AND retiro_id = v_dest_retiro_id
          ) THEN
            v_needs_approval := true;
          END IF;
        END IF;
      END LOOP;
    -- Caso 2: Apenas o retiro de destino foi fornecido
    ELSIF p_retiro_destino_id IS NOT NULL THEN
      IF p_retiro_destino_id != v_pasture_origem_retiro_id THEN
        v_needs_approval := true;
      END IF;
    END IF;
  END IF;

  -- 4. Validar gado disponível
  SELECT * INTO v_lote FROM public.lots
  WHERE pasture_id = p_pasture_origem_id AND arquivado_em IS NULL
  ORDER BY created_at DESC LIMIT 1;

  IF v_lote IS NULL OR v_lote.animal_count < p_quantidade_total THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'QUANTIDADE_INSUFICIENTE',
      'message', 'Quantidade insuficiente no pasto de origem'
    );
  END IF;

  -- 5. Se precisar de aprovação, criar registros de aprovação e retornar
  IF v_needs_approval THEN
    -- Inserir/Atualizar a transferência como aguardando
    IF v_transferencia IS NULL THEN
      INSERT INTO public.transferencias (
        id, pasture_origem_id, farm_id, tipo, quantidade_total, destinos,
        usuario_id, usuario_nome, status, created_at, 
        retiro_destino_id, retiro_destino_nome,
        retiro_origem_nome, pasture_origem_nome
      ) VALUES (
        p_transferencia_id, p_pasture_origem_id, p_farm_id, p_tipo, p_quantidade_total, COALESCE(p_destinos, '[]'::jsonb),
        p_usuario_id, p_usuario_nome, 'aguardando_aprovacao', NOW(), 
        p_retiro_destino_id, p_retiro_destino_nome,
        p_retiro_origem_nome, p_pasture_origem_nome
      );
    ELSE
      UPDATE public.transferencias 
      SET status = 'aguardando_aprovacao', 
          destinos = COALESCE(p_destinos, '[]'::jsonb),
          retiro_destino_id = p_retiro_destino_id,
          retiro_destino_nome = p_retiro_destino_nome,
          retiro_origem_nome = p_retiro_origem_nome, 
          pasture_origem_nome = p_pasture_origem_nome
      WHERE id = p_transferencia_id;
    END IF;

    -- Criar registros para aprovação
    IF p_destinos IS NOT NULL AND jsonb_array_length(p_destinos) > 0 THEN
      FOR v_destino IN SELECT jsonb_array_elements(p_destinos)
      LOOP
        v_dest_pasture_id := (v_destino->>'pasture_destino_id')::uuid;
        SELECT retiro_id INTO v_dest_retiro_id FROM public.pastures WHERE id = v_dest_pasture_id;
        
        IF v_dest_retiro_id != v_pasture_origem_retiro_id THEN
          FOR v_dest_capataz_id IN SELECT profile_id FROM public.retiro_capatazes WHERE retiro_id = v_dest_retiro_id
          LOOP
            IF v_dest_capataz_id != auth.uid() THEN
              INSERT INTO public.transferencias_aprovacoes (transferencia_id, retiro_destino_id, capataz_id, status)
              VALUES (p_transferencia_id, v_dest_retiro_id, v_dest_capataz_id, 'pendente')
              ON CONFLICT DO NOTHING;
            END IF;
          END LOOP;
        END IF;
      END LOOP;
    ELSIF p_retiro_destino_id IS NOT NULL THEN
      FOR v_dest_capataz_id IN SELECT profile_id FROM public.retiro_capatazes WHERE retiro_id = p_retiro_destino_id
      LOOP
        IF v_dest_capataz_id != auth.uid() THEN
          INSERT INTO public.transferencias_aprovacoes (transferencia_id, retiro_destino_id, capataz_id, status)
          VALUES (p_transferencia_id, p_retiro_destino_id, v_dest_capataz_id, 'pendente')
          ON CONFLICT DO NOTHING;
        END IF;
      END LOOP;
    END IF;

    -- Notificações
    INSERT INTO public.notificacoes (usuario_id, tipo, titulo, mensagem, metadados)
    SELECT DISTINCT capataz_id, 'transferencia_pendente', 'Nova transferência aguardando aprovação', 
           format('O capataz %s solicitou a entrada de %s animais no %s.', p_usuario_nome, p_quantidade_total, COALESCE(p_retiro_destino_nome, 'seu retiro')),
           jsonb_build_object('transferencia_id', p_transferencia_id)
    FROM public.transferencias_aprovacoes
    WHERE transferencia_id = p_transferencia_id AND status = 'pendente';

    RETURN jsonb_build_object(
      'success', true,
      'code', 'TRANSFERENCIA_AGUARDANDO_APROVACAO',
      'message', 'A transferência foi enviada para aprovação.'
    );
  END IF;

  -- 6. Execução imediata
  IF p_destinos IS NULL OR jsonb_array_length(p_destinos) = 0 THEN
     RETURN jsonb_build_object(
      'success', false,
      'code', 'DESTINOS_NAO_FORNECIDOS',
      'message', 'Selecione os pastos de destino para concluir a transferência imediatamente.'
    );
  END IF;

  -- Subtrair
  UPDATE public.lots
  SET animal_count = animal_count - p_quantidade_total, created_at = NOW()
  WHERE id = v_lote.id;

  -- Adicionar
  FOR v_destino IN SELECT jsonb_array_elements(p_destinos)
  LOOP
    v_dest_pasture_id := (v_destino->>'pasture_destino_id')::uuid;
    SELECT id INTO v_lot_destino_id FROM public.lots WHERE pasture_id = v_dest_pasture_id AND arquivado_em IS NULL ORDER BY created_at DESC LIMIT 1;

    IF v_lot_destino_id IS NOT NULL THEN
        UPDATE public.lots SET animal_count = animal_count + (v_destino->>'quantidade')::INTEGER, created_at = NOW() WHERE id = v_lot_destino_id;
    ELSE
        INSERT INTO public.lots (id, pasture_id, animal_count, farm_id, name)
        VALUES (gen_random_uuid(), v_dest_pasture_id, (v_destino->>'quantidade')::INTEGER, p_farm_id, 'Lote Transferido');
    END IF;
  END LOOP;

  IF v_transferencia IS NULL THEN
    INSERT INTO public.transferencias (
      id, pasture_origem_id, farm_id, tipo, quantidade_total, destinos,
      usuario_id, usuario_nome, status, synced_at, 
      retiro_destino_id, retiro_destino_nome,
      retiro_origem_nome, pasture_origem_nome
    ) VALUES (
      p_transferencia_id, p_pasture_origem_id, p_farm_id, p_tipo, p_quantidade_total, p_destinos,
      p_usuario_id, p_usuario_nome, 'concluida', NOW(), 
      p_retiro_destino_id, p_retiro_destino_nome,
      p_retiro_origem_nome, p_pasture_origem_nome
    );
  ELSE
    UPDATE public.transferencias 
    SET status = 'concluida', 
        synced_at = NOW(), 
        destinos = p_destinos,
        retiro_destino_id = p_retiro_destino_id,
        retiro_destino_nome = p_retiro_destino_nome,
        retiro_origem_nome = p_retiro_origem_nome,
        pasture_origem_nome = p_pasture_origem_nome
    WHERE id = p_transferencia_id;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'code', 'TRANSFERENCIA_CONCLUIDA',
    'message', 'Transferencia concluida com sucesso'
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.responder_aprovacao_transferencia(p_aprovacao_id uuid, p_status text, p_motivo text, p_respondido_por uuid, p_destinos_alocados jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_aprovacao RECORD;
  v_transferencia RECORD;
  v_destino jsonb;
  v_lote RECORD;
  v_dest_pasture_id uuid;
  v_lot_destino_id uuid;
  v_count_pendentes INTEGER;
  v_count_aprovadas INTEGER;
  v_count_rejeitadas INTEGER;
  v_total INTEGER;
  v_solicitante_id UUID;
BEGIN
  -- 1. Buscar aprovacao
  SELECT * INTO v_aprovacao FROM public.transferencias_aprovacoes WHERE id = p_aprovacao_id;
  IF v_aprovacao IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'APROVACAO_NAO_ENCONTRADA', 'message', 'Aprovacao nao encontrada');
  END IF;

  IF v_aprovacao.status != 'pendente' THEN
    RETURN jsonb_build_object('success', false, 'code', 'APROVACAO_JA_RESPONDIDA', 'message', 'Esta aprovacao ja foi respondida');
  END IF;

  -- 2. Atualizar aprovacao
  UPDATE public.transferencias_aprovacoes
  SET status = p_status, resposta_motivo = p_motivo, respondido_em = NOW(), respondido_por = p_respondido_por
  WHERE id = p_aprovacao_id;

  -- 3. Buscar transferencia
  SELECT * INTO v_transferencia FROM public.transferencias WHERE id = v_aprovacao.transferencia_id;
  v_solicitante_id := v_transferencia.usuario_id;

  -- Se foi aprovado e forneceu destinos novos (alocação dinâmica)
  IF p_status = 'aprovada' AND p_destinos_alocados IS NOT NULL AND jsonb_array_length(p_destinos_alocados) > 0 THEN
      DECLARE
         v_soma_alocada integer := 0;
      BEGIN
         SELECT SUM((val->>'quantidade')::integer) INTO v_soma_alocada FROM jsonb_array_elements(p_destinos_alocados) val;
         IF v_soma_alocada != v_transferencia.quantidade_total THEN
            RETURN jsonb_build_object('success', false, 'code', 'ALOCACAO_INVALIDA', 'message', format('A soma da alocação (%s) deve ser igual ao total da transferência (%s)', v_soma_alocada, v_transferencia.quantidade_total));
         END IF;
         UPDATE public.transferencias SET destinos = p_destinos_alocados WHERE id = v_transferencia.id;
         v_transferencia.destinos := p_destinos_alocados;
      END;
  END IF;

  -- 4. Verificar status de todas as aprovações desta transferencia
  SELECT COUNT(*) INTO v_count_pendentes FROM public.transferencias_aprovacoes WHERE transferencia_id = v_transferencia.id AND status = 'pendente';
  SELECT COUNT(*) INTO v_count_rejeitadas FROM public.transferencias_aprovacoes WHERE transferencia_id = v_transferencia.id AND status = 'rejeitada';
  SELECT COUNT(*) INTO v_count_aprovadas FROM public.transferencias_aprovacoes WHERE transferencia_id = v_transferencia.id AND status = 'aprovada';
  SELECT COUNT(*) INTO v_total FROM public.transferencias_aprovacoes WHERE transferencia_id = v_transferencia.id;

  -- 5. Se houver REJEIÇÃO (basta uma), falha tudo IMEDIATAMENTE
  IF v_count_rejeitadas > 0 THEN
    -- Marcar transferência como rejeitada
    UPDATE public.transferencias 
    SET status = 'rejeitada', 
        erro_mensagem = format('Transferência rejeitada por um capataz destino. Motivo: %s', COALESCE(p_motivo, 'Não informado'))
    WHERE id = v_transferencia.id;
    
    -- Marcar as outras aprovações pendentes como 'rejeitada' ou 'cancelada'? 
    -- 'rejeitada' para saírem da lista dos outros capatazes
    UPDATE public.transferencias_aprovacoes
    SET status = 'rejeitada', 
        resposta_motivo = 'Cancelada devido a rejeição anterior',
        respondido_em = NOW()
    WHERE transferencia_id = v_transferencia.id AND status = 'pendente';

    -- Notificar solicitante
    INSERT INTO public.notificacoes (usuario_id, tipo, titulo, mensagem, metadados)
    VALUES (v_solicitante_id, 'transferencia_rejeitada', 'Transferencia rejeitada', format('Sua transferência foi rejeitada. Motivo: %s', p_motivo), 
           jsonb_build_object('transferencia_id', v_transferencia.id));

    RETURN jsonb_build_object('success', true, 'code', 'TRANSFERENCIA_REJEITADA', 'message', 'Resposta registrada. Transferência rejeitada e cancelada.');
  END IF;

  -- 6. Se todas aprovadas, executar
  IF v_count_pendentes = 0 AND v_count_aprovadas = v_total THEN
    -- (Mesma lógica de execução anterior)
    SELECT * INTO v_lote FROM public.lots WHERE pasture_id = v_transferencia.pasture_origem_id AND arquivado_em IS NULL ORDER BY created_at DESC LIMIT 1;
    UPDATE public.lots SET animal_count = animal_count - v_transferencia.quantidade_total, created_at = NOW() WHERE id = v_lote.id;

    FOR v_destino IN SELECT jsonb_array_elements(v_transferencia.destinos)
    LOOP
      v_dest_pasture_id := (v_destino->>'pasture_destino_id')::uuid;
      SELECT id INTO v_lot_destino_id FROM public.lots WHERE pasture_id = v_dest_pasture_id AND arquivado_em IS NULL ORDER BY created_at DESC LIMIT 1;
      IF v_lot_destino_id IS NOT NULL THEN
          UPDATE public.lots SET animal_count = animal_count + (v_destino->>'quantidade')::INTEGER, created_at = NOW() WHERE id = v_lot_destino_id;
      ELSE
          INSERT INTO public.lots (id, pasture_id, animal_count, farm_id, name)
          VALUES (gen_random_uuid(), v_dest_pasture_id, (v_destino->>'quantidade')::INTEGER, v_lote.farm_id, 'Lote Transferido');
      END IF;
    END LOOP;

    UPDATE public.transferencias SET status = 'concluida', synced_at = NOW() WHERE id = v_transferencia.id;
    
    INSERT INTO public.notificacoes (usuario_id, tipo, titulo, mensagem, metadados)
    SELECT DISTINCT capataz_id, 'transferencia_aprovada', 'Transferencia concluida', 'A transferência foi executada com sucesso.', jsonb_build_object('transferencia_id', v_transferencia.id)
    FROM public.transferencias_aprovacoes WHERE transferencia_id = v_transferencia.id;
    
    INSERT INTO public.notificacoes (usuario_id, tipo, titulo, mensagem, metadados)
    VALUES (v_solicitante_id, 'transferencia_aprovada', 'Transferencia concluida', 'Sua transferência foi aprovada e executada.', jsonb_build_object('transferencia_id', v_transferencia.id));

    RETURN jsonb_build_object('success', true, 'code', 'TRANSFERENCIA_CONCLUIDA', 'message', 'Transferência concluída com sucesso.');
  END IF;

  RETURN jsonb_build_object('success', true, 'code', 'APROVACAO_REGISTRADA', 'message', 'Resposta registrada. Aguardando outras aprovações.');
END;
$function$
;

CREATE OR REPLACE FUNCTION public.reverter_transferencia(p_transferencia_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_role TEXT;
  v_admin_farm UUID;
  v_t RECORD;
  v_elem JSONB;
  v_lote RECORD;
  v_lote_origem RECORD;
  v_pid UUID;
  v_qtd INTEGER;
  v_sum INTEGER;
BEGIN
  SELECT p.role, p.farm_id INTO v_role, v_admin_farm
  FROM profiles p
  WHERE p.id = auth.uid();

  IF v_role IS DISTINCT FROM 'admin' THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'NAO_AUTORIZADO',
      'message', 'Apenas administradores podem desfazer transferências'
    );
  END IF;

  SELECT t.* INTO v_t FROM transferencias t WHERE t.id = p_transferencia_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'NAO_ENCONTRADO',
      'message', 'Transferência não encontrada'
    );
  END IF;

  IF v_t.farm_id IS DISTINCT FROM v_admin_farm THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'FAZENDA',
      'message', 'Transferência de outra fazenda'
    );
  END IF;

  IF v_t.reverted_at IS NOT NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'JA_DESFEITA',
      'message', 'Esta transferência já foi desfeita'
    );
  END IF;

  IF v_t.status NOT IN ('concluida', 'aprovada') THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'STATUS',
      'message', 'Só é possível desfazer transferências já concluídas'
    );
  END IF;

  SELECT COALESCE(SUM((elem->>'quantidade')::INTEGER), 0) INTO v_sum
  FROM jsonb_array_elements(v_t.destinos) AS elem;

  IF v_sum != v_t.quantidade_total THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'DESTINOS_INCONSISTENTES',
      'message', 'Soma dos destinos não confere com a quantidade total; não é seguro desfazer automaticamente'
    );
  END IF;

  FOR v_elem IN SELECT * FROM jsonb_array_elements(v_t.destinos)
  LOOP
    v_pid := (v_elem->>'pasture_destino_id')::UUID;
    v_qtd := (v_elem->>'quantidade')::INTEGER;

    SELECT * INTO v_lote FROM lots
    WHERE pasture_id = v_pid AND arquivado_em IS NULL
    ORDER BY created_at DESC
    LIMIT 1;

    IF v_lote IS NULL THEN
      RETURN jsonb_build_object(
        'success', false,
        'code', 'LOTE_DESTINO',
        'message', 'Nenhum lote encontrado em um pasto de destino'
      );
    END IF;

    IF v_lote.animal_count < v_qtd THEN
      RETURN jsonb_build_object(
        'success', false,
        'code', 'QUANTIDADE_DESTINO',
        'message', format(
          'Não há animais suficientes no destino para desfazer (disponível %s, necessário %s)',
          v_lote.animal_count,
          v_qtd
        )
      );
    END IF;

    UPDATE lots
    SET animal_count = v_lote.animal_count - v_qtd,
        created_at = NOW()
    WHERE id = v_lote.id;
  END LOOP;

  SELECT * INTO v_lote_origem FROM lots
  WHERE pasture_id = v_t.pasture_origem_id AND arquivado_em IS NULL
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_lote_origem IS NULL THEN
    INSERT INTO lots (pasture_id, animal_count, farm_id, name)
    SELECT p.id, v_t.quantidade_total, r.farm_id, 'Lote'
    FROM pastures p
    INNER JOIN retiros r ON r.id = p.retiro_id
    WHERE p.id = v_t.pasture_origem_id;
  ELSE
    UPDATE lots
    SET animal_count = v_lote_origem.animal_count + v_t.quantidade_total,
        created_at = NOW()
    WHERE id = v_lote_origem.id;
  END IF;

  UPDATE transferencias
  SET reverted_at = NOW()
  WHERE id = p_transferencia_id;

  RETURN jsonb_build_object(
    'success', true,
    'code', 'TRANSFERENCIA_DESFEITA',
    'message', 'Transferência desfeita com sucesso',
    'transferencia_id', p_transferencia_id
  );
END;
$function$
;

-- Legada: o app não chama. Usa ON CONFLICT (pasture_id), que não tem índice único
-- correspondente — falharia se fosse executada. Removida na 0032.
CREATE OR REPLACE FUNCTION public.solicitar_transferencia(p_transferencia_id uuid, p_pasture_origem_id uuid, p_tipo character varying, p_quantidade_total integer, p_destinos jsonb, p_usuario_id uuid, p_usuario_nome text, p_farm_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_lote RECORD;
  v_destino RECORD;
  v_pasture_origem RECORD;
  v_pasture_destino RECORD;
  v_retiro_origem UUID;
  v_retiro_destino UUID;
  v_capataz RECORD;
  v_aprovacao_id UUID;
  v_precisa_aprovacao BOOLEAN := false;
  v_retiros_destino_ids UUID[] := '{}';
  v_result JSONB;
BEGIN
  -- 1. Validar pasture de origem
  SELECT * INTO v_pasture_origem FROM pastures WHERE id = p_pasture_origem_id;
  IF v_pasture_origem IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'PASTURE_ORIGEM_INVALIDO',
      'message', 'Pasture de origem nao existe'
    );
  END IF;
  v_retiro_origem := v_pasture_origem.retiro_id;

  -- 2. Obter lote atual do pasture de origem
  SELECT * INTO v_lote FROM lots
  WHERE pasture_id = p_pasture_origem_id
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_lote IS NULL OR v_lote.animal_count <= 0 THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'LOTE_NAO_ENCONTRADO',
      'message', 'Nenhum lote encontrado no pasture de origem'
    );
  END IF;

  -- 3. Validar quantidade disponivel
  IF v_lote.animal_count < p_quantidade_total THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'QUANTIDADE_INSUFICIENTE',
      'message', format('Quantidade insuficiente: disponivel %s, solicitado %s', v_lote.animal_count, p_quantidade_total),
      'details', jsonb_build_object(
        'quantidade_disponivel', v_lote.animal_count,
        'quantidade_solicitada', p_quantidade_total
      )
    );
  END IF;

  -- 4. Validar destinos e verificar se precisa de aprovacao
  FOR v_destino IN SELECT value FROM jsonb_array_elements(p_destinos) AS d
  LOOP
    SELECT * INTO v_pasture_destino FROM pastures
    WHERE id = (v_destino->>'pasture_destino_id')::UUID;

    IF v_pasture_destino IS NULL THEN
      RETURN jsonb_build_object(
        'success', false,
        'code', 'PASTURE_DESTINO_INVALIDO',
        'message', format('Pasture destino %s nao existe', v_destino->>'pasture_destino_nome')
      );
    END IF;

    IF (v_destino->>'pasture_destino_id')::UUID = p_pasture_origem_id THEN
      RETURN jsonb_build_object(
        'success', false,
        'code', 'DESTINO_IGUAL_ORIGEM',
        'message', 'Pasture de destino nao pode ser igual ao de origem'
      );
    END IF;

    -- Verificar se o destino é de outro retiro
    v_retiro_destino := v_pasture_destino.retiro_id;
    IF v_retiro_destino != v_retiro_origem THEN
      v_precisa_aprovacao := true;
      IF NOT v_retiro_destino = ANY(v_retiros_destino_ids) THEN
        v_retiros_destino_ids := array_append(v_retiros_destino_ids, v_retiro_destino);
      END IF;
    END IF;
  END LOOP;

  -- 5. Validar bloqueio
  IF EXISTS (
    SELECT 1 FROM pasture_bloqueios
    WHERE pasture_id = p_pasture_origem_id
    AND usuario_id != p_usuario_id
    AND expira_em > NOW()
  ) THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'PASTURE_BLOQUEADO',
      'message', 'Pasture de origem esta bloqueado por outro usuario'
    );
  END IF;

  -- 6a. Se NÃO precisa de aprovação (mesmo retiro), executar imediatamente
  IF NOT v_precisa_aprovacao THEN
    -- Atualizar lote de origem
    UPDATE lots
    SET animal_count = v_lote.animal_count - p_quantidade_total,
        created_at = NOW()
    WHERE id = v_lote.id;

    -- Criar/atualizar lotes nos destinos
    FOR v_destino IN SELECT value FROM jsonb_array_elements(p_destinos) AS d
    LOOP
      INSERT INTO lots (id, pasture_id, animal_count, farm_id, name)
      VALUES (
        gen_random_uuid(),
        (v_destino->>'pasture_destino_id')::UUID,
        (v_destino->>'quantidade')::INTEGER,
        v_lote.farm_id,
        'Lote Transferido'
      )
      ON CONFLICT (pasture_id)
      DO UPDATE SET
        animal_count = lots.animal_count + (v_destino->>'quantidade')::INTEGER,
        created_at = NOW();
    END LOOP;

    -- Registrar transferencia como concluida
    INSERT INTO transferencias (
      id, pasture_origem_id, farm_id, tipo, quantidade_total, destinos,
      usuario_id, usuario_nome, status, synced_at
    ) VALUES (
      p_transferencia_id, p_pasture_origem_id, p_farm_id, p_tipo, p_quantidade_total, p_destinos,
      p_usuario_id, p_usuario_nome, 'concluida', NOW()
    );

    -- Remover bloqueio se existir
    DELETE FROM pasture_bloqueios
    WHERE pasture_id = p_pasture_origem_id AND usuario_id = p_usuario_id;

    RETURN jsonb_build_object(
      'success', true,
      'code', 'TRANSFERENCIA_CONCLUIDA',
      'message', 'Transferencia concluida com sucesso',
      'transferencia_id', p_transferencia_id,
      'precisou_aprovacao', false
    );
  END IF;

  -- 6b. Se precisa de aprovação (cross-retiro), criar com status aguardando_aprovacao
  INSERT INTO transferencias (
    id, pasture_origem_id, farm_id, tipo, quantidade_total, destinos,
    usuario_id, usuario_nome, status, synced_at, created_at
  ) VALUES (
    p_transferencia_id, p_pasture_origem_id, p_farm_id, p_tipo, p_quantidade_total, p_destinos,
    p_usuario_id, p_usuario_nome, 'aguardando_aprovacao', NOW(), NOW()
  );

  -- Criar aprovações para cada capataz dos retiros destino
  FOR v_retiro_destino IN SELECT unnest(v_retiros_destino_ids)
  LOOP
    -- Buscar capatazes do retiro destino
    FOR v_capataz IN
      SELECT rc.profile_id, p.full_name
      FROM retiro_capatazes rc
      JOIN profiles p ON p.id = rc.profile_id
      WHERE rc.retiro_id = v_retiro_destino
    LOOP
      INSERT INTO transferencias_aprovacoes (
        transferencia_id, retiro_destino_id, capataz_id
      ) VALUES (
        p_transferencia_id, v_retiro_destino, v_capataz.profile_id
      );

      -- Criar notificação para o capataz
      INSERT INTO notificacoes (usuario_id, tipo, titulo, mensagem, metadados)
      VALUES (
        v_capataz.profile_id,
        'transferencia_pendente',
        'Transferencia pendente de aprovacao',
        format('%s solicitou transferencia de animais para pasto do seu retiro', p_usuario_nome),
        jsonb_build_object(
          'transferencia_id', p_transferencia_id,
          'retiro_destino_id', v_retiro_destino,
          'solicitante_id', p_usuario_id,
          'solicitante_nome', p_usuario_nome
        )
      );
    END LOOP;

    -- Se o retiro destino não tem capataz, notificar admins
    IF NOT EXISTS (SELECT 1 FROM retiro_capatazes WHERE retiro_id = v_retiro_destino) THEN
      FOR v_capataz IN
        SELECT id, full_name
        FROM profiles
        WHERE role IN ('admin', 'foreman')
          AND farm_id = p_farm_id
      LOOP
        INSERT INTO transferencias_aprovacoes (
          transferencia_id, retiro_destino_id, capataz_id
        ) VALUES (
          p_transferencia_id, v_retiro_destino, v_capataz.id
        );

        INSERT INTO notificacoes (usuario_id, tipo, titulo, mensagem, metadados)
        VALUES (
          v_capataz.id,
          'transferencia_pendente',
          'Transferencia pendente (sem capataz)',
          format('%s solicitou transferencia para retiro sem capataz designado. Voce precisa aprovar.', p_usuario_nome),
          jsonb_build_object(
            'transferencia_id', p_transferencia_id,
            'retiro_destino_id', v_retiro_destino,
            'solicitante_id', p_usuario_id,
            'solicitante_nome', p_usuario_nome,
            'fallback', true
          )
        );
      END LOOP;
    END IF;
  END LOOP;

  -- Notificar o solicitante que a transferência está pendente
  INSERT INTO notificacoes (usuario_id, tipo, titulo, mensagem, metadados)
  VALUES (
    p_usuario_id,
    'transferencia_pendente',
    'Transferencia aguardando aprovacao',
    'Sua transferencia entre retiros foi enviada para aprovacao dos capatazes responsaveis',
    jsonb_build_object(
      'transferencia_id', p_transferencia_id
    )
  );

  -- Remover bloqueio
  DELETE FROM pasture_bloqueios
  WHERE pasture_id = p_pasture_origem_id AND usuario_id = p_usuario_id;

  RETURN jsonb_build_object(
    'success', true,
    'code', 'TRANSFERENCIA_SOLICITADA',
    'message', 'Transferencia solicitada, aguardando aprovacao dos capatazes',
    'transferencia_id', p_transferencia_id,
    'precisou_aprovacao', true
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.listar_pastures_disponiveis(p_farm_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(id uuid, nome text, capacidade integer, localizacao jsonb, lote_id uuid, lote_quantidade integer, lote_tipo_animal text, bloqueado_por uuid, bloqueado_nome character varying, bloqueio_expira timestamp with time zone, retiro_id uuid, retiro_nome text, farm_id uuid)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT
    p.id,
    p.name,
    p.capacity,
    p.geometry,
    l.id AS lote_id,
    l.animal_count AS lote_quantidade,
    l.name AS lote_tipo_animal,
    pb.usuario_id AS bloqueado_por,
    pb.usuario_nome AS bloqueado_nome,
    pb.expira_em AS bloqueio_expira,
    p.retiro_id,
    r.name AS retiro_nome,
    r.farm_id AS farm_id
  FROM pastures p
  LEFT JOIN retiros r ON r.id = p.retiro_id
  LEFT JOIN lots l ON p.id = l.pasture_id AND l.animal_count > 0 AND l.arquivado_em IS NULL
  LEFT JOIN pasture_bloqueios pb ON p.id = pb.pasture_id AND pb.expira_em > NOW()
  WHERE (p_farm_id IS NULL OR r.farm_id = p_farm_id)
    AND (
      -- Admin/controller/demais roles (e usuários sem sessão) veem todos os pastos da fazenda
      COALESCE(get_user_role(auth.uid()), '') <> 'foreman'
      -- Capataz vê apenas pastos dos retiros aos quais pertence
      OR EXISTS (
        SELECT 1
        FROM retiro_capatazes rc
        WHERE rc.profile_id = auth.uid() AND rc.retiro_id = p.retiro_id
      )
    )
  ORDER BY p.name ASC;
$function$
;

-- ─── Lotes ──────────────────────────────────────────────────────────────────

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
$function$
;

-- ─── Usuários e equipe ──────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  INSERT INTO public.profiles (id, full_name, role)
  VALUES (new.id, new.raw_user_meta_data->>'full_name', 'admin');
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.atualizar_cargo_membro(p_user_id uuid, p_novo_cargo text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_admin_farm_id uuid;
    v_target_farm_id uuid;
    v_admin_role text;
BEGIN
    -- 1. Identificar a fazenda e o papel do admin logado
    SELECT farm_id, role INTO v_admin_farm_id, v_admin_role
    FROM public.profiles
    WHERE id = auth.uid();

    -- 2. Verificar se quem chama é admin
    IF v_admin_role != 'admin' OR v_admin_farm_id IS NULL THEN
        RETURN json_build_object('success', false, 'message', 'Apenas administradores podem alterar cargos.');
    END IF;

    -- 3. Identificar a fazenda do usuário alvo
    SELECT farm_id INTO v_target_farm_id
    FROM public.profiles
    WHERE id = p_user_id;

    -- 4. Verificar mesma fazenda
    IF v_target_farm_id IS NULL OR v_target_farm_id != v_admin_farm_id THEN
        RETURN json_build_object('success', false, 'message', 'Usuário não pertence à sua fazenda.');
    END IF;

    -- 5. Executar a atualização
    UPDATE public.profiles
    SET role = p_novo_cargo
    WHERE id = p_user_id;

    RETURN json_build_object('success', true, 'message', 'Cargo atualizado com sucesso.');
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('success', false, 'message', SQLERRM);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.remover_membro_equipe(p_user_id uuid)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_admin_farm_id uuid;
    v_target_farm_id uuid;
    v_admin_role text;
BEGIN
    -- 1. Identificar a fazenda e o papel do usuário que está chamando (admin logado)
    SELECT farm_id, role INTO v_admin_farm_id, v_admin_role
    FROM public.profiles
    WHERE id = auth.uid();

    -- 2. Verificar se quem chama é admin
    IF v_admin_role != 'admin' OR v_admin_farm_id IS NULL THEN
        RETURN json_build_object('success', false, 'message', 'Apenas administradores podem remover membros.');
    END IF;

    -- 3. Identificar a fazenda do usuário alvo
    SELECT farm_id INTO v_target_farm_id
    FROM public.profiles
    WHERE id = p_user_id;

    -- 4. Verificar se o usuário alvo pertence à mesma fazenda
    IF v_target_farm_id IS NULL OR v_target_farm_id != v_admin_farm_id THEN
        RETURN json_build_object('success', false, 'message', 'Usuário não encontrado ou não pertence à sua fazenda.');
    END IF;

    -- 5. Impedir que o admin se remova (segurança extra)
    IF p_user_id = auth.uid() THEN
        RETURN json_build_object('success', false, 'message', 'Você não pode se remover da própria fazenda.');
    END IF;

    -- 6. Executar a remoção (desvincular da fazenda)
    UPDATE public.profiles
    SET farm_id = NULL
    WHERE id = p_user_id;

    RETURN json_build_object('success', true, 'message', 'Membro removido com sucesso.');
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('success', false, 'message', SQLERRM);
END;
$function$
;

-- ─── Suplementos ────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.criar_batida(p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_batch_id uuid;
  v_ingrediente jsonb;
  v_stock_atual numeric;
  v_quantidade_usada numeric;
  v_ing_id uuid;
  v_idempotency_key text;
  v_existing record;
BEGIN
  -- Extrai idempotency_key
  v_idempotency_key := p_dados->>'idempotency_key';

  -- Verifica se já processamos esta batida (idempotência)
  IF v_idempotency_key IS NOT NULL THEN
    SELECT id, batch_name INTO v_existing
    FROM supplement_batches
    WHERE idempotency_key = v_idempotency_key
    LIMIT 1;

    IF FOUND THEN
      RETURN jsonb_build_object(
        'success', true,
        'batch_id', v_existing.id,
        'message', 'Batida já processada anteriormente (idempotent)',
        'idempotent', true
      );
    END IF;
  END IF;

  -- Validações de dados obrigatórios
  IF p_dados->>'farm_id' IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'FARM_ID_OBRIGATORIO', 'message', 'farm_id é obrigatório');
  END IF;

  IF p_dados->>'supplement_id' IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'SUPLEMENTO_OBRIGATORIO', 'message', 'supplement_id é obrigatório');
  END IF;

  IF p_dados->'ingredients' IS NULL OR jsonb_array_length(p_dados->'ingredients') = 0 THEN
    RETURN jsonb_build_object('success', false, 'code', 'INGREDIENTES_OBRIGATORIOS', 'message', 'Ao menos 1 ingrediente é obrigatório');
  END IF;

  IF p_dados->>'created_by' IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'USUARIO_OBRIGATORIO', 'message', 'created_by é obrigatório');
  END IF;

  -- Valida estoque de cada ingrediente ANTES de inserir
  FOR v_ingrediente IN SELECT * FROM jsonb_array_elements(p_dados->'ingredients')
  LOOP
    v_ing_id := (v_ingrediente->>'ingredient_id')::uuid;
    v_quantidade_usada := (v_ingrediente->>'quantity_used')::numeric;

    SELECT current_stock INTO v_stock_atual
    FROM supplement_ingredients
    WHERE id = v_ing_id;

    IF NOT FOUND THEN
      RETURN jsonb_build_object(
        'success', false,
        'code', 'INGREDIENTE_NAO_ENCONTRADO',
        'message', format('Ingrediente %s não encontrado', v_ing_id)
      );
    END IF;

    IF v_stock_atual < v_quantidade_usada THEN
      RETURN jsonb_build_object(
        'success', false,
        'code', 'ESTOQUE_INSUFICIENTE',
        'message', format(
          'Estoque insuficiente para %s: disponível %s, necessário %s',
          v_ing_id, v_stock_atual, v_quantidade_usada
        )
      );
    END IF;
  END LOOP;

  -- INSERT da batida
  INSERT INTO supplement_batches (
    farm_id, supplement_id, batch_name, batch_date,
    total_cost, bags_produced, bag_weight_kg,
    notes, created_by, idempotency_key
  ) VALUES (
    (p_dados->>'farm_id')::uuid,
    (p_dados->>'supplement_id')::uuid,
    COALESCE(p_dados->>'batch_name', 'Batida ' || to_char(now(), 'DD/MM/YYYY')),
    COALESCE((p_dados->>'batch_date')::date, CURRENT_DATE),
    COALESCE((p_dados->>'total_cost')::numeric, 0),
    COALESCE((p_dados->>'bags_produced')::integer, 0),
    COALESCE((p_dados->>'bag_weight_kg')::integer, 30),
    p_dados->>'notes',
    (p_dados->>'created_by')::uuid,
    v_idempotency_key
  )
  RETURNING id INTO v_batch_id;

  -- INSERT dos ingredientes + UPDATE do estoque (num único loop)
  FOR v_ingrediente IN SELECT * FROM jsonb_array_elements(p_dados->'ingredients')
  LOOP
    INSERT INTO supplement_batch_ingredients (batch_id, ingredient_id, quantity_used, unit_cost_at_time)
    VALUES (
      v_batch_id,
      (v_ingrediente->>'ingredient_id')::uuid,
      (v_ingrediente->>'quantity_used')::numeric,
      COALESCE((v_ingrediente->>'unit_cost_at_time')::numeric, 0)
    );

    UPDATE supplement_ingredients
    SET current_stock = current_stock - (v_ingrediente->>'quantity_used')::numeric,
        updated_at = now()
    WHERE id = (v_ingrediente->>'ingredient_id')::uuid;
  END LOOP;

  RETURN jsonb_build_object(
    'success', true,
    'batch_id', v_batch_id,
    'message', 'Batida criada com sucesso'
  );
EXCEPTION
  WHEN OTHERS THEN
    -- Rollback automático pelo PostgreSQL
    RETURN jsonb_build_object(
      'success', false,
      'code', SQLSTATE,
      'message', format('Erro inesperado: %s', SQLERRM)
    );
END;
$function$
;

-- ─── Policies que 0035 e 0038 alteram ou removem (criadas só se faltarem) ───
DO $baseline$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'notificacoes' AND policyname = 'System insert notificacoes') THEN
    CREATE POLICY "System insert notificacoes" ON public.notificacoes AS PERMISSIVE FOR INSERT TO authenticated
      WITH CHECK (true);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'retiro_capatazes' AND policyname = 'Admins manage same-farm vinculations') THEN
    CREATE POLICY "Admins manage same-farm vinculations" ON public.retiro_capatazes AS PERMISSIVE FOR ALL TO authenticated
      USING ((get_user_role(auth.uid()) = 'admin'::text))
      WITH CHECK ((get_user_role(auth.uid()) = 'admin'::text));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'profiles' AND policyname = 'Admins update same-farm profiles') THEN
    CREATE POLICY "Admins update same-farm profiles" ON public.profiles AS PERMISSIVE FOR UPDATE TO authenticated
      USING (((get_user_role(auth.uid()) = 'admin'::text) AND (farm_id = get_user_farm_id(auth.uid())) AND (farm_id IS NOT NULL)))
      WITH CHECK (((get_user_role(auth.uid()) = 'admin'::text) AND (farm_id = get_user_farm_id(auth.uid()))));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'profiles' AND policyname = 'Users insert own profile') THEN
    CREATE POLICY "Users insert own profile" ON public.profiles AS PERMISSIVE FOR INSERT TO authenticated
      WITH CHECK ((id = auth.uid()));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'profiles' AND policyname = 'Users update own profile') THEN
    CREATE POLICY "Users update own profile" ON public.profiles AS PERMISSIVE FOR UPDATE TO authenticated
      USING ((id = auth.uid()))
      WITH CHECK ((id = auth.uid()));
  END IF;

  -- Leitura anônima (USING true) — removidas pela 0038 (opcional)
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'distributions' AND policyname = 'distributions_anon_select') THEN
    CREATE POLICY distributions_anon_select ON public.distributions AS PERMISSIVE FOR SELECT TO anon USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'lots' AND policyname = 'lots_anon_select') THEN
    CREATE POLICY lots_anon_select ON public.lots AS PERMISSIVE FOR SELECT TO anon USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mortes' AND policyname = 'allow_anon_read_mortes') THEN
    CREATE POLICY allow_anon_read_mortes ON public.mortes AS PERMISSIVE FOR SELECT TO anon USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'pastures' AND policyname = 'pastures_anon_select') THEN
    CREATE POLICY pastures_anon_select ON public.pastures AS PERMISSIVE FOR SELECT TO anon USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'retiros' AND policyname = 'retiros_anon_select') THEN
    CREATE POLICY retiros_anon_select ON public.retiros AS PERMISSIVE FOR SELECT TO anon USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'supplements' AND policyname = 'supplements_anon_select') THEN
    CREATE POLICY supplements_anon_select ON public.supplements AS PERMISSIVE FOR SELECT TO anon USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'transferencias' AND policyname = 'transferencias_anon_select') THEN
    CREATE POLICY transferencias_anon_select ON public.transferencias AS PERMISSIVE FOR SELECT TO anon USING (true);
  END IF;
END
$baseline$;
