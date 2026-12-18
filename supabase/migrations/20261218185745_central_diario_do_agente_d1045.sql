CREATE TABLE central.chamada_de_agente (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  usuario_id uuid NOT NULL,
  cliente_oauth_id uuid NOT NULL,
  sessao_id uuid NOT NULL,
  ferramenta text NOT NULL,
  fazenda_id uuid,
  requisicao_id text NOT NULL,
  resultado text NOT NULL,
  chamada_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chamada_de_agente_pk PRIMARY KEY (id),
  CONSTRAINT chamada_de_agente_usuario_id_fk FOREIGN KEY (usuario_id) REFERENCES central.usuario (id),
  CONSTRAINT chamada_de_agente_ferramenta_ck CHECK (btrim(ferramenta) <> ''),
  CONSTRAINT chamada_de_agente_resultado_ck CHECK (resultado IN (
    'ok', 'entrada_invalida', 'nao_autenticado', 'sem_permissao', 'metodo_nao_permitido',
    'conflito_de_versao', 'regra', 'defeito'
  ))
);
CREATE INDEX chamada_de_agente_usuario_id_chamada_em_ix ON central.chamada_de_agente (usuario_id, chamada_em DESC);
CREATE INDEX chamada_de_agente_cliente_oauth_id_ix ON central.chamada_de_agente (cliente_oauth_id);
CREATE INDEX chamada_de_agente_fazenda_id_ix ON central.chamada_de_agente (fazenda_id);

ALTER TABLE central.chamada_de_agente ENABLE ROW LEVEL SECURITY;
CREATE POLICY chamada_de_agente_le_a_propria ON central.chamada_de_agente
  FOR SELECT TO authenticated
  USING (usuario_id = (SELECT auth.uid()));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.chamada_de_agente AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER chamada_de_agente_recusa_delete BEFORE DELETE ON central.chamada_de_agente
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
REVOKE ALL ON central.chamada_de_agente FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.chamada_de_agente TO authenticated;
GRANT SELECT, INSERT ON central.chamada_de_agente TO service_role;
