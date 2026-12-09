CREATE FUNCTION central.padrao_vigente_numero(p_tipo text)
RETURNS integer
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT coalesce(max(v.numero), 0)::integer
  FROM central.padrao_versao v
  WHERE v.tipo = p_tipo
    AND v.estado = 'publicada'
    AND v.vigente_desde <= (now() AT TIME ZONE 'America/Cuiaba')::date
$$;

REVOKE ALL ON FUNCTION central.padrao_vigente_numero(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.padrao_vigente_numero(text) TO authenticated, service_role;

CREATE VIEW central.padrao_versao_vigente WITH (security_invoker = true) AS
SELECT v.* FROM central.padrao_versao v
WHERE v.estado = 'publicada' AND v.numero = central.padrao_vigente_numero(v.tipo);

GRANT SELECT ON central.padrao_versao_vigente TO authenticated, service_role;

CREATE OR REPLACE FUNCTION central.publicar_padrao_de_tabela(
  p_tipo text, p_numero integer, p_conteudo jsonb, p_vigente_desde date, p_autor_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_numero integer;
  v_versao central.padrao_versao;
  v_linhas integer;
BEGIN
  IF p_tipo NOT IN ('categorias', 'racas', 'causas_morte') THEN
    RAISE EXCEPTION 'central.padrao_versao: o tipo % não publica por esta RPC (D-929)', p_tipo
      USING ERRCODE = 'check_violation';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext('central.padrao_versao:' || p_tipo));
  SELECT coalesce(max(numero), 0) + 1 INTO v_numero
  FROM central.padrao_versao
  WHERE tipo = p_tipo AND estado = 'publicada';

  INSERT INTO central.padrao_versao (id, tipo, numero) VALUES (gen_random_uuid(), p_tipo, v_numero)
  RETURNING * INTO v_versao;

  IF p_tipo = 'categorias' THEN
    INSERT INTO central.categoria_animal (id, padrao_versao_id, codigo, nome, sexo, ua_referencia,
      classe_tamanho_lote, tecnica, ordem)
    SELECT gen_random_uuid(), v_versao.id, c.valor ->> 'codigo', c.valor ->> 'nome',
      NULLIF(c.valor ->> 'sexo', ''), NULLIF(c.valor ->> 'uaReferencia', '')::numeric,
      NULLIF(c.valor ->> 'classeTamanhoLote', ''), coalesce((c.valor ->> 'tecnica')::boolean, false),
      c.ordem::integer
    FROM jsonb_array_elements(p_conteudo -> 'categorias') WITH ORDINALITY AS c (valor, ordem);
    GET DIAGNOSTICS v_linhas = ROW_COUNT;
  ELSIF p_tipo = 'racas' THEN
    INSERT INTO central.raca (id, padrao_versao_id, codigo, nome, ordem)
    SELECT gen_random_uuid(), v_versao.id, c.valor ->> 'codigo', c.valor ->> 'nome', c.ordem::integer
    FROM jsonb_array_elements(p_conteudo -> 'racas') WITH ORDINALITY AS c (valor, ordem);
    GET DIAGNOSTICS v_linhas = ROW_COUNT;
  ELSE
    INSERT INTO central.causa_morte (id, padrao_versao_id, codigo, nome, grupo, exige_descricao, ordem)
    SELECT gen_random_uuid(), v_versao.id, c.valor ->> 'codigo', c.valor ->> 'nome', c.valor ->> 'grupo',
      coalesce((c.valor ->> 'exigeDescricao')::boolean, false), c.ordem::integer
    FROM jsonb_array_elements(p_conteudo -> 'causasMorte') WITH ORDINALITY AS c (valor, ordem);
    GET DIAGNOSTICS v_linhas = ROW_COUNT;
  END IF;

  IF v_linhas = 0 THEN
    RAISE EXCEPTION 'central.padrao_versao: publicação de % sem conteúdo (D-929)', p_tipo
      USING ERRCODE = 'check_violation';
  END IF;

  UPDATE central.padrao_versao
  SET estado = 'publicada', vigente_desde = p_vigente_desde, publicado_por = p_autor_id, publicado_em = now()
  WHERE id = v_versao.id
  RETURNING * INTO v_versao;
  INSERT INTO central.auditoria (tabela, registro_id, operacao, antes, depois, autor_id, via)
  VALUES ('padrao_versao', v_versao.id, 'insert', NULL,
    to_jsonb(v_versao) || jsonb_build_object('conteudo', p_conteudo), p_autor_id, 'api');
  RETURN v_versao.id;
END
$$;

REVOKE ALL ON FUNCTION central.publicar_padrao_de_tabela(text, integer, jsonb, date, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.publicar_padrao_de_tabela(text, integer, jsonb, date, uuid) TO service_role;

CREATE VIEW central.categoria_animal_vigente WITH (security_invoker = true) AS
SELECT k.id, k.codigo, k.nome, k.sexo, k.ua_referencia, k.classe_tamanho_lote, k.tecnica, k.ordem,
  jsonb_build_object('estado', v.estado, 'numero', v.numero) AS padrao_versao
FROM central.categoria_animal k
JOIN central.padrao_versao v ON v.id = k.padrao_versao_id
WHERE v.tipo = 'categorias' AND v.estado = 'publicada'
  AND v.numero = central.padrao_vigente_numero('categorias');

CREATE VIEW central.raca_vigente WITH (security_invoker = true) AS
SELECT r.id, r.codigo, r.nome, r.ordem,
  jsonb_build_object('estado', v.estado, 'numero', v.numero) AS padrao_versao
FROM central.raca r
JOIN central.padrao_versao v ON v.id = r.padrao_versao_id
WHERE v.tipo = 'racas' AND v.estado = 'publicada'
  AND v.numero = central.padrao_vigente_numero('racas');

CREATE VIEW central.causa_morte_vigente WITH (security_invoker = true) AS
SELECT c.id, c.codigo, c.nome, c.grupo, c.exige_descricao, c.ordem,
  jsonb_build_object('estado', v.estado, 'numero', v.numero) AS padrao_versao
FROM central.causa_morte c
JOIN central.padrao_versao v ON v.id = c.padrao_versao_id
WHERE v.tipo = 'causas_morte' AND v.estado = 'publicada'
  AND v.numero = central.padrao_vigente_numero('causas_morte');

GRANT SELECT ON central.categoria_animal_vigente, central.raca_vigente, central.causa_morte_vigente
  TO authenticated, service_role;

CREATE OR REPLACE FUNCTION central.corrigir_categoria_do_lote_importado(
  p_chave uuid, p_fazenda_id uuid, p_lote_id uuid, p_categoria_codigo text, p_revisor_id uuid,
  p_revisada_em timestamptz
)
RETURNS timestamptz
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_existente central.evento;
  v_revisao migracao.revisao_categoria_lote;
  v_categoria central.categoria_animal;
  v_composicao central.lote_composicao;
  v_fuso text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('central.lote:' || p_lote_id::text, 0));
  SELECT * INTO v_existente FROM central.evento WHERE id = p_chave;
  IF FOUND THEN
    IF v_existente.tipo <> 'mudanca_categoria' OR v_existente.fazenda_id <> p_fazenda_id
      OR v_existente.payload ->> 'lote_id' <> p_lote_id::text OR v_existente.payload ->> 'categoria' <> p_categoria_codigo THEN
      RAISE EXCEPTION 'central.evento: a chave % já gravou outro conteúdo (ENG-090)', p_chave
        USING ERRCODE = 'unique_violation';
    END IF;
    RETURN v_existente.registrado_em;
  END IF;

  SELECT r.* INTO v_revisao
  FROM migracao.revisao_categoria_lote r
  JOIN migracao.de_para d ON d.id_origem = r.lote_origem_id AND d.tabela_destino = 'lote'
  WHERE d.id_destino = p_lote_id AND r.fazenda_id = p_fazenda_id AND r.motivo = 'categoria' AND r.revisor_id IS NULL
  ORDER BY r.linha
  LIMIT 1
  FOR UPDATE OF r;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'migracao.revisao_categoria_lote: o lote % não tem revisão de categoria pendente (D-830)', p_lote_id
      USING ERRCODE = 'check_violation';
  END IF;

  SELECT k.* INTO v_categoria
  FROM central.categoria_animal k
  JOIN central.padrao_versao v ON v.id = k.padrao_versao_id
  WHERE k.codigo = p_categoria_codigo AND NOT k.tecnica AND v.estado = 'publicada'
    AND v.numero = central.padrao_vigente_numero('categorias')
  LIMIT 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'central.categoria_animal: categoria % fora dos padrões publicados (D-906)', p_categoria_codigo
      USING ERRCODE = 'foreign_key_violation';
  END IF;

  SELECT c.* INTO v_composicao
  FROM central.lote_composicao c
  JOIN central.categoria_animal k ON k.id = c.categoria_id
  WHERE c.lote_id = p_lote_id AND c.fazenda_id = p_fazenda_id AND k.codigo = 'a_revisar'
  ORDER BY c.id
  LIMIT 1
  FOR UPDATE OF c;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'central.lote_composicao: o lote % não tem linha a_revisar (D-830)', p_lote_id
      USING ERRCODE = 'check_violation';
  END IF;

  SELECT f.fuso INTO v_fuso FROM central.fazenda f WHERE f.id = p_fazenda_id;

  PERFORM set_config('central.autor_id', p_revisor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao,
    situacao, regra_versao)
  VALUES (p_chave, p_fazenda_id, 'mudanca_categoria', (p_revisada_em AT TIME ZONE v_fuso)::date, p_revisada_em,
    p_revisor_id, 'central',
    jsonb_build_object('lote_id', p_lote_id, 'composicao_id', v_composicao.id,
      'categoria_anterior_id', v_composicao.categoria_id, 'categoria_id', v_categoria.id,
      'categoria', v_categoria.codigo, 'sexo', v_categoria.sexo, 'motivo', 'revisao_da_importacao'),
    1, 'aceito', '1.0.0');
  UPDATE central.lote_composicao SET categoria_id = v_categoria.id, sexo = v_categoria.sexo
  WHERE id = v_composicao.id;
  UPDATE central.lote SET versao = versao + 1 WHERE id = p_lote_id AND fazenda_id = p_fazenda_id;
  UPDATE migracao.revisao_categoria_lote
  SET categoria_codigo = v_categoria.codigo, sexo = v_categoria.sexo, era = v_composicao.era,
    revisor_id = p_revisor_id, revisado_em = p_revisada_em
  WHERE id = v_revisao.id;
  RETURN p_revisada_em;
END
$$;
