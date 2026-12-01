CREATE TABLE central.pasto_parametro (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  pasto_id uuid NOT NULL,
  forrageira_id uuid NOT NULL,
  aee_fracao numeric(5, 4) NOT NULL,
  producao_potencial_kg_ms_ha numeric(10, 2),
  diferimento_kg_ms_ha numeric(10, 2),
  oferta_forragem_aguas numeric(6, 4),
  oferta_forragem_seca numeric(6, 4),
  justificativa text,
  autor_id uuid NOT NULL,
  ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pasto_parametro_pk PRIMARY KEY (id),
  CONSTRAINT pasto_parametro_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT pasto_parametro_pasto_id_fk FOREIGN KEY (pasto_id, fazenda_id) REFERENCES central.pasto (id, fazenda_id),
  CONSTRAINT pasto_parametro_forrageira_id_fk FOREIGN KEY (forrageira_id) REFERENCES central.forrageira (id),
  CONSTRAINT pasto_parametro_autor_id_fk FOREIGN KEY (autor_id) REFERENCES central.usuario (id),
  CONSTRAINT pasto_parametro_aee_fracao_ck CHECK (aee_fracao > 0 AND aee_fracao <= 1),
  CONSTRAINT pasto_parametro_producao_potencial_kg_ms_ha_ck CHECK (producao_potencial_kg_ms_ha > 0),
  CONSTRAINT pasto_parametro_diferimento_kg_ms_ha_ck CHECK (
    diferimento_kg_ms_ha >= 0
    AND (producao_potencial_kg_ms_ha IS NULL OR diferimento_kg_ms_ha <= producao_potencial_kg_ms_ha)
  ),
  CONSTRAINT pasto_parametro_oferta_forragem_aguas_ck CHECK (oferta_forragem_aguas > 0 AND oferta_forragem_aguas <= 1),
  CONSTRAINT pasto_parametro_oferta_forragem_seca_ck CHECK (oferta_forragem_seca > 0 AND oferta_forragem_seca <= 1),
  CONSTRAINT pasto_parametro_justificativa_ck CHECK (
    (
      producao_potencial_kg_ms_ha IS NULL AND diferimento_kg_ms_ha IS NULL
      AND oferta_forragem_aguas IS NULL AND oferta_forragem_seca IS NULL
    ) = (justificativa IS NULL)
    AND btrim(justificativa) <> ''
  )
);

CREATE INDEX pasto_parametro_fazenda_id_ix ON central.pasto_parametro (fazenda_id);
CREATE INDEX pasto_parametro_pasto_id_ix ON central.pasto_parametro (pasto_id, fazenda_id);
CREATE INDEX pasto_parametro_forrageira_id_ix ON central.pasto_parametro (forrageira_id);
CREATE INDEX pasto_parametro_autor_id_ix ON central.pasto_parametro (autor_id);
CREATE UNIQUE INDEX pasto_parametro_ativo_uq ON central.pasto_parametro (pasto_id) WHERE ativo;

CREATE TRIGGER pasto_parametro_recusa_delete BEFORE DELETE ON central.pasto_parametro
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();

ALTER TABLE central.pasto_parametro ENABLE ROW LEVEL SECURITY;

CREATE POLICY pasto_parametro_le_por_vinculo ON central.pasto_parametro
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));

REVOKE ALL ON central.pasto_parametro FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.pasto_parametro TO authenticated;
GRANT SELECT, INSERT ON central.pasto_parametro TO service_role;
GRANT UPDATE (ativo) ON central.pasto_parametro TO service_role;
