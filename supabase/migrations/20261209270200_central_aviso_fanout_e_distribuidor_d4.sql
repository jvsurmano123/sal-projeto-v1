CREATE OR REPLACE FUNCTION central.avisar_com_ocorrencia(
  p_usuarios uuid[], p_fazenda_id uuid, p_origem text, p_origem_id uuid, p_ocorrencia text,
  p_gravidade text, p_titulo text, p_texto text, p_assunto text DEFAULT NULL
)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  INSERT INTO central.aviso_do_usuario (usuario_id, fazenda_id, origem, origem_id, ocorrencia, gravidade, titulo, texto, assunto)
  SELECT DISTINCT u.id, p_fazenda_id, p_origem, p_origem_id, p_ocorrencia, p_gravidade, p_titulo, p_texto, p_assunto
  FROM unnest(p_usuarios) AS u(id)
  WHERE u.id IS NOT NULL
  ON CONFLICT ON CONSTRAINT aviso_do_usuario_usuario_id_origem_origem_id_uq DO NOTHING
$$;
REVOKE ALL ON FUNCTION central.avisar_com_ocorrencia(uuid[], uuid, text, uuid, text, text, text, text, text) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION central.avisar_fato_de_aviso() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_origem text;
  v_gravidade text;
BEGIN
  v_origem := CASE NEW.tipo
    WHEN 'transferencia_sem_resposta' THEN 'transferencia_a_receber'
    WHEN 'nps_sem_resposta' THEN 'nps'
    ELSE NULL
  END;
  IF v_origem IS NULL THEN
    RETURN NULL;
  END IF;
  v_gravidade := CASE NEW.gravidade WHEN 'critico' THEN 'danger' ELSE 'warning' END;
  PERFORM central.avisar_com_ocorrencia(
    central.pessoas_da_fazenda_com_papel(NEW.fazenda_id, NEW.papeis_destinatarios, NEW.perfis_destinatarios),
    NEW.fazenda_id, v_origem, coalesce(NEW.origem_id, NEW.id), NEW.ocorrencia, v_gravidade, NEW.titulo, NEW.texto, NEW.tipo);
  RETURN NULL;
END
$$;
CREATE TRIGGER fato_de_aviso_avisa AFTER INSERT ON central.fato_de_aviso
  FOR EACH ROW EXECUTE FUNCTION central.avisar_fato_de_aviso();
REVOKE ALL ON FUNCTION central.avisar_fato_de_aviso() FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION central.avisar_acao_atribuida() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.responsavel_id = OLD.responsavel_id THEN
    RETURN NULL;
  END IF;
  PERFORM central.avisar_com_ocorrencia(
    ARRAY[NEW.responsavel_id], NEW.fazenda_id, 'acao_atribuida_ou_vencendo', NEW.id,
    NEW.id::text || ':' || NEW.responsavel_id::text, 'info',
    'Ação atribuída: ' || NEW.titulo, NEW.detalhe, 'acao:' || NEW.id::text);
  RETURN NULL;
END
$$;
CREATE TRIGGER acao_do_plano_avisa_atribuida AFTER INSERT OR UPDATE OF responsavel_id ON central.acao_do_plano
  FOR EACH ROW EXECUTE FUNCTION central.avisar_acao_atribuida();
REVOKE ALL ON FUNCTION central.avisar_acao_atribuida() FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION central.avisar_padrao_publicado() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_usuarios uuid[];
BEGIN
  IF NEW.estado <> 'publicada' THEN
    RETURN NULL;
  END IF;
  SELECT coalesce(array_agg(DISTINCT vf.usuario_id), '{}') INTO v_usuarios
  FROM central.vinculo_fazenda vf
  JOIN central.usuario u ON u.id = vf.usuario_id
  WHERE u.ativo AND vf.papel_vinculo IN ('consultor_responsavel', 'consultor_secundario');
  PERFORM central.avisar_com_ocorrencia(
    v_usuarios, NULL, 'padrao_publicado', NEW.id, NEW.id::text, 'info',
    'Padrão publicado: ' || NEW.tipo || ' versão ' || NEW.numero::text,
    'A versão ' || NEW.numero::text || ' do padrão ' || NEW.tipo || ' está vigente.',
    'padrao:' || NEW.tipo);
  RETURN NULL;
END
$$;
CREATE TRIGGER padrao_versao_avisa_publicado AFTER INSERT OR UPDATE OF estado ON central.padrao_versao
  FOR EACH ROW EXECUTE FUNCTION central.avisar_padrao_publicado();
REVOKE ALL ON FUNCTION central.avisar_padrao_publicado() FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION central.canais_de_aviso_validos(p_canais jsonb)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT jsonb_typeof(p_canais) = 'object'
    AND NOT EXISTS (
      SELECT 1 FROM jsonb_each(p_canais) AS t(tipo, canais)
      WHERE t.tipo NOT IN ('alerta', 'pedido_de_aprovacao', 'decisao_do_pedido', 'entrega', 'lembrete_do_dia',
          'nps', 'transferencia_a_receber', 'extrato_de_despesas', 'resposta_do_suporte',
          'acao_atribuida_ou_vencendo', 'padrao_publicado', 'codigo_provisorio')
        OR jsonb_typeof(t.canais) <> 'array'
        OR EXISTS (
          SELECT 1 FROM jsonb_array_elements(t.canais) AS c(canal)
          WHERE jsonb_typeof(c.canal) <> 'string' OR c.canal #>> '{}' NOT IN ('central', 'push', 'whatsapp', 'email')
        )
    )
$$;
REVOKE ALL ON FUNCTION central.canais_de_aviso_validos(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.canais_de_aviso_validos(jsonb) TO authenticated, service_role;

CREATE FUNCTION central.enfileirar_distribuicao_de_avisos()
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
    body := '{}'::jsonb,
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
REVOKE ALL ON FUNCTION central.enfileirar_distribuicao_de_avisos() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.enfileirar_distribuicao_de_avisos() TO service_role;

SELECT cron.schedule(
  'central_distribui_avisos',
  '* * * * *',
  'SELECT central.enfileirar_distribuicao_de_avisos()'
);
