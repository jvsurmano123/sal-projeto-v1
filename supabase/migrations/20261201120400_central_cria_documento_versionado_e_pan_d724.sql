CREATE TABLE central.documento (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  tipo text NOT NULL,
  ano integer,
  estado text NOT NULL DEFAULT 'rascunho',
  versao_publicada_id uuid,
  travado_por uuid,
  travado_em timestamptz,
  requer_aprovacao boolean NOT NULL DEFAULT false,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT documento_pk PRIMARY KEY (id),
  CONSTRAINT documento_id_fazenda_id_uq UNIQUE (id, fazenda_id),
  CONSTRAINT documento_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT documento_travado_por_fk FOREIGN KEY (travado_por) REFERENCES central.usuario (id),
  CONSTRAINT documento_tipo_ck CHECK (
    tipo IN (
      'projecao_rebanho', 'pan', 'plano_tatico', 'dieta_planejada', 'calendario_sanitario', 'tratos',
      'planejamento_alimentar', 'metas', 'fechamento_consumo', 'carga_suporte', 'relatorio_visita',
      'retrospectiva', 'dossie_credito'
    )
  ),
  CONSTRAINT documento_estado_ck CHECK (estado IN ('rascunho', 'publicado')),
  CONSTRAINT documento_ano_ck CHECK (ano BETWEEN 2000 AND 2100),
  CONSTRAINT documento_publicado_ck CHECK ((estado = 'publicado') = (versao_publicada_id IS NOT NULL)),
  CONSTRAINT documento_travado_ck CHECK ((travado_por IS NULL) = (travado_em IS NULL))
);

CREATE INDEX documento_fazenda_id_tipo_ix ON central.documento (fazenda_id, tipo, ano);
CREATE INDEX documento_travado_por_ix ON central.documento (travado_por) WHERE travado_por IS NOT NULL;

CREATE TABLE central.documento_versao (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  documento_id uuid NOT NULL,
  numero integer NOT NULL,
  estado text NOT NULL DEFAULT 'rascunho',
  vigente_desde date,
  publicado_por uuid,
  publicado_em timestamptz,
  padrao_versoes jsonb NOT NULL DEFAULT '{}',
  regra_versao text,
  resumo_impacto text,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT documento_versao_pk PRIMARY KEY (id),
  CONSTRAINT documento_versao_id_fazenda_id_uq UNIQUE (id, fazenda_id),
  CONSTRAINT documento_versao_id_documento_id_uq UNIQUE (id, documento_id),
  CONSTRAINT documento_versao_documento_id_numero_uq UNIQUE (documento_id, numero),
  CONSTRAINT documento_versao_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT documento_versao_documento_id_fk FOREIGN KEY (documento_id, fazenda_id) REFERENCES central.documento (id, fazenda_id),
  CONSTRAINT documento_versao_publicado_por_fk FOREIGN KEY (publicado_por) REFERENCES central.usuario (id),
  CONSTRAINT documento_versao_numero_ck CHECK (numero >= 1),
  CONSTRAINT documento_versao_estado_ck CHECK (estado IN ('rascunho', 'em_aprovacao', 'publicada')),
  CONSTRAINT documento_versao_publicada_ck CHECK (
    (estado = 'publicada') = (vigente_desde IS NOT NULL AND publicado_por IS NOT NULL AND publicado_em IS NOT NULL)
  ),
  CONSTRAINT documento_versao_padrao_versoes_ck CHECK (jsonb_typeof(padrao_versoes) = 'object')
);

CREATE INDEX documento_versao_fazenda_id_ix ON central.documento_versao (fazenda_id);
CREATE INDEX documento_versao_documento_id_fazenda_id_ix ON central.documento_versao (documento_id, fazenda_id);
CREATE INDEX documento_versao_publicado_por_ix ON central.documento_versao (publicado_por) WHERE publicado_por IS NOT NULL;

ALTER TABLE central.documento
  ADD CONSTRAINT documento_versao_publicada_id_fk
  FOREIGN KEY (versao_publicada_id, id) REFERENCES central.documento_versao (id, documento_id);

CREATE INDEX documento_versao_publicada_id_ix ON central.documento (versao_publicada_id, id) WHERE versao_publicada_id IS NOT NULL;

CREATE TABLE central.pan_item (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  documento_versao_id uuid NOT NULL,
  categoria_id uuid NOT NULL,
  mes smallint NOT NULL,
  suplemento_id uuid,
  sem_suplementacao boolean NOT NULL DEFAULT false,
  g_cab_dia numeric(10, 2),
  CONSTRAINT pan_item_pk PRIMARY KEY (id),
  CONSTRAINT pan_item_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT pan_item_documento_versao_id_fk FOREIGN KEY (documento_versao_id, fazenda_id) REFERENCES central.documento_versao (id, fazenda_id),
  CONSTRAINT pan_item_documento_versao_id_categoria_id_mes_uq UNIQUE (documento_versao_id, categoria_id, mes),
  CONSTRAINT pan_item_mes_ck CHECK (mes BETWEEN 1 AND 12),
  CONSTRAINT pan_item_g_cab_dia_ck CHECK (g_cab_dia >= 0),
  CONSTRAINT pan_item_suplementacao_ck CHECK (
    (sem_suplementacao AND suplemento_id IS NULL AND g_cab_dia IS NULL)
    OR (NOT sem_suplementacao AND suplemento_id IS NOT NULL AND g_cab_dia IS NOT NULL)
  )
);

CREATE INDEX pan_item_fazenda_id_ix ON central.pan_item (fazenda_id);
CREATE INDEX pan_item_documento_versao_id_fazenda_id_ix ON central.pan_item (documento_versao_id, fazenda_id);

ALTER TABLE central.documento ENABLE ROW LEVEL SECURITY;
ALTER TABLE central.documento_versao ENABLE ROW LEVEL SECURITY;
ALTER TABLE central.pan_item ENABLE ROW LEVEL SECURITY;

CREATE POLICY documento_le_por_vinculo ON central.documento
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));

CREATE POLICY documento_versao_le_por_vinculo ON central.documento_versao
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));

CREATE POLICY pan_item_le_por_vinculo ON central.pan_item
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));

CREATE TRIGGER documento_recusa_delete BEFORE DELETE ON central.documento
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER documento_versao_recusa_delete BEFORE DELETE ON central.documento_versao
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER pan_item_recusa_delete BEFORE DELETE ON central.pan_item
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();

REVOKE ALL ON central.documento, central.documento_versao, central.pan_item FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.documento, central.documento_versao, central.pan_item TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.documento, central.documento_versao, central.pan_item TO service_role;
