CREATE TABLE central.calendario_sanitario_item (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  documento_versao_id uuid NOT NULL,
  categoria_id uuid NOT NULL,
  mes smallint NOT NULL,
  produto_id uuid NOT NULL,
  dose numeric(12, 4) NOT NULL,
  unidade_dose text NOT NULL,
  obrigatorio boolean NOT NULL DEFAULT false,
  CONSTRAINT calendario_sanitario_item_pk PRIMARY KEY (id),
  CONSTRAINT calendario_sanitario_item_documento_versao_id_categoria_id_mes_produto_id_uq
    UNIQUE (documento_versao_id, categoria_id, mes, produto_id),
  CONSTRAINT calendario_sanitario_item_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT calendario_sanitario_item_documento_versao_id_fk FOREIGN KEY (documento_versao_id, fazenda_id)
    REFERENCES central.documento_versao (id, fazenda_id),
  CONSTRAINT calendario_sanitario_item_categoria_id_fk FOREIGN KEY (categoria_id) REFERENCES central.categoria_animal (id),
  CONSTRAINT calendario_sanitario_item_produto_id_fk FOREIGN KEY (produto_id, fazenda_id)
    REFERENCES central.insumo_fazenda (id, fazenda_id),
  CONSTRAINT calendario_sanitario_item_mes_ck CHECK (mes BETWEEN 1 AND 12),
  CONSTRAINT calendario_sanitario_item_dose_ck CHECK (dose > 0),
  CONSTRAINT calendario_sanitario_item_unidade_dose_ck CHECK (unidade_dose IN ('ml', 'g', 'dose'))
);

CREATE INDEX calendario_sanitario_item_fazenda_id_ix ON central.calendario_sanitario_item (fazenda_id);
CREATE INDEX calendario_sanitario_item_documento_versao_id_fazenda_id_ix
  ON central.calendario_sanitario_item (documento_versao_id, fazenda_id);
CREATE INDEX calendario_sanitario_item_categoria_id_ix ON central.calendario_sanitario_item (categoria_id);
CREATE INDEX calendario_sanitario_item_produto_id_fazenda_id_ix ON central.calendario_sanitario_item (produto_id, fazenda_id);

ALTER TABLE central.calendario_sanitario_item ENABLE ROW LEVEL SECURITY;

CREATE POLICY calendario_sanitario_item_le_por_vinculo ON central.calendario_sanitario_item
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));

CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.calendario_sanitario_item AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));

CREATE TRIGGER calendario_sanitario_item_confere_versao BEFORE INSERT OR UPDATE ON central.calendario_sanitario_item
  FOR EACH ROW EXECUTE FUNCTION central.documento_conteudo_conferir_versao('calendario_sanitario');
CREATE TRIGGER calendario_sanitario_item_recusa_delete BEFORE DELETE ON central.calendario_sanitario_item
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER calendario_sanitario_item_audita AFTER INSERT OR UPDATE ON central.calendario_sanitario_item
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();

CREATE VIEW central.calendario_sanitario_item_vigente WITH (security_invoker = true) AS
SELECT i.id, i.fazenda_id, d.id AS documento_id, d.ano, v.id AS documento_versao_id, v.numero AS versao_numero,
       v.vigente_desde, i.categoria_id, i.mes, i.produto_id, i.dose, i.unidade_dose, i.obrigatorio
FROM central.documento d
JOIN central.documento_versao v ON v.id = d.versao_publicada_id AND v.estado = 'publicada'
JOIN central.calendario_sanitario_item i ON i.documento_versao_id = v.id
WHERE d.tipo = 'calendario_sanitario';

REVOKE ALL ON central.calendario_sanitario_item, central.calendario_sanitario_item_vigente
  FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.calendario_sanitario_item, central.calendario_sanitario_item_vigente TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.calendario_sanitario_item TO service_role;
GRANT SELECT ON central.calendario_sanitario_item_vigente TO service_role;

CREATE TABLE central.trato_operacao (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  documento_versao_id uuid NOT NULL,
  nome text NOT NULL,
  insumo_id uuid NOT NULL,
  dose_kg_ha numeric(12, 3) NOT NULL,
  mes smallint NOT NULL,
  CONSTRAINT trato_operacao_pk PRIMARY KEY (id),
  CONSTRAINT trato_operacao_id_documento_versao_id_uq UNIQUE (id, documento_versao_id),
  CONSTRAINT trato_operacao_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT trato_operacao_documento_versao_id_fk FOREIGN KEY (documento_versao_id, fazenda_id)
    REFERENCES central.documento_versao (id, fazenda_id),
  CONSTRAINT trato_operacao_insumo_id_fk FOREIGN KEY (insumo_id, fazenda_id) REFERENCES central.insumo_fazenda (id, fazenda_id),
  CONSTRAINT trato_operacao_nome_ck CHECK (btrim(nome) <> ''),
  CONSTRAINT trato_operacao_dose_kg_ha_ck CHECK (dose_kg_ha > 0),
  CONSTRAINT trato_operacao_mes_ck CHECK (mes BETWEEN 1 AND 12)
);

CREATE INDEX trato_operacao_fazenda_id_ix ON central.trato_operacao (fazenda_id);
CREATE INDEX trato_operacao_documento_versao_id_fazenda_id_ix ON central.trato_operacao (documento_versao_id, fazenda_id);
CREATE INDEX trato_operacao_insumo_id_fazenda_id_ix ON central.trato_operacao (insumo_id, fazenda_id);

CREATE TABLE central.trato_operacao_pasto (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  documento_versao_id uuid NOT NULL,
  operacao_id uuid NOT NULL,
  pasto_id uuid NOT NULL,
  area_ha numeric(12, 4) NOT NULL,
  CONSTRAINT trato_operacao_pasto_pk PRIMARY KEY (id),
  CONSTRAINT trato_operacao_pasto_operacao_id_pasto_id_uq UNIQUE (operacao_id, pasto_id),
  CONSTRAINT trato_operacao_pasto_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT trato_operacao_pasto_documento_versao_id_fk FOREIGN KEY (documento_versao_id, fazenda_id)
    REFERENCES central.documento_versao (id, fazenda_id),
  CONSTRAINT trato_operacao_pasto_operacao_id_fk FOREIGN KEY (operacao_id, documento_versao_id)
    REFERENCES central.trato_operacao (id, documento_versao_id),
  CONSTRAINT trato_operacao_pasto_pasto_id_fk FOREIGN KEY (pasto_id, fazenda_id) REFERENCES central.pasto (id, fazenda_id),
  CONSTRAINT trato_operacao_pasto_area_ha_ck CHECK (area_ha > 0)
);

CREATE INDEX trato_operacao_pasto_fazenda_id_ix ON central.trato_operacao_pasto (fazenda_id);
CREATE INDEX trato_operacao_pasto_documento_versao_id_fazenda_id_ix
  ON central.trato_operacao_pasto (documento_versao_id, fazenda_id);
CREATE INDEX trato_operacao_pasto_operacao_id_documento_versao_id_ix
  ON central.trato_operacao_pasto (operacao_id, documento_versao_id);
CREATE INDEX trato_operacao_pasto_pasto_id_fazenda_id_ix ON central.trato_operacao_pasto (pasto_id, fazenda_id);

ALTER TABLE central.trato_operacao ENABLE ROW LEVEL SECURITY;
ALTER TABLE central.trato_operacao_pasto ENABLE ROW LEVEL SECURITY;

CREATE POLICY trato_operacao_le_por_vinculo ON central.trato_operacao
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));

CREATE POLICY trato_operacao_pasto_le_por_vinculo ON central.trato_operacao_pasto
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));

CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.trato_operacao AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));

CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.trato_operacao_pasto AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));

CREATE TRIGGER trato_operacao_confere_versao BEFORE INSERT OR UPDATE ON central.trato_operacao
  FOR EACH ROW EXECUTE FUNCTION central.documento_conteudo_conferir_versao('tratos');
CREATE TRIGGER trato_operacao_pasto_confere_versao BEFORE INSERT OR UPDATE ON central.trato_operacao_pasto
  FOR EACH ROW EXECUTE FUNCTION central.documento_conteudo_conferir_versao('tratos');
CREATE TRIGGER trato_operacao_recusa_delete BEFORE DELETE ON central.trato_operacao
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER trato_operacao_pasto_recusa_delete BEFORE DELETE ON central.trato_operacao_pasto
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER trato_operacao_audita AFTER INSERT OR UPDATE ON central.trato_operacao
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
CREATE TRIGGER trato_operacao_pasto_audita AFTER INSERT OR UPDATE ON central.trato_operacao_pasto
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();

CREATE VIEW central.trato_operacao_vigente WITH (security_invoker = true) AS
SELECT p.id, o.fazenda_id, d.id AS documento_id, d.ano, v.id AS documento_versao_id, v.numero AS versao_numero,
       v.vigente_desde, o.id AS operacao_id, o.nome, o.insumo_id, o.dose_kg_ha, o.mes, p.pasto_id, p.area_ha
FROM central.documento d
JOIN central.documento_versao v ON v.id = d.versao_publicada_id AND v.estado = 'publicada'
JOIN central.trato_operacao o ON o.documento_versao_id = v.id
JOIN central.trato_operacao_pasto p ON p.operacao_id = o.id AND p.documento_versao_id = v.id
WHERE d.tipo = 'tratos';

REVOKE ALL ON central.trato_operacao, central.trato_operacao_pasto, central.trato_operacao_vigente
  FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.trato_operacao, central.trato_operacao_pasto, central.trato_operacao_vigente TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.trato_operacao, central.trato_operacao_pasto TO service_role;
GRANT SELECT ON central.trato_operacao_vigente TO service_role;
