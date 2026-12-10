CREATE OR REPLACE FUNCTION central.avisar_dono_do_codigo(
  p_dono_id uuid,
  p_fazenda_id uuid,
  p_usuario_id uuid,
  p_ocorrencia text,
  p_nome text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_destinatarios uuid[];
BEGIN
  SELECT array_agg(DISTINCT candidato.usuario_id) INTO v_destinatarios
  FROM (
    SELECT vf.usuario_id
    FROM central.vinculo_fazenda vf
    JOIN central.usuario u ON u.id = vf.usuario_id
    WHERE vf.fazenda_id = p_fazenda_id
      AND vf.papel_vinculo = 'dono_cliente'
      AND u.ativo
    UNION ALL
    SELECT uf.usuario_id
    FROM central.usuario_fazenda uf
    JOIN central.usuario u ON u.id = uf.usuario_id
    WHERE uf.fazenda_id = p_fazenda_id
      AND uf.perfil = 'admin'
      AND uf.ativo
      AND u.ativo
  ) AS candidato;

  IF p_dono_id IS NULL OR v_destinatarios IS NULL THEN
    RAISE EXCEPTION 'central.avisar_dono_do_codigo: a fazenda não tem dono ou admin ativo para avisar'
      USING ERRCODE = 'no_data_found';
  END IF;

  PERFORM central.avisar_com_ocorrencia(
    v_destinatarios,
    p_fazenda_id,
    'codigo_provisorio',
    p_usuario_id,
    p_ocorrencia || ':erro5',
    'warning',
    'Cinco erros no código de primeiro acesso',
    'A pessoa ' || coalesce(p_nome, '') || ' errou o código provisório cinco vezes seguidas.'
  );
END
$$;
REVOKE ALL ON FUNCTION central.avisar_dono_do_codigo(uuid, uuid, uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.avisar_dono_do_codigo(uuid, uuid, uuid, text, text) TO service_role;
