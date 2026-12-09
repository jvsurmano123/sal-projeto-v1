ALTER TABLE central.aviso_do_usuario ADD COLUMN ocorrencia text NOT NULL DEFAULT '';
ALTER TABLE central.aviso_do_usuario ADD COLUMN assunto text;

CREATE TABLE central.entrega_do_aviso (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  aviso_id uuid NOT NULL,
  canal text NOT NULL,
  situacao text NOT NULL DEFAULT 'pendente',
  tentativas integer NOT NULL DEFAULT 0,
  erro text,
  enviado_em timestamptz,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT entrega_do_aviso_pk PRIMARY KEY (id),
  CONSTRAINT entrega_do_aviso_aviso_id_canal_uq UNIQUE (aviso_id, canal),
  CONSTRAINT entrega_do_aviso_aviso_id_fk FOREIGN KEY (aviso_id) REFERENCES central.aviso_do_usuario (id),
  CONSTRAINT entrega_do_aviso_canal_ck CHECK (canal IN ('central', 'push', 'email', 'whatsapp')),
  CONSTRAINT entrega_do_aviso_situacao_ck CHECK (situacao IN ('pendente', 'entregue', 'falhou', 'sem_cota', 'descartado')),
  CONSTRAINT entrega_do_aviso_tentativas_ck CHECK (tentativas >= 0)
);
CREATE INDEX entrega_do_aviso_aviso_id_ix ON central.entrega_do_aviso (aviso_id);

ALTER TABLE central.entrega_do_aviso ENABLE ROW LEVEL SECURITY;
CREATE POLICY entrega_do_aviso_le_do_dono ON central.entrega_do_aviso
  FOR SELECT TO authenticated
  USING (aviso_id IN (SELECT a.id FROM central.aviso_do_usuario a WHERE a.usuario_id = (SELECT auth.uid())));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.entrega_do_aviso AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER entrega_do_aviso_recusa_delete BEFORE DELETE ON central.entrega_do_aviso
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
REVOKE ALL ON central.entrega_do_aviso FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.entrega_do_aviso TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.entrega_do_aviso TO service_role;
