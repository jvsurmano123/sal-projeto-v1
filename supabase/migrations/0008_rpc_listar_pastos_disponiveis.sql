-- RPC: listar_pastures_disponiveis
-- Lista pastures ativos com seus lotes atuais para transferencia

CREATE OR REPLACE FUNCTION listar_pastures_disponiveis()
RETURNS TABLE (
  id UUID,
  nome TEXT,
  capacidade INTEGER,
  localizacao JSONB,
  lote_id UUID,
  lote_quantidade INTEGER,
  lote_tipo_animal TEXT,
  bloqueado_por UUID,
  bloqueado_nome VARCHAR,
  bloqueio_expira TIMESTAMPTZ
)
LANGUAGE sql
SECURITY DEFINER
AS $$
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
    pb.expira_em AS bloqueio_expira
  FROM pastures p
  LEFT JOIN lots l ON p.id = l.pasture_id AND l.animal_count > 0
  LEFT JOIN pasture_bloqueios pb ON p.id = pb.pasture_id AND pb.expira_em > NOW()
  ORDER BY p.name ASC;
$$;
