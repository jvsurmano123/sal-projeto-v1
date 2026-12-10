CREATE FUNCTION central.preenche_prazo_do_pedido_lgpd() RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.prazo_em IS NULL OR NEW.prazo_em = '-infinity'::timestamptz THEN
    NEW.prazo_em := NEW.pedido_em + interval '15 days';
  END IF;
  RETURN NEW;
END
$$;
REVOKE ALL ON FUNCTION central.preenche_prazo_do_pedido_lgpd() FROM PUBLIC, anon, authenticated;

ALTER TABLE central.pedido_lgpd ALTER COLUMN prazo_em SET DEFAULT '-infinity'::timestamptz;

CREATE TRIGGER pedido_lgpd_preenche_prazo BEFORE INSERT ON central.pedido_lgpd
  FOR EACH ROW EXECUTE FUNCTION central.preenche_prazo_do_pedido_lgpd();

ALTER TABLE central.pedido_lgpd
  ADD CONSTRAINT pedido_lgpd_prazo_de_15_dias_ck CHECK (prazo_em = pedido_em + interval '15 days') NOT VALID;
