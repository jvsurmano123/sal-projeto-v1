-- RPC: remover_bloqueio_pasture
-- Remove bloqueio de pasture (transferencia concluida ou cancelada)

CREATE OR REPLACE FUNCTION remover_bloqueio_pasture(
  p_pasture_id UUID,
  p_usuario_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  DELETE FROM pasture_bloqueios
  WHERE pasture_id = p_pasture_id AND usuario_id = p_usuario_id;

  RETURN jsonb_build_object(
    'success', true,
    'code', 'BLOQUEIO_REMOVIDO',
    'message', 'Bloqueio removido com sucesso'
  );
END;
$$;
