CREATE FUNCTION central.lancar_km_da_visita() RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.situacao <> 'concluida' OR NEW.km_inicial IS NULL OR NEW.km_final IS NULL
    OR round(NEW.km_final - NEW.km_inicial, 1) <= 0 THEN
    RETURN NEW;
  END IF;
  IF EXISTS (
    SELECT 1 FROM central.despesa_do_consultor d
    WHERE d.visita_id = NEW.id AND d.categoria = 'km'
  ) THEN
    RETURN NEW;
  END IF;
  INSERT INTO central.despesa_do_consultor (id, consultor_id, versao, dia, categoria, km, valor, detalhe, visita_id,
    situacao)
  VALUES (gen_random_uuid(), NEW.consultor_id, 1, NEW.dia, 'km', round(NEW.km_final - NEW.km_inicial, 1), NULL,
    'Km da visita', NEW.id, 'lancada');
  RETURN NEW;
END
$$;

REVOKE ALL ON FUNCTION central.lancar_km_da_visita() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER visita_lanca_km AFTER INSERT OR UPDATE OF situacao, km_inicial, km_final ON central.visita
  FOR EACH ROW EXECUTE FUNCTION central.lancar_km_da_visita();
