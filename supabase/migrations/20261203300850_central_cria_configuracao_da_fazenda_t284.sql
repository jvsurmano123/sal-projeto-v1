CREATE TABLE central.configuracao_da_fazenda (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  versao integer NOT NULL,
  peso_do_saco_kg numeric(6, 2),
  capacidade_do_veiculo_kg numeric(9, 1),
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT configuracao_da_fazenda_pk PRIMARY KEY (id),
  CONSTRAINT configuracao_da_fazenda_id_ck CHECK (id = fazenda_id),
  CONSTRAINT configuracao_da_fazenda_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT configuracao_da_fazenda_versao_ck CHECK (versao >= 1),
  CONSTRAINT configuracao_da_fazenda_peso_do_saco_kg_ck CHECK (peso_do_saco_kg > 0 AND peso_do_saco_kg <= 100),
  CONSTRAINT configuracao_da_fazenda_capacidade_do_veiculo_kg_ck CHECK (capacidade_do_veiculo_kg > 0 AND capacidade_do_veiculo_kg <= 100000)
);
CREATE INDEX configuracao_da_fazenda_fazenda_id_ix ON central.configuracao_da_fazenda (fazenda_id);

ALTER TABLE central.configuracao_da_fazenda ENABLE ROW LEVEL SECURITY;
CREATE POLICY configuracao_da_fazenda_le_por_vinculo ON central.configuracao_da_fazenda
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.configuracao_da_fazenda AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER configuracao_da_fazenda_recusa_delete BEFORE DELETE ON central.configuracao_da_fazenda
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER configuracao_da_fazenda_audita AFTER INSERT OR UPDATE ON central.configuracao_da_fazenda
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
REVOKE ALL ON central.configuracao_da_fazenda FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.configuracao_da_fazenda TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.configuracao_da_fazenda TO service_role;

CREATE FUNCTION central.pode_configurar_a_fazenda(p_autor_id uuid, p_fazenda_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
      SELECT 1 FROM central.usuario_fazenda uf
      WHERE uf.usuario_id = p_autor_id AND uf.fazenda_id = p_fazenda_id AND uf.ativo AND uf.perfil = 'admin'
    ) OR EXISTS (
      SELECT 1 FROM central.vinculo_fazenda vf
      WHERE vf.usuario_id = p_autor_id AND vf.fazenda_id = p_fazenda_id AND vf.papel_vinculo = 'consultor_responsavel'
    )
$$;
REVOKE ALL ON FUNCTION central.pode_configurar_a_fazenda(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.pode_configurar_a_fazenda(uuid, uuid) TO service_role;

CREATE FUNCTION central.guardar_configuracao_da_fazenda(
  p_chave uuid, p_autor_id uuid, p_versao_esperada integer, p_conteudo jsonb, p_linha jsonb
)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_linha central.configuracao_da_fazenda;
BEGIN
  IF NOT central.abrir_comando_da_gestao(p_chave, p_autor_id, 'configuracao_da_fazenda', p_conteudo, (p_linha ->> 'id')::uuid) THEN
    RETURN;
  END IF;
  v_linha := jsonb_populate_record(NULL::central.configuracao_da_fazenda, p_linha || jsonb_build_object('criado_em', now()));
  IF NOT central.pode_configurar_a_fazenda(p_autor_id, v_linha.fazenda_id) THEN
    RAISE EXCEPTION 'central.configuracao_da_fazenda: só o admin da fazenda ou o consultor responsável' USING ERRCODE = 'check_violation';
  END IF;
  IF p_versao_esperada = 0 THEN
    INSERT INTO central.configuracao_da_fazenda SELECT v_linha.*;
    RETURN;
  END IF;
  UPDATE central.configuracao_da_fazenda t SET versao = v_linha.versao,
    peso_do_saco_kg = v_linha.peso_do_saco_kg,
    capacidade_do_veiculo_kg = v_linha.capacidade_do_veiculo_kg
  WHERE t.id = v_linha.id AND t.fazenda_id = v_linha.fazenda_id AND t.versao = p_versao_esperada;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'central.configuracao_da_fazenda: o registro % mudou depois da leitura', v_linha.id USING ERRCODE = 'serialization_failure';
  END IF;
END
$$;

REVOKE ALL ON FUNCTION central.guardar_configuracao_da_fazenda(uuid, uuid, integer, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.guardar_configuracao_da_fazenda(uuid, uuid, integer, jsonb, jsonb) TO service_role;
