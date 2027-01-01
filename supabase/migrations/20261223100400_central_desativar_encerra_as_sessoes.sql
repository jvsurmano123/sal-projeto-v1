CREATE FUNCTION central.ao_desativar_pessoa_encerrar_sessoes() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  PERFORM central.encerrar_sessoes_do_usuario(NEW.id);
  RETURN NEW;
END
$$;

REVOKE ALL ON FUNCTION central.ao_desativar_pessoa_encerrar_sessoes() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER desativar_encerra_as_sessoes
  AFTER UPDATE OF ativo ON central.usuario
  FOR EACH ROW WHEN (OLD.ativo AND NOT NEW.ativo)
  EXECUTE FUNCTION central.ao_desativar_pessoa_encerrar_sessoes();
