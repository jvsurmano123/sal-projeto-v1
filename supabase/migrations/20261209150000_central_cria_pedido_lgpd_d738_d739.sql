CREATE TABLE central.pedido_lgpd (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  titular_id uuid NOT NULL,
  pedido_por_id uuid NOT NULL,
  tipo text NOT NULL,
  pedido_em timestamptz NOT NULL DEFAULT now(),
  prazo_em timestamptz NOT NULL,
  situacao text NOT NULL DEFAULT 'aberto',
  atendido_em timestamptz,
  atendido_por_id uuid,
  resumo text,
  CONSTRAINT pedido_lgpd_pk PRIMARY KEY (id),
  CONSTRAINT pedido_lgpd_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT pedido_lgpd_titular_id_fk FOREIGN KEY (titular_id) REFERENCES central.usuario (id),
  CONSTRAINT pedido_lgpd_pedido_por_id_fk FOREIGN KEY (pedido_por_id) REFERENCES central.usuario (id),
  CONSTRAINT pedido_lgpd_atendido_por_id_fk FOREIGN KEY (atendido_por_id) REFERENCES central.usuario (id),
  CONSTRAINT pedido_lgpd_tipo_ck CHECK (tipo IN ('copia', 'exclusao')),
  CONSTRAINT pedido_lgpd_situacao_ck CHECK (situacao IN ('aberto', 'atendido', 'recusado')),
  CONSTRAINT pedido_lgpd_prazo_ck CHECK (prazo_em >= pedido_em),
  CONSTRAINT pedido_lgpd_atendido_tem_data_ck CHECK ((situacao = 'aberto') = (atendido_em IS NULL))
);
CREATE INDEX pedido_lgpd_fazenda_id_ix ON central.pedido_lgpd (fazenda_id);
CREATE INDEX pedido_lgpd_titular_id_ix ON central.pedido_lgpd (titular_id);
CREATE INDEX pedido_lgpd_pedido_por_id_ix ON central.pedido_lgpd (pedido_por_id);
CREATE INDEX pedido_lgpd_atendido_por_id_ix ON central.pedido_lgpd (atendido_por_id);
CREATE UNIQUE INDEX pedido_lgpd_aberto_uq ON central.pedido_lgpd (fazenda_id, titular_id, tipo)
  WHERE situacao = 'aberto';

ALTER TABLE central.pedido_lgpd ENABLE ROW LEVEL SECURITY;
ALTER TABLE central.pedido_lgpd FORCE ROW LEVEL SECURITY;
CREATE POLICY pedido_lgpd_le_pelo_titular_ou_admin ON central.pedido_lgpd
  FOR SELECT TO authenticated
  USING (
    titular_id = (SELECT auth.uid())
    OR pedido_por_id = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1 FROM central.usuario_fazenda uf
      WHERE uf.fazenda_id = pedido_lgpd.fazenda_id
        AND uf.usuario_id = (SELECT auth.uid())
        AND uf.perfil = 'admin'
    )
  );
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.pedido_lgpd AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER pedido_lgpd_recusa_delete BEFORE DELETE ON central.pedido_lgpd
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
REVOKE ALL ON central.pedido_lgpd FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.pedido_lgpd TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.pedido_lgpd TO service_role;
