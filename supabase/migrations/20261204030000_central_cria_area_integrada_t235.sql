CREATE TABLE central.area_integrada (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  nome text NOT NULL,
  origem text NOT NULL,
  tipo text NOT NULL,
  area_ha numeric(10, 2) NOT NULL,
  kg_ms_por_ha numeric(10, 2) NOT NULL,
  meses jsonb NOT NULL,
  ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT area_integrada_pk PRIMARY KEY (id),
  CONSTRAINT area_integrada_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT area_integrada_nome_ck CHECK (btrim(nome) <> ''),
  CONSTRAINT area_integrada_origem_ck CHECK (btrim(origem) <> ''),
  CONSTRAINT area_integrada_tipo_ck CHECK (btrim(tipo) <> ''),
  CONSTRAINT area_integrada_area_ha_ck CHECK (area_ha > 0),
  CONSTRAINT area_integrada_kg_ms_por_ha_ck CHECK (kg_ms_por_ha >= 0),
  CONSTRAINT area_integrada_meses_ck CHECK (
    jsonb_typeof(meses) = 'array' AND jsonb_array_length(meses) = 12
  )
);
CREATE INDEX area_integrada_fazenda_id_ix ON central.area_integrada (fazenda_id);

ALTER TABLE central.area_integrada ENABLE ROW LEVEL SECURITY;
CREATE POLICY area_integrada_le_por_vinculo ON central.area_integrada
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.area_integrada AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER area_integrada_recusa_delete BEFORE DELETE ON central.area_integrada
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER area_integrada_audita AFTER INSERT OR UPDATE ON central.area_integrada
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
REVOKE ALL ON central.area_integrada FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.area_integrada TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.area_integrada TO service_role;
