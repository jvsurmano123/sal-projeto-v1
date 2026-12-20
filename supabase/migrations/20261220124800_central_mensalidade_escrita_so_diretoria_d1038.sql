DROP POLICY contrato_valor_le_quem_pode ON central.contrato_valor;
CREATE POLICY contrato_valor_le_quem_pode ON central.contrato_valor
  FOR SELECT TO authenticated
  USING (cliente_id IN (
    SELECT f.cliente_id FROM central.fazenda f
    JOIN central.vinculo_fazenda vf ON vf.fazenda_id = f.id
    JOIN central.equipe_maxima em ON em.usuario_id = vf.usuario_id AND em.ativo AND em.papel = 'diretoria'
    JOIN central.usuario u ON u.id = em.usuario_id AND u.ativo
    WHERE vf.usuario_id = (SELECT auth.uid())
      AND vf.papel_vinculo = 'diretoria'
  ));

CREATE OR REPLACE FUNCTION central.guardar_contrato(p_chave uuid, p_autor_id uuid, p_versao_esperada integer, p_conteudo jsonb, p_linha jsonb)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_linha central.contrato;
  v_atual central.contrato;
  v_ultimo central.contrato_valor;
  v_mensalidade numeric;
  v_desde date;
BEGIN
  IF NOT central.abrir_comando_da_gestao(p_chave, p_autor_id, 'contrato', p_conteudo, (p_linha ->> 'id')::uuid) THEN
    RETURN;
  END IF;
  v_linha := jsonb_populate_record(NULL::central.contrato, p_linha || jsonb_build_object('criado_em', now()));
  v_mensalidade := (p_linha ->> 'mensalidade')::numeric;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(v_linha.fazendas) AS x(item)
    WHERE NOT EXISTS (
      SELECT 1 FROM central.fazenda f
      WHERE f.id = (x.item ->> 'fazendaId')::uuid AND f.cliente_id = v_linha.cliente_id
    )
  ) THEN
    RAISE EXCEPTION 'central.contrato: há fazenda de outro cliente' USING ERRCODE = 'foreign_key_violation';
  END IF;
  IF NOT central.autor_cuida_do_contrato(p_autor_id, v_linha.fazendas) THEN
    RAISE EXCEPTION 'central.contrato: só o gestor da região ou a diretoria cuida do contrato' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_versao_esperada = 0 THEN
    IF p_conteudo ->> 'tipo' = 'reajustar' THEN
      RAISE EXCEPTION 'central.contrato: reajuste só de contrato que já existe' USING ERRCODE = 'check_violation';
    END IF;
    IF v_mensalidade IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM central.equipe_maxima d
      JOIN central.usuario u ON u.id = d.usuario_id AND u.ativo
      WHERE d.usuario_id = p_autor_id AND d.ativo AND d.papel = 'diretoria'
    ) THEN
      RAISE EXCEPTION 'central.contrato_valor: só a diretoria define a mensalidade' USING ERRCODE = 'insufficient_privilege';
    END IF;
    INSERT INTO central.contrato SELECT v_linha.*;
    IF v_mensalidade IS NOT NULL THEN
      INSERT INTO central.contrato_valor (contrato_id, cliente_id, contrato_versao, mensalidade, autor_id, vigente_desde)
      VALUES (v_linha.id, v_linha.cliente_id, v_linha.versao, v_mensalidade, p_autor_id, v_linha.inicio);
    END IF;
    RETURN;
  END IF;
  SELECT * INTO v_atual FROM central.contrato t WHERE t.id = v_linha.id;
  IF FOUND AND NOT central.autor_cuida_do_contrato(p_autor_id, v_atual.fazendas) THEN
    RAISE EXCEPTION 'central.contrato: só o gestor da região ou a diretoria cuida do contrato' USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT * INTO v_ultimo FROM central.contrato_valor cv
  WHERE cv.contrato_id = v_linha.id ORDER BY cv.contrato_versao DESC LIMIT 1;
  IF (p_conteudo ->> 'tipo' = 'reajustar'
      OR (p_conteudo ->> 'tipo' = 'renovar' AND v_mensalidade IS NOT NULL
        AND v_mensalidade IS DISTINCT FROM v_ultimo.mensalidade))
    AND NOT EXISTS (
      SELECT 1 FROM central.equipe_maxima d
      JOIN central.usuario u ON u.id = d.usuario_id AND u.ativo
      WHERE d.usuario_id = p_autor_id AND d.ativo AND d.papel = 'diretoria'
    ) THEN
    RAISE EXCEPTION 'central.contrato_valor: só a diretoria define a mensalidade' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_conteudo ->> 'tipo' = 'reajustar' THEN
    v_desde := (p_conteudo ->> 'vigenteDesde')::date;
    IF v_desde IS NULL OR v_desde < v_linha.inicio OR v_desde >= v_linha.fim THEN
      RAISE EXCEPTION 'central.contrato_valor: o reajuste precisa valer dentro da vigência' USING ERRCODE = 'check_violation';
    END IF;
    IF v_ultimo.vigente_desde IS NOT NULL AND v_desde < v_ultimo.vigente_desde THEN
      RAISE EXCEPTION 'central.contrato_valor: o reajuste não pode valer antes do último' USING ERRCODE = 'check_violation';
    END IF;
  ELSIF p_conteudo ->> 'tipo' = 'renovar' AND v_mensalidade IS NOT NULL
    AND v_mensalidade IS DISTINCT FROM v_ultimo.mensalidade THEN
    v_desde := greatest(coalesce(v_ultimo.vigente_desde, v_linha.inicio), v_linha.inicio);
  ELSE
    -- editar, encerrar e renovar sem valor novo nunca definem mensalidade: repetem a vigente (ou nenhuma).
    v_mensalidade := v_ultimo.mensalidade;
    v_desde := v_ultimo.vigente_desde;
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
  IF v_mensalidade IS NOT NULL THEN
    INSERT INTO central.contrato_valor (contrato_id, cliente_id, contrato_versao, mensalidade, autor_id, vigente_desde)
    VALUES (v_linha.id, v_linha.cliente_id, v_linha.versao, v_mensalidade, p_autor_id, v_desde);
  END IF;
END
$$;

REVOKE ALL ON FUNCTION central.guardar_contrato(uuid, uuid, integer, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.guardar_contrato(uuid, uuid, integer, jsonb, jsonb) TO service_role;

COMMENT ON TABLE central.contrato_valor IS
  'Mensalidade versionada do contrato; só a diretoria geral (papel diretoria) lê e define o valor; a diretoria técnica não lê nem grava (D-625, D-1038).';
COMMENT ON FUNCTION central.guardar_contrato(uuid, uuid, integer, jsonb, jsonb) IS
  'Grava o contrato e sua versão; só a diretoria geral (papel diretoria) define, reajusta ou renova com mudança de mensalidade (D-1038).';
