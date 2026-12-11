CREATE UNIQUE INDEX despesa_do_consultor_km_da_visita_uq ON central.despesa_do_consultor (visita_id)
  WHERE categoria = 'km' AND visita_id IS NOT NULL AND situacao <> 'anulada';

CREATE FUNCTION central.lancar_km_da_visita() RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_km numeric(9, 1);
  v_valor_por_km numeric(12, 4);
BEGIN
  IF NEW.situacao <> 'concluida' OR NEW.km_inicial IS NULL OR NEW.km_final IS NULL THEN
    RETURN NEW;
  END IF;
  v_km := round(NEW.km_final - NEW.km_inicial, 1);
  IF v_km <= 0 THEN
    RETURN NEW;
  END IF;
  IF EXISTS (
    SELECT 1 FROM central.despesa_envio_do_mes e
    WHERE e.consultor_id = NEW.consultor_id AND e.mes = date_trunc('month', NEW.dia)::date
  ) THEN
    RETURN NEW;
  END IF;
  SELECT k.valor INTO v_valor_por_km FROM central.km_padrao_vigente k LIMIT 1;
  IF v_valor_por_km IS NULL OR v_valor_por_km <= 0 THEN
    RETURN NEW;
  END IF;
  INSERT INTO central.despesa_do_consultor (id, consultor_id, versao, dia, categoria, km, valor, valor_por_km, detalhe,
    visita_id, situacao)
  VALUES (gen_random_uuid(), NEW.consultor_id, 1, NEW.dia, 'km', v_km, round(v_km * v_valor_por_km, 2), v_valor_por_km,
    'Km da visita', NEW.id, 'lancada')
  ON CONFLICT (visita_id) WHERE categoria = 'km' AND visita_id IS NOT NULL AND situacao <> 'anulada' DO NOTHING;
  RETURN NEW;
END
$$;

REVOKE ALL ON FUNCTION central.lancar_km_da_visita() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER visita_lanca_km AFTER INSERT OR UPDATE OF situacao, km_inicial, km_final ON central.visita
  FOR EACH ROW EXECUTE FUNCTION central.lancar_km_da_visita();
