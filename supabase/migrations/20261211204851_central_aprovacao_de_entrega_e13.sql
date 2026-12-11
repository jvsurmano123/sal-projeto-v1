ALTER TABLE central.pedido_de_aprovacao ADD COLUMN aprovacao_do_documento_id uuid;
ALTER TABLE central.pedido_de_aprovacao ADD CONSTRAINT pedido_de_aprovacao_aprovacao_do_documento_id_fk
  FOREIGN KEY (aprovacao_do_documento_id) REFERENCES central.aprovacao_do_documento (id);
ALTER TABLE central.pedido_de_aprovacao ADD CONSTRAINT pedido_de_aprovacao_entrega_do_documento_ck
  CHECK (aprovacao_do_documento_id IS NULL OR tipo = 'entrega');
CREATE UNIQUE INDEX pedido_de_aprovacao_aprovacao_do_documento_id_uq
  ON central.pedido_de_aprovacao (aprovacao_do_documento_id)
  WHERE aprovacao_do_documento_id IS NOT NULL;

CREATE FUNCTION central.titulo_do_pedido_de_entrega(p_documento_versao_id uuid, p_fazenda_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT concat_ws(' · ',
    concat_ws(' ',
      CASE d.tipo
        WHEN 'projecao_rebanho' THEN 'Projeção do rebanho'
        WHEN 'pan' THEN 'PAN'
        WHEN 'plano_tatico' THEN 'Plano tático'
        WHEN 'dieta_planejada' THEN 'Dieta planejada'
        WHEN 'calendario_sanitario' THEN 'Calendário sanitário'
        WHEN 'tratos' THEN 'Plano de tratos'
        WHEN 'planejamento_alimentar' THEN 'Planejamento alimentar'
        WHEN 'metas' THEN 'Metas'
        WHEN 'fechamento_consumo' THEN 'Fechamento de consumo'
        WHEN 'carga_suporte' THEN 'Capacidade de suporte'
        WHEN 'relatorio_visita' THEN 'Relatório de visita'
        WHEN 'retrospectiva' THEN 'Retrospectiva'
        WHEN 'dossie_credito' THEN 'Dossiê de crédito'
        ELSE 'Documento'
      END,
      d.ano::text,
      'v' || v.numero::text),
    f.nome)
  FROM central.documento_versao v
  JOIN central.documento d ON d.id = v.documento_id AND d.fazenda_id = v.fazenda_id
  JOIN central.fazenda f ON f.id = v.fazenda_id
  WHERE v.id = p_documento_versao_id AND v.fazenda_id = p_fazenda_id
$$;
REVOKE ALL ON FUNCTION central.titulo_do_pedido_de_entrega(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.titulo_do_pedido_de_entrega(uuid, uuid) TO service_role;

CREATE FUNCTION central.abrir_pedido_de_entrega_da_aprovacao() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO central.pedido_de_aprovacao (
    id, fazenda_id, versao, tipo, titulo, detalhe, solicitante_id, solicitado_em, situacao, aprovacao_do_documento_id
  )
  VALUES (
    gen_random_uuid(),
    NEW.fazenda_id,
    1,
    'entrega',
    coalesce(central.titulo_do_pedido_de_entrega(NEW.documento_versao_id, NEW.fazenda_id), 'Documento'),
    coalesce(btrim(NEW.comentario_solicitante), ''),
    NEW.solicitante_id,
    NEW.criado_em,
    'pendente',
    NEW.id
  )
  ON CONFLICT (aprovacao_do_documento_id) WHERE aprovacao_do_documento_id IS NOT NULL DO NOTHING;
  RETURN NULL;
END
$$;
REVOKE ALL ON FUNCTION central.abrir_pedido_de_entrega_da_aprovacao() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER aprovacao_do_documento_abre_pedido_de_entrega AFTER INSERT ON central.aprovacao_do_documento
  FOR EACH ROW WHEN (NEW.situacao = 'pendente')
  EXECUTE FUNCTION central.abrir_pedido_de_entrega_da_aprovacao();

CREATE FUNCTION central.decidir_aprovacao_pelo_pedido_de_entrega() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_aprovacao central.aprovacao_do_documento;
BEGIN
  SELECT a.* INTO v_aprovacao
  FROM central.aprovacao_do_documento a
  WHERE a.id = NEW.aprovacao_do_documento_id
    AND a.fazenda_id = NEW.fazenda_id
    AND a.solicitante_id = NEW.solicitante_id
    AND a.situacao = 'pendente'
  FOR UPDATE;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM central.vinculo_fazenda vf
    WHERE vf.usuario_id = NEW.decidido_por
      AND vf.fazenda_id = NEW.fazenda_id
      AND vf.papel_vinculo IN ('gestor_regiao', 'diretoria')
  ) THEN
    RAISE EXCEPTION 'central.pedido_de_aprovacao: só o gestor da região ou a diretoria decide a entrega'
      USING ERRCODE = 'check_violation';
  END IF;
  UPDATE central.aprovacao_do_documento a
  SET situacao = CASE NEW.situacao WHEN 'aprovado' THEN 'aprovada' ELSE 'devolvida' END,
    decidido_por = NEW.decidido_por,
    decidido_em = NEW.decidido_em,
    comentario_decisao = NEW.motivo
  WHERE a.id = v_aprovacao.id AND a.situacao = 'pendente';
  IF NEW.situacao = 'aprovado' THEN
    UPDATE central.documento d
    SET requer_aprovacao = false
    FROM central.documento_versao v
    WHERE v.id = v_aprovacao.documento_versao_id
      AND v.fazenda_id = v_aprovacao.fazenda_id
      AND d.id = v.documento_id
      AND d.requer_aprovacao;
  END IF;
  RETURN NULL;
END
$$;
REVOKE ALL ON FUNCTION central.decidir_aprovacao_pelo_pedido_de_entrega() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER pedido_de_aprovacao_decide_a_aprovacao_do_documento AFTER UPDATE OF situacao ON central.pedido_de_aprovacao
  FOR EACH ROW WHEN (
    OLD.situacao = 'pendente' AND NEW.situacao <> 'pendente' AND NEW.aprovacao_do_documento_id IS NOT NULL
  )
  EXECUTE FUNCTION central.decidir_aprovacao_pelo_pedido_de_entrega();

CREATE FUNCTION central.fechar_pedido_de_entrega_pela_aprovacao() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE central.pedido_de_aprovacao p
  SET versao = p.versao + 1,
    situacao = CASE NEW.situacao WHEN 'aprovada' THEN 'aprovado' ELSE 'rejeitado' END,
    motivo = CASE NEW.situacao WHEN 'aprovada' THEN NULL ELSE btrim(NEW.comentario_decisao) END,
    decidido_por = NEW.decidido_por,
    decidido_em = NEW.decidido_em
  WHERE p.aprovacao_do_documento_id = NEW.id AND p.situacao = 'pendente'
    AND EXISTS (
      SELECT 1 FROM central.vinculo_fazenda vf
      WHERE vf.usuario_id = NEW.decidido_por AND vf.fazenda_id = NEW.fazenda_id
        AND vf.papel_vinculo IN ('gestor_regiao', 'diretoria')
    );
  RETURN NULL;
END
$$;
REVOKE ALL ON FUNCTION central.fechar_pedido_de_entrega_pela_aprovacao() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER aprovacao_do_documento_fecha_pedido_de_entrega AFTER UPDATE OF situacao ON central.aprovacao_do_documento
  FOR EACH ROW WHEN (OLD.situacao = 'pendente' AND NEW.situacao <> 'pendente')
  EXECUTE FUNCTION central.fechar_pedido_de_entrega_pela_aprovacao();

INSERT INTO central.pedido_de_aprovacao (
  id, fazenda_id, versao, tipo, titulo, detalhe, solicitante_id, solicitado_em, situacao, aprovacao_do_documento_id
)
SELECT gen_random_uuid(), a.fazenda_id, 1, 'entrega',
  coalesce(central.titulo_do_pedido_de_entrega(a.documento_versao_id, a.fazenda_id), 'Documento'),
  coalesce(btrim(a.comentario_solicitante), ''), a.solicitante_id, a.criado_em, 'pendente', a.id
FROM central.aprovacao_do_documento a
WHERE a.situacao = 'pendente'
ON CONFLICT (aprovacao_do_documento_id) WHERE aprovacao_do_documento_id IS NOT NULL DO NOTHING;
