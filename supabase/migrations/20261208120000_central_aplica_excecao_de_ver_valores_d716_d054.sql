CREATE OR REPLACE FUNCTION central.ve_valores_em_reais(p_fazenda_id uuid) RETURNS boolean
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
