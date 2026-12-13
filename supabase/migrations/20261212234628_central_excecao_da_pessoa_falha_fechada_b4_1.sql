CREATE OR REPLACE FUNCTION central.pessoa_desligou_na_fazenda(p_usuario_id uuid, p_fazenda_id uuid, p_permissao text) RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN (SELECT auth.uid()) IS NOT NULL AND p_usuario_id IS DISTINCT FROM (SELECT auth.uid()) THEN true
    ELSE EXISTS (
      SELECT 1
      FROM central.usuario_fazenda uf
      CROSS JOIN LATERAL jsonb_array_elements(uf.excecoes) e
      WHERE uf.usuario_id = p_usuario_id
        AND uf.fazenda_id = p_fazenda_id
        AND uf.ativo
        AND e ->> 'permissao' = p_permissao
        AND e ->> 'estado' = 'desliga'
    )
  END
$$;

REVOKE ALL ON FUNCTION central.pessoa_desligou_na_fazenda(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.pessoa_desligou_na_fazenda(uuid, uuid, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION central.ve_valores_em_reais_da_pessoa(p_usuario_id uuid, p_fazenda_id uuid) RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM central.vinculo_fazenda vf
    WHERE vf.usuario_id = p_usuario_id
      AND vf.fazenda_id = p_fazenda_id
      AND (
        (
          vf.papel_vinculo <> 'usuario_fazenda'
          AND NOT (
            vf.papel_vinculo = 'dono_cliente'
            AND EXISTS (
              SELECT 1
              FROM central.usuario_fazenda uf
              CROSS JOIN LATERAL jsonb_array_elements(uf.excecoes) e
              WHERE uf.usuario_id = vf.usuario_id
                AND uf.fazenda_id = p_fazenda_id
                AND uf.ativo
                AND e ->> 'permissao' = 'ver_valores'
                AND e ->> 'estado' = 'desliga'
            )
          )
        )
        OR EXISTS (
          SELECT 1
          FROM central.usuario_fazenda uf
          WHERE uf.usuario_id = vf.usuario_id
            AND uf.fazenda_id = p_fazenda_id
            AND uf.ativo
            AND (
              (uf.perfil IN ('admin', 'gerente') AND NOT EXISTS (
                SELECT 1
                FROM jsonb_array_elements(uf.excecoes) e
                WHERE e ->> 'permissao' = 'ver_valores' AND e ->> 'estado' = 'desliga'
              ))
              OR EXISTS (
                SELECT 1
                FROM jsonb_array_elements(uf.excecoes) e
                WHERE e ->> 'permissao' = 'ver_valores' AND e ->> 'estado' = 'liga'
              )
            )
        )
      )
  )
$$;

REVOKE ALL ON FUNCTION central.ve_valores_em_reais_da_pessoa(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.ve_valores_em_reais_da_pessoa(uuid, uuid) TO service_role;
