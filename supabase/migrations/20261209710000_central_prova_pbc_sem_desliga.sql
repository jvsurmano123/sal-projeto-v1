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
        vf.papel_vinculo IN (
          'dono_cliente',
          'consultor_responsavel',
          'consultor_secundario',
          'gestor_regiao',
          'diretoria',
          'diretoria_tecnica'
        )
        OR (
          vf.papel_vinculo = 'usuario_fazenda'
          AND EXISTS (
            SELECT 1
            FROM central.usuario_fazenda uf
            WHERE uf.usuario_id = vf.usuario_id
              AND uf.fazenda_id = p_fazenda_id
              AND uf.ativo
              AND (
                uf.perfil IN ('admin', 'gerente', 'leitura')
                OR EXISTS (
                  SELECT 1
                  FROM jsonb_array_elements(uf.excecoes) e
                  WHERE e ->> 'permissao' = 'ver_pbc' AND e ->> 'estado' = 'liga'
                )
              )
          )
        )
      )
  )
$$;
