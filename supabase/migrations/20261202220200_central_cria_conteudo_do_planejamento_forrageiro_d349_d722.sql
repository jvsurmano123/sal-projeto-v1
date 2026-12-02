CREATE TABLE central.planejamento_alimentar_lote (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  documento_versao_id uuid NOT NULL,
  lote_id uuid NOT NULL,
  curva_ganho_id uuid,
  peso_saida_kg numeric(12, 3),
  CONSTRAINT planejamento_alimentar_lote_pk PRIMARY KEY (id),
  CONSTRAINT planejamento_alimentar_lote_documento_versao_id_lote_id_uq UNIQUE (documento_versao_id, lote_id),
  CONSTRAINT planejamento_alimentar_lote_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT planejamento_alimentar_lote_documento_versao_id_fk FOREIGN KEY (documento_versao_id, fazenda_id)
    REFERENCES central.documento_versao (id, fazenda_id),
  CONSTRAINT planejamento_alimentar_lote_lote_id_fk FOREIGN KEY (lote_id, fazenda_id) REFERENCES central.lote (id, fazenda_id),
  CONSTRAINT planejamento_alimentar_lote_curva_ganho_id_fk FOREIGN KEY (curva_ganho_id) REFERENCES central.curva_ganho (id),
  CONSTRAINT planejamento_alimentar_lote_peso_saida_kg_ck CHECK (peso_saida_kg > 0),
  CONSTRAINT planejamento_alimentar_lote_peso_saida_com_curva_ck CHECK (curva_ganho_id IS NOT NULL OR peso_saida_kg IS NULL)
);

CREATE INDEX planejamento_alimentar_lote_fazenda_id_ix ON central.planejamento_alimentar_lote (fazenda_id);
CREATE INDEX planejamento_alimentar_lote_documento_versao_id_fazenda_id_ix
  ON central.planejamento_alimentar_lote (documento_versao_id, fazenda_id);
CREATE INDEX planejamento_alimentar_lote_lote_id_fazenda_id_ix ON central.planejamento_alimentar_lote (lote_id, fazenda_id);
CREATE INDEX planejamento_alimentar_lote_curva_ganho_id_ix ON central.planejamento_alimentar_lote (curva_ganho_id)
  WHERE curva_ganho_id IS NOT NULL;

CREATE TABLE central.planejamento_alimentar_resultado (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  documento_versao_id uuid NOT NULL,
  epoca text NOT NULL,
  oferta_kg_ms numeric(16, 3) NOT NULL,
  demanda_kg_ms numeric(16, 3) NOT NULL,
  saldo_kg_ms numeric(16, 3) NOT NULL,
  origem_peso text NOT NULL,
  silagem_deficit_kg_ms numeric(16, 3),
  silagem_toneladas numeric(14, 3),
  silagem_hectares numeric(12, 4),
  CONSTRAINT planejamento_alimentar_resultado_pk PRIMARY KEY (id),
  CONSTRAINT planejamento_alimentar_resultado_documento_versao_id_epoca_uq UNIQUE (documento_versao_id, epoca),
  CONSTRAINT planejamento_alimentar_resultado_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT planejamento_alimentar_resultado_documento_versao_id_fk FOREIGN KEY (documento_versao_id, fazenda_id)
    REFERENCES central.documento_versao (id, fazenda_id),
  CONSTRAINT planejamento_alimentar_resultado_epoca_ck CHECK (epoca IN ('aguas', 'seca')),
  CONSTRAINT planejamento_alimentar_resultado_oferta_kg_ms_ck CHECK (oferta_kg_ms >= 0),
  CONSTRAINT planejamento_alimentar_resultado_demanda_kg_ms_ck CHECK (demanda_kg_ms >= 0),
  CONSTRAINT planejamento_alimentar_resultado_origem_peso_ck CHECK (origem_peso IN ('pesagem', 'estimado')),
  CONSTRAINT planejamento_alimentar_resultado_silagem_ck CHECK (
    (silagem_deficit_kg_ms IS NULL AND silagem_toneladas IS NULL AND silagem_hectares IS NULL)
    OR (
      silagem_deficit_kg_ms IS NOT NULL AND silagem_toneladas IS NOT NULL AND silagem_hectares IS NOT NULL
      AND silagem_deficit_kg_ms > 0 AND silagem_toneladas > 0 AND silagem_hectares > 0 AND saldo_kg_ms < 0
    )
  )
);

CREATE INDEX planejamento_alimentar_resultado_fazenda_id_ix ON central.planejamento_alimentar_resultado (fazenda_id);
CREATE INDEX planejamento_alimentar_resultado_versao_id_fazenda_id_ix
  ON central.planejamento_alimentar_resultado (documento_versao_id, fazenda_id);

ALTER TABLE central.planejamento_alimentar_lote ENABLE ROW LEVEL SECURITY;
ALTER TABLE central.planejamento_alimentar_resultado ENABLE ROW LEVEL SECURITY;

CREATE POLICY planejamento_alimentar_lote_le_por_vinculo ON central.planejamento_alimentar_lote
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));

CREATE POLICY planejamento_alimentar_resultado_le_por_vinculo ON central.planejamento_alimentar_resultado
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));

CREATE TRIGGER planejamento_alimentar_lote_confere_versao BEFORE INSERT OR UPDATE ON central.planejamento_alimentar_lote
  FOR EACH ROW EXECUTE FUNCTION central.documento_conteudo_conferir_versao('planejamento_alimentar');
CREATE TRIGGER planejamento_alimentar_resultado_confere_versao BEFORE INSERT OR UPDATE ON central.planejamento_alimentar_resultado
  FOR EACH ROW EXECUTE FUNCTION central.documento_conteudo_conferir_versao('planejamento_alimentar');
CREATE TRIGGER planejamento_alimentar_lote_recusa_delete BEFORE DELETE ON central.planejamento_alimentar_lote
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER planejamento_alimentar_resultado_recusa_delete BEFORE DELETE ON central.planejamento_alimentar_resultado
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();

REVOKE ALL ON central.planejamento_alimentar_lote, central.planejamento_alimentar_resultado
  FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.planejamento_alimentar_lote, central.planejamento_alimentar_resultado TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.planejamento_alimentar_lote, central.planejamento_alimentar_resultado TO service_role;
