CREATE FUNCTION central.documento_recusar_versao_nao_publicada() RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.versao_publicada_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM central.documento_versao v
    WHERE v.id = NEW.versao_publicada_id AND v.documento_id = NEW.id AND v.estado <> 'publicada'
  ) THEN
    RAISE EXCEPTION 'central.documento: a versão publicada do documento tem de ser uma versão já publicada (D-724)'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END
$$;

REVOKE ALL ON FUNCTION central.documento_recusar_versao_nao_publicada() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER documento_recusa_versao_nao_publicada BEFORE INSERT OR UPDATE OF versao_publicada_id ON central.documento
  FOR EACH ROW EXECUTE FUNCTION central.documento_recusar_versao_nao_publicada();
