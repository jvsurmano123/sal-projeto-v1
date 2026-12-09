CREATE TABLE central.insumo_catalogo_item (
  id uuid NOT NULL,
  padrao_versao_id uuid NOT NULL,
  padrao_tipo text NOT NULL DEFAULT 'insumos',
  insumo_catalogo_id uuid,
  codigo text NOT NULL,
  nome text NOT NULL,
  tipo text NOT NULL,
  unidade_uso text NOT NULL DEFAULT 'kg',
  prazo_entrega_dias integer,
  ordem integer NOT NULL,
  CONSTRAINT insumo_catalogo_item_pk PRIMARY KEY (id),
  CONSTRAINT insumo_catalogo_item_uq UNIQUE (padrao_versao_id, padrao_tipo, codigo),
  CONSTRAINT insumo_catalogo_item_padrao_versao_id_fk FOREIGN KEY (padrao_versao_id, padrao_tipo)
    REFERENCES central.padrao_versao (id, tipo),
  CONSTRAINT insumo_catalogo_item_insumo_catalogo_id_fk FOREIGN KEY (insumo_catalogo_id)
    REFERENCES central.insumo_catalogo (id),
  CONSTRAINT insumo_catalogo_item_padrao_tipo_ck CHECK (padrao_tipo = 'insumos'),
  CONSTRAINT insumo_catalogo_item_codigo_ck CHECK (codigo ~ '^[a-z0-9_]+$'),
  CONSTRAINT insumo_catalogo_item_nome_ck CHECK (btrim(nome) <> ''),
  CONSTRAINT insumo_catalogo_item_tipo_ck CHECK (tipo IN ('nucleo', 'ingrediente', 'pastagem', 'sanidade', 'dieta')),
  CONSTRAINT insumo_catalogo_item_unidade_uso_ck CHECK (unidade_uso = 'kg'),
  CONSTRAINT insumo_catalogo_item_prazo_entrega_dias_ck CHECK (prazo_entrega_dias BETWEEN 0 AND 365)
);

CREATE INDEX insumo_catalogo_item_padrao_versao_id_ix ON central.insumo_catalogo_item (padrao_versao_id);
CREATE INDEX insumo_catalogo_item_insumo_catalogo_id_ix ON central.insumo_catalogo_item (insumo_catalogo_id)
  WHERE insumo_catalogo_id IS NOT NULL;

INSERT INTO central.padrao_versao (id, tipo, numero, estado, vigente_desde, publicado_em, notas) VALUES
  ('5a000003-0000-4000-8000-000000000001', 'insumos', 1, 'publicada',
   (now() AT TIME ZONE 'America/Cuiaba')::date, now(),
   'Versão 1: os três núcleos do catálogo inicial da Máxima.');

INSERT INTO central.insumo_catalogo_item (id, padrao_versao_id, codigo, nome, tipo, unidade_uso,
  prazo_entrega_dias, ordem) VALUES
  ('5a000004-0000-4000-8000-000000000001', '5a000003-0000-4000-8000-000000000001',
   'nucleo_mineral_120p', 'Núcleo mineral 120 P', 'nucleo', 'kg', 15, 1),
  ('5a000004-0000-4000-8000-000000000002', '5a000003-0000-4000-8000-000000000001',
   'nucleo_proteico_seca', 'Núcleo proteico da seca', 'nucleo', 'kg', 15, 2),
  ('5a000004-0000-4000-8000-000000000003', '5a000003-0000-4000-8000-000000000001',
   'nucleo_creep', 'Núcleo para creep-feeding', 'nucleo', 'kg', 20, 3)
ON CONFLICT DO NOTHING;

ALTER TABLE central.insumo_catalogo_item ENABLE ROW LEVEL SECURITY;
CREATE POLICY insumo_catalogo_item_le_por_vinculo_ou_equipe_maxima ON central.insumo_catalogo_item
  FOR SELECT TO authenticated USING ((SELECT central.pode_ler_padrao_maxima()));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.insumo_catalogo_item AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER insumo_catalogo_item_recusa_mudanca_publicada BEFORE INSERT OR UPDATE ON central.insumo_catalogo_item
  FOR EACH ROW EXECUTE FUNCTION central.padrao_recusar_mudanca_em_versao_publicada();
CREATE TRIGGER insumo_catalogo_item_recusa_delete BEFORE DELETE ON central.insumo_catalogo_item
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
REVOKE ALL ON central.insumo_catalogo_item FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.insumo_catalogo_item TO authenticated;
GRANT SELECT, INSERT ON central.insumo_catalogo_item TO service_role;

CREATE OR REPLACE FUNCTION central.publicar_padrao_de_tabela_com_chave(
  p_tipo text, p_conteudo jsonb, p_autor_id uuid, p_chave text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_numero integer;
  v_versao central.padrao_versao;
  v_linhas integer;
  v_existente central.padrao_versao%ROWTYPE;
BEGIN
  IF p_tipo NOT IN ('categorias', 'racas', 'causas_morte', 'km_padrao', 'insumos') THEN
    RAISE EXCEPTION 'central.padrao_versao: o tipo % não publica por esta RPC (D-929)', p_tipo
      USING ERRCODE = 'check_violation';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext('central.padrao_versao:' || p_tipo));
  IF p_chave IS NOT NULL THEN
    SELECT v.* INTO v_existente
    FROM central.auditoria a
    JOIN central.padrao_versao v ON v.id = a.registro_id
    WHERE a.tabela = 'padrao_versao'
      AND a.depois ->> 'chave_de_pedido' = p_chave
      AND a.depois ->> 'tipo' = p_tipo
    ORDER BY a.em DESC
    LIMIT 1;
    IF FOUND THEN
      RETURN v_existente.id;
    END IF;
  END IF;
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
  ELSIF p_tipo = 'causas_morte' THEN
    INSERT INTO central.causa_morte (id, padrao_versao_id, codigo, nome, grupo, exige_descricao, ordem)
    SELECT gen_random_uuid(), v_versao.id, c.valor ->> 'codigo', c.valor ->> 'nome', c.valor ->> 'grupo',
      coalesce((c.valor ->> 'exigeDescricao')::boolean, false), c.ordem::integer
    FROM jsonb_array_elements(p_conteudo -> 'causasMorte') WITH ORDINALITY AS c (valor, ordem);
    GET DIAGNOSTICS v_linhas = ROW_COUNT;
  ELSIF p_tipo = 'km_padrao' THEN
    INSERT INTO central.km_padrao (id, padrao_versao_id, valor, ordem)
    SELECT gen_random_uuid(), v_versao.id, (c.valor ->> 'valor')::numeric, c.ordem::integer
    FROM jsonb_array_elements(p_conteudo -> 'km') WITH ORDINALITY AS c (valor, ordem);
    GET DIAGNOSTICS v_linhas = ROW_COUNT;
  ELSE
    INSERT INTO central.insumo_catalogo (id, codigo, nome, tipo, unidade_uso, prazo_entrega_dias)
    SELECT gen_random_uuid(), c.valor ->> 'codigo', c.valor ->> 'nome', c.valor ->> 'tipo', 'kg',
      NULLIF(c.valor ->> 'prazoEntregaDias', '')::integer
    FROM jsonb_array_elements(p_conteudo -> 'insumos') WITH ORDINALITY AS c (valor, ordem)
    ON CONFLICT (codigo) DO NOTHING;
    INSERT INTO central.insumo_catalogo_item (id, padrao_versao_id, insumo_catalogo_id, codigo, nome,
      tipo, unidade_uso, prazo_entrega_dias, ordem)
    SELECT gen_random_uuid(), v_versao.id, k.id, c.valor ->> 'codigo', c.valor ->> 'nome',
      c.valor ->> 'tipo', 'kg', NULLIF(c.valor ->> 'prazoEntregaDias', '')::integer, c.ordem::integer
    FROM jsonb_array_elements(p_conteudo -> 'insumos') WITH ORDINALITY AS c (valor, ordem)
    LEFT JOIN central.insumo_catalogo k ON k.codigo = c.valor ->> 'codigo';
    GET DIAGNOSTICS v_linhas = ROW_COUNT;
  END IF;

  IF v_linhas = 0 THEN
    RAISE EXCEPTION 'central.padrao_versao: publicação de % sem conteúdo (D-929)', p_tipo
      USING ERRCODE = 'check_violation';
  END IF;

  UPDATE central.padrao_versao
  SET estado = 'publicada', vigente_desde = (now() AT TIME ZONE 'America/Cuiaba')::date,
    publicado_por = p_autor_id, publicado_em = now()
  WHERE id = v_versao.id
  RETURNING * INTO v_versao;
  INSERT INTO central.auditoria (tabela, registro_id, operacao, antes, depois, autor_id, via)
  VALUES ('padrao_versao', v_versao.id, 'insert', NULL,
    to_jsonb(v_versao) || jsonb_build_object('conteudo', p_conteudo, 'chave_de_pedido', p_chave),
    p_autor_id, 'api');
  RETURN v_versao.id;
END
$$;

REVOKE ALL ON FUNCTION central.publicar_padrao_de_tabela_com_chave(text, jsonb, uuid, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.publicar_padrao_de_tabela_com_chave(text, jsonb, uuid, text) TO service_role;

CREATE VIEW central.insumo_catalogo_vigente WITH (security_invoker = true) AS
SELECT i.id, i.insumo_catalogo_id, i.codigo, i.nome, i.tipo, i.unidade_uso, i.prazo_entrega_dias, i.ordem,
  jsonb_build_object('estado', v.estado, 'numero', v.numero) AS padrao_versao
FROM central.insumo_catalogo_item i
JOIN central.padrao_versao v ON v.id = i.padrao_versao_id
WHERE v.tipo = 'insumos' AND v.estado = 'publicada'
  AND v.numero = central.padrao_vigente_numero('insumos');

GRANT SELECT ON central.insumo_catalogo_vigente TO authenticated, service_role;
REVOKE ALL ON central.insumo_catalogo_vigente FROM PUBLIC, anon;
