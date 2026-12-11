CREATE FUNCTION central.sessao_de_pessoa_ativa() RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT auth.uid() IS NULL
    OR NOT EXISTS (SELECT 1 FROM central.usuario u WHERE u.id = auth.uid() AND NOT u.ativo)
$$;

REVOKE ALL ON FUNCTION central.sessao_de_pessoa_ativa() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.sessao_de_pessoa_ativa() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION central.sessao_cumpre_o_segundo_fator() RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT central.sessao_de_pessoa_ativa()
    AND (
      coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
      OR auth.uid() IS NULL
      OR NOT central.exige_segundo_fator(auth.uid())
    )
$$;

CREATE FUNCTION central.pessoa_ativa(p_usuario_id uuid) RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT NOT EXISTS (SELECT 1 FROM central.usuario u WHERE u.id = p_usuario_id AND NOT u.ativo)
$$;

REVOKE ALL ON FUNCTION central.pessoa_ativa(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.pessoa_ativa(uuid) TO service_role;

CREATE FUNCTION central.regioes_geridas_por(p_usuario_id uuid) RETURNS SETOF uuid
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT g.regiao_id
  FROM central.equipe_maxima g
  JOIN central.usuario u ON u.id = g.usuario_id AND u.ativo
  WHERE g.usuario_id = p_usuario_id AND g.ativo AND g.papel = 'gestor' AND g.regiao_id IS NOT NULL
$$;

CREATE FUNCTION central.alcanca_na_equipe_maxima(p_autor_id uuid, p_usuario_id uuid, p_comando jsonb)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT coalesce(EXISTS (
      SELECT 1 FROM central.equipe_maxima d
      JOIN central.usuario u ON u.id = d.usuario_id AND u.ativo
      WHERE d.usuario_id = p_autor_id AND d.ativo AND d.papel = 'diretoria'
    )
    OR (
      EXISTS (SELECT 1 FROM central.equipe_maxima a WHERE a.usuario_id = p_usuario_id AND a.ativo)
      AND NOT EXISTS (
        SELECT 1 FROM central.equipe_maxima a
        WHERE a.usuario_id = p_usuario_id AND a.ativo
          AND (a.papel <> 'consultor' OR a.regiao_id IS NULL
            OR a.regiao_id NOT IN (SELECT central.regioes_geridas_por(p_autor_id)))
      )
      AND (p_comando ->> 'tipo' NOT IN ('trocar_papel', 'trocar_regiao')
        OR (
          coalesce(p_comando ->> 'papel', 'consultor') = 'consultor'
          AND (p_comando ->> 'regiaoId')::uuid IN (SELECT central.regioes_geridas_por(p_autor_id))
        ))
    ), false)
$$;

CREATE FUNCTION central.liberar_carteira_do_membro(p_usuario_id uuid) RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_clientes uuid[];
BEGIN
  WITH vigentes AS (
    SELECT a.id, a.cliente_id, a.inicio,
      coalesce(
        (SELECT (now() AT TIME ZONE f.fuso)::date FROM central.fazenda f
         WHERE f.cliente_id = a.cliente_id ORDER BY f.id LIMIT 1),
        (now() AT TIME ZONE 'America/Sao_Paulo')::date
      ) AS hoje,
      a.fim
    FROM central.atribuicao_cliente a
    WHERE a.consultor_id = p_usuario_id
  ),
  encerradas AS (
    UPDATE central.atribuicao_cliente a
    SET fim = CASE WHEN v.inicio < v.hoje THEN v.hoje ELSE v.inicio + 1 END
    FROM vigentes v
    WHERE a.id = v.id AND (v.fim IS NULL OR v.fim > v.hoje)
      AND (v.fim IS NULL OR v.fim > CASE WHEN v.inicio < v.hoje THEN v.hoje ELSE v.inicio + 1 END)
    RETURNING a.cliente_id
  )
  SELECT coalesce(array_agg(DISTINCT cliente_id), ARRAY[]::uuid[]) INTO v_clientes FROM encerradas;
  RETURN jsonb_build_object(
    'clientes', cardinality(v_clientes),
    'paraGestor', (
      SELECT count(*) FROM unnest(v_clientes) AS c(id)
      WHERE EXISTS (
        SELECT 1 FROM central.fazenda f
        JOIN central.equipe_maxima g ON g.regiao_id = f.regiao_id AND g.papel = 'gestor' AND g.ativo
        JOIN central.usuario u ON u.id = g.usuario_id AND u.ativo
        WHERE f.cliente_id = c.id
      )
    ),
    'paraDiretoria', (
      SELECT count(*) FROM unnest(v_clientes) AS c(id)
      WHERE NOT EXISTS (
        SELECT 1 FROM central.fazenda f
        JOIN central.equipe_maxima g ON g.regiao_id = f.regiao_id AND g.papel = 'gestor' AND g.ativo
        JOIN central.usuario u ON u.id = g.usuario_id AND u.ativo
        WHERE f.cliente_id = c.id
      )
    )
  );
END
$$;

CREATE FUNCTION central.gerir_membro_da_equipe_maxima(
  p_chave uuid, p_autor_id uuid, p_usuario_id uuid, p_comando jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_tipo text := p_comando ->> 'tipo';
  v_ativo boolean;
  v_papel text;
  v_regiao uuid;
  v_era_consultor boolean;
  v_libera boolean := false;
  v_carteira jsonb := jsonb_build_object('clientes', 0, 'paraGestor', 0, 'paraDiretoria', 0);
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('central.equipe_maxima', 0));
  IF NOT central.abrir_comando_da_gestao(
    p_chave, p_autor_id, 'equipe_maxima', p_comando || jsonb_build_object('usuarioId', p_usuario_id), p_usuario_id
  ) THEN
    RETURN v_carteira || jsonb_build_object('repetido', true);
  END IF;
  IF p_autor_id = p_usuario_id THEN
    RAISE EXCEPTION 'central.equipe_maxima: ninguém muda o próprio acesso' USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT u.ativo INTO v_ativo FROM central.usuario u
  WHERE u.id = p_usuario_id AND u.tipo = 'maxima'
    AND EXISTS (SELECT 1 FROM central.equipe_maxima e WHERE e.usuario_id = u.id)
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'central.equipe_maxima: % não é da equipe', p_usuario_id USING ERRCODE = 'no_data_found';
  END IF;
  IF NOT central.alcanca_na_equipe_maxima(p_autor_id, p_usuario_id, p_comando) THEN
    RAISE EXCEPTION 'central.equipe_maxima: fora do alcance de quem pede' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF (v_tipo = 'desativar' OR (v_tipo = 'trocar_papel' AND p_comando ->> 'papel' <> 'diretoria'))
    AND v_ativo
    AND EXISTS (
      SELECT 1 FROM central.equipe_maxima e
      WHERE e.usuario_id = p_usuario_id AND e.ativo AND e.papel = 'diretoria'
    )
    AND NOT EXISTS (
      SELECT 1 FROM central.equipe_maxima e
      JOIN central.usuario u ON u.id = e.usuario_id AND u.ativo
      WHERE e.papel = 'diretoria' AND e.ativo AND e.usuario_id <> p_usuario_id
    )
  THEN
    RAISE EXCEPTION 'central.equipe_maxima: é a última diretoria ativa' USING ERRCODE = 'check_violation';
  END IF;
  v_era_consultor := EXISTS (
    SELECT 1 FROM central.equipe_maxima e WHERE e.usuario_id = p_usuario_id AND e.ativo AND e.papel = 'consultor'
  );
  CASE v_tipo
    WHEN 'desativar' THEN
      IF NOT v_ativo THEN
        RAISE EXCEPTION 'central.equipe_maxima: já está desativada' USING ERRCODE = 'check_violation';
      END IF;
      UPDATE central.usuario SET ativo = false WHERE id = p_usuario_id;
      v_libera := true;
    WHEN 'reativar' THEN
      IF v_ativo THEN
        RAISE EXCEPTION 'central.equipe_maxima: já está ativa' USING ERRCODE = 'check_violation';
      END IF;
      UPDATE central.usuario SET ativo = true WHERE id = p_usuario_id;
    WHEN 'trocar_papel', 'trocar_regiao' THEN
      IF NOT v_ativo THEN
        RAISE EXCEPTION 'central.equipe_maxima: reative antes de trocar' USING ERRCODE = 'check_violation';
      END IF;
      v_regiao := (p_comando ->> 'regiaoId')::uuid;
      IF v_tipo = 'trocar_papel' THEN
        v_papel := p_comando ->> 'papel';
      ELSE
        SELECT e.papel INTO v_papel FROM central.equipe_maxima e
        WHERE e.usuario_id = p_usuario_id AND e.ativo ORDER BY e.criado_em LIMIT 1;
        IF v_papel IS NULL THEN
          RAISE EXCEPTION 'central.equipe_maxima: sem papel ativo para trocar a região' USING ERRCODE = 'check_violation';
        END IF;
      END IF;
      UPDATE central.equipe_maxima SET ativo = false
      WHERE usuario_id = p_usuario_id AND ativo
        AND NOT (papel = v_papel AND regiao_id IS NOT DISTINCT FROM v_regiao);
      INSERT INTO central.equipe_maxima (id, usuario_id, papel, regiao_id, ativo)
      VALUES (gen_random_uuid(), p_usuario_id, v_papel, v_regiao, true)
      ON CONFLICT ON CONSTRAINT equipe_maxima_usuario_id_papel_regiao_id_uq DO UPDATE SET ativo = true;
      v_libera := v_era_consultor AND v_papel <> 'consultor';
    ELSE
      RAISE EXCEPTION 'central.equipe_maxima: comando desconhecido' USING ERRCODE = 'check_violation';
  END CASE;
  IF v_libera THEN
    v_carteira := central.liberar_carteira_do_membro(p_usuario_id);
  END IF;
  RETURN v_carteira;
END
$$;

REVOKE ALL ON FUNCTION central.regioes_geridas_por(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION central.alcanca_na_equipe_maxima(uuid, uuid, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION central.liberar_carteira_do_membro(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION central.gerir_membro_da_equipe_maxima(uuid, uuid, uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.regioes_geridas_por(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION central.alcanca_na_equipe_maxima(uuid, uuid, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION central.liberar_carteira_do_membro(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION central.gerir_membro_da_equipe_maxima(uuid, uuid, uuid, jsonb) TO service_role;

CREATE OR REPLACE FUNCTION central.guardar_carteira_do_cliente(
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
  PERFORM pg_advisory_xact_lock(hashtextextended('central.equipe_maxima', 0));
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

CREATE POLICY equipe_maxima_so_pessoa_ativa ON central.equipe_maxima AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_de_pessoa_ativa()));
