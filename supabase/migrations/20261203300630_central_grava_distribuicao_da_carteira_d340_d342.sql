CREATE FUNCTION central.consultor_que_o_autor_distribui(p_autor_id uuid, p_consultor_id uuid)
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
        EXISTS (
          SELECT 1 FROM central.equipe_maxima d
          WHERE d.usuario_id = p_autor_id AND d.ativo AND d.papel = 'diretoria'
        )
        OR c.regiao_id IN (
          SELECT g.regiao_id FROM central.equipe_maxima g
          WHERE g.usuario_id = p_autor_id AND g.ativo AND g.papel = 'gestor'
        )
      )
  )
$$;

CREATE FUNCTION central.trocar_atribuicao_fixa(p_cliente_id uuid, p_tipo text, p_consultor_id uuid, p_inicio date)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  UPDATE central.atribuicao_cliente a SET fim = p_inicio
  WHERE a.cliente_id = p_cliente_id AND a.tipo = p_tipo AND NOT a.temporaria
    AND a.inicio < p_inicio AND (a.fim IS NULL OR a.fim > p_inicio);
  IF EXISTS (
    SELECT 1 FROM central.atribuicao_cliente a
    WHERE a.cliente_id = p_cliente_id AND a.tipo = p_tipo AND NOT a.temporaria
      AND a.inicio >= p_inicio AND (a.fim IS NULL OR a.fim > p_inicio)
  ) THEN
    RAISE EXCEPTION 'central.atribuicao_cliente: já há troca marcada a partir de %', p_inicio USING ERRCODE = 'check_violation';
  END IF;
  IF p_consultor_id IS NOT NULL THEN
    INSERT INTO central.atribuicao_cliente (id, cliente_id, consultor_id, tipo, inicio)
    VALUES (gen_random_uuid(), p_cliente_id, p_consultor_id, p_tipo, p_inicio);
  END IF;
END
$$;

CREATE FUNCTION central.guardar_carteira_do_cliente(
  p_chave uuid, p_autor_id uuid, p_versao_esperada integer, p_conteudo jsonb, p_linha jsonb
)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_cliente uuid := (p_linha ->> 'id')::uuid;
  v_consultor uuid := (p_conteudo ->> 'consultorId')::uuid;
  v_inicio date := (p_conteudo ->> 'inicio')::date;
  v_versao integer;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('central.carteira_do_cliente:' || v_cliente::text, 0));
  SELECT count(*) + 1 INTO v_versao FROM central.comando_da_gestao
  WHERE tabela = 'atribuicao_cliente' AND registro_id = v_cliente;
  IF NOT central.abrir_comando_da_gestao(p_chave, p_autor_id, 'atribuicao_cliente', p_conteudo, v_cliente) THEN
    RETURN;
  END IF;
  IF v_versao <> p_versao_esperada THEN
    RAISE EXCEPTION 'central.atribuicao_cliente: a carteira de % mudou depois da leitura', v_cliente USING ERRCODE = 'serialization_failure';
  END IF;
  IF v_consultor IS NOT NULL AND NOT central.consultor_que_o_autor_distribui(p_autor_id, v_consultor) THEN
    RAISE EXCEPTION 'central.atribuicao_cliente: consultor fora da equipe de quem distribui' USING ERRCODE = 'check_violation';
  END IF;
  CASE p_conteudo ->> 'tipo'
    WHEN 'trocar_responsavel' THEN
      PERFORM central.trocar_atribuicao_fixa(v_cliente, 'responsavel', v_consultor, v_inicio);
    WHEN 'trocar_secundario' THEN
      PERFORM central.trocar_atribuicao_fixa(v_cliente, 'secundario', v_consultor, v_inicio);
    WHEN 'troca_temporaria' THEN
      INSERT INTO central.atribuicao_cliente (id, cliente_id, consultor_id, tipo, inicio, fim, temporaria)
      VALUES (gen_random_uuid(), v_cliente, v_consultor, 'responsavel', v_inicio, (p_conteudo ->> 'fim')::date, true);
    ELSE
      RAISE EXCEPTION 'central.atribuicao_cliente: comando desconhecido' USING ERRCODE = 'check_violation';
  END CASE;
END
$$;

REVOKE ALL ON FUNCTION central.consultor_que_o_autor_distribui(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION central.trocar_atribuicao_fixa(uuid, text, uuid, date) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION central.guardar_carteira_do_cliente(uuid, uuid, integer, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.consultor_que_o_autor_distribui(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION central.trocar_atribuicao_fixa(uuid, text, uuid, date) TO service_role;
GRANT EXECUTE ON FUNCTION central.guardar_carteira_do_cliente(uuid, uuid, integer, jsonb, jsonb) TO service_role;
