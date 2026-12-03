CREATE TABLE central.pedido_de_aprovacao (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  versao integer NOT NULL,
  tipo text NOT NULL,
  titulo text NOT NULL,
  detalhe text NOT NULL,
  solicitante_id uuid NOT NULL,
  solicitado_em timestamptz NOT NULL,
  situacao text NOT NULL,
  motivo text,
  decidido_por uuid,
  decidido_em timestamptz,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pedido_de_aprovacao_pk PRIMARY KEY (id),
  CONSTRAINT pedido_de_aprovacao_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT pedido_de_aprovacao_solicitante_id_fk FOREIGN KEY (solicitante_id) REFERENCES central.usuario (id),
  CONSTRAINT pedido_de_aprovacao_decidido_por_fk FOREIGN KEY (decidido_por) REFERENCES central.usuario (id),
  CONSTRAINT pedido_de_aprovacao_versao_ck CHECK (versao >= 1),
  CONSTRAINT pedido_de_aprovacao_titulo_ck CHECK (btrim(titulo) <> ''),
  CONSTRAINT pedido_de_aprovacao_tipo_ck CHECK (tipo IN ('transferencia', 'compra_venda', 'abate', 'ajuste_estoque')),
  CONSTRAINT pedido_de_aprovacao_situacao_ck CHECK (situacao IN ('pendente', 'aprovado', 'rejeitado')),
  CONSTRAINT pedido_de_aprovacao_decisao_ck CHECK (
    (situacao = 'pendente') = (decidido_por IS NULL) AND (decidido_por IS NULL) = (decidido_em IS NULL)
  ),
  CONSTRAINT pedido_de_aprovacao_outra_pessoa_ck CHECK (decidido_por <> solicitante_id),
  CONSTRAINT pedido_de_aprovacao_motivo_ck CHECK ((situacao = 'rejeitado') = (motivo IS NOT NULL AND btrim(motivo) <> ''))
);
CREATE INDEX pedido_de_aprovacao_fazenda_id_situacao_ix ON central.pedido_de_aprovacao (fazenda_id, situacao);
CREATE INDEX pedido_de_aprovacao_solicitante_id_ix ON central.pedido_de_aprovacao (solicitante_id);
CREATE INDEX pedido_de_aprovacao_decidido_por_ix ON central.pedido_de_aprovacao (decidido_por) WHERE decidido_por IS NOT NULL;

ALTER TABLE central.pedido_de_aprovacao ENABLE ROW LEVEL SECURITY;
CREATE POLICY pedido_de_aprovacao_le_quem_pode ON central.pedido_de_aprovacao
  FOR SELECT TO authenticated
  USING (solicitante_id = (SELECT auth.uid())
    OR fazenda_id IN (
      SELECT vf.fazenda_id FROM central.vinculo_fazenda vf
      WHERE vf.usuario_id = (SELECT auth.uid()) AND vf.papel_vinculo <> 'usuario_fazenda'
    )
    OR fazenda_id IN (
      SELECT uf.fazenda_id FROM central.usuario_fazenda uf
      WHERE uf.usuario_id = (SELECT auth.uid()) AND uf.ativo AND uf.perfil IN ('admin', 'gerente')
    ));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.pedido_de_aprovacao AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER pedido_de_aprovacao_recusa_delete BEFORE DELETE ON central.pedido_de_aprovacao
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER pedido_de_aprovacao_audita AFTER INSERT OR UPDATE ON central.pedido_de_aprovacao
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
REVOKE ALL ON central.pedido_de_aprovacao FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.pedido_de_aprovacao TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.pedido_de_aprovacao TO service_role;

CREATE FUNCTION central.guardar_pedido_de_aprovacao(p_chave uuid, p_autor_id uuid, p_versao_esperada integer, p_conteudo jsonb, p_linha jsonb)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_linha central.pedido_de_aprovacao;
BEGIN
  IF NOT central.abrir_comando_da_gestao(p_chave, p_autor_id, 'pedido_de_aprovacao', p_conteudo, (p_linha ->> 'id')::uuid) THEN
    RETURN;
  END IF;
  v_linha := jsonb_populate_record(NULL::central.pedido_de_aprovacao, p_linha || jsonb_build_object('criado_em', now()));
  IF p_versao_esperada = 0 THEN
    INSERT INTO central.pedido_de_aprovacao SELECT v_linha.*;
    RETURN;
  END IF;
  UPDATE central.pedido_de_aprovacao t SET versao = v_linha.versao,
    situacao = v_linha.situacao,
    motivo = v_linha.motivo,
    decidido_por = v_linha.decidido_por,
    decidido_em = v_linha.decidido_em
  WHERE t.id = v_linha.id AND t.versao = p_versao_esperada;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'central.pedido_de_aprovacao: o registro % mudou depois da leitura', v_linha.id USING ERRCODE = 'serialization_failure';
  END IF;
END
$$;

REVOKE ALL ON FUNCTION central.guardar_pedido_de_aprovacao(uuid, uuid, integer, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.guardar_pedido_de_aprovacao(uuid, uuid, integer, jsonb, jsonb) TO service_role;

ALTER TABLE central.usuario_fazenda
  ADD COLUMN versao integer NOT NULL DEFAULT 1,
  ADD COLUMN excecoes jsonb NOT NULL DEFAULT '[]',
  ADD CONSTRAINT usuario_fazenda_excecoes_ck CHECK (jsonb_typeof(excecoes) = 'array');

CREATE FUNCTION central.recalcular_vinculos_da_fazenda_ao_mudar_a_equipe() RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.ativo THEN
    INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
    VALUES (gen_random_uuid(), NEW.usuario_id, NEW.fazenda_id, 'usuario_fazenda', 'usuario_fazenda')
    ON CONFLICT (usuario_id, fazenda_id, papel_vinculo) DO NOTHING;
  ELSE
    DELETE FROM central.vinculo_fazenda
    WHERE usuario_id = NEW.usuario_id AND fazenda_id = NEW.fazenda_id AND papel_vinculo = 'usuario_fazenda';
  END IF;
  RETURN NULL;
END
$$;
REVOKE ALL ON FUNCTION central.recalcular_vinculos_da_fazenda_ao_mudar_a_equipe() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER usuario_fazenda_recalcula_vinculo AFTER UPDATE OF ativo ON central.usuario_fazenda
  FOR EACH ROW WHEN (OLD.ativo IS DISTINCT FROM NEW.ativo)
  EXECUTE FUNCTION central.recalcular_vinculos_da_fazenda_ao_mudar_a_equipe();

CREATE FUNCTION central.pessoas_da_fazenda(p_fazenda_id uuid)
RETURNS TABLE (usuario_id uuid, nome text, papel text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT u.id, u.nome, coalesce(uf.perfil, vf.papel_vinculo)
  FROM central.vinculo_fazenda vf
  JOIN central.usuario u ON u.id = vf.usuario_id
  LEFT JOIN central.usuario_fazenda uf
    ON uf.usuario_id = vf.usuario_id AND uf.fazenda_id = vf.fazenda_id AND vf.papel_vinculo = 'usuario_fazenda'
  WHERE vf.fazenda_id = p_fazenda_id
    AND vf.papel_vinculo IN ('usuario_fazenda', 'dono_cliente', 'consultor_responsavel', 'consultor_secundario')
    AND central.sessao_cumpre_o_segundo_fator()
    AND EXISTS (
      SELECT 1 FROM central.vinculo_fazenda m WHERE m.fazenda_id = p_fazenda_id AND m.usuario_id = (SELECT auth.uid())
    )
  UNION
  SELECT u.id, u.nome, uf.perfil
  FROM central.usuario_fazenda uf
  JOIN central.usuario u ON u.id = uf.usuario_id
  WHERE uf.fazenda_id = p_fazenda_id AND NOT uf.ativo
    AND central.sessao_cumpre_o_segundo_fator()
    AND EXISTS (
      SELECT 1 FROM central.vinculo_fazenda m WHERE m.fazenda_id = p_fazenda_id AND m.usuario_id = (SELECT auth.uid())
    )
$$;
REVOKE ALL ON FUNCTION central.pessoas_da_fazenda(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.pessoas_da_fazenda(uuid) TO authenticated;

CREATE FUNCTION central.guardar_usuario_fazenda(p_chave uuid, p_autor_id uuid, p_versao_esperada integer, p_conteudo jsonb, p_linha jsonb)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_linha central.usuario_fazenda;
BEGIN
  IF NOT central.abrir_comando_da_gestao(p_chave, p_autor_id, 'usuario_fazenda', p_conteudo, (p_linha ->> 'id')::uuid) THEN
    RETURN;
  END IF;
  v_linha := jsonb_populate_record(NULL::central.usuario_fazenda, p_linha || jsonb_build_object('criado_em', now()));
  IF EXISTS (
    SELECT 1 FROM unnest(v_linha.retiros) AS r(id)
    WHERE NOT EXISTS (SELECT 1 FROM central.retiro t WHERE t.id = r.id AND t.fazenda_id = v_linha.fazenda_id)
  ) THEN
    RAISE EXCEPTION 'central.usuario_fazenda: há retiro de outra fazenda' USING ERRCODE = 'foreign_key_violation';
  END IF;
  IF p_versao_esperada = 0 THEN
    INSERT INTO central.usuario_fazenda SELECT v_linha.*;
    RETURN;
  END IF;
  UPDATE central.usuario_fazenda t SET versao = v_linha.versao,
    perfil = v_linha.perfil,
    retiros = v_linha.retiros,
    excecoes = v_linha.excecoes,
    ativo = v_linha.ativo
  WHERE t.id = v_linha.id AND t.versao = p_versao_esperada;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'central.usuario_fazenda: o registro % mudou depois da leitura', v_linha.id USING ERRCODE = 'serialization_failure';
  END IF;
END
$$;

REVOKE ALL ON FUNCTION central.guardar_usuario_fazenda(uuid, uuid, integer, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.guardar_usuario_fazenda(uuid, uuid, integer, jsonb, jsonb) TO service_role;
