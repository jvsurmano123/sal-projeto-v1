CREATE FUNCTION central.publicar_tabela_de_forrageiras(
  p_numero integer, p_conteudo jsonb, p_vigente_desde date, p_autor_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_anterior uuid;
  v_versao central.padrao_versao;
  v_rascunho_antes central.padrao_rascunho;
  v_rascunho_depois central.padrao_rascunho;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('central.padrao_versao:forrageiras'));
  SELECT * INTO v_versao FROM central.padrao_versao
  WHERE tipo = 'forrageiras' AND numero = p_numero AND estado = 'publicada';
  IF FOUND THEN
    RETURN v_versao.id;
  END IF;
  SELECT id INTO v_anterior FROM central.padrao_versao
  WHERE tipo = 'forrageiras' AND estado = 'publicada' AND numero = p_numero - 1
    AND NOT EXISTS (SELECT 1 FROM central.padrao_versao n WHERE n.tipo = 'forrageiras' AND n.numero >= p_numero);
  IF v_anterior IS NULL THEN
    RAISE EXCEPTION 'central.padrao_versao: a versão % das forrageiras não é a próxima (D-047)', p_numero
      USING ERRCODE = 'serialization_failure';
  END IF;

  INSERT INTO central.padrao_versao (id, tipo, numero) VALUES (gen_random_uuid(), 'forrageiras', p_numero)
  RETURNING * INTO v_versao;

  INSERT INTO central.forrageira (id, padrao_versao_id, codigo, sigla, nome, producao_potencial_kg_ms_ha,
    diferimento_kg_ms_ha, densidade_kg_ms_cm, dias_safra, altura_entrada_cm, altura_saida_cm, provisorio, ordem)
  SELECT gen_random_uuid(), v_versao.id, n.codigo, n.sigla, n.nome, n.producao, n.diferimento, n.densidade,
    n.dias_safra, n.entrada, n.saida,
    coalesce((
      SELECT a.provisorio
        AND (a.producao_potencial_kg_ms_ha, a.diferimento_kg_ms_ha, a.densidade_kg_ms_cm, a.dias_safra)
          = (n.producao, n.diferimento, n.densidade, n.dias_safra)
        AND a.altura_entrada_cm IS NOT DISTINCT FROM n.entrada AND a.altura_saida_cm IS NOT DISTINCT FROM n.saida
      FROM central.forrageira a WHERE a.padrao_versao_id = v_anterior AND a.codigo = n.codigo), false),
    n.ordem
  FROM (
    SELECT f.valor ->> 'codigo' AS codigo, btrim(f.valor ->> 'sigla') AS sigla, btrim(f.valor ->> 'nome') AS nome,
      (f.valor -> 'parametros' ->> 'producaoPotencial')::numeric AS producao,
      (f.valor -> 'parametros' ->> 'diferimento')::numeric AS diferimento,
      (f.valor -> 'parametros' ->> 'densidadeEmKgMsPorCm')::numeric AS densidade,
      (f.valor -> 'parametros' ->> 'diasDeSafra')::integer AS dias_safra,
      (f.valor -> 'parametros' -> 'alturas' ->> 'entradaEmCm')::numeric AS entrada,
      (f.valor -> 'parametros' -> 'alturas' ->> 'saidaEmCm')::numeric AS saida,
      f.ordem::integer AS ordem
    FROM jsonb_array_elements(p_conteudo -> 'forrageiras') WITH ORDINALITY AS f (valor, ordem)
  ) n;

  UPDATE central.padrao_versao
  SET estado = 'publicada', vigente_desde = p_vigente_desde, publicado_por = p_autor_id, publicado_em = now()
  WHERE id = v_versao.id
  RETURNING * INTO v_versao;
  INSERT INTO central.auditoria (tabela, registro_id, operacao, antes, depois, autor_id, via)
  VALUES ('padrao_versao', v_versao.id, 'insert', NULL,
    to_jsonb(v_versao) || jsonb_build_object('conteudo', p_conteudo), p_autor_id, 'api');

  SELECT * INTO v_rascunho_antes FROM central.padrao_rascunho WHERE tipo = 'forrageiras';
  IF FOUND AND v_rascunho_antes.conteudo IS NOT NULL THEN
    UPDATE central.padrao_rascunho
    SET conteudo = NULL, baseado_na = NULL, editado_por = p_autor_id, editado_em = now()
    WHERE id = v_rascunho_antes.id
    RETURNING * INTO v_rascunho_depois;
    INSERT INTO central.auditoria (tabela, registro_id, operacao, antes, depois, autor_id, via)
    VALUES ('padrao_rascunho', v_rascunho_depois.id, 'update', to_jsonb(v_rascunho_antes), to_jsonb(v_rascunho_depois),
      p_autor_id, 'api');
  END IF;
  RETURN v_versao.id;
END
$$;

REVOKE ALL ON FUNCTION central.publicar_tabela_de_forrageiras(integer, jsonb, date, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.publicar_tabela_de_forrageiras(integer, jsonb, date, uuid) TO service_role;
