-- Inclui retiro_id e retiro_nome em listar_pastures_disponiveis (necessário para filtrar pastos por retiro na aceitação de transferência)
-- DROP necessário: Postgres não permite CREATE OR REPLACE alterando o tipo de retorno (OUT parameters).

DROP FUNCTION IF EXISTS listar_pastures_disponiveis();

CREATE FUNCTION listar_pastures_disponiveis()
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
  retiro_nome TEXT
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
    r.name AS retiro_nome
  FROM pastures p
  LEFT JOIN retiros r ON r.id = p.retiro_id
  LEFT JOIN lots l ON p.id = l.pasture_id AND l.animal_count > 0
  LEFT JOIN pasture_bloqueios pb ON p.id = pb.pasture_id AND pb.expira_em > NOW()
  ORDER BY p.name ASC;
$$;

GRANT EXECUTE ON FUNCTION listar_pastures_disponiveis() TO authenticated;
GRANT EXECUTE ON FUNCTION listar_pastures_disponiveis() TO anon;
GRANT EXECUTE ON FUNCTION listar_pastures_disponiveis() TO service_role;
