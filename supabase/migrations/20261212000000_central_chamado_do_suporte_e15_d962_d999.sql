CREATE FUNCTION central.sou_do_suporte() RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM central.equipe_maxima em
    JOIN central.usuario u ON u.id = em.usuario_id
    WHERE em.usuario_id = (SELECT auth.uid())
      AND em.ativo
      AND u.ativo
      AND em.papel = 'suporte'
  )
$$;
REVOKE ALL ON FUNCTION central.sou_do_suporte() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.sou_do_suporte() TO authenticated;

CREATE TABLE central.chamado (
  id uuid NOT NULL,
  autor_id uuid NOT NULL,
  autor_nome text NOT NULL,
  rota text NOT NULL,
  descricao text NOT NULL,
  dados_tecnicos jsonb NOT NULL,
  situacao text NOT NULL DEFAULT 'aberto',
  resposta text,
  respondido_por uuid,
  respondido_em timestamptz,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chamado_pk PRIMARY KEY (id),
  CONSTRAINT chamado_autor_id_fk FOREIGN KEY (autor_id) REFERENCES central.usuario (id),
  CONSTRAINT chamado_respondido_por_fk FOREIGN KEY (respondido_por) REFERENCES central.usuario (id),
  CONSTRAINT chamado_situacao_ck CHECK (situacao IN ('aberto', 'respondido')),
  CONSTRAINT chamado_rota_ck CHECK (btrim(rota) <> '' AND char_length(rota) <= 300 AND position('?' IN rota) = 0),
  CONSTRAINT chamado_descricao_ck CHECK (btrim(descricao) <> '' AND char_length(descricao) <= 2000),
  CONSTRAINT chamado_dados_tecnicos_ck CHECK (
    jsonb_typeof(dados_tecnicos) = 'object'
    AND dados_tecnicos - ARRAY['versao', 'aparelho', 'tela', 'conexao', 'ultimoErro'] = '{}'::jsonb
  ),
  CONSTRAINT chamado_resposta_ck CHECK (
    CASE situacao
      WHEN 'aberto' THEN resposta IS NULL AND respondido_por IS NULL AND respondido_em IS NULL
      ELSE resposta IS NOT NULL AND btrim(resposta) <> '' AND char_length(resposta) <= 2000
        AND respondido_por IS NOT NULL AND respondido_em IS NOT NULL AND respondido_em >= criado_em
    END
  )
);
CREATE INDEX chamado_autor_id_criado_em_ix ON central.chamado (autor_id, criado_em DESC);
CREATE INDEX chamado_situacao_criado_em_ix ON central.chamado (situacao, criado_em DESC);
CREATE INDEX chamado_respondido_por_ix ON central.chamado (respondido_por) WHERE respondido_por IS NOT NULL;

ALTER TABLE central.chamado ENABLE ROW LEVEL SECURITY;
CREATE POLICY chamado_le_o_autor_ou_o_suporte ON central.chamado
  FOR SELECT TO authenticated
  USING (autor_id = (SELECT auth.uid()) OR (SELECT central.sou_do_suporte()));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.chamado AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER chamado_recusa_delete BEFORE DELETE ON central.chamado
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER chamado_audita AFTER INSERT OR UPDATE ON central.chamado
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
REVOKE ALL ON central.chamado FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.chamado TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.chamado TO service_role;

CREATE POLICY anexo_le_a_captura_do_chamado_pelo_suporte ON central.anexo
  FOR SELECT TO authenticated
  USING (dono_tipo = 'chamado' AND (SELECT central.sou_do_suporte()));

CREATE FUNCTION central.abrir_chamado(
  p_chave uuid, p_autor_id uuid, p_chamado_id uuid, p_rota text, p_descricao text, p_dados_tecnicos jsonb
)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_nome text;
BEGIN
  IF NOT central.abrir_comando_da_gestao(
    p_chave, p_autor_id, 'chamado',
    jsonb_build_object('rota', p_rota, 'descricao', p_descricao, 'dados_tecnicos', p_dados_tecnicos), p_chamado_id
  ) THEN
    RETURN;
  END IF;
  SELECT u.nome INTO v_nome FROM central.usuario u WHERE u.id = p_autor_id AND u.ativo;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'central.chamado: só uma pessoa ativa abre chamado (D-962)'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF EXISTS (SELECT 1 FROM central.chamado c WHERE c.id = p_chamado_id) THEN
    RAISE EXCEPTION 'central.chamado: o chamado % já existe', p_chamado_id
      USING ERRCODE = 'unique_violation';
  END IF;
  INSERT INTO central.chamado (id, autor_id, autor_nome, rota, descricao, dados_tecnicos)
  VALUES (p_chamado_id, p_autor_id, v_nome, p_rota, p_descricao, p_dados_tecnicos);
END
$$;
REVOKE ALL ON FUNCTION central.abrir_chamado(uuid, uuid, uuid, text, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.abrir_chamado(uuid, uuid, uuid, text, text, jsonb) TO service_role;

CREATE FUNCTION central.avisar_resposta_do_suporte(p_autor_id uuid, p_chamado_id uuid, p_resposta text)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT central.avisar_com_ocorrencia(
    ARRAY[p_autor_id], NULL, 'resposta_do_suporte', p_chamado_id, 'resposta',
    'info', 'O suporte respondeu o seu chamado', left(p_resposta, 280), 'chamado:' || p_chamado_id::text)
$$;
REVOKE ALL ON FUNCTION central.avisar_resposta_do_suporte(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.avisar_resposta_do_suporte(uuid, uuid, text) TO service_role;

CREATE FUNCTION central.responder_chamado(p_chave uuid, p_autor_id uuid, p_chamado_id uuid, p_resposta text)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_chamado central.chamado;
BEGIN
  IF NOT central.abrir_comando_da_gestao(
    p_chave, p_autor_id, 'chamado', jsonb_build_object('resposta', p_resposta), p_chamado_id
  ) THEN
    RETURN;
  END IF;
  IF NOT EXISTS (
    SELECT 1
    FROM central.equipe_maxima em
    JOIN central.usuario u ON u.id = em.usuario_id
    WHERE em.usuario_id = p_autor_id AND em.ativo AND u.ativo AND em.papel = 'suporte'
  ) THEN
    RAISE EXCEPTION 'central.chamado: só o suporte responde chamado (D-999)'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT * INTO v_chamado FROM central.chamado WHERE id = p_chamado_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'central.chamado: o chamado % não existe', p_chamado_id
      USING ERRCODE = 'foreign_key_violation';
  END IF;
  IF v_chamado.situacao <> 'aberto' THEN
    RAISE EXCEPTION 'central.chamado: o chamado % já foi respondido', p_chamado_id
      USING ERRCODE = 'check_violation';
  END IF;
  UPDATE central.chamado
  SET situacao = 'respondido', resposta = p_resposta, respondido_por = p_autor_id, respondido_em = now()
  WHERE id = p_chamado_id;
  PERFORM central.avisar_resposta_do_suporte(v_chamado.autor_id, p_chamado_id, p_resposta);
END
$$;
REVOKE ALL ON FUNCTION central.responder_chamado(uuid, uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.responder_chamado(uuid, uuid, uuid, text) TO service_role;
