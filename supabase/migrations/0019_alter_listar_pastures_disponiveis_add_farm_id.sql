-- Modifica listar_pastures_disponiveis para aceitar p_farm_id e filtrar opcionalmente.
-- Também retorna a coluna farm_id associada ao retiro do pasto.

DROP FUNCTION IF EXISTS public.listar_pastures_disponiveis();

CREATE OR REPLACE FUNCTION public.listar_pastures_disponiveis(p_farm_id UUID DEFAULT NULL)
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
  bloqueio_expira TIMESTAMPTZ,
  retiro_id UUID,
  retiro_nome TEXT,
  farm_id UUID
)
LANGUAGE sql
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
    l.name AS lote_tipo_animal,
    pb.usuario_id AS bloqueado_por,
    pb.usuario_nome AS bloqueado_nome,
    pb.expira_em AS bloqueio_expira,
    p.retiro_id,
    r.name AS retiro_nome,
    r.farm_id AS farm_id
  FROM pastures p
  LEFT JOIN retiros r ON r.id = p.retiro_id
  LEFT JOIN lots l ON p.id = l.pasture_id AND l.animal_count > 0
  LEFT JOIN pasture_bloqueios pb ON p.id = pb.pasture_id AND pb.expira_em > NOW()
  WHERE (p_farm_id IS NULL OR r.farm_id = p_farm_id)
  ORDER BY p.name ASC;
$$;

GRANT EXECUTE ON FUNCTION listar_pastures_disponiveis(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION listar_pastures_disponiveis(UUID) TO anon;
GRANT EXECUTE ON FUNCTION listar_pastures_disponiveis(UUID) TO service_role;
