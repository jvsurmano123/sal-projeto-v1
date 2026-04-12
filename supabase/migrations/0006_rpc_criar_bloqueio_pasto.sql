-- RPC: criar_bloqueio_pasture
-- Bloqueia temporariamente um pasture durante transferencia online

CREATE OR REPLACE FUNCTION criar_bloqueio_pasture(
  p_pasture_id UUID,
  p_usuario_id UUID,
  p_usuario_nome VARCHAR
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_bloqueio RECORD;
BEGIN
  -- Verificar se pasture existe
  IF NOT EXISTS (SELECT 1 FROM pastures WHERE id = p_pasture_id) THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'PASTURE_INVALIDO',
      'message', 'Pasture nao existe'
    );
  END IF;

  -- Verificar se ja existe bloqueio de outro usuario
  SELECT * INTO v_bloqueio FROM pasture_bloqueios
  WHERE pasture_id = p_pasture_id AND expira_em > NOW();

  IF v_bloqueio IS NOT NULL AND v_bloqueio.usuario_id != p_usuario_id THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'PASTURE_BLOQUEADO',
      'message', format('Pasture bloqueado por %s ate %s', v_bloqueio.usuario_nome, to_char(v_bloqueio.expira_em, 'HH24:MI'))
    );
  END IF;

  -- Criar ou atualizar bloqueio (5 minutos)
  INSERT INTO pasture_bloqueios (pasture_id, usuario_id, usuario_nome, expira_em)
  VALUES (p_pasture_id, p_usuario_id, p_usuario_nome, NOW() + INTERVAL '5 minutes')
  ON CONFLICT (pasture_id)
  DO UPDATE SET
    usuario_id = EXCLUDED.usuario_id,
    usuario_nome = EXCLUDED.usuario_nome,
    bloqueado_em = NOW(),
    expira_em = EXCLUDED.expira_em;

  RETURN jsonb_build_object(
    'success', true,
    'code', 'BLOQUEIO_CRIADO',
    'message', 'Bloqueio criado com sucesso',
    'expira_em', to_char(NOW() + INTERVAL '5 minutes', 'HH24:MI')
  );
END;
$$;
