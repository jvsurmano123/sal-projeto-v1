CREATE TABLE central.evento (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  tipo text NOT NULL,
  dia_fato date NOT NULL,
  registrado_em timestamptz NOT NULL,
  sincronizado_em timestamptz NOT NULL DEFAULT now(),
  autor_id uuid NOT NULL,
  origem text NOT NULL,
  aparelho_id text,
  versoes_conhecidas jsonb NOT NULL DEFAULT '{}',
  payload jsonb NOT NULL,
  payload_versao integer NOT NULL,
  situacao text NOT NULL,
  corrige_evento_id uuid,
  anula_evento_id uuid,
  regra_versao text NOT NULL,
  CONSTRAINT evento_pk PRIMARY KEY (id),
  CONSTRAINT evento_id_fazenda_id_uq UNIQUE (id, fazenda_id),
  CONSTRAINT evento_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT evento_autor_id_fk FOREIGN KEY (autor_id) REFERENCES central.usuario (id),
  CONSTRAINT evento_corrige_evento_id_fk FOREIGN KEY (corrige_evento_id, fazenda_id) REFERENCES central.evento (id, fazenda_id),
  CONSTRAINT evento_anula_evento_id_fk FOREIGN KEY (anula_evento_id, fazenda_id) REFERENCES central.evento (id, fazenda_id),
  CONSTRAINT evento_tipo_ck CHECK (
    tipo IN (
      'lote_criado', 'compra', 'venda', 'abate', 'transferencia', 'transferencia_fazenda', 'nascimento',
      'morte', 'desmama', 'mudanca_categoria', 'pesagem', 'cocho_configurado', 'distribuicao', 'batida',
      'estoque_entrada', 'estoque_baixa', 'estoque_ajuste', 'aplicacao_sanitaria', 'trato_executado',
      'avaliacao_pasto', 'chuva', 'vedacao', 'lote_encerrado', 'contagem_ajustada', 'correcao', 'anulacao'
    )
  ),
  CONSTRAINT evento_origem_ck CHECK (
    origem IN ('app_campo', 'central', 'visita_consultor', 'api', 'agente', 'ia_sugerido', 'migracao')
  ),
  CONSTRAINT evento_situacao_ck CHECK (
    situacao IN ('aceito', 'em_revisao', 'aguardando_aprovacao', 'rejeitado', 'anulado')
  ),
  CONSTRAINT evento_payload_versao_ck CHECK (payload_versao >= 1),
  CONSTRAINT evento_payload_ck CHECK (jsonb_typeof(payload) = 'object'),
  CONSTRAINT evento_versoes_conhecidas_ck CHECK (jsonb_typeof(versoes_conhecidas) = 'object')
);

CREATE INDEX evento_fazenda_id_dia_fato_ix ON central.evento (fazenda_id, dia_fato, id);
CREATE INDEX evento_fazenda_id_tipo_dia_fato_ix ON central.evento (fazenda_id, tipo, dia_fato);
CREATE INDEX evento_autor_id_ix ON central.evento (autor_id);
CREATE INDEX evento_corrige_evento_id_ix ON central.evento (corrige_evento_id, fazenda_id) WHERE corrige_evento_id IS NOT NULL;
CREATE INDEX evento_anula_evento_id_ix ON central.evento (anula_evento_id, fazenda_id) WHERE anula_evento_id IS NOT NULL;

CREATE FUNCTION central.evento_recusar_update() RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF (to_jsonb(NEW) - 'situacao') IS DISTINCT FROM (to_jsonb(OLD) - 'situacao') THEN
    RAISE EXCEPTION 'central.evento é imutável: só a situação muda; corrija ou anule com outro evento (D-709)'
      USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END
$$;

REVOKE ALL ON FUNCTION central.evento_recusar_update() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER evento_recusa_update BEFORE UPDATE ON central.evento
  FOR EACH ROW EXECUTE FUNCTION central.evento_recusar_update();
CREATE TRIGGER evento_recusa_delete BEFORE DELETE ON central.evento
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();

ALTER TABLE central.evento ENABLE ROW LEVEL SECURITY;

CREATE POLICY evento_le_por_vinculo ON central.evento
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));

REVOKE ALL ON central.evento FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.evento TO authenticated;
GRANT SELECT, INSERT ON central.evento TO service_role;
GRANT UPDATE (situacao) ON central.evento TO service_role;
