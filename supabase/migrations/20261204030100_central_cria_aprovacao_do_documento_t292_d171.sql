CREATE TABLE central.aprovacao_do_documento (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  documento_versao_id uuid NOT NULL,
  solicitante_id uuid NOT NULL,
  situacao text NOT NULL,
  comentario_solicitante text,
  comentario_decisao text,
  decidido_por uuid,
  decidido_em timestamptz,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT aprovacao_do_documento_pk PRIMARY KEY (id),
  CONSTRAINT aprovacao_do_documento_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT aprovacao_do_documento_versao_fk FOREIGN KEY (documento_versao_id, fazenda_id)
    REFERENCES central.documento_versao (id, fazenda_id),
  CONSTRAINT aprovacao_do_documento_solicitante_id_fk FOREIGN KEY (solicitante_id) REFERENCES central.usuario (id),
  CONSTRAINT aprovacao_do_documento_decidido_por_fk FOREIGN KEY (decidido_por) REFERENCES central.usuario (id),
  CONSTRAINT aprovacao_do_documento_situacao_ck CHECK (situacao IN ('pendente', 'aprovada', 'devolvida')),
  CONSTRAINT aprovacao_do_documento_decisao_ck CHECK (
    (situacao = 'pendente') = (decidido_por IS NULL AND decidido_em IS NULL)
  ),
  CONSTRAINT aprovacao_do_documento_outra_pessoa_ck CHECK (decidido_por IS NULL OR decidido_por <> solicitante_id),
  CONSTRAINT aprovacao_do_documento_devolucao_ck CHECK (
    situacao <> 'devolvida' OR (comentario_decisao IS NOT NULL AND btrim(comentario_decisao) <> '')
  )
);
CREATE INDEX aprovacao_do_documento_fazenda_id_ix ON central.aprovacao_do_documento (fazenda_id);
CREATE INDEX aprovacao_do_documento_versao_ix ON central.aprovacao_do_documento (documento_versao_id, fazenda_id);
CREATE INDEX aprovacao_do_documento_solicitante_id_ix ON central.aprovacao_do_documento (solicitante_id);
CREATE INDEX aprovacao_do_documento_decidido_por_ix ON central.aprovacao_do_documento (decidido_por)
  WHERE decidido_por IS NOT NULL;
CREATE UNIQUE INDEX aprovacao_do_documento_pendente_uq ON central.aprovacao_do_documento (documento_versao_id, fazenda_id)
  WHERE situacao = 'pendente';

ALTER TABLE central.aprovacao_do_documento ENABLE ROW LEVEL SECURITY;
CREATE POLICY aprovacao_do_documento_le_por_vinculo ON central.aprovacao_do_documento
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.aprovacao_do_documento AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER aprovacao_do_documento_recusa_delete BEFORE DELETE ON central.aprovacao_do_documento
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER aprovacao_do_documento_audita AFTER INSERT OR UPDATE ON central.aprovacao_do_documento
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
REVOKE ALL ON central.aprovacao_do_documento FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.aprovacao_do_documento TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.aprovacao_do_documento TO service_role;
