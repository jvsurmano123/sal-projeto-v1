ALTER TABLE central.pasto ADD COLUMN area_calculada_ha numeric(12, 4);

ALTER TABLE central.pasto ADD COLUMN vale_a_calculada boolean NOT NULL DEFAULT false;

ALTER TABLE central.pasto ADD CONSTRAINT pasto_area_calculada_ha_ck CHECK (area_calculada_ha > 0);

ALTER TABLE central.pasto ADD CONSTRAINT pasto_vale_a_calculada_ck CHECK (
  NOT vale_a_calculada OR area_calculada_ha IS NOT NULL
);

CREATE FUNCTION central.guardar_pasto_com_area(
  p_pasto_id uuid,
  p_fazenda_id uuid,
  p_retiro_id uuid,
  p_nome text,
  p_area_ha numeric,
  p_area_calculada_ha numeric,
  p_vale_a_calculada boolean,
  p_novo boolean,
  p_autor_id uuid
)
RETURNS timestamptz
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_registrado_em timestamptz;
BEGIN
  v_registrado_em := central.guardar_pasto(p_pasto_id, p_fazenda_id, p_retiro_id, p_nome, p_area_ha, p_novo, p_autor_id);
  UPDATE central.pasto
  SET area_calculada_ha = coalesce(nullif(p_area_calculada_ha, 0), area_calculada_ha),
      vale_a_calculada = p_vale_a_calculada
  WHERE id = p_pasto_id AND fazenda_id = p_fazenda_id AND ativo;
  RETURN v_registrado_em;
END
$$;
REVOKE ALL ON FUNCTION central.guardar_pasto_com_area(uuid, uuid, uuid, text, numeric, numeric, boolean, boolean, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.guardar_pasto_com_area(uuid, uuid, uuid, text, numeric, numeric, boolean, boolean, uuid)
  TO service_role;
