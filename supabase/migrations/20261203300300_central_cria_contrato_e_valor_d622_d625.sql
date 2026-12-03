CREATE TABLE central.contrato (
  id uuid NOT NULL,
  cliente_id uuid NOT NULL,
  versao integer NOT NULL,
  inicio date NOT NULL,
  fim date NOT NULL,
  renovacao text NOT NULL,
  fazendas jsonb NOT NULL,
  situacao text NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT contrato_pk PRIMARY KEY (id),
  CONSTRAINT contrato_id_cliente_id_uq UNIQUE (id, cliente_id),
  CONSTRAINT contrato_cliente_id_fk FOREIGN KEY (cliente_id) REFERENCES central.cliente (id),
  CONSTRAINT contrato_versao_ck CHECK (versao >= 1),
  CONSTRAINT contrato_vigencia_ck CHECK (fim > inicio),
  CONSTRAINT contrato_renovacao_ck CHECK (renovacao IN ('automatica', 'manual')),
  CONSTRAINT contrato_fazendas_ck CHECK (jsonb_typeof(fazendas) = 'array' AND fazendas <> '[]'::jsonb),
  CONSTRAINT contrato_situacao_ck CHECK (situacao IN ('vigente', 'encerrado'))
);
CREATE UNIQUE INDEX contrato_um_vigente_por_cliente_uq ON central.contrato (cliente_id) WHERE situacao = 'vigente';

ALTER TABLE central.contrato ENABLE ROW LEVEL SECURITY;
CREATE POLICY contrato_le_quem_pode ON central.contrato
  FOR SELECT TO authenticated
  USING (cliente_id IN (
    SELECT f.cliente_id FROM central.fazenda f
    JOIN central.vinculo_fazenda vf ON vf.fazenda_id = f.id
    WHERE vf.usuario_id = (SELECT auth.uid())
      AND vf.papel_vinculo IN ('consultor_responsavel', 'consultor_secundario', 'gestor_regiao', 'diretoria', 'diretoria_tecnica', 'dono_cliente')
  ));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.contrato AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER contrato_recusa_delete BEFORE DELETE ON central.contrato
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER contrato_audita AFTER INSERT OR UPDATE ON central.contrato
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
REVOKE ALL ON central.contrato FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.contrato TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.contrato TO service_role;

CREATE TABLE central.contrato_valor (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  contrato_id uuid NOT NULL,
  cliente_id uuid NOT NULL,
  contrato_versao integer NOT NULL,
  mensalidade numeric(12, 2) NOT NULL,
  autor_id uuid NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT contrato_valor_pk PRIMARY KEY (id),
  CONSTRAINT contrato_valor_contrato_id_contrato_versao_uq UNIQUE (contrato_id, contrato_versao),
  CONSTRAINT contrato_valor_contrato_id_fk FOREIGN KEY (contrato_id, cliente_id) REFERENCES central.contrato (id, cliente_id),
  CONSTRAINT contrato_valor_autor_id_fk FOREIGN KEY (autor_id) REFERENCES central.usuario (id),
  CONSTRAINT contrato_valor_mensalidade_ck CHECK (mensalidade >= 0)
);
CREATE INDEX contrato_valor_contrato_id_cliente_id_ix ON central.contrato_valor (contrato_id, cliente_id);
CREATE INDEX contrato_valor_cliente_id_ix ON central.contrato_valor (cliente_id);
CREATE INDEX contrato_valor_autor_id_ix ON central.contrato_valor (autor_id);

ALTER TABLE central.contrato_valor ENABLE ROW LEVEL SECURITY;
CREATE POLICY contrato_valor_le_quem_pode ON central.contrato_valor
  FOR SELECT TO authenticated
  USING (cliente_id IN (
    SELECT f.cliente_id FROM central.fazenda f
    JOIN central.vinculo_fazenda vf ON vf.fazenda_id = f.id
    WHERE vf.usuario_id = (SELECT auth.uid())
      AND vf.papel_vinculo IN ('gestor_regiao', 'diretoria')
  ));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.contrato_valor AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER contrato_valor_recusa_delete BEFORE DELETE ON central.contrato_valor
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
REVOKE ALL ON central.contrato_valor FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.contrato_valor TO authenticated;
GRANT SELECT, INSERT ON central.contrato_valor TO service_role;

CREATE FUNCTION central.guardar_contrato(p_chave uuid, p_autor_id uuid, p_versao_esperada integer, p_conteudo jsonb, p_linha jsonb)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_linha central.contrato;
BEGIN
  IF NOT central.abrir_comando_da_gestao(p_chave, p_autor_id, 'contrato', p_conteudo, (p_linha ->> 'id')::uuid) THEN
    RETURN;
  END IF;
  v_linha := jsonb_populate_record(NULL::central.contrato, p_linha || jsonb_build_object('criado_em', now()));
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(v_linha.fazendas) AS x(item)
    WHERE NOT EXISTS (
      SELECT 1 FROM central.fazenda f
      WHERE f.id = (x.item ->> 'fazendaId')::uuid AND f.cliente_id = v_linha.cliente_id
    )
  ) THEN
    RAISE EXCEPTION 'central.contrato: há fazenda de outro cliente' USING ERRCODE = 'foreign_key_violation';
  END IF;
  IF p_versao_esperada = 0 THEN
    INSERT INTO central.contrato SELECT v_linha.*;
    INSERT INTO central.contrato_valor (contrato_id, cliente_id, contrato_versao, mensalidade, autor_id)
    VALUES (v_linha.id, v_linha.cliente_id, v_linha.versao, (p_linha ->> 'mensalidade')::numeric, p_autor_id);
    RETURN;
  END IF;
  UPDATE central.contrato t SET versao = v_linha.versao,
    inicio = v_linha.inicio,
    fim = v_linha.fim,
    renovacao = v_linha.renovacao,
    fazendas = v_linha.fazendas,
    situacao = v_linha.situacao
  WHERE t.id = v_linha.id AND t.versao = p_versao_esperada;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'central.contrato: o registro % mudou depois da leitura', v_linha.id USING ERRCODE = 'serialization_failure';
  END IF;
  INSERT INTO central.contrato_valor (contrato_id, cliente_id, contrato_versao, mensalidade, autor_id)
  VALUES (v_linha.id, v_linha.cliente_id, v_linha.versao, (p_linha ->> 'mensalidade')::numeric, p_autor_id);
END
$$;

REVOKE ALL ON FUNCTION central.guardar_contrato(uuid, uuid, integer, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.guardar_contrato(uuid, uuid, integer, jsonb, jsonb) TO service_role;
