ALTER TABLE central.pasto ADD COLUMN geometria jsonb;
ALTER TABLE central.pasto ADD CONSTRAINT pasto_geometria_ck CHECK (
  geometria IS NULL OR (
    jsonb_typeof(geometria) = 'object'
    AND geometria ->> 'type' IN ('Polygon', 'MultiPolygon')
    AND jsonb_typeof(geometria -> 'coordinates') = 'array'
  )
);

CREATE FUNCTION central.guardar_geometria_do_pasto(
  p_fazenda_id uuid,
  p_pasto_id uuid,
  p_geometria jsonb,
  p_autor_id uuid
)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM central.vinculo_fazenda vf
    WHERE vf.fazenda_id = p_fazenda_id AND vf.usuario_id = p_autor_id
      AND vf.papel_vinculo IN ('consultor_responsavel', 'consultor_secundario')
  ) THEN
    RAISE EXCEPTION 'central.pasto: sem permissão para gravar geometria' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_geometria IS NULL OR p_geometria ->> 'type' NOT IN ('Polygon', 'MultiPolygon') THEN
    RAISE EXCEPTION 'central.pasto: geometria precisa ser Polygon ou MultiPolygon' USING ERRCODE = 'check_violation';
  END IF;
  PERFORM set_config('central.autor_id', p_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  UPDATE central.pasto SET geometria = p_geometria
  WHERE id = p_pasto_id AND fazenda_id = p_fazenda_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'central.pasto: pasto não encontrado' USING ERRCODE = 'no_data_found';
  END IF;
END
$$;
REVOKE ALL ON FUNCTION central.guardar_geometria_do_pasto(uuid, uuid, jsonb, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.guardar_geometria_do_pasto(uuid, uuid, jsonb, uuid) TO service_role;
