CREATE TABLE central.insumo_catalogo (
  id uuid NOT NULL,
  codigo text NOT NULL,
  nome text NOT NULL,
  tipo text NOT NULL,
  unidade_uso text NOT NULL DEFAULT 'kg',
  prazo_entrega_dias integer,
  ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT insumo_catalogo_pk PRIMARY KEY (id),
  CONSTRAINT insumo_catalogo_codigo_uq UNIQUE (codigo),
  CONSTRAINT insumo_catalogo_codigo_ck CHECK (codigo ~ '^[a-z0-9_]+$'),
  CONSTRAINT insumo_catalogo_nome_ck CHECK (btrim(nome) <> ''),
  CONSTRAINT insumo_catalogo_tipo_ck CHECK (tipo IN ('nucleo', 'ingrediente', 'pastagem', 'sanidade', 'dieta')),
  CONSTRAINT insumo_catalogo_unidade_uso_ck CHECK (unidade_uso = 'kg'),
  CONSTRAINT insumo_catalogo_prazo_entrega_dias_ck CHECK (prazo_entrega_dias BETWEEN 0 AND 365)
);

CREATE UNIQUE INDEX insumo_catalogo_nome_ativo_uq ON central.insumo_catalogo (lower(btrim(nome))) WHERE ativo;

ALTER TABLE central.insumo_fazenda
  ADD COLUMN insumo_catalogo_id uuid,
  ADD COLUMN estoque_seguranca_kg numeric(12, 3),
  ADD COLUMN prazo_entrega_dias integer,
  ADD CONSTRAINT insumo_fazenda_insumo_catalogo_id_fk FOREIGN KEY (insumo_catalogo_id) REFERENCES central.insumo_catalogo (id),
  ADD CONSTRAINT insumo_fazenda_estoque_seguranca_kg_ck CHECK (estoque_seguranca_kg >= 0),
  ADD CONSTRAINT insumo_fazenda_prazo_entrega_dias_ck CHECK (prazo_entrega_dias BETWEEN 0 AND 365);

CREATE INDEX insumo_fazenda_insumo_catalogo_id_ix ON central.insumo_fazenda (insumo_catalogo_id)
  WHERE insumo_catalogo_id IS NOT NULL;
CREATE UNIQUE INDEX insumo_fazenda_fazenda_id_insumo_catalogo_id_ativo_uq ON central.insumo_fazenda (fazenda_id, insumo_catalogo_id)
  WHERE ativo AND insumo_catalogo_id IS NOT NULL;

CREATE TABLE central.insumo_embalagem (
  id uuid NOT NULL,
  insumo_catalogo_id uuid,
  fazenda_id uuid,
  insumo_fazenda_id uuid,
  nome text NOT NULL,
  quilos numeric(12, 3) NOT NULL,
  ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT insumo_embalagem_pk PRIMARY KEY (id),
  CONSTRAINT insumo_embalagem_insumo_catalogo_id_fk FOREIGN KEY (insumo_catalogo_id) REFERENCES central.insumo_catalogo (id),
  CONSTRAINT insumo_embalagem_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT insumo_embalagem_insumo_fazenda_id_fk FOREIGN KEY (insumo_fazenda_id, fazenda_id)
    REFERENCES central.insumo_fazenda (id, fazenda_id),
  CONSTRAINT insumo_embalagem_dono_ck CHECK (
    (insumo_catalogo_id IS NOT NULL AND fazenda_id IS NULL AND insumo_fazenda_id IS NULL)
    OR (insumo_catalogo_id IS NULL AND fazenda_id IS NOT NULL AND insumo_fazenda_id IS NOT NULL)
  ),
  CONSTRAINT insumo_embalagem_nome_ck CHECK (btrim(nome) <> ''),
  CONSTRAINT insumo_embalagem_quilos_ck CHECK (quilos > 0)
);

CREATE INDEX insumo_embalagem_insumo_catalogo_id_ix ON central.insumo_embalagem (insumo_catalogo_id)
  WHERE insumo_catalogo_id IS NOT NULL;
CREATE INDEX insumo_embalagem_fazenda_id_ix ON central.insumo_embalagem (fazenda_id) WHERE fazenda_id IS NOT NULL;
CREATE INDEX insumo_embalagem_insumo_fazenda_id_fazenda_id_ix ON central.insumo_embalagem (insumo_fazenda_id, fazenda_id)
  WHERE insumo_fazenda_id IS NOT NULL;
CREATE UNIQUE INDEX insumo_embalagem_nome_ativo_uq
  ON central.insumo_embalagem (coalesce(insumo_catalogo_id, insumo_fazenda_id), lower(btrim(nome))) WHERE ativo;

ALTER TABLE central.insumo_catalogo ENABLE ROW LEVEL SECURITY;
ALTER TABLE central.insumo_embalagem ENABLE ROW LEVEL SECURITY;

CREATE POLICY insumo_catalogo_le_por_vinculo_ou_equipe_maxima ON central.insumo_catalogo
  FOR SELECT TO authenticated USING ((SELECT central.pode_ler_padrao_maxima()));

CREATE POLICY insumo_embalagem_le_do_catalogo_ou_por_vinculo ON central.insumo_embalagem
  FOR SELECT TO authenticated
  USING (
    (fazenda_id IS NULL AND (SELECT central.pode_ler_padrao_maxima()))
    OR fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid()))
  );

CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.insumo_catalogo AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.insumo_embalagem AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));

CREATE TRIGGER insumo_catalogo_recusa_delete BEFORE DELETE ON central.insumo_catalogo
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER insumo_embalagem_recusa_delete BEFORE DELETE ON central.insumo_embalagem
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();

CREATE TRIGGER insumo_catalogo_audita AFTER INSERT OR UPDATE ON central.insumo_catalogo
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
CREATE TRIGGER insumo_embalagem_audita AFTER INSERT OR UPDATE ON central.insumo_embalagem
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();

REVOKE ALL ON central.insumo_catalogo, central.insumo_embalagem FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.insumo_catalogo, central.insumo_embalagem TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.insumo_catalogo, central.insumo_embalagem TO service_role;

CREATE TABLE central.estoque_saldo (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  insumo_fazenda_id uuid,
  suplemento_id uuid,
  quilos numeric(12, 3),
  sacos integer,
  versao integer NOT NULL DEFAULT 0,
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT estoque_saldo_pk PRIMARY KEY (id),
  CONSTRAINT estoque_saldo_id_fazenda_id_uq UNIQUE (id, fazenda_id),
  CONSTRAINT estoque_saldo_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT estoque_saldo_insumo_fazenda_id_fk FOREIGN KEY (insumo_fazenda_id, fazenda_id)
    REFERENCES central.insumo_fazenda (id, fazenda_id),
  CONSTRAINT estoque_saldo_suplemento_id_fk FOREIGN KEY (suplemento_id, fazenda_id)
    REFERENCES central.suplemento (id, fazenda_id),
  CONSTRAINT estoque_saldo_item_ck CHECK (
    (insumo_fazenda_id IS NOT NULL AND suplemento_id IS NULL AND quilos IS NOT NULL AND sacos IS NULL)
    OR (suplemento_id IS NOT NULL AND insumo_fazenda_id IS NULL AND sacos IS NOT NULL AND quilos IS NULL)
  ),
  CONSTRAINT estoque_saldo_quilos_ck CHECK (quilos >= 0),
  CONSTRAINT estoque_saldo_sacos_ck CHECK (sacos >= 0),
  CONSTRAINT estoque_saldo_versao_ck CHECK (versao >= 0)
);

CREATE INDEX estoque_saldo_fazenda_id_ix ON central.estoque_saldo (fazenda_id);
CREATE UNIQUE INDEX estoque_saldo_insumo_fazenda_id_uq ON central.estoque_saldo (insumo_fazenda_id, fazenda_id)
  WHERE insumo_fazenda_id IS NOT NULL;
CREATE UNIQUE INDEX estoque_saldo_suplemento_id_uq ON central.estoque_saldo (suplemento_id, fazenda_id)
  WHERE suplemento_id IS NOT NULL;

CREATE TABLE central.estoque_camada (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  suplemento_id uuid NOT NULL,
  formula_versao_id uuid NOT NULL,
  batida_evento_id uuid NOT NULL,
  produzida_em date NOT NULL,
  sacos_produzidos integer NOT NULL,
  sacos_restantes integer NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT estoque_camada_pk PRIMARY KEY (id),
  CONSTRAINT estoque_camada_batida_evento_id_fazenda_id_uq UNIQUE (batida_evento_id, fazenda_id),
  CONSTRAINT estoque_camada_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT estoque_camada_suplemento_id_fk FOREIGN KEY (suplemento_id, fazenda_id)
    REFERENCES central.suplemento (id, fazenda_id),
  CONSTRAINT estoque_camada_formula_versao_id_fk FOREIGN KEY (formula_versao_id, fazenda_id)
    REFERENCES central.formula_versao (id, fazenda_id),
  CONSTRAINT estoque_camada_batida_evento_id_fk FOREIGN KEY (batida_evento_id, fazenda_id)
    REFERENCES central.evento (id, fazenda_id),
  CONSTRAINT estoque_camada_sacos_produzidos_ck CHECK (sacos_produzidos > 0),
  CONSTRAINT estoque_camada_sacos_restantes_ck CHECK (sacos_restantes BETWEEN 0 AND sacos_produzidos)
);

CREATE INDEX estoque_camada_fazenda_id_ix ON central.estoque_camada (fazenda_id);
CREATE INDEX estoque_camada_suplemento_id_fazenda_id_ix ON central.estoque_camada (suplemento_id, fazenda_id);
CREATE INDEX estoque_camada_fifo_ix ON central.estoque_camada (suplemento_id, fazenda_id, produzida_em, criado_em)
  WHERE sacos_restantes > 0;
CREATE INDEX estoque_camada_formula_versao_id_fazenda_id_ix ON central.estoque_camada (formula_versao_id, fazenda_id);

CREATE FUNCTION central.estoque_saldo_exigir_versao_seguinte() RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.versao <> OLD.versao + 1 THEN
    RAISE EXCEPTION 'central.estoque_saldo: cada evento aceito sobe a versão em 1 (D-713); veio % sobre %', NEW.versao, OLD.versao
      USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END
$$;

REVOKE ALL ON FUNCTION central.estoque_saldo_exigir_versao_seguinte() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER estoque_saldo_exige_versao_seguinte BEFORE UPDATE ON central.estoque_saldo
  FOR EACH ROW EXECUTE FUNCTION central.estoque_saldo_exigir_versao_seguinte();

ALTER TABLE central.estoque_saldo ENABLE ROW LEVEL SECURITY;
ALTER TABLE central.estoque_camada ENABLE ROW LEVEL SECURITY;

CREATE POLICY estoque_saldo_le_por_vinculo ON central.estoque_saldo
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));

CREATE POLICY estoque_camada_le_por_vinculo ON central.estoque_camada
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));

CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.estoque_saldo AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.estoque_camada AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));

CREATE TRIGGER estoque_saldo_recusa_delete BEFORE DELETE ON central.estoque_saldo
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER estoque_camada_recusa_delete BEFORE DELETE ON central.estoque_camada
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();

REVOKE ALL ON central.estoque_saldo, central.estoque_camada FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.estoque_saldo, central.estoque_camada TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.estoque_saldo, central.estoque_camada TO service_role;

CREATE FUNCTION central.ve_valores_em_reais(p_fazenda_id uuid) RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM central.vinculo_fazenda vf
    WHERE vf.usuario_id = (SELECT auth.uid())
      AND vf.fazenda_id = p_fazenda_id
      AND (
        vf.papel_vinculo <> 'usuario_fazenda'
        OR EXISTS (
          SELECT 1
          FROM central.usuario_fazenda uf
          WHERE uf.usuario_id = vf.usuario_id
            AND uf.fazenda_id = p_fazenda_id
            AND uf.ativo
            AND uf.perfil IN ('admin', 'gerente')
        )
      )
  )
$$;

REVOKE ALL ON FUNCTION central.ve_valores_em_reais(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.ve_valores_em_reais(uuid) TO authenticated, service_role;

CREATE TABLE central.estoque_custo (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  estoque_saldo_id uuid NOT NULL,
  quilos_com_preco numeric(12, 3) NOT NULL DEFAULT 0,
  valor_pago numeric(14, 2) NOT NULL DEFAULT 0,
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT estoque_custo_pk PRIMARY KEY (id),
  CONSTRAINT estoque_custo_estoque_saldo_id_fazenda_id_uq UNIQUE (estoque_saldo_id, fazenda_id),
  CONSTRAINT estoque_custo_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT estoque_custo_estoque_saldo_id_fk FOREIGN KEY (estoque_saldo_id, fazenda_id)
    REFERENCES central.estoque_saldo (id, fazenda_id),
  CONSTRAINT estoque_custo_quilos_com_preco_ck CHECK (quilos_com_preco >= 0),
  CONSTRAINT estoque_custo_valor_pago_ck CHECK (valor_pago >= 0),
  CONSTRAINT estoque_custo_sem_quilos_sem_valor_ck CHECK (quilos_com_preco > 0 OR valor_pago = 0)
);

CREATE INDEX estoque_custo_fazenda_id_ix ON central.estoque_custo (fazenda_id);

CREATE TABLE central.estoque_entrada_preco (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  entrada_evento_id uuid NOT NULL,
  insumo_fazenda_id uuid NOT NULL,
  quilos numeric(12, 3) NOT NULL,
  preco_kg numeric(14, 4),
  preco_informado_por uuid,
  preco_informado_em timestamptz,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT estoque_entrada_preco_pk PRIMARY KEY (id),
  CONSTRAINT estoque_entrada_preco_entrada_evento_id_fazenda_id_uq UNIQUE (entrada_evento_id, fazenda_id),
  CONSTRAINT estoque_entrada_preco_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT estoque_entrada_preco_entrada_evento_id_fk FOREIGN KEY (entrada_evento_id, fazenda_id)
    REFERENCES central.evento (id, fazenda_id),
  CONSTRAINT estoque_entrada_preco_insumo_fazenda_id_fk FOREIGN KEY (insumo_fazenda_id, fazenda_id)
    REFERENCES central.insumo_fazenda (id, fazenda_id),
  CONSTRAINT estoque_entrada_preco_preco_informado_por_fk FOREIGN KEY (preco_informado_por) REFERENCES central.usuario (id),
  CONSTRAINT estoque_entrada_preco_quilos_ck CHECK (quilos > 0),
  CONSTRAINT estoque_entrada_preco_preco_kg_ck CHECK (preco_kg > 0),
  CONSTRAINT estoque_entrada_preco_pendente_ck CHECK (
    (preco_kg IS NULL AND preco_informado_por IS NULL AND preco_informado_em IS NULL)
    OR (preco_kg IS NOT NULL AND preco_informado_por IS NOT NULL AND preco_informado_em IS NOT NULL)
  )
);

CREATE INDEX estoque_entrada_preco_fazenda_id_ix ON central.estoque_entrada_preco (fazenda_id);
CREATE INDEX estoque_entrada_preco_pendente_ix ON central.estoque_entrada_preco (fazenda_id, insumo_fazenda_id)
  WHERE preco_kg IS NULL;
CREATE INDEX estoque_entrada_preco_insumo_fazenda_id_fazenda_id_ix
  ON central.estoque_entrada_preco (insumo_fazenda_id, fazenda_id);
CREATE INDEX estoque_entrada_preco_preco_informado_por_ix ON central.estoque_entrada_preco (preco_informado_por)
  WHERE preco_informado_por IS NOT NULL;

CREATE FUNCTION central.estoque_entrada_preco_recusar_troca() RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF OLD.preco_kg IS NOT NULL
    OR (to_jsonb(NEW) - ARRAY['preco_kg', 'preco_informado_por', 'preco_informado_em'])
      IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['preco_kg', 'preco_informado_por', 'preco_informado_em']) THEN
    RAISE EXCEPTION 'central.estoque_entrada_preco: só o preço pendente é completado, uma vez; corrija com outro evento (D-709, D-870)'
      USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END
$$;

REVOKE ALL ON FUNCTION central.estoque_entrada_preco_recusar_troca() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER estoque_entrada_preco_recusa_troca BEFORE UPDATE ON central.estoque_entrada_preco
  FOR EACH ROW EXECUTE FUNCTION central.estoque_entrada_preco_recusar_troca();

ALTER TABLE central.estoque_custo ENABLE ROW LEVEL SECURITY;
ALTER TABLE central.estoque_entrada_preco ENABLE ROW LEVEL SECURITY;

CREATE POLICY estoque_custo_le_quem_ve_reais ON central.estoque_custo
  FOR SELECT TO authenticated USING (central.ve_valores_em_reais(fazenda_id));

CREATE POLICY estoque_entrada_preco_le_quem_ve_reais ON central.estoque_entrada_preco
  FOR SELECT TO authenticated USING (central.ve_valores_em_reais(fazenda_id));

CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.estoque_custo AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.estoque_entrada_preco AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));

CREATE TRIGGER estoque_custo_recusa_delete BEFORE DELETE ON central.estoque_custo
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER estoque_entrada_preco_recusa_delete BEFORE DELETE ON central.estoque_entrada_preco
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();

CREATE TRIGGER estoque_custo_audita AFTER INSERT OR UPDATE ON central.estoque_custo
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
CREATE TRIGGER estoque_entrada_preco_audita AFTER INSERT OR UPDATE ON central.estoque_entrada_preco
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();

REVOKE ALL ON central.estoque_custo, central.estoque_entrada_preco FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.estoque_custo, central.estoque_entrada_preco TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.estoque_custo, central.estoque_entrada_preco TO service_role;
