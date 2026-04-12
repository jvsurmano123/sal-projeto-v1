-- RPC: executar_transferencia
-- Executa uma transferencia em transacao atomica no servidor

CREATE OR REPLACE FUNCTION executar_transferencia(
  p_transferencia_id UUID,
  p_pasture_origem_id UUID,
  p_tipo VARCHAR,
  p_quantidade_total INTEGER,
  p_destinos JSONB,
  p_usuario_id UUID,
  p_usuario_nome VARCHAR
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_lote RECORD;
  v_destino RECORD;
  v_pasture_destino RECORD;
  v_result JSONB;
BEGIN
  -- 1. Validar pasture de origem
  IF NOT EXISTS (SELECT 1 FROM pastures WHERE id = p_pasture_origem_id) THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'PASTURE_ORIGEM_INVALIDO',
      'message', 'Pasture de origem nao existe'
    );
  END IF;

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

  -- 4. Validar destinos
  FOR v_destino IN SELECT * FROM jsonb_array_elements(p_destinos) AS d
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

  -- 6. Executar transferencia em transacao
  -- Atualizar lote de origem
  UPDATE lots
  SET animal_count = v_lote.animal_count - p_quantidade_total,
      created_at = NOW()
  WHERE id = v_lote.id;

  -- Criar/atualizar lotes nos destinos
  FOR v_destino IN SELECT * FROM jsonb_array_elements(p_destinos) AS d
  LOOP
    INSERT INTO lots (pasture_id, animal_count, farm_id, name)
    VALUES (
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

  -- 7. Registrar transferencia
  INSERT INTO transferencias (
    id, pasture_origem_id, tipo, quantidade_total, destinos,
    usuario_id, usuario_nome, status, synced_at
  ) VALUES (
    p_transferencia_id, p_pasture_origem_id, p_tipo, p_quantidade_total, p_destinos,
    p_usuario_id, p_usuario_nome, 'concluida', NOW()
  );

  -- 8. Remover bloqueio se existir
  DELETE FROM pasture_bloqueios
  WHERE pasture_id = p_pasture_origem_id AND usuario_id = p_usuario_id;

  RETURN jsonb_build_object(
    'success', true,
    'code', 'TRANSFERENCIA_CONCLUIDA',
    'message', 'Transferencia concluida com sucesso',
    'transferencia_id', p_transferencia_id
  );
END;
$$;
