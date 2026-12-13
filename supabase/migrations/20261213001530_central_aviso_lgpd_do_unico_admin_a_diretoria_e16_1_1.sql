CREATE OR REPLACE FUNCTION central.avisar_pedido_lgpd_do_unico_admin() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_destinatarios uuid[];
  v_fazenda text;
  v_fuso text;
BEGIN
  IF NOT central.eh_admin_ativo_da_fazenda(NEW.titular_id, NEW.fazenda_id)
     OR central.ha_outro_admin_ativo_da_fazenda(NEW.fazenda_id, NEW.titular_id) THEN
    RETURN NULL;
  END IF;
  SELECT coalesce(array_agg(DISTINCT d.usuario_id), '{}') INTO v_destinatarios
  FROM (
    SELECT vf.usuario_id FROM central.vinculo_fazenda vf
    WHERE vf.fazenda_id = NEW.fazenda_id AND vf.papel_vinculo = 'consultor_responsavel'
    UNION
    SELECT e.usuario_id FROM central.equipe_maxima e
    JOIN central.usuario u ON u.id = e.usuario_id AND u.ativo AND u.tipo = 'maxima'
    WHERE e.papel = 'diretoria' AND e.ativo
  ) AS d
  WHERE d.usuario_id <> NEW.titular_id;
  IF cardinality(v_destinatarios) = 0 THEN
    RETURN NULL;
  END IF;
  SELECT f.nome, f.fuso INTO v_fazenda, v_fuso FROM central.fazenda f WHERE f.id = NEW.fazenda_id;
  PERFORM central.avisar_com_ocorrencia(
    v_destinatarios, NEW.fazenda_id, 'pedido_lgpd_do_unico_admin', NEW.id, 'registrado', 'warning',
    'Pedido LGPD do único admin: ' || coalesce(v_fazenda, 'fazenda'),
    format('O único admin da fazenda %s pediu %s dos dados pessoais (LGPD). Quem atende é a diretoria da Máxima, até %s.',
      coalesce(v_fazenda, ''),
      CASE NEW.tipo WHEN 'exclusao' THEN 'a exclusão' ELSE 'a cópia' END,
      to_char(NEW.prazo_em AT TIME ZONE coalesce(v_fuso, 'America/Sao_Paulo'), 'DD/MM/YYYY')),
    'equipe:' || NEW.fazenda_id::text
  );
  RETURN NULL;
END
$$;
REVOKE ALL ON FUNCTION central.avisar_pedido_lgpd_do_unico_admin() FROM PUBLIC, anon, authenticated, service_role;
