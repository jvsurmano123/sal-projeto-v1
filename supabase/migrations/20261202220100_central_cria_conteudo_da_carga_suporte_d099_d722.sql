CREATE TABLE central.carga_suporte_recomendacao (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  documento_versao_id uuid NOT NULL,
  pasto_id uuid,
  texto text NOT NULL,
  CONSTRAINT carga_suporte_recomendacao_pk PRIMARY KEY (id),
  CONSTRAINT carga_suporte_recomendacao_documento_versao_id_pasto_id_uq UNIQUE NULLS NOT DISTINCT (documento_versao_id, pasto_id),
  CONSTRAINT carga_suporte_recomendacao_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT carga_suporte_recomendacao_documento_versao_id_fk FOREIGN KEY (documento_versao_id, fazenda_id)
    REFERENCES central.documento_versao (id, fazenda_id),
  CONSTRAINT carga_suporte_recomendacao_pasto_id_fk FOREIGN KEY (pasto_id, fazenda_id) REFERENCES central.pasto (id, fazenda_id),
  CONSTRAINT carga_suporte_recomendacao_texto_ck CHECK (btrim(texto) <> '')
);

CREATE INDEX carga_suporte_recomendacao_fazenda_id_ix ON central.carga_suporte_recomendacao (fazenda_id);
CREATE INDEX carga_suporte_recomendacao_documento_versao_id_fazenda_id_ix
  ON central.carga_suporte_recomendacao (documento_versao_id, fazenda_id);
CREATE INDEX carga_suporte_recomendacao_pasto_id_fazenda_id_ix ON central.carga_suporte_recomendacao (pasto_id, fazenda_id)
  WHERE pasto_id IS NOT NULL;

CREATE TABLE central.carga_suporte_resultado (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  documento_versao_id uuid NOT NULL,
  pasto_id uuid,
  epoca text NOT NULL,
  dia_referencia date NOT NULL,
  situacao text NOT NULL,
  area_efetiva_ha numeric(12, 4) NOT NULL,
  cabecas integer,
  peso_medio_kg numeric(12, 3),
  origem_peso text,
  carga_kg_pv_ha numeric(12, 3),
  suporte_kg_pv_ha numeric(12, 3),
  relacao_carga_suporte numeric(10, 4),
  classificacao text,
  CONSTRAINT carga_suporte_resultado_pk PRIMARY KEY (id),
  CONSTRAINT carga_suporte_resultado_documento_versao_id_pasto_id_uq UNIQUE NULLS NOT DISTINCT (documento_versao_id, pasto_id),
  CONSTRAINT carga_suporte_resultado_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT carga_suporte_resultado_documento_versao_id_fk FOREIGN KEY (documento_versao_id, fazenda_id)
    REFERENCES central.documento_versao (id, fazenda_id),
  CONSTRAINT carga_suporte_resultado_pasto_id_fk FOREIGN KEY (pasto_id, fazenda_id) REFERENCES central.pasto (id, fazenda_id),
  CONSTRAINT carga_suporte_resultado_epoca_ck CHECK (epoca IN ('aguas', 'seca')),
  CONSTRAINT carga_suporte_resultado_situacao_ck CHECK (situacao IN ('fazenda', 'vazio', 'ocupado', 'vedado')),
  CONSTRAINT carga_suporte_resultado_situacao_fazenda_ck CHECK ((situacao = 'fazenda') = (pasto_id IS NULL)),
  CONSTRAINT carga_suporte_resultado_area_efetiva_ha_ck CHECK (area_efetiva_ha >= 0),
  CONSTRAINT carga_suporte_resultado_cabecas_ck CHECK (cabecas >= 0),
  CONSTRAINT carga_suporte_resultado_peso_medio_kg_ck CHECK (peso_medio_kg > 0),
  CONSTRAINT carga_suporte_resultado_origem_peso_ck CHECK (origem_peso IN ('pesagem', 'estimado')),
  CONSTRAINT carga_suporte_resultado_carga_kg_pv_ha_ck CHECK (carga_kg_pv_ha >= 0),
  CONSTRAINT carga_suporte_resultado_suporte_kg_pv_ha_ck CHECK (suporte_kg_pv_ha >= 0),
  CONSTRAINT carga_suporte_resultado_relacao_carga_suporte_ck CHECK (relacao_carga_suporte >= 0),
  CONSTRAINT carga_suporte_resultado_classificacao_ck CHECK (
    classificacao IN ('dentro_do_suporte', 'atencao', 'acima_do_suporte')
  ),
  CONSTRAINT carga_suporte_resultado_campos_da_situacao_ck CHECK (
    CASE situacao
      WHEN 'vazio' THEN suporte_kg_pv_ha IS NOT NULL AND cabecas IS NULL AND peso_medio_kg IS NULL AND origem_peso IS NULL
        AND carga_kg_pv_ha IS NULL AND relacao_carga_suporte IS NULL AND classificacao IS NULL
      WHEN 'vedado' THEN cabecas IS NOT NULL AND peso_medio_kg IS NULL AND origem_peso IS NULL AND carga_kg_pv_ha IS NULL
        AND suporte_kg_pv_ha IS NULL AND relacao_carga_suporte IS NULL AND classificacao IS NULL
      WHEN 'ocupado' THEN cabecas IS NOT NULL AND peso_medio_kg IS NOT NULL AND origem_peso IS NOT NULL
        AND carga_kg_pv_ha IS NOT NULL AND suporte_kg_pv_ha IS NOT NULL AND classificacao IS NOT NULL
      ELSE cabecas IS NOT NULL AND origem_peso IS NOT NULL AND carga_kg_pv_ha IS NOT NULL
        AND suporte_kg_pv_ha IS NOT NULL AND classificacao IS NOT NULL
    END
  ),
  CONSTRAINT carga_suporte_resultado_sem_suporte_ck CHECK (
    relacao_carga_suporte IS NOT NULL OR classificacao IS NULL OR classificacao = 'acima_do_suporte'
  )
);

CREATE INDEX carga_suporte_resultado_fazenda_id_ix ON central.carga_suporte_resultado (fazenda_id);
CREATE INDEX carga_suporte_resultado_documento_versao_id_fazenda_id_ix
  ON central.carga_suporte_resultado (documento_versao_id, fazenda_id);
CREATE INDEX carga_suporte_resultado_pasto_id_fazenda_id_ix ON central.carga_suporte_resultado (pasto_id, fazenda_id)
  WHERE pasto_id IS NOT NULL;

ALTER TABLE central.carga_suporte_recomendacao ENABLE ROW LEVEL SECURITY;
ALTER TABLE central.carga_suporte_resultado ENABLE ROW LEVEL SECURITY;

CREATE POLICY carga_suporte_recomendacao_le_por_vinculo ON central.carga_suporte_recomendacao
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));

CREATE POLICY carga_suporte_resultado_le_por_vinculo ON central.carga_suporte_resultado
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));

CREATE TRIGGER carga_suporte_recomendacao_confere_versao BEFORE INSERT OR UPDATE ON central.carga_suporte_recomendacao
  FOR EACH ROW EXECUTE FUNCTION central.documento_conteudo_conferir_versao('carga_suporte');
CREATE TRIGGER carga_suporte_resultado_confere_versao BEFORE INSERT OR UPDATE ON central.carga_suporte_resultado
  FOR EACH ROW EXECUTE FUNCTION central.documento_conteudo_conferir_versao('carga_suporte');
CREATE TRIGGER carga_suporte_recomendacao_recusa_delete BEFORE DELETE ON central.carga_suporte_recomendacao
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER carga_suporte_resultado_recusa_delete BEFORE DELETE ON central.carga_suporte_resultado
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();

REVOKE ALL ON central.carga_suporte_recomendacao, central.carga_suporte_resultado FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.carga_suporte_recomendacao, central.carga_suporte_resultado TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.carga_suporte_recomendacao, central.carga_suporte_resultado TO service_role;
