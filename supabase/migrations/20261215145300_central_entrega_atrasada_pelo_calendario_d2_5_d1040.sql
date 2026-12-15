ALTER TABLE central.alerta_da_fazenda DROP CONSTRAINT alerta_da_fazenda_tipo_ck;

ALTER TABLE central.alerta_da_fazenda ADD CONSTRAINT alerta_da_fazenda_tipo_ck CHECK (
  tipo IN (
    'fazenda_sem_lancamentos',
    'acao_vencida',
    'mortalidade_anormal',
    'estoque_acabando',
    'sanitario_atrasado',
    'categoria_sem_plano_no_pan',
    'renovacao_proxima',
    'visita_fora_da_frequencia',
    'relatorio_atrasado',
    'fechamento_atrasado',
    'pan_atrasado'
  )
);

CREATE OR REPLACE FUNCTION central.enfileirar_recalculo_das_fazendas()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_enfileirados integer;
BEGIN
  UPDATE central.alerta_da_fazenda t
  SET situacao = 'fechado', versao = t.versao + 1
  WHERE t.situacao <> 'fechado'
    AND t.tipo IN ('fazenda_sem_lancamentos', 'acao_vencida', 'mortalidade_anormal', 'estoque_acabando',
      'sanitario_atrasado', 'categoria_sem_plano_no_pan', 'renovacao_proxima', 'visita_fora_da_frequencia',
      'relatorio_atrasado', 'fechamento_atrasado', 'pan_atrasado')
    AND t.fazenda_id IN (SELECT f.id FROM central.fazenda f WHERE NOT f.ativa);
  WITH segredo AS (
    SELECT
      (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'central_url') AS url,
      (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'central_chave_secreta') AS chave
  ),
  pedido AS (
    SELECT net.http_post(
      url := rtrim(s.url, '/') || '/functions/v1/recalcular-derivados',
      body := jsonb_build_object('fazendaId', f.id),
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || s.chave,
        'apikey', s.chave
      ),
      timeout_milliseconds := 5000
    ) AS id
    FROM central.fazenda f CROSS JOIN segredo s
    WHERE f.ativa
  )
  SELECT count(*)::integer INTO v_enfileirados FROM pedido;
  RETURN v_enfileirados;
END
$$;
REVOKE ALL ON FUNCTION central.enfileirar_recalculo_das_fazendas() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.enfileirar_recalculo_das_fazendas() TO service_role;

CREATE FUNCTION central.entregas_para_o_motor(p_fazenda_id uuid, p_hoje date) RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'visitas', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'visita_id', v.id,
        'dia', v.dia,
        'relatorio_entregue', EXISTS (
          SELECT 1
          FROM central.documento d
          JOIN central.documento_versao dv ON dv.documento_id = d.id
          JOIN central.entrega e ON e.documento_versao_id = dv.id
          WHERE d.visita_id = v.id
            AND d.tipo = 'relatorio_visita'
        )
      ) ORDER BY v.dia, v.id)
      FROM central.visita v
      WHERE v.fazenda_id = p_fazenda_id
        AND v.situacao = 'concluida'
        AND v.dia >= p_hoje - 365
    ), '[]'::jsonb),
    'meses_fechados', coalesce((
      SELECT jsonb_agg(DISTINCT d.ano::text || '-' || lpad(dv.entrada ->> 'mes', 2, '0'))
      FROM central.documento d
      JOIN central.documento_versao dv ON dv.documento_id = d.id AND dv.fazenda_id = d.fazenda_id
      WHERE d.fazenda_id = p_fazenda_id
        AND d.tipo = 'fechamento_consumo'
        AND dv.estado = 'publicada'
        AND dv.entrada ? 'mes'
    ), '[]'::jsonb),
    'anos_com_pan_entregue', coalesce((
      SELECT jsonb_agg(DISTINCT d.ano)
      FROM central.documento d
      JOIN central.documento_versao dv ON dv.documento_id = d.id
      JOIN central.entrega e ON e.documento_versao_id = dv.id
      WHERE d.fazenda_id = p_fazenda_id
        AND d.tipo = 'pan'
    ), '[]'::jsonb)
  )
$$;
REVOKE ALL ON FUNCTION central.entregas_para_o_motor(uuid, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.entregas_para_o_motor(uuid, date) TO service_role;

SELECT central.publicar_padrao_documental(
  'alertas',
  (SELECT max(n.numero) + 1 FROM central.padrao_versao n WHERE n.tipo = 'alertas'),
  jsonb_set(
    d.conteudo,
    '{itens}',
    coalesce(
      (SELECT jsonb_agg(i ORDER BY o) FROM jsonb_array_elements(d.conteudo -> 'itens') WITH ORDINALITY AS e(i, o)
        WHERE i ->> 'id' NOT IN ('entrega-atrasada', 'entrega-relatorio-da-visita', 'entrega-fechamento', 'entrega-pan',
          'entrega-plano-tatico')),
      '[]'::jsonb
    ) || '[{"id": "entrega-relatorio-da-visita", "alerta": "Relatório da visita atrasado", "limite": "7 dias depois da visita concluída", "gravidade": "warning", "prazo": "até o relatório ser entregue (provisório até o F1)"}, {"id": "entrega-fechamento", "alerta": "Fechamento do mês atrasado", "limite": "até o dia 10 do mês seguinte", "gravidade": "warning", "prazo": "até o fechamento ser publicado (provisório até o F1)"}, {"id": "entrega-pan", "alerta": "PAN do ano atrasado", "limite": "até o dia 15 de janeiro do ano", "gravidade": "warning", "prazo": "até o PAN ser entregue (provisório até o F1)"}, {"id": "entrega-plano-tatico", "alerta": "Plano tático atrasado", "limite": "fato gerador a definir no F1", "gravidade": "warning", "prazo": "sem alerta do motor até o F1"}]'::jsonb
  ),
  DATE '2026-12-15',
  NULL
)
FROM central.padrao_versao_vigente v
JOIN central.padrao_documento d ON d.padrao_versao_id = v.id
WHERE v.tipo = 'alertas';
