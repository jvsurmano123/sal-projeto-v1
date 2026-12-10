CREATE OR REPLACE FUNCTION central.atualizar_alertas_da_fazenda(p_agora timestamptz DEFAULT now(), p_dias_sem_lancamento integer DEFAULT 5)
RETURNS void
LANGUAGE sql
SET search_path = ''
AS $$
  WITH condicao AS (
    SELECT f.id AS fazenda_id, 'fazenda_sem_lancamentos' AS tipo, NULL::uuid AS origem_id, 'atencao' AS gravidade,
           'Fazenda sem lançamentos' AS titulo,
           'Nenhum lançamento há mais de ' || p_dias_sem_lancamento || ' dias' AS detalhe
    FROM central.fazenda f
    WHERE f.ativa
      AND EXISTS (SELECT 1 FROM central.evento e WHERE e.fazenda_id = f.id)
      AND NOT EXISTS (
        SELECT 1
        FROM central.evento e
        JOIN central.usuario u ON u.id = e.autor_id
        WHERE e.fazenda_id = f.id
          AND e.origem = 'app_campo'
          AND e.tipo NOT IN ('visita_aberta', 'roteiro_item', 'observacao', 'odometro_inicial', 'odometro_final', 'visita_encerrada')
          AND e.situacao IN ('aceito', 'aguardando_aprovacao', 'em_revisao')
          AND u.tipo = 'fazenda'
          AND EXISTS (
            SELECT 1 FROM central.usuario_fazenda uf
            WHERE uf.usuario_id = e.autor_id AND uf.fazenda_id = f.id
          )
          AND e.registrado_em > p_agora - make_interval(days => p_dias_sem_lancamento)
      )
    UNION ALL
    SELECT a.fazenda_id, 'acao_vencida', a.id,
           CASE a.prioridade WHEN 'alta' THEN 'critico' ELSE 'atencao' END,
           'Ação vencida · ' || a.titulo, 'Venceu em ' || to_char(a.prazo, 'DD/MM/YYYY')
    FROM central.acao_do_plano a
    JOIN central.fazenda f ON f.id = a.fazenda_id AND f.ativa
    WHERE a.situacao = 'aberta' AND a.prazo < (p_agora AT TIME ZONE f.fuso)::date
  ),
  fechado AS (
    UPDATE central.alerta_da_fazenda t SET situacao = 'fechado', versao = t.versao + 1
    WHERE t.situacao <> 'fechado'
      AND NOT EXISTS (
        SELECT 1 FROM condicao c
        WHERE c.fazenda_id = t.fazenda_id AND c.tipo = t.tipo AND c.origem_id IS NOT DISTINCT FROM t.origem_id
      )
  )
  INSERT INTO central.alerta_da_fazenda (id, fazenda_id, versao, tipo, origem_id, gravidade, titulo, detalhe, aberto_em, situacao)
  SELECT gen_random_uuid(), c.fazenda_id, 1, c.tipo, c.origem_id, c.gravidade, c.titulo, c.detalhe, p_agora, 'aberto'
  FROM condicao c
  ON CONFLICT (fazenda_id, tipo, origem_id) WHERE situacao <> 'fechado' DO NOTHING;
$$;
REVOKE ALL ON FUNCTION central.atualizar_alertas_da_fazenda(timestamptz, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.atualizar_alertas_da_fazenda(timestamptz, integer) TO service_role;
