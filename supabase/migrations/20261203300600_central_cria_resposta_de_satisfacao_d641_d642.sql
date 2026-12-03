CREATE TABLE central.resposta_de_satisfacao (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  cliente_id uuid NOT NULL,
  versao integer NOT NULL,
  nota smallint NOT NULL,
  comentario text NOT NULL,
  respondente_id uuid NOT NULL,
  respondido_em timestamptz NOT NULL,
  trimestre text NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT resposta_de_satisfacao_pk PRIMARY KEY (id),
  CONSTRAINT resposta_de_satisfacao_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT resposta_de_satisfacao_cliente_id_fk FOREIGN KEY (cliente_id) REFERENCES central.cliente (id),
  CONSTRAINT resposta_de_satisfacao_respondente_id_fk FOREIGN KEY (respondente_id) REFERENCES central.usuario (id),
  CONSTRAINT resposta_de_satisfacao_versao_ck CHECK (versao = 1),
  CONSTRAINT resposta_de_satisfacao_nota_ck CHECK (nota BETWEEN 0 AND 10),
  CONSTRAINT resposta_de_satisfacao_comentario_ck CHECK (char_length(comentario) <= 2000),
  CONSTRAINT resposta_de_satisfacao_trimestre_ck CHECK (trimestre ~ '^\d{4}-T[1-4]$')
);
CREATE UNIQUE INDEX resposta_de_satisfacao_uma_por_trimestre_uq
  ON central.resposta_de_satisfacao (cliente_id, respondente_id, trimestre);
CREATE INDEX resposta_de_satisfacao_fazenda_id_ix ON central.resposta_de_satisfacao (fazenda_id);
CREATE INDEX resposta_de_satisfacao_respondente_id_ix ON central.resposta_de_satisfacao (respondente_id);

ALTER TABLE central.resposta_de_satisfacao ENABLE ROW LEVEL SECURITY;
CREATE POLICY resposta_de_satisfacao_le_quem_pode ON central.resposta_de_satisfacao
  FOR SELECT TO authenticated
  USING (
    respondente_id = (SELECT auth.uid())
    OR fazenda_id IN (
      SELECT vf.fazenda_id FROM central.vinculo_fazenda vf
      WHERE vf.usuario_id = (SELECT auth.uid()) AND vf.papel_vinculo IN ('gestor_regiao', 'diretoria')
    )
  );
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.resposta_de_satisfacao AS RESTRICTIVE
  FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER resposta_de_satisfacao_recusa_delete BEFORE DELETE ON central.resposta_de_satisfacao
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER resposta_de_satisfacao_audita AFTER INSERT OR UPDATE ON central.resposta_de_satisfacao
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
REVOKE ALL ON central.resposta_de_satisfacao FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.resposta_de_satisfacao TO authenticated;
GRANT SELECT, INSERT ON central.resposta_de_satisfacao TO service_role;

CREATE FUNCTION central.guardar_resposta_de_satisfacao(
  p_chave uuid, p_autor_id uuid, p_versao_esperada integer, p_conteudo jsonb, p_linha jsonb
)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_linha central.resposta_de_satisfacao;
  v_fazenda central.fazenda;
BEGIN
  IF NOT central.abrir_comando_da_gestao(p_chave, p_autor_id, 'resposta_de_satisfacao', p_conteudo, (p_linha ->> 'id')::uuid) THEN
    RETURN;
  END IF;
  IF p_versao_esperada <> 0 THEN
    RAISE EXCEPTION 'central.resposta_de_satisfacao: a resposta não muda depois de enviada' USING ERRCODE = 'check_violation';
  END IF;
  SELECT * INTO STRICT v_fazenda FROM central.fazenda WHERE id = (p_linha ->> 'fazenda_id')::uuid;
  v_linha := jsonb_populate_record(NULL::central.resposta_de_satisfacao, p_linha || jsonb_build_object(
    'cliente_id', v_fazenda.cliente_id,
    'trimestre', to_char(((p_linha ->> 'respondido_em')::timestamptz AT TIME ZONE v_fazenda.fuso), 'YYYY-"T"Q'),
    'criado_em', now()
  ));
  INSERT INTO central.resposta_de_satisfacao SELECT v_linha.*;
END
$$;

REVOKE ALL ON FUNCTION central.guardar_resposta_de_satisfacao(uuid, uuid, integer, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.guardar_resposta_de_satisfacao(uuid, uuid, integer, jsonb, jsonb) TO service_role;
