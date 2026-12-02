CREATE TABLE central.entrega (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  documento_versao_id uuid NOT NULL,
  arquivo_caminho text NOT NULL,
  arquivo_sha256 text NOT NULL,
  arquivo_bytes bigint NOT NULL,
  entregue_por uuid NOT NULL,
  entregue_em timestamptz NOT NULL DEFAULT now(),
  comentario_consultor text,
  revisao_de_entrega_id uuid,
  CONSTRAINT entrega_pk PRIMARY KEY (id),
  CONSTRAINT entrega_id_fazenda_id_uq UNIQUE (id, fazenda_id),
  CONSTRAINT entrega_arquivo_caminho_uq UNIQUE (arquivo_caminho),
  CONSTRAINT entrega_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT entrega_documento_versao_id_fk FOREIGN KEY (documento_versao_id, fazenda_id)
    REFERENCES central.documento_versao (id, fazenda_id),
  CONSTRAINT entrega_entregue_por_fk FOREIGN KEY (entregue_por) REFERENCES central.usuario (id),
  CONSTRAINT entrega_revisao_de_entrega_id_fk FOREIGN KEY (revisao_de_entrega_id, fazenda_id)
    REFERENCES central.entrega (id, fazenda_id),
  CONSTRAINT entrega_arquivo_caminho_ck CHECK (arquivo_caminho = fazenda_id::text || '/' || id::text || '.pdf'),
  CONSTRAINT entrega_arquivo_sha256_ck CHECK (arquivo_sha256 ~ '^[0-9a-f]{64}$'),
  CONSTRAINT entrega_arquivo_bytes_ck CHECK (arquivo_bytes > 0),
  CONSTRAINT entrega_comentario_consultor_ck CHECK (btrim(comentario_consultor) <> ''),
  CONSTRAINT entrega_revisao_de_entrega_id_ck CHECK (revisao_de_entrega_id <> id)
);

CREATE INDEX entrega_fazenda_id_ix ON central.entrega (fazenda_id);
CREATE INDEX entrega_documento_versao_id_fazenda_id_ix ON central.entrega (documento_versao_id, fazenda_id);
CREATE INDEX entrega_entregue_por_ix ON central.entrega (entregue_por);
CREATE INDEX entrega_revisao_de_entrega_id_fazenda_id_ix ON central.entrega (revisao_de_entrega_id, fazenda_id)
  WHERE revisao_de_entrega_id IS NOT NULL;

ALTER TABLE central.entrega ENABLE ROW LEVEL SECURITY;

CREATE POLICY entrega_le_por_vinculo ON central.entrega
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));

CREATE TRIGGER entrega_recusa_delete BEFORE DELETE ON central.entrega
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();

REVOKE ALL ON central.entrega FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.entrega TO authenticated;
GRANT SELECT, INSERT ON central.entrega TO service_role;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('entrega', 'entrega', false, 20971520, ARRAY['application/pdf']);

CREATE POLICY entrega_pdf_le_por_vinculo ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'entrega'
    AND EXISTS (SELECT 1 FROM central.entrega e WHERE e.arquivo_caminho = objects.name)
  );
