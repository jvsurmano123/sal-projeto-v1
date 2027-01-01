CREATE OR REPLACE FUNCTION central.recalcular_vinculos_da_equipe_maxima(p_agora timestamptz DEFAULT now()) RETURNS void
LANGUAGE sql
SET search_path = ''
AS $$
  WITH esperado AS (
    SELECT a.consultor_id AS usuario_id, f.id AS fazenda_id,
           CASE a.tipo WHEN 'responsavel' THEN 'consultor_responsavel' ELSE 'consultor_secundario' END AS papel_vinculo,
           'atribuicao_cliente' AS origem
    FROM central.atribuicao_cliente a
    JOIN central.fazenda f ON f.cliente_id = a.cliente_id AND f.ativa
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
    JOIN central.fazenda f ON f.regiao_id = e.regiao_id AND f.ativa
    WHERE e.papel = 'gestor' AND e.ativo
    UNION
    SELECT e.usuario_id, f.id, e.papel, 'equipe_maxima'
    FROM central.equipe_maxima e
    JOIN central.usuario u ON u.id = e.usuario_id AND u.ativo AND u.tipo = 'maxima'
    CROSS JOIN central.fazenda f
    WHERE e.papel IN ('diretoria', 'diretoria_tecnica') AND e.ativo AND f.ativa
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

DROP TRIGGER fazenda_recalcula_vinculos_da_equipe ON central.fazenda;
CREATE TRIGGER fazenda_recalcula_vinculos_da_equipe AFTER INSERT OR UPDATE OF cliente_id, regiao_id, ativa ON central.fazenda
  FOR EACH STATEMENT EXECUTE FUNCTION central.recalcular_vinculos_ao_mudar_a_equipe();

SELECT central.recalcular_vinculos_da_equipe_maxima();

COMMENT ON FUNCTION central.recalcular_vinculos_da_equipe_maxima(timestamptz) IS
  'Refaz os vínculos da equipe Máxima a partir das atribuições e dos papéis, só para fazenda ativa.';
