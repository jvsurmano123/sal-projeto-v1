CREATE INDEX pedido_lgpd_exclusao_feita_ix ON central.pedido_lgpd (titular_id, fazenda_id)
  WHERE tipo = 'exclusao' AND banco_anonimizado_em IS NOT NULL;

CREATE FUNCTION central.vinculo_excluido_por_lgpd(p_usuario_id uuid, p_fazenda_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM central.pedido_lgpd p
    WHERE p.titular_id = p_usuario_id AND p.fazenda_id = p_fazenda_id
      AND p.tipo = 'exclusao' AND p.banco_anonimizado_em IS NOT NULL
  )
$$;
REVOKE ALL ON FUNCTION central.vinculo_excluido_por_lgpd(uuid, uuid) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION central.recusar_acesso_excluido_por_lgpd() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF central.vinculo_excluido_por_lgpd(NEW.usuario_id, NEW.fazenda_id) THEN
    RAISE EXCEPTION 'a pessoa pediu a exclusão LGPD nesta fazenda; o acesso não volta'
      USING ERRCODE = 'LG005';
  END IF;
  RETURN NEW;
END
$$;
REVOKE ALL ON FUNCTION central.recusar_acesso_excluido_por_lgpd() FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER usuario_fazenda_respeita_exclusao_lgpd BEFORE INSERT OR UPDATE OF ativo, usuario_id, fazenda_id
  ON central.usuario_fazenda
  FOR EACH ROW WHEN (NEW.ativo)
  EXECUTE FUNCTION central.recusar_acesso_excluido_por_lgpd();

CREATE TRIGGER vinculo_fazenda_respeita_exclusao_lgpd BEFORE INSERT OR UPDATE ON central.vinculo_fazenda
  FOR EACH ROW WHEN (NEW.papel_vinculo IN ('usuario_fazenda', 'dono_cliente'))
  EXECUTE FUNCTION central.recusar_acesso_excluido_por_lgpd();
