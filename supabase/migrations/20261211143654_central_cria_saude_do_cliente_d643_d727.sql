CREATE TABLE central.saude_do_cliente (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  fazenda_id uuid NOT NULL,
  cliente_id uuid NOT NULL,
  situacao text NOT NULL,
  nota_sem_satisfacao smallint,
  faixa_sem_satisfacao text NOT NULL,
  areas jsonb NOT NULL,
  componentes jsonb NOT NULL,
  regra_versao text NOT NULL,
  calculado_em timestamptz NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT saude_do_cliente_pk PRIMARY KEY (id),
  CONSTRAINT saude_do_cliente_fazenda_id_uq UNIQUE (fazenda_id),
  CONSTRAINT saude_do_cliente_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT saude_do_cliente_cliente_id_fk FOREIGN KEY (cliente_id) REFERENCES central.cliente (id),
  CONSTRAINT saude_do_cliente_situacao_ck CHECK (situacao IN ('calculada', 'sem_nota', 'em_implantacao')),
  CONSTRAINT saude_do_cliente_nota_ck CHECK (nota_sem_satisfacao IS NULL OR nota_sem_satisfacao BETWEEN 0 AND 100),
  CONSTRAINT saude_do_cliente_faixa_ck CHECK (
    faixa_sem_satisfacao IN ('verde', 'amarelo', 'vermelho', 'sem_base', 'em_implantacao')
  ),
  CONSTRAINT saude_do_cliente_areas_ck CHECK (jsonb_typeof(areas) = 'object'),
  CONSTRAINT saude_do_cliente_componentes_ck CHECK (jsonb_typeof(componentes) = 'object')
);
CREATE INDEX saude_do_cliente_cliente_id_ix ON central.saude_do_cliente (cliente_id);

CREATE TABLE central.saude_do_cliente_completa (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  fazenda_id uuid NOT NULL,
  cliente_id uuid NOT NULL,
  situacao text NOT NULL,
  nota smallint,
  faixa text NOT NULL,
  areas jsonb NOT NULL,
  componentes jsonb NOT NULL,
  regra_versao text NOT NULL,
  assinatura text NOT NULL,
  calculado_em timestamptz NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT saude_do_cliente_completa_pk PRIMARY KEY (id),
  CONSTRAINT saude_do_cliente_completa_fazenda_id_uq UNIQUE (fazenda_id),
  CONSTRAINT saude_do_cliente_completa_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT saude_do_cliente_completa_cliente_id_fk FOREIGN KEY (cliente_id) REFERENCES central.cliente (id),
  CONSTRAINT saude_do_cliente_completa_situacao_ck CHECK (situacao IN ('calculada', 'sem_nota', 'em_implantacao')),
  CONSTRAINT saude_do_cliente_completa_nota_ck CHECK (nota IS NULL OR nota BETWEEN 0 AND 100),
  CONSTRAINT saude_do_cliente_completa_faixa_ck CHECK (
    faixa IN ('verde', 'amarelo', 'vermelho', 'sem_base', 'em_implantacao')
  ),
  CONSTRAINT saude_do_cliente_completa_areas_ck CHECK (jsonb_typeof(areas) = 'object'),
  CONSTRAINT saude_do_cliente_completa_componentes_ck CHECK (jsonb_typeof(componentes) = 'object'),
  CONSTRAINT saude_do_cliente_completa_assinatura_ck CHECK (btrim(assinatura) <> '')
);
CREATE INDEX saude_do_cliente_completa_cliente_id_ix ON central.saude_do_cliente_completa (cliente_id);

ALTER TABLE central.saude_do_cliente ENABLE ROW LEVEL SECURITY;
CREATE POLICY saude_do_cliente_le_quem_pode ON central.saude_do_cliente
  FOR SELECT TO authenticated
  USING (fazenda_id IN (
    SELECT vf.fazenda_id FROM central.vinculo_fazenda vf
    WHERE vf.usuario_id = (SELECT auth.uid())
      AND vf.papel_vinculo IN (
        'consultor_responsavel', 'consultor_secundario', 'gestor_regiao', 'diretoria', 'diretoria_tecnica'
      )
  ));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.saude_do_cliente AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER saude_do_cliente_recusa_delete BEFORE DELETE ON central.saude_do_cliente
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
REVOKE ALL ON central.saude_do_cliente FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.saude_do_cliente TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.saude_do_cliente TO service_role;

ALTER TABLE central.saude_do_cliente_completa ENABLE ROW LEVEL SECURITY;
CREATE POLICY saude_do_cliente_completa_le_quem_pode ON central.saude_do_cliente_completa
  FOR SELECT TO authenticated
  USING (fazenda_id IN (
    SELECT vf.fazenda_id FROM central.vinculo_fazenda vf
    WHERE vf.usuario_id = (SELECT auth.uid())
      AND vf.papel_vinculo IN ('gestor_regiao', 'diretoria', 'diretoria_tecnica')
  ));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.saude_do_cliente_completa AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER saude_do_cliente_completa_recusa_delete BEFORE DELETE ON central.saude_do_cliente_completa
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
REVOKE ALL ON central.saude_do_cliente_completa FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.saude_do_cliente_completa TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.saude_do_cliente_completa TO service_role;

COMMENT ON TABLE central.saude_do_cliente IS
  'Nota de saúde por fazenda sem o componente de satisfação; é a nota que o consultor vê (D-643, D-727).';
COMMENT ON TABLE central.saude_do_cliente_completa IS
  'Nota de saúde por fazenda com o componente de satisfação; só gestor e diretoria leem (D-643, D-727).';
