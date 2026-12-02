CREATE FUNCTION central.auditar_escrita() RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND to_jsonb(OLD) = to_jsonb(NEW) THEN
    RETURN NULL;
  END IF;
  INSERT INTO central.auditoria (tabela, registro_id, operacao, antes, depois, autor_id, via)
  VALUES (
    TG_TABLE_NAME,
    CASE WHEN TG_OP = 'DELETE' THEN OLD.id ELSE NEW.id END,
    lower(TG_OP),
    CASE WHEN TG_OP = 'INSERT' THEN NULL ELSE to_jsonb(OLD) END,
    CASE WHEN TG_OP = 'DELETE' THEN NULL ELSE to_jsonb(NEW) END,
    nullif(current_setting('central.autor_id', true), '')::uuid,
    coalesce(nullif(current_setting('central.via', true), ''), 'sistema')
  );
  RETURN NULL;
END
$$;

REVOKE ALL ON FUNCTION central.auditar_escrita() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER documento_audita AFTER INSERT OR UPDATE ON central.documento
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
CREATE TRIGGER documento_versao_audita AFTER INSERT OR UPDATE ON central.documento_versao
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
CREATE TRIGGER pan_item_audita AFTER INSERT OR UPDATE ON central.pan_item
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
CREATE TRIGGER pan_rebanho_planejado_audita AFTER INSERT OR UPDATE ON central.pan_rebanho_planejado
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
CREATE TRIGGER pan_suplemento_audita AFTER INSERT OR UPDATE ON central.pan_suplemento
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
CREATE TRIGGER carga_suporte_recomendacao_audita AFTER INSERT OR UPDATE ON central.carga_suporte_recomendacao
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
CREATE TRIGGER carga_suporte_resultado_audita AFTER INSERT OR UPDATE ON central.carga_suporte_resultado
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
CREATE TRIGGER planejamento_alimentar_lote_audita AFTER INSERT OR UPDATE ON central.planejamento_alimentar_lote
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
CREATE TRIGGER planejamento_alimentar_resultado_audita AFTER INSERT OR UPDATE ON central.planejamento_alimentar_resultado
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
CREATE TRIGGER entrega_audita AFTER INSERT ON central.entrega
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
CREATE TRIGGER usuario_audita AFTER INSERT OR UPDATE ON central.usuario
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
CREATE TRIGGER cliente_audita AFTER INSERT OR UPDATE ON central.cliente
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
CREATE TRIGGER fazenda_audita AFTER INSERT OR UPDATE ON central.fazenda
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
CREATE TRIGGER usuario_fazenda_audita AFTER INSERT OR UPDATE ON central.usuario_fazenda
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
CREATE TRIGGER regiao_audita AFTER INSERT OR UPDATE ON central.regiao
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
CREATE TRIGGER equipe_maxima_audita AFTER INSERT OR UPDATE ON central.equipe_maxima
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
CREATE TRIGGER atribuicao_cliente_audita AFTER INSERT OR UPDATE ON central.atribuicao_cliente
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
CREATE TRIGGER retiro_audita AFTER INSERT OR UPDATE ON central.retiro
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
CREATE TRIGGER pasto_audita AFTER INSERT OR UPDATE ON central.pasto
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
CREATE TRIGGER cocho_audita AFTER INSERT OR UPDATE ON central.cocho
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
CREATE TRIGGER pasto_parametro_audita AFTER INSERT OR UPDATE ON central.pasto_parametro
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
CREATE TRIGGER periodo_vedacao_audita AFTER INSERT OR UPDATE ON central.periodo_vedacao
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
CREATE TRIGGER suplemento_audita AFTER INSERT OR UPDATE ON central.suplemento
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
CREATE TRIGGER embalagem_audita AFTER INSERT OR UPDATE ON central.embalagem
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
CREATE TRIGGER insumo_fazenda_audita AFTER INSERT OR UPDATE ON central.insumo_fazenda
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
CREATE TRIGGER formula_audita AFTER INSERT OR UPDATE ON central.formula
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
CREATE TRIGGER formula_versao_audita AFTER INSERT OR UPDATE ON central.formula_versao
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
CREATE TRIGGER formula_ingrediente_audita AFTER INSERT OR UPDATE ON central.formula_ingrediente
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
