CREATE TABLE migracao.revisao_consultor (
  id uuid NOT NULL,
  perfil_origem_id uuid NOT NULL,
  motivo text NOT NULL,
  fazenda_id uuid,
  usuario_id uuid,
  resolvida_em timestamptz,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT revisao_consultor_pk PRIMARY KEY (id),
  CONSTRAINT revisao_consultor_perfil_origem_id_uq UNIQUE (perfil_origem_id),
  CONSTRAINT revisao_consultor_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT revisao_consultor_usuario_id_fk FOREIGN KEY (usuario_id) REFERENCES central.usuario (id),
  CONSTRAINT revisao_consultor_motivo_ck CHECK (motivo IN (
    'sem_fazenda', 'fazenda_nao_importada', 'sem_email', 'sem_nome', 'email_em_uso', 'usuario_de_fazenda',
    'varios_na_fazenda', 'cliente_com_responsavel'
  )),
  CONSTRAINT revisao_consultor_fazenda_do_motivo_ck CHECK (
    (motivo IN ('sem_fazenda', 'fazenda_nao_importada')) = (fazenda_id IS NULL)
  ),
  CONSTRAINT revisao_consultor_usuario_do_motivo_ck CHECK (
    (motivo IN ('varios_na_fazenda', 'cliente_com_responsavel')) = (usuario_id IS NOT NULL)
  ),
  CONSTRAINT revisao_consultor_resolvida_em_ck CHECK (resolvida_em IS NULL OR resolvida_em >= criado_em)
);

CREATE INDEX revisao_consultor_fazenda_id_ix ON migracao.revisao_consultor (fazenda_id) WHERE fazenda_id IS NOT NULL;
CREATE INDEX revisao_consultor_usuario_id_ix ON migracao.revisao_consultor (usuario_id) WHERE usuario_id IS NOT NULL;

CREATE TRIGGER revisao_consultor_recusa_delete BEFORE DELETE ON migracao.revisao_consultor
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();

ALTER TABLE migracao.revisao_consultor ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON migracao.revisao_consultor FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE ON migracao.revisao_consultor TO service_role;
