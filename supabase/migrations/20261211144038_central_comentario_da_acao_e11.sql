CREATE TABLE central.acao_comentario (
  id uuid NOT NULL,
  acao_id uuid NOT NULL,
  versao integer NOT NULL DEFAULT 1,
  autor_id uuid NOT NULL,
  texto text NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT acao_comentario_pk PRIMARY KEY (id),
  CONSTRAINT acao_comentario_acao_id_fk FOREIGN KEY (acao_id) REFERENCES central.acao_do_plano (id),
  CONSTRAINT acao_comentario_autor_id_fk FOREIGN KEY (autor_id) REFERENCES central.usuario (id),
  CONSTRAINT acao_comentario_versao_ck CHECK (versao = 1),
  CONSTRAINT acao_comentario_texto_ck CHECK (btrim(texto) <> '')
);
CREATE INDEX acao_comentario_acao_id_criado_em_ix ON central.acao_comentario (acao_id, criado_em);
CREATE INDEX acao_comentario_autor_id_ix ON central.acao_comentario (autor_id);

ALTER TABLE central.acao_comentario ENABLE ROW LEVEL SECURITY;
CREATE POLICY acao_comentario_le_quem_pode ON central.acao_comentario
  FOR SELECT TO authenticated
  USING (acao_id IN (SELECT a.id FROM central.acao_do_plano a));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.acao_comentario AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER acao_comentario_recusa_delete BEFORE DELETE ON central.acao_comentario
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER acao_comentario_audita AFTER INSERT ON central.acao_comentario
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
REVOKE ALL ON central.acao_comentario FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.acao_comentario TO authenticated;
GRANT SELECT, INSERT ON central.acao_comentario TO service_role;

CREATE FUNCTION central.guardar_comentario_da_acao(
  p_chave uuid,
  p_autor_id uuid,
  p_versao_esperada integer,
  p_conteudo jsonb,
  p_linha jsonb
)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_acao_id uuid := (p_linha ->> 'acao_id')::uuid;
BEGIN
  IF NOT central.abrir_comando_da_gestao(p_chave, p_autor_id, 'acao_comentario', p_conteudo, (p_linha ->> 'id')::uuid) THEN
    RETURN;
  END IF;
  IF p_versao_esperada <> 0 THEN
    RAISE EXCEPTION 'central.acao_comentario: comentário não é editável' USING ERRCODE = 'check_violation';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM central.acao_do_plano a
    WHERE a.id = v_acao_id AND (
      EXISTS (
        SELECT 1 FROM central.vinculo_fazenda vf
        WHERE vf.usuario_id = p_autor_id AND vf.fazenda_id = a.fazenda_id
          AND vf.papel_vinculo IN ('dono_cliente', 'consultor_responsavel', 'consultor_secundario', 'gestor_regiao',
            'diretoria', 'diretoria_tecnica')
      )
      OR EXISTS (
        SELECT 1 FROM central.usuario_fazenda uf
        WHERE uf.usuario_id = p_autor_id AND uf.fazenda_id = a.fazenda_id AND uf.ativo
          AND (
            uf.perfil IN ('admin', 'gerente')
            OR a.responsavel_id = p_autor_id
            OR (uf.perfil = 'capataz' AND a.retiro_id IS NOT NULL AND a.retiro_id = ANY (uf.retiros))
          )
      )
    )
  ) THEN
    RAISE EXCEPTION 'central.acao_comentario: o autor não pode ver a ação'
      USING ERRCODE = 'foreign_key_violation';
  END IF;
  INSERT INTO central.acao_comentario (id, acao_id, versao, autor_id, texto, criado_em)
  VALUES ((p_linha ->> 'id')::uuid, v_acao_id, 1, p_autor_id, p_linha ->> 'texto', now());
END
$$;

REVOKE ALL ON FUNCTION central.guardar_comentario_da_acao(uuid, uuid, integer, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.guardar_comentario_da_acao(uuid, uuid, integer, jsonb, jsonb) TO service_role;
