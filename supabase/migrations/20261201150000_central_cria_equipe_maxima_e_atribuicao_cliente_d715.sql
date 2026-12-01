CREATE TABLE central.regiao (
  id uuid NOT NULL,
  nome text NOT NULL,
  ativa boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT regiao_pk PRIMARY KEY (id),
  CONSTRAINT regiao_nome_uq UNIQUE (nome),
  CONSTRAINT regiao_nome_ck CHECK (btrim(nome) <> '')
);

ALTER TABLE central.fazenda
  ADD COLUMN regiao_id uuid,
  ADD CONSTRAINT fazenda_regiao_id_fk FOREIGN KEY (regiao_id) REFERENCES central.regiao (id);

CREATE INDEX fazenda_regiao_id_ix ON central.fazenda (regiao_id);

CREATE TABLE central.equipe_maxima (
  id uuid NOT NULL,
  usuario_id uuid NOT NULL,
  papel text NOT NULL,
  regiao_id uuid,
  ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT equipe_maxima_pk PRIMARY KEY (id),
  CONSTRAINT equipe_maxima_usuario_id_fk FOREIGN KEY (usuario_id) REFERENCES central.usuario (id),
  CONSTRAINT equipe_maxima_regiao_id_fk FOREIGN KEY (regiao_id) REFERENCES central.regiao (id),
  CONSTRAINT equipe_maxima_usuario_id_papel_regiao_id_uq UNIQUE NULLS NOT DISTINCT (usuario_id, papel, regiao_id),
  CONSTRAINT equipe_maxima_papel_ck CHECK (papel IN ('consultor', 'gestor', 'diretoria', 'diretoria_tecnica')),
  CONSTRAINT equipe_maxima_regiao_do_papel_ck CHECK (
    CASE papel
      WHEN 'gestor' THEN regiao_id IS NOT NULL
      WHEN 'consultor' THEN true
      ELSE regiao_id IS NULL
    END
  )
);

CREATE INDEX equipe_maxima_regiao_id_ix ON central.equipe_maxima (regiao_id);

CREATE TABLE central.atribuicao_cliente (
  id uuid NOT NULL,
  cliente_id uuid NOT NULL,
  consultor_id uuid NOT NULL,
  tipo text NOT NULL,
  inicio date NOT NULL,
  fim date,
  temporaria boolean NOT NULL DEFAULT false,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT atribuicao_cliente_pk PRIMARY KEY (id),
  CONSTRAINT atribuicao_cliente_cliente_id_fk FOREIGN KEY (cliente_id) REFERENCES central.cliente (id),
  CONSTRAINT atribuicao_cliente_consultor_id_fk FOREIGN KEY (consultor_id) REFERENCES central.usuario (id),
  CONSTRAINT atribuicao_cliente_cliente_id_consultor_id_tipo_inicio_uq UNIQUE (cliente_id, consultor_id, tipo, inicio),
  CONSTRAINT atribuicao_cliente_tipo_ck CHECK (tipo IN ('responsavel', 'secundario')),
  CONSTRAINT atribuicao_cliente_periodo_ck CHECK (fim IS NULL OR fim > inicio),
  CONSTRAINT atribuicao_cliente_temporaria_tem_fim_ck CHECK (NOT temporaria OR fim IS NOT NULL)
);

CREATE INDEX atribuicao_cliente_consultor_id_ix ON central.atribuicao_cliente (consultor_id);

CREATE FUNCTION central.recalcular_vinculos_da_equipe_maxima(p_agora timestamptz DEFAULT now()) RETURNS void
LANGUAGE sql
SET search_path = ''
AS $$
  WITH esperado AS (
    SELECT a.consultor_id AS usuario_id, f.id AS fazenda_id,
           CASE a.tipo WHEN 'responsavel' THEN 'consultor_responsavel' ELSE 'consultor_secundario' END AS papel_vinculo,
           'atribuicao_cliente' AS origem
    FROM central.atribuicao_cliente a
    JOIN central.fazenda f ON f.cliente_id = a.cliente_id
    JOIN central.usuario u ON u.id = a.consultor_id AND u.ativo AND u.tipo = 'maxima'
    WHERE a.inicio <= (p_agora AT TIME ZONE f.fuso)::date
      AND (a.fim IS NULL OR (p_agora AT TIME ZONE f.fuso)::date < a.fim)
      AND EXISTS (
        SELECT 1 FROM central.equipe_maxima e
        WHERE e.usuario_id = a.consultor_id AND e.papel = 'consultor' AND e.ativo
      )
    UNION
    SELECT e.usuario_id, f.id, 'gestor_regiao', 'equipe_maxima'
    FROM central.equipe_maxima e
    JOIN central.usuario u ON u.id = e.usuario_id AND u.ativo AND u.tipo = 'maxima'
    JOIN central.fazenda f ON f.regiao_id = e.regiao_id
    WHERE e.papel = 'gestor' AND e.ativo
    UNION
    SELECT e.usuario_id, f.id, e.papel, 'equipe_maxima'
    FROM central.equipe_maxima e
    JOIN central.usuario u ON u.id = e.usuario_id AND u.ativo AND u.tipo = 'maxima'
    CROSS JOIN central.fazenda f
    WHERE e.papel IN ('diretoria', 'diretoria_tecnica') AND e.ativo
  ),
  removido AS (
    DELETE FROM central.vinculo_fazenda v
    WHERE v.origem IN ('atribuicao_cliente', 'equipe_maxima')
      AND NOT EXISTS (
        SELECT 1 FROM esperado x
        WHERE x.usuario_id = v.usuario_id AND x.fazenda_id = v.fazenda_id
          AND x.papel_vinculo = v.papel_vinculo AND x.origem = v.origem
      )
  )
  INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
  SELECT gen_random_uuid(), x.usuario_id, x.fazenda_id, x.papel_vinculo, x.origem
  FROM esperado x
  ON CONFLICT (usuario_id, fazenda_id, papel_vinculo) DO NOTHING;
$$;

CREATE FUNCTION central.recalcular_vinculos_ao_mudar_a_equipe() RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  PERFORM central.recalcular_vinculos_da_equipe_maxima();
  RETURN NULL;
END
$$;

REVOKE ALL ON FUNCTION central.recalcular_vinculos_da_equipe_maxima(timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION central.recalcular_vinculos_ao_mudar_a_equipe() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.recalcular_vinculos_da_equipe_maxima(timestamptz) TO service_role;
GRANT EXECUTE ON FUNCTION central.recalcular_vinculos_ao_mudar_a_equipe() TO service_role;

CREATE TRIGGER atribuicao_cliente_recalcula_vinculos AFTER INSERT OR UPDATE ON central.atribuicao_cliente
  FOR EACH STATEMENT EXECUTE FUNCTION central.recalcular_vinculos_ao_mudar_a_equipe();
CREATE TRIGGER equipe_maxima_recalcula_vinculos AFTER INSERT OR UPDATE ON central.equipe_maxima
  FOR EACH STATEMENT EXECUTE FUNCTION central.recalcular_vinculos_ao_mudar_a_equipe();
CREATE TRIGGER fazenda_recalcula_vinculos_da_equipe AFTER INSERT OR UPDATE OF cliente_id, regiao_id ON central.fazenda
  FOR EACH STATEMENT EXECUTE FUNCTION central.recalcular_vinculos_ao_mudar_a_equipe();
CREATE TRIGGER usuario_recalcula_vinculos_da_equipe AFTER UPDATE OF ativo, tipo ON central.usuario
  FOR EACH STATEMENT EXECUTE FUNCTION central.recalcular_vinculos_ao_mudar_a_equipe();

CREATE TRIGGER regiao_recusa_delete BEFORE DELETE ON central.regiao
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER equipe_maxima_recusa_delete BEFORE DELETE ON central.equipe_maxima
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER atribuicao_cliente_recusa_delete BEFORE DELETE ON central.atribuicao_cliente
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();

ALTER TABLE central.regiao ENABLE ROW LEVEL SECURITY;
ALTER TABLE central.equipe_maxima ENABLE ROW LEVEL SECURITY;
ALTER TABLE central.atribuicao_cliente ENABLE ROW LEVEL SECURITY;

CREATE POLICY equipe_maxima_le_as_proprias ON central.equipe_maxima
  FOR SELECT TO authenticated
  USING (usuario_id = (SELECT auth.uid()));

CREATE POLICY regiao_le_quem_e_da_equipe ON central.regiao
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM central.equipe_maxima e
    WHERE e.usuario_id = (SELECT auth.uid()) AND e.ativo
  ));

CREATE POLICY atribuicao_cliente_le_por_vinculo ON central.atribuicao_cliente
  FOR SELECT TO authenticated
  USING (cliente_id IN (
    SELECT f.cliente_id
    FROM central.fazenda f
    JOIN central.vinculo_fazenda vf ON vf.fazenda_id = f.id
    WHERE vf.usuario_id = (SELECT auth.uid())
  ));

REVOKE ALL ON central.regiao, central.equipe_maxima, central.atribuicao_cliente
  FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.regiao, central.equipe_maxima, central.atribuicao_cliente TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.regiao, central.equipe_maxima, central.atribuicao_cliente TO service_role;

DO $$
BEGIN
  IF to_regnamespace('cron') IS NOT NULL THEN
    PERFORM cron.schedule(
      'central_recalcula_vinculos_da_equipe_maxima',
      '5 * * * *',
      'SELECT central.recalcular_vinculos_da_equipe_maxima()'
    );
  END IF;
END
$$;
