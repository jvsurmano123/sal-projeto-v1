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
    'visita_fora_da_frequencia'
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
      'sanitario_atrasado', 'categoria_sem_plano_no_pan', 'renovacao_proxima', 'visita_fora_da_frequencia')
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

SELECT central.publicar_padrao_documental(
  'alertas',
  (SELECT max(v.numero) + 1 FROM central.padrao_versao v WHERE v.tipo = 'alertas'),
  '{"tipo": "alertas", "itens": [{"id": "consumo-abaixo", "alerta": "Consumo abaixo do PAN", "limite": "−20 % por 7 dias", "gravidade": "warning", "prazo": "7"}, {"id": "mortalidade", "alerta": "Mortalidade acima da meta", "limite": "> 2 % ao ano (12 meses)", "gravidade": "danger", "prazo": "3"}, {"id": "estoque", "alerta": "Estoque acaba antes da compra", "limite": "dura < 10 dias", "gravidade": "warning", "prazo": "5"}, {"id": "entrega-atrasada", "alerta": "Entrega do consultor atrasada", "limite": "passou da data combinada", "gravidade": "warning", "prazo": "PAN 15 · fechamento 10"}, {"id": "renovacao", "alerta": "Renovação de contrato próxima", "limite": "faltam 90 dias", "gravidade": "warning", "prazo": "até renovar ou encerrar"}, {"id": "visita-fora-da-frequencia", "alerta": "Visita fora da frequência contratada", "limite": "tolerância de 7 dias", "gravidade": "warning", "prazo": "até a próxima visita concluída"}]}'::jsonb,
  DATE '2026-12-12',
  NULL
);
