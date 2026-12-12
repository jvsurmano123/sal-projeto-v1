ALTER TABLE central.contrato_valor ADD COLUMN vigente_desde date;

CREATE FUNCTION central.autor_cuida_do_contrato(p_autor_id uuid, p_fazendas jsonb)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT jsonb_typeof(p_fazendas) = 'array' AND p_fazendas <> '[]'::jsonb AND NOT EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_fazendas) AS x(item)
    WHERE NOT EXISTS (
      SELECT 1 FROM central.vinculo_fazenda vf
      WHERE vf.usuario_id = p_autor_id
        AND vf.fazenda_id = (x.item ->> 'fazendaId')::uuid
        AND vf.papel_vinculo IN ('gestor_regiao', 'diretoria')
    )
  )
$$;

REVOKE ALL ON FUNCTION central.autor_cuida_do_contrato(uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.autor_cuida_do_contrato(uuid, jsonb) TO service_role;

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
    INSERT INTO central.contrato SELECT v_linha.*;
    INSERT INTO central.contrato_valor (contrato_id, cliente_id, contrato_versao, mensalidade, autor_id, vigente_desde)
    VALUES (v_linha.id, v_linha.cliente_id, v_linha.versao, v_mensalidade, p_autor_id, v_linha.inicio);
    RETURN;
  END IF;
  SELECT * INTO v_atual FROM central.contrato t WHERE t.id = v_linha.id;
  IF FOUND AND NOT central.autor_cuida_do_contrato(p_autor_id, v_atual.fazendas) THEN
    RAISE EXCEPTION 'central.contrato: só o gestor da região ou a diretoria cuida do contrato' USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT * INTO v_ultimo FROM central.contrato_valor cv
  WHERE cv.contrato_id = v_linha.id ORDER BY cv.contrato_versao DESC LIMIT 1;
  IF p_conteudo ->> 'tipo' = 'reajustar' THEN
    v_desde := (p_conteudo ->> 'vigenteDesde')::date;
    IF v_desde IS NULL OR v_desde < v_linha.inicio OR v_desde >= v_linha.fim THEN
      RAISE EXCEPTION 'central.contrato_valor: o reajuste precisa valer dentro da vigência' USING ERRCODE = 'check_violation';
    END IF;
    IF v_ultimo.vigente_desde IS NOT NULL AND v_desde < v_ultimo.vigente_desde THEN
      RAISE EXCEPTION 'central.contrato_valor: o reajuste não pode valer antes do último' USING ERRCODE = 'check_violation';
    END IF;
  ELSIF v_ultimo.id IS NOT NULL AND (p_conteudo ->> 'tipo' <> 'renovar' OR v_ultimo.mensalidade = v_mensalidade) THEN
    v_mensalidade := v_ultimo.mensalidade;
    v_desde := v_ultimo.vigente_desde;
  ELSE
    v_desde := greatest(coalesce(v_ultimo.vigente_desde, v_linha.inicio), v_linha.inicio);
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
  INSERT INTO central.contrato_valor (contrato_id, cliente_id, contrato_versao, mensalidade, autor_id, vigente_desde)
  VALUES (v_linha.id, v_linha.cliente_id, v_linha.versao, v_mensalidade, p_autor_id, v_desde);
END
$$;

REVOKE ALL ON FUNCTION central.guardar_contrato(uuid, uuid, integer, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.guardar_contrato(uuid, uuid, integer, jsonb, jsonb) TO service_role;

CREATE TABLE central.contrato_arquivo (
  id uuid NOT NULL,
  contrato_id uuid NOT NULL,
  cliente_id uuid NOT NULL,
  caminho text NOT NULL,
  sha256 text NOT NULL,
  bytes bigint NOT NULL,
  enviado_por uuid NOT NULL,
  enviado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT contrato_arquivo_pk PRIMARY KEY (id),
  CONSTRAINT contrato_arquivo_caminho_uq UNIQUE (caminho),
  CONSTRAINT contrato_arquivo_contrato_id_fk FOREIGN KEY (contrato_id, cliente_id)
    REFERENCES central.contrato (id, cliente_id),
  CONSTRAINT contrato_arquivo_enviado_por_fk FOREIGN KEY (enviado_por) REFERENCES central.usuario (id),
  CONSTRAINT contrato_arquivo_caminho_ck
    CHECK (caminho = cliente_id::text || '/' || contrato_id::text || '/' || id::text || '.pdf'),
  CONSTRAINT contrato_arquivo_sha256_ck CHECK (sha256 ~ '^[0-9a-f]{64}$'),
  CONSTRAINT contrato_arquivo_bytes_ck CHECK (bytes > 0 AND bytes <= 10485760)
);

CREATE INDEX contrato_arquivo_contrato_id_cliente_id_ix ON central.contrato_arquivo (contrato_id, cliente_id);
CREATE INDEX contrato_arquivo_cliente_id_ix ON central.contrato_arquivo (cliente_id);
CREATE INDEX contrato_arquivo_enviado_por_ix ON central.contrato_arquivo (enviado_por);

ALTER TABLE central.contrato_arquivo ENABLE ROW LEVEL SECURITY;
CREATE POLICY contrato_arquivo_le_quem_cuida ON central.contrato_arquivo
  FOR SELECT TO authenticated
  USING (contrato_id IN (
    SELECT c.id
    FROM central.contrato c
    CROSS JOIN LATERAL jsonb_array_elements(c.fazendas) AS x(item)
    JOIN central.vinculo_fazenda vf ON vf.fazenda_id = (x.item ->> 'fazendaId')::uuid
    WHERE vf.usuario_id = (SELECT auth.uid())
      AND vf.papel_vinculo IN ('gestor_regiao', 'diretoria')
  ));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.contrato_arquivo AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER contrato_arquivo_recusa_delete BEFORE DELETE ON central.contrato_arquivo
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER contrato_arquivo_audita AFTER INSERT ON central.contrato_arquivo
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
REVOKE ALL ON central.contrato_arquivo FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.contrato_arquivo TO authenticated;
GRANT SELECT, INSERT ON central.contrato_arquivo TO service_role;

CREATE FUNCTION central.registrar_contrato_arquivo(
  p_id uuid,
  p_contrato_id uuid,
  p_caminho text,
  p_sha256 text,
  p_bytes bigint,
  p_autor_id uuid
)
RETURNS central.contrato_arquivo
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_contrato central.contrato;
  v_linha central.contrato_arquivo;
BEGIN
  SELECT * INTO v_contrato FROM central.contrato c WHERE c.id = p_contrato_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'central.contrato_arquivo: contrato % não existe', p_contrato_id USING ERRCODE = 'foreign_key_violation';
  END IF;
  IF NOT central.autor_cuida_do_contrato(p_autor_id, v_contrato.fazendas) THEN
    RAISE EXCEPTION 'central.contrato_arquivo: só o gestor da região ou a diretoria guarda o PDF do contrato'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT * INTO v_linha FROM central.contrato_arquivo a WHERE a.id = p_id;
  IF FOUND THEN
    IF v_linha.contrato_id <> p_contrato_id OR v_linha.sha256 <> p_sha256 THEN
      RAISE EXCEPTION 'central.contrato_arquivo: o arquivo % já guardou outro conteúdo', p_id USING ERRCODE = 'unique_violation';
    END IF;
    RETURN v_linha;
  END IF;
  PERFORM set_config('central.autor_id', p_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  INSERT INTO central.contrato_arquivo (id, contrato_id, cliente_id, caminho, sha256, bytes, enviado_por)
  VALUES (p_id, p_contrato_id, v_contrato.cliente_id, p_caminho, p_sha256, p_bytes, p_autor_id)
  RETURNING * INTO v_linha;
  RETURN v_linha;
END
$$;

REVOKE ALL ON FUNCTION central.registrar_contrato_arquivo(uuid, uuid, text, text, bigint, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.registrar_contrato_arquivo(uuid, uuid, text, text, bigint, uuid) TO service_role;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('contrato', 'contrato', false, 10485760, ARRAY['application/pdf'])
ON CONFLICT (id) DO NOTHING;

CREATE POLICY contrato_pdf_le_quem_cuida ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'contrato'
    AND EXISTS (SELECT 1 FROM central.contrato_arquivo a WHERE a.caminho = objects.name)
    AND (SELECT central.sessao_cumpre_o_segundo_fator())
  );
