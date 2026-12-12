CREATE TABLE central.nota_do_pbc (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  indicador text,
  texto text NOT NULL,
  visibilidade text NOT NULL,
  autor_id uuid NOT NULL,
  autor_nome text NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT nota_do_pbc_pk PRIMARY KEY (id),
  CONSTRAINT nota_do_pbc_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT nota_do_pbc_autor_id_fk FOREIGN KEY (autor_id) REFERENCES central.usuario (id),
  CONSTRAINT nota_do_pbc_visibilidade_ck CHECK (visibilidade IN ('publica', 'privada')),
  CONSTRAINT nota_do_pbc_texto_ck CHECK (btrim(texto) <> '' AND char_length(texto) <= 2000),
  CONSTRAINT nota_do_pbc_indicador_ck CHECK (indicador IS NULL OR (btrim(indicador) <> '' AND char_length(indicador) <= 120)),
  CONSTRAINT nota_do_pbc_autor_nome_ck CHECK (btrim(autor_nome) <> '')
);

CREATE INDEX nota_do_pbc_fazenda_id_ix ON central.nota_do_pbc (fazenda_id, criado_em DESC);
CREATE INDEX nota_do_pbc_autor_id_ix ON central.nota_do_pbc (autor_id);

CREATE TRIGGER nota_do_pbc_recusa_delete BEFORE DELETE ON central.nota_do_pbc
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER nota_do_pbc_audita AFTER INSERT OR UPDATE ON central.nota_do_pbc
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();

ALTER TABLE central.nota_do_pbc ENABLE ROW LEVEL SECURITY;

CREATE POLICY nota_do_pbc_le_por_vinculo ON central.nota_do_pbc
  FOR SELECT TO authenticated
  USING (
    central.ve_pbc_e_entregas(fazenda_id)
    AND (visibilidade = 'publica' OR (SELECT central.eh_da_maxima()))
  );
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.nota_do_pbc AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));

REVOKE ALL ON central.nota_do_pbc FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.nota_do_pbc TO authenticated;
GRANT SELECT, INSERT ON central.nota_do_pbc TO service_role;

CREATE FUNCTION central.registrar_nota_do_pbc(
  p_chave uuid,
  p_fazenda_id uuid,
  p_indicador text,
  p_texto text,
  p_visibilidade text,
  p_autor_id uuid
)
RETURNS timestamptz
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_existente central.nota_do_pbc;
  v_autor_nome text;
  v_indicador text := nullif(btrim(p_indicador), '');
  v_texto text := btrim(p_texto);
  v_criado_em timestamptz := now();
BEGIN
  SELECT u.nome INTO v_autor_nome
  FROM central.usuario u
  WHERE u.id = p_autor_id
    AND u.tipo = 'maxima'
    AND u.ativo
    AND EXISTS (
      SELECT 1 FROM central.vinculo_fazenda vf
      WHERE vf.fazenda_id = p_fazenda_id AND vf.usuario_id = p_autor_id
        AND vf.papel_vinculo IN (
          'consultor_responsavel', 'consultor_secundario', 'gestor_regiao', 'diretoria', 'diretoria_tecnica'
        )
    );
  IF v_autor_nome IS NULL THEN
    RAISE EXCEPTION 'central.nota_do_pbc: só a equipe Máxima vinculada à fazenda escreve nota no PBC'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF v_texto IS NULL OR v_texto = '' OR char_length(v_texto) > 2000 THEN
    RAISE EXCEPTION 'central.nota_do_pbc: o texto da nota precisa ter de 1 a 2000 caracteres' USING ERRCODE = 'check_violation';
  END IF;
  IF p_visibilidade IS NULL OR p_visibilidade NOT IN ('publica', 'privada') THEN
    RAISE EXCEPTION 'central.nota_do_pbc: a nota é pública ou privada' USING ERRCODE = 'check_violation';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('central.nota_do_pbc:' || p_chave::text, 0));
  SELECT * INTO v_existente FROM central.nota_do_pbc WHERE id = p_chave;
  IF FOUND THEN
    IF v_existente.fazenda_id <> p_fazenda_id OR v_existente.autor_id <> p_autor_id
      OR v_existente.indicador IS DISTINCT FROM v_indicador OR v_existente.texto <> v_texto
      OR v_existente.visibilidade <> p_visibilidade THEN
      RAISE EXCEPTION 'central.nota_do_pbc: a chave % já gravou outro conteúdo (ENG-090)', p_chave
        USING ERRCODE = 'unique_violation';
    END IF;
    RETURN v_existente.criado_em;
  END IF;

  PERFORM set_config('central.autor_id', p_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  INSERT INTO central.nota_do_pbc (id, fazenda_id, indicador, texto, visibilidade, autor_id, autor_nome, criado_em)
  VALUES (p_chave, p_fazenda_id, v_indicador, v_texto, p_visibilidade, p_autor_id, v_autor_nome, v_criado_em);
  RETURN v_criado_em;
END
$$;
REVOKE ALL ON FUNCTION central.registrar_nota_do_pbc(uuid, uuid, text, text, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.registrar_nota_do_pbc(uuid, uuid, text, text, text, uuid) TO service_role;

CREATE INDEX comando_da_gestao_registro_id_ix ON central.comando_da_gestao (registro_id);

CREATE FUNCTION central.implantacao_da_fazenda(p_fazenda_id uuid) RETURNS date
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT (min(c.criado_em) AT TIME ZONE f.fuso)::date
  FROM central.fazenda f
  JOIN central.comando_da_gestao c
    ON c.conteudo ->> 'tipo' IN ('criar_retiro', 'criar_lote')
   AND (
     c.registro_id IN (SELECT r.id FROM central.retiro r WHERE r.fazenda_id = f.id)
     OR c.registro_id IN (SELECT l.id FROM central.lote l WHERE l.fazenda_id = f.id)
   )
  WHERE f.id = p_fazenda_id
    AND central.ve_pbc_e_entregas(p_fazenda_id)
    AND central.sessao_cumpre_o_segundo_fator()
  GROUP BY f.fuso
$$;

REVOKE ALL ON FUNCTION central.implantacao_da_fazenda(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.implantacao_da_fazenda(uuid) TO authenticated;
