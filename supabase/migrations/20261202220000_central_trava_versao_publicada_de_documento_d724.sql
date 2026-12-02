CREATE FUNCTION central.documento_versao_recusar_mudanca_publicada() RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF OLD.estado = 'publicada' THEN
    RAISE EXCEPTION 'central.documento_versao: versão publicada não muda; edite um rascunho baseado nela (D-724)'
      USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END
$$;

REVOKE ALL ON FUNCTION central.documento_versao_recusar_mudanca_publicada() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER documento_versao_recusa_mudanca_publicada BEFORE UPDATE ON central.documento_versao
  FOR EACH ROW EXECUTE FUNCTION central.documento_versao_recusar_mudanca_publicada();

CREATE FUNCTION central.documento_conteudo_conferir_versao() RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_estado text;
  v_tipo text;
BEGIN
  IF TG_OP = 'UPDATE' AND EXISTS (
    SELECT 1 FROM central.documento_versao v WHERE v.id = OLD.documento_versao_id AND v.estado = 'publicada'
  ) THEN
    RAISE EXCEPTION 'central.%: conteúdo de versão publicada não muda; edite um rascunho baseado nela (D-724)', TG_TABLE_NAME
      USING ERRCODE = 'restrict_violation';
  END IF;
  SELECT v.estado, d.tipo INTO v_estado, v_tipo
  FROM central.documento_versao v
  JOIN central.documento d ON d.id = v.documento_id
  WHERE v.id = NEW.documento_versao_id;
  IF v_estado = 'publicada' THEN
    RAISE EXCEPTION 'central.%: conteúdo de versão publicada não muda; edite um rascunho baseado nela (D-724)', TG_TABLE_NAME
      USING ERRCODE = 'restrict_violation';
  END IF;
  IF v_tipo <> TG_ARGV[0] THEN
    RAISE EXCEPTION 'central.%: a versão é de um documento do tipo %, e este conteúdo é do tipo % (D-724)',
      TG_TABLE_NAME, v_tipo, TG_ARGV[0]
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END
$$;

REVOKE ALL ON FUNCTION central.documento_conteudo_conferir_versao() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER pan_item_confere_versao BEFORE INSERT OR UPDATE ON central.pan_item
  FOR EACH ROW EXECUTE FUNCTION central.documento_conteudo_conferir_versao('pan');
CREATE TRIGGER pan_rebanho_planejado_confere_versao BEFORE INSERT OR UPDATE ON central.pan_rebanho_planejado
  FOR EACH ROW EXECUTE FUNCTION central.documento_conteudo_conferir_versao('pan');
CREATE TRIGGER pan_suplemento_confere_versao BEFORE INSERT OR UPDATE ON central.pan_suplemento
  FOR EACH ROW EXECUTE FUNCTION central.documento_conteudo_conferir_versao('pan');
