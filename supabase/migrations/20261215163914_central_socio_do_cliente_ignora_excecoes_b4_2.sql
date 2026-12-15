ALTER TABLE central.socio_do_cliente ADD COLUMN usuario_id uuid;
ALTER TABLE central.socio_do_cliente
  ADD CONSTRAINT socio_do_cliente_usuario_id_fk FOREIGN KEY (usuario_id) REFERENCES central.usuario (id);
CREATE INDEX socio_do_cliente_usuario_id_ix ON central.socio_do_cliente (usuario_id) WHERE usuario_id IS NOT NULL;
CREATE UNIQUE INDEX socio_do_cliente_uma_pessoa_por_cliente_uq ON central.socio_do_cliente (cliente_id, usuario_id)
  WHERE usuario_id IS NOT NULL;

CREATE POLICY socio_do_cliente_le_o_proprio ON central.socio_do_cliente
  FOR SELECT TO authenticated
  USING (usuario_id = (SELECT auth.uid()));

CREATE FUNCTION central.eh_socio_na_fazenda(p_usuario_id uuid, p_fazenda_id uuid) RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM central.socio_do_cliente s
    JOIN central.fazenda f ON f.cliente_id = s.cliente_id
    JOIN central.usuario u ON u.id = s.usuario_id AND u.ativo
    WHERE f.id = p_fazenda_id AND s.usuario_id = p_usuario_id
  )
$$;
REVOKE ALL ON FUNCTION central.eh_socio_na_fazenda(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.eh_socio_na_fazenda(uuid, uuid) TO service_role;

CREATE OR REPLACE FUNCTION central.excecao_desliga_na_fazenda(p_usuario_id uuid, p_fazenda_id uuid, p_permissao text) RETURNS boolean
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
  AND NOT (
    p_permissao IN ('ver_valores', 'ver_pbc', 'aprovar')
    AND central.eh_socio_na_fazenda(p_usuario_id, p_fazenda_id)
  )
$$;

CREATE OR REPLACE FUNCTION central.ve_pbc_da_pessoa(p_usuario_id uuid, p_fazenda_id uuid) RETURNS boolean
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
          vf.papel_vinculo = 'dono_cliente'
          AND NOT central.excecao_desliga_na_fazenda(vf.usuario_id, p_fazenda_id, 'ver_pbc')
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
                  AND NOT central.excecao_desliga_na_fazenda(uf.usuario_id, p_fazenda_id, 'ver_pbc')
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

CREATE OR REPLACE FUNCTION central.ve_pedido_da_pessoa(p_usuario_id uuid, p_fazenda_id uuid, p_tipo text) RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM central.vinculo_fazenda vf
    WHERE vf.usuario_id = p_usuario_id
      AND vf.fazenda_id = p_fazenda_id
      AND vf.papel_vinculo <> 'usuario_fazenda'
      AND (p_tipo <> 'entrega' OR vf.papel_vinculo <> 'dono_cliente')
      AND NOT (
        vf.papel_vinculo = 'dono_cliente'
        AND central.excecao_desliga_na_fazenda(vf.usuario_id, vf.fazenda_id, 'aprovar')
      )
  )
  OR (p_tipo <> 'entrega' AND EXISTS (
    SELECT 1
    FROM central.usuario_fazenda uf
    WHERE uf.usuario_id = p_usuario_id
      AND uf.fazenda_id = p_fazenda_id
      AND uf.ativo
      AND EXISTS (
        SELECT 1 FROM central.vinculo_fazenda v
        WHERE v.usuario_id = uf.usuario_id AND v.fazenda_id = uf.fazenda_id
      )
      AND (
        (uf.perfil IN ('admin', 'gerente') AND NOT central.excecao_desliga_na_fazenda(uf.usuario_id, p_fazenda_id, 'aprovar'))
        OR EXISTS (
          SELECT 1
          FROM jsonb_array_elements(uf.excecoes) e
          WHERE e ->> 'permissao' = 'aprovar' AND e ->> 'estado' = 'liga'
        )
      )
  ))
$$;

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
            AND NOT central.eh_socio_na_fazenda(vf.usuario_id, p_fazenda_id)
          )
        )
        OR EXISTS (
          SELECT 1
          FROM central.usuario_fazenda uf
          WHERE uf.usuario_id = vf.usuario_id
            AND uf.fazenda_id = p_fazenda_id
            AND uf.ativo
            AND (
              (uf.perfil IN ('admin', 'gerente') AND (
                central.eh_socio_na_fazenda(uf.usuario_id, p_fazenda_id)
                OR NOT EXISTS (
                  SELECT 1
                  FROM jsonb_array_elements(uf.excecoes) e
                  WHERE e ->> 'permissao' = 'ver_valores' AND e ->> 'estado' = 'desliga'
                )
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

CREATE FUNCTION central.cuida_dos_socios_do_cliente(p_cliente_id uuid) RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND central.sessao_cumpre_o_segundo_fator()
    AND EXISTS (
      SELECT 1 FROM central.usuario u
      WHERE u.id = (SELECT auth.uid()) AND u.tipo = 'maxima' AND u.ativo
    )
    AND EXISTS (
      SELECT 1
      FROM central.vinculo_fazenda vf
      JOIN central.fazenda f ON f.id = vf.fazenda_id
      WHERE vf.usuario_id = (SELECT auth.uid())
        AND f.cliente_id = p_cliente_id
        AND vf.papel_vinculo IN ('consultor_responsavel', 'gestor_regiao', 'diretoria', 'diretoria_tecnica')
    )
$$;
REVOKE ALL ON FUNCTION central.cuida_dos_socios_do_cliente(uuid) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION central.pode_ser_socio_do_cliente(p_usuario_id uuid, p_cliente_id uuid) RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM central.fazenda f
    JOIN central.usuario u ON u.id = p_usuario_id AND u.tipo = 'fazenda' AND u.ativo
    WHERE f.cliente_id = p_cliente_id AND central.pessoa_ativa_na_fazenda(p_usuario_id, f.id)
  )
$$;
REVOKE ALL ON FUNCTION central.pode_ser_socio_do_cliente(uuid, uuid) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION central.socios_do_cliente_da_fazenda(p_fazenda_id uuid) RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_cliente uuid;
BEGIN
  SELECT f.cliente_id INTO v_cliente FROM central.fazenda f WHERE f.id = p_fazenda_id;
  IF v_cliente IS NULL OR NOT central.cuida_dos_socios_do_cliente(v_cliente) THEN
    RAISE EXCEPTION 'central.socio_do_cliente: só o consultor responsável, o gestor da região e a diretoria ligam os sócios (D-1042)'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN jsonb_build_object(
    'socios', coalesce((
      SELECT jsonb_agg(jsonb_build_object('socioId', s.id, 'nome', s.nome, 'usuarioId', s.usuario_id, 'pessoa', u.nome)
        ORDER BY s.nome, s.id)
      FROM central.socio_do_cliente s
      LEFT JOIN central.usuario u ON u.id = s.usuario_id
      WHERE s.cliente_id = v_cliente
    ), '[]'::jsonb),
    'pessoas', coalesce((
      SELECT jsonb_agg(jsonb_build_object('usuarioId', u.id, 'nome', u.nome) ORDER BY u.nome, u.id)
      FROM central.usuario u
      WHERE central.pode_ser_socio_do_cliente(u.id, v_cliente)
        AND NOT EXISTS (
          SELECT 1 FROM central.socio_do_cliente s WHERE s.cliente_id = v_cliente AND s.usuario_id = u.id
        )
    ), '[]'::jsonb)
  );
END
$$;
REVOKE ALL ON FUNCTION central.socios_do_cliente_da_fazenda(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.socios_do_cliente_da_fazenda(uuid) TO authenticated;

CREATE FUNCTION central.ligar_socio_do_cliente(p_socio_id uuid, p_usuario_id uuid DEFAULT NULL) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_socio central.socio_do_cliente;
BEGIN
  SELECT * INTO v_socio FROM central.socio_do_cliente s WHERE s.id = p_socio_id FOR UPDATE;
  IF NOT FOUND OR NOT central.cuida_dos_socios_do_cliente(v_socio.cliente_id) THEN
    RAISE EXCEPTION 'central.socio_do_cliente: só o consultor responsável, o gestor da região e a diretoria ligam os sócios (D-1042)'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_usuario_id IS NOT NULL AND NOT central.pode_ser_socio_do_cliente(p_usuario_id, v_socio.cliente_id) THEN
    RAISE EXCEPTION 'pessoa_fora_do_cliente' USING ERRCODE = 'check_violation',
      DETAIL = 'central.socio_do_cliente: o sócio é uma pessoa ativa com acesso a uma fazenda do cliente (D-1042)';
  END IF;
  PERFORM set_config('central.autor_id', (SELECT auth.uid())::text, true);
  PERFORM set_config('central.via', 'app', true);
  UPDATE central.socio_do_cliente SET usuario_id = p_usuario_id WHERE id = p_socio_id;
END
$$;
REVOKE ALL ON FUNCTION central.ligar_socio_do_cliente(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.ligar_socio_do_cliente(uuid, uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
