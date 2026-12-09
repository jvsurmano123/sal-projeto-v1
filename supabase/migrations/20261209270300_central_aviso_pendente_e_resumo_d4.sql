CREATE FUNCTION central.avisos_pendentes(p_limite integer) RETURNS SETOF jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'id', a.id,
    'usuario_id', a.usuario_id,
    'origem', a.origem,
    'origem_id', a.origem_id,
    'ocorrencia', a.ocorrencia,
    'assunto', a.assunto,
    'titulo', a.titulo,
    'texto', a.texto,
    'email', u.email,
    'canais', coalesce(p.canais, '{}'::jsonb),
    'entregues', coalesce(d.finalizados, '{}'::text[])
  )
  FROM central.aviso_do_usuario a
  JOIN central.usuario u ON u.id = a.usuario_id
  LEFT JOIN central.preferencia_do_usuario p ON p.usuario_id = a.usuario_id
  LEFT JOIN LATERAL (
    SELECT array_agg(e.canal) FILTER (
      WHERE e.situacao IN ('entregue', 'sem_cota', 'descartado') OR (e.situacao = 'falhou' AND e.tentativas >= 3)
    ) AS finalizados
    FROM central.entrega_do_aviso e
    WHERE e.aviso_id = a.id
  ) d ON true
  WHERE NOT (coalesce(d.finalizados, '{}') @> ARRAY['central', 'email'])
  ORDER BY a.criado_em, a.id
  LIMIT greatest(p_limite, 0)
$$;
REVOKE ALL ON FUNCTION central.avisos_pendentes(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.avisos_pendentes(integer) TO service_role;

CREATE FUNCTION central.marcar_entrega_do_aviso(p_aviso_id uuid, p_canal text, p_situacao text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO central.entrega_do_aviso (aviso_id, canal, situacao, tentativas, enviado_em, erro)
  VALUES (
    p_aviso_id, p_canal, p_situacao, 1,
    CASE WHEN p_situacao = 'entregue' THEN now() ELSE NULL END,
    CASE WHEN p_situacao = 'falhou' THEN 'falha_no_canal' ELSE NULL END
  )
  ON CONFLICT (aviso_id, canal) DO UPDATE SET
    situacao = EXCLUDED.situacao,
    tentativas = central.entrega_do_aviso.tentativas + 1,
    enviado_em = EXCLUDED.enviado_em,
    erro = EXCLUDED.erro
  WHERE central.entrega_do_aviso.situacao <> 'entregue';
END
$$;
REVOKE ALL ON FUNCTION central.marcar_entrega_do_aviso(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.marcar_entrega_do_aviso(uuid, text, text) TO service_role;

CREATE FUNCTION central.enfileirar_resumo_diario()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_url text;
  v_chave text;
BEGIN
  SELECT decrypted_secret INTO v_url FROM vault.decrypted_secrets WHERE name = 'central_url';
  SELECT decrypted_secret INTO v_chave FROM vault.decrypted_secrets WHERE name = 'central_chave_secreta';
  IF v_url IS NULL OR v_chave IS NULL THEN
    RETURN 0;
  END IF;
  PERFORM net.http_post(
    url := rtrim(v_url, '/') || '/functions/v1/distribuir-avisos',
    body := jsonb_build_object('resumo', true),
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v_chave,
      'apikey', v_chave
    ),
    timeout_milliseconds := 5000
  );
  RETURN 1;
END
$$;
REVOKE ALL ON FUNCTION central.enfileirar_resumo_diario() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.enfileirar_resumo_diario() TO service_role;

SELECT cron.schedule(
  'central_resumo_diario',
  '0 11 * * *',
  'SELECT central.enfileirar_resumo_diario()'
);
