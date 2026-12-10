CREATE TABLE central.custo_hora_do_consultor (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  usuario_id uuid NOT NULL,
  valor_por_hora numeric(10, 2) NOT NULL,
  vigente_desde date NOT NULL,
  autor_id uuid NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT custo_hora_do_consultor_pk PRIMARY KEY (id),
  CONSTRAINT custo_hora_do_consultor_usuario_id_fk FOREIGN KEY (usuario_id) REFERENCES central.usuario (id),
  CONSTRAINT custo_hora_do_consultor_autor_id_fk FOREIGN KEY (autor_id) REFERENCES central.usuario (id),
  CONSTRAINT custo_hora_do_consultor_usuario_id_vigente_desde_uq UNIQUE (usuario_id, vigente_desde),
  CONSTRAINT custo_hora_do_consultor_valor_ck CHECK (valor_por_hora > 0 AND valor_por_hora <= 10000)
);
CREATE INDEX custo_hora_do_consultor_autor_id_ix ON central.custo_hora_do_consultor (autor_id);

ALTER TABLE central.custo_hora_do_consultor ENABLE ROW LEVEL SECURITY;
CREATE POLICY custo_hora_do_consultor_le_a_diretoria ON central.custo_hora_do_consultor
  FOR SELECT TO authenticated
  USING ((SELECT central.sou_da_diretoria()));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.custo_hora_do_consultor AS RESTRICTIVE
  FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER custo_hora_do_consultor_recusa_delete BEFORE DELETE ON central.custo_hora_do_consultor
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
REVOKE ALL ON central.custo_hora_do_consultor FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.custo_hora_do_consultor TO authenticated;
GRANT SELECT, INSERT ON central.custo_hora_do_consultor TO service_role;

GRANT UPDATE ON central.capacidade_do_consultor TO service_role;

CREATE FUNCTION central.autor_e_da_diretoria(p_autor_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM central.equipe_maxima d
    JOIN central.usuario u ON u.id = d.usuario_id AND u.ativo
    WHERE d.usuario_id = p_autor_id AND d.ativo AND d.papel IN ('diretoria', 'diretoria_tecnica')
  )
$$;
REVOKE ALL ON FUNCTION central.autor_e_da_diretoria(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.autor_e_da_diretoria(uuid) TO service_role;

CREATE FUNCTION central.autor_define_a_capacidade_do_consultor(p_autor_id uuid, p_consultor_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM central.equipe_maxima c
    JOIN central.usuario u ON u.id = c.usuario_id AND u.ativo AND u.tipo = 'maxima'
    WHERE c.usuario_id = p_consultor_id
      AND c.papel = 'consultor'
      AND c.ativo
      AND (
        central.autor_e_da_diretoria(p_autor_id)
        OR c.regiao_id IN (
          SELECT g.regiao_id FROM central.equipe_maxima g
          JOIN central.usuario gu ON gu.id = g.usuario_id AND gu.ativo
          WHERE g.usuario_id = p_autor_id AND g.ativo AND g.papel = 'gestor'
        )
      )
  )
$$;
REVOKE ALL ON FUNCTION central.autor_define_a_capacidade_do_consultor(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.autor_define_a_capacidade_do_consultor(uuid, uuid) TO service_role;

CREATE FUNCTION central.guardar_capacidade_do_consultor(
  p_chave uuid, p_autor_id uuid, p_usuario_id uuid, p_valor numeric, p_vigente_desde date
)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NOT central.autor_define_a_capacidade_do_consultor(p_autor_id, p_usuario_id) THEN
    RAISE EXCEPTION 'central.capacidade_do_consultor: consultor fora da equipe de quem define'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NOT central.abrir_comando_da_gestao(
    p_chave, p_autor_id, 'capacidade_do_consultor',
    jsonb_build_object('valor', p_valor, 'vigenteDesde', p_vigente_desde), p_usuario_id
  ) THEN
    RETURN;
  END IF;
  INSERT INTO central.capacidade_do_consultor (usuario_id, horas_por_mes, vigente_desde, autor_id)
  VALUES (p_usuario_id, p_valor, p_vigente_desde, p_autor_id)
  ON CONFLICT (usuario_id, vigente_desde)
  DO UPDATE SET horas_por_mes = EXCLUDED.horas_por_mes, autor_id = EXCLUDED.autor_id;
END
$$;
REVOKE ALL ON FUNCTION central.guardar_capacidade_do_consultor(uuid, uuid, uuid, numeric, date)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.guardar_capacidade_do_consultor(uuid, uuid, uuid, numeric, date) TO service_role;

CREATE FUNCTION central.guardar_custo_hora_do_consultor(
  p_chave uuid, p_autor_id uuid, p_usuario_id uuid, p_valor numeric, p_vigente_desde date
)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NOT central.autor_e_da_diretoria(p_autor_id)
    OR NOT central.autor_define_a_capacidade_do_consultor(p_autor_id, p_usuario_id) THEN
    RAISE EXCEPTION 'central.custo_hora_do_consultor: só a diretoria define o custo-hora'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NOT central.abrir_comando_da_gestao(
    p_chave, p_autor_id, 'custo_hora_do_consultor',
    jsonb_build_object('valor', p_valor, 'vigenteDesde', p_vigente_desde), p_usuario_id
  ) THEN
    RETURN;
  END IF;
  INSERT INTO central.custo_hora_do_consultor (usuario_id, valor_por_hora, vigente_desde, autor_id)
  VALUES (p_usuario_id, p_valor, p_vigente_desde, p_autor_id);
END
$$;
REVOKE ALL ON FUNCTION central.guardar_custo_hora_do_consultor(uuid, uuid, uuid, numeric, date)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.guardar_custo_hora_do_consultor(uuid, uuid, uuid, numeric, date) TO service_role;

CREATE FUNCTION central.custo_das_horas_por_cliente(p_inicio date, p_fim date, p_horas_por_tipo jsonb)
RETURNS TABLE (
  consultor_id uuid,
  cliente_id uuid,
  horas_de_visita numeric,
  horas_de_escritorio numeric,
  custo_das_horas numeric
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH fazendas_que_vejo AS (
    SELECT DISTINCT vf.fazenda_id
    FROM central.vinculo_fazenda vf
    WHERE vf.usuario_id = (SELECT auth.uid())
      AND vf.papel_vinculo IN ('gestor_regiao', 'diretoria', 'diretoria_tecnica')
      AND (SELECT central.sessao_cumpre_o_segundo_fator())
  ),
  visitas AS (
    SELECT v.consultor_id, f.cliente_id,
      extract(epoch FROM (v.checkout_em - v.checkin_em)) / 3600.0 AS horas,
      0::numeric AS escritorio
    FROM central.visita v
    JOIN central.fazenda f ON f.id = v.fazenda_id
    WHERE v.situacao = 'concluida'
      AND v.checkin_em IS NOT NULL AND v.checkout_em IS NOT NULL AND v.checkout_em > v.checkin_em
      AND v.dia BETWEEN p_inicio AND p_fim
      AND v.fazenda_id IN (SELECT q.fazenda_id FROM fazendas_que_vejo q)
  ),
  entregas AS (
    SELECT e.entregue_por AS consultor_id, f.cliente_id, 0::numeric AS horas,
      least(greatest(coalesce((p_horas_por_tipo ->> d.tipo)::numeric, 0), 0), 24) AS escritorio
    FROM central.entrega e
    JOIN central.fazenda f ON f.id = e.fazenda_id
    JOIN central.documento_versao dv ON dv.id = e.documento_versao_id AND dv.fazenda_id = e.fazenda_id
    JOIN central.documento d ON d.id = dv.documento_id
    WHERE (e.entregue_em AT TIME ZONE 'America/Cuiaba')::date BETWEEN p_inicio AND p_fim
      AND e.fazenda_id IN (SELECT q.fazenda_id FROM fazendas_que_vejo q)
  ),
  horas AS (
    SELECT t.consultor_id, t.cliente_id, sum(t.horas) AS horas_de_visita, sum(t.escritorio) AS horas_de_escritorio
    FROM (SELECT * FROM visitas UNION ALL SELECT * FROM entregas) t
    GROUP BY t.consultor_id, t.cliente_id
  )
  SELECT h.consultor_id, h.cliente_id,
    round(h.horas_de_visita, 1),
    round(h.horas_de_escritorio, 1),
    round((h.horas_de_visita + h.horas_de_escritorio) * (
      SELECT ch.valor_por_hora FROM central.custo_hora_do_consultor ch
      WHERE ch.usuario_id = h.consultor_id AND ch.vigente_desde <= p_fim
      ORDER BY ch.vigente_desde DESC LIMIT 1
    ), 2)
  FROM horas h
$$;
REVOKE ALL ON FUNCTION central.custo_das_horas_por_cliente(date, date, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.custo_das_horas_por_cliente(date, date, jsonb) TO authenticated, service_role;
