CREATE FUNCTION central.pessoa_desligou_na_fazenda(p_usuario_id uuid, p_fazenda_id uuid, p_permissao text) RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM central.usuario_fazenda uf
    CROSS JOIN LATERAL jsonb_array_elements(uf.excecoes) e
    WHERE uf.usuario_id = p_usuario_id
      AND uf.fazenda_id = p_fazenda_id
      AND uf.ativo
      AND e ->> 'permissao' = p_permissao
      AND e ->> 'estado' = 'desliga'
  )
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
            AND central.pessoa_desligou_na_fazenda(vf.usuario_id, p_fazenda_id, 'ver_valores')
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

CREATE OR REPLACE FUNCTION central.ve_valores_em_reais(p_fazenda_id uuid) RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT central.sessao_cumpre_o_segundo_fator()
    AND central.ve_valores_em_reais_da_pessoa((SELECT auth.uid()), p_fazenda_id)
$$;

REVOKE ALL ON FUNCTION central.ve_valores_em_reais(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.ve_valores_em_reais(uuid) TO authenticated, service_role;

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
        (
          vf.papel_vinculo = 'dono_cliente'
          AND NOT central.pessoa_desligou_na_fazenda(vf.usuario_id, p_fazenda_id, 'ver_pbc')
        )
        OR vf.papel_vinculo IN (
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
                (
                  uf.perfil IN ('admin', 'gerente', 'leitura')
                  AND NOT EXISTS (
                    SELECT 1
                    FROM jsonb_array_elements(uf.excecoes) e
                    WHERE e ->> 'permissao' = 'ver_pbc' AND e ->> 'estado' = 'desliga'
                  )
                )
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

REVOKE ALL ON FUNCTION central.ve_pbc_e_entregas(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.ve_pbc_e_entregas(uuid) TO authenticated, service_role;

DROP POLICY pedido_de_aprovacao_le_quem_pode ON central.pedido_de_aprovacao;

CREATE POLICY pedido_de_aprovacao_le_quem_pode ON central.pedido_de_aprovacao
  FOR SELECT TO authenticated
  USING (solicitante_id = (SELECT auth.uid())
    OR fazenda_id IN (
      SELECT vf.fazenda_id FROM central.vinculo_fazenda vf
      WHERE vf.usuario_id = (SELECT auth.uid())
        AND vf.papel_vinculo <> 'usuario_fazenda'
        AND (tipo <> 'entrega' OR vf.papel_vinculo <> 'dono_cliente')
        AND NOT (
          vf.papel_vinculo = 'dono_cliente'
          AND central.pessoa_desligou_na_fazenda(vf.usuario_id, vf.fazenda_id, 'aprovar')
        )
    )
    OR (tipo <> 'entrega' AND fazenda_id IN (
      SELECT uf.fazenda_id FROM central.usuario_fazenda uf
      WHERE uf.usuario_id = (SELECT auth.uid())
        AND uf.ativo
        AND (
          (uf.perfil IN ('admin', 'gerente') AND NOT EXISTS (
            SELECT 1
            FROM jsonb_array_elements(uf.excecoes) e
            WHERE e ->> 'permissao' = 'aprovar' AND e ->> 'estado' = 'desliga'
          ))
          OR EXISTS (
            SELECT 1
            FROM jsonb_array_elements(uf.excecoes) e
            WHERE e ->> 'permissao' = 'aprovar' AND e ->> 'estado' = 'liga'
          )
        )
    )));
