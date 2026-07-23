-- Fix: usar TEXT no lugar de VARCHAR para o campo lot_name
DROP FUNCTION IF EXISTS listar_mortes(UUID);

CREATE OR REPLACE FUNCTION listar_mortes(
  p_farm_id UUID
)
RETURNS TABLE(
  id UUID,
  farm_id UUID,
  lot_id UUID,
  quantity INTEGER,
  death_date DATE,
  cause VARCHAR,
  cause_details VARCHAR,
  notes TEXT,
  registered_by UUID,
  registered_by_name VARCHAR,
  created_at TIMESTAMPTZ,
  synced_at TIMESTAMPTZ,
  lot_name TEXT,
  lot_pasture_id UUID
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT
    m.id,
    m.farm_id,
    m.lot_id,
    m.quantity,
    m.death_date,
    m.cause,
    m.cause_details,
    m.notes,
    m.registered_by,
    m.registered_by_name,
    m.created_at,
    m.synced_at,
    l.name::TEXT AS lot_name,
    l.pasture_id AS lot_pasture_id
  FROM mortes m
  LEFT JOIN lots l ON l.id = m.lot_id
  WHERE m.farm_id = p_farm_id
  ORDER BY m.created_at DESC;
END;
$$;
