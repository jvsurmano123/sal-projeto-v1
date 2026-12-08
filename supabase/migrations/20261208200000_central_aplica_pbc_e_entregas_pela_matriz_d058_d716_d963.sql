CREATE OR REPLACE FUNCTION central.ve_pbc_e_entregas(p_fazenda_id uuid) RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM central.vinculo_fazenda vf
    WHERE vf.usuario_id = (SELECT auth.uid())
      AND vf.fazenda_id = p_fazenda_id
      AND (
        vf.papel_vinculo <> 'usuario_fazenda'
        OR EXISTS (
          SELECT 1
          FROM central.usuario_fazenda uf
          WHERE uf.usuario_id = vf.usuario_id
            AND uf.fazenda_id = p_fazenda_id
            AND uf.ativo
            AND (
              (uf.perfil IN ('admin', 'gerente', 'leitura') AND NOT EXISTS (
                SELECT 1
                FROM jsonb_array_elements(uf.excecoes) e
                WHERE e ->> 'permissao' = 'ver_pbc' AND e ->> 'estado' = 'desliga'
              ))
              OR EXISTS (
                SELECT 1
                FROM jsonb_array_elements(uf.excecoes) e
                WHERE e ->> 'permissao' = 'ver_pbc' AND e ->> 'estado' = 'liga'
              )
            )
        )
      )
  )
$$;

REVOKE ALL ON FUNCTION central.ve_pbc_e_entregas(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.ve_pbc_e_entregas(uuid) TO authenticated, service_role;

DROP POLICY entrega_le_por_vinculo ON central.entrega;

CREATE POLICY entrega_le_por_vinculo ON central.entrega
  FOR SELECT TO authenticated
  USING (central.ve_pbc_e_entregas(fazenda_id));

DROP POLICY entrega_leitura_le_por_vinculo ON central.entrega_leitura;

CREATE POLICY entrega_leitura_le_por_vinculo ON central.entrega_leitura
  FOR SELECT TO authenticated
  USING (central.ve_pbc_e_entregas(fazenda_id));

DROP POLICY documento_le_por_vinculo ON central.documento;

CREATE POLICY documento_le_por_vinculo ON central.documento
  FOR SELECT TO authenticated
  USING (
    fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid()))
    AND (estado <> 'publicado' OR central.ve_pbc_e_entregas(fazenda_id))
  );

DROP POLICY documento_versao_le_por_vinculo ON central.documento_versao;

CREATE POLICY documento_versao_le_por_vinculo ON central.documento_versao
  FOR SELECT TO authenticated
  USING (
    fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid()))
    AND (estado <> 'publicada' OR central.ve_pbc_e_entregas(fazenda_id))
  );

CREATE OR REPLACE FUNCTION central.marcar_entrega_lida(p_entrega_id uuid)
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_eu uuid := (SELECT auth.uid());
  v_fazenda uuid;
  v_lida timestamptz;
BEGIN
  IF v_eu IS NULL OR NOT central.sessao_cumpre_o_segundo_fator() THEN
    RAISE EXCEPTION 'central.entrega_leitura: sessão sem permissão' USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT e.fazenda_id INTO v_fazenda FROM central.entrega e WHERE e.id = p_entrega_id;
  IF v_fazenda IS NULL OR NOT EXISTS (
    SELECT 1 FROM central.vinculo_fazenda vf WHERE vf.fazenda_id = v_fazenda AND vf.usuario_id = v_eu
  ) THEN
    RAISE EXCEPTION 'central.entrega_leitura: entrega fora das suas fazendas' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM central.vinculo_fazenda vf
    WHERE vf.fazenda_id = v_fazenda AND vf.usuario_id = v_eu AND vf.papel_vinculo IN ('usuario_fazenda', 'dono_cliente')
  ) THEN
    RETURN NULL;
  END IF;
  IF NOT central.ve_pbc_e_entregas(v_fazenda) THEN
    RAISE EXCEPTION 'central.entrega_leitura: entrega fora do seu acesso' USING ERRCODE = 'insufficient_privilege';
  END IF;
  PERFORM set_config('central.autor_id', v_eu::text, true);
  PERFORM set_config('central.via', 'api', true);
  INSERT INTO central.entrega_leitura (entrega_id, fazenda_id, usuario_id)
  VALUES (p_entrega_id, v_fazenda, v_eu)
  ON CONFLICT (entrega_id, usuario_id) DO NOTHING;
  SELECT l.lida_em INTO v_lida FROM central.entrega_leitura l WHERE l.entrega_id = p_entrega_id AND l.usuario_id = v_eu;
  RETURN v_lida;
END
$$;

REVOKE ALL ON FUNCTION central.marcar_entrega_lida(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.marcar_entrega_lida(uuid) TO authenticated;
