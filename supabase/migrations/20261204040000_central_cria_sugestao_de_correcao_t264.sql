CREATE TABLE central.sugestao_de_correcao (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  fazenda_id uuid NOT NULL,
  versao integer NOT NULL DEFAULT 1,
  regra text NOT NULL,
  evento_id uuid,
  titulo text NOT NULL,
  descricao text NOT NULL,
  destaque text NOT NULL DEFAULT '',
  sugestao text NOT NULL,
  situacao text NOT NULL DEFAULT 'aberta',
  motivo text,
  decidido_por uuid,
  decidido_em timestamptz,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sugestao_de_correcao_pk PRIMARY KEY (id),
  CONSTRAINT sugestao_de_correcao_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT sugestao_de_correcao_evento_id_fk FOREIGN KEY (evento_id, fazenda_id)
    REFERENCES central.evento (id, fazenda_id),
  CONSTRAINT sugestao_de_correcao_decidido_por_fk FOREIGN KEY (decidido_por) REFERENCES central.usuario (id),
  CONSTRAINT sugestao_de_correcao_versao_ck CHECK (versao >= 1),
  CONSTRAINT sugestao_de_correcao_regra_ck CHECK (regra IN ('distribuicao_repetida')),
  CONSTRAINT sugestao_de_correcao_titulo_ck CHECK (btrim(titulo) <> ''),
  CONSTRAINT sugestao_de_correcao_descricao_ck CHECK (btrim(descricao) <> ''),
  CONSTRAINT sugestao_de_correcao_sugestao_ck CHECK (btrim(sugestao) <> ''),
  CONSTRAINT sugestao_de_correcao_situacao_ck CHECK (situacao IN ('aberta', 'aceita', 'recusada')),
  CONSTRAINT sugestao_de_correcao_aberta_ck CHECK (
    (situacao = 'aberta') = (decidido_por IS NULL AND decidido_em IS NULL)
  ),
  CONSTRAINT sugestao_de_correcao_recusa_ck CHECK (situacao <> 'recusada' OR btrim(coalesce(motivo, '')) <> '')
);
CREATE UNIQUE INDEX sugestao_de_correcao_aberta_uq
  ON central.sugestao_de_correcao (fazenda_id, regra, evento_id) WHERE situacao = 'aberta';
CREATE INDEX sugestao_de_correcao_fazenda_id_situacao_ix
  ON central.sugestao_de_correcao (fazenda_id, situacao, criado_em DESC);
CREATE INDEX sugestao_de_correcao_evento_id_fazenda_id_ix
  ON central.sugestao_de_correcao (evento_id, fazenda_id);
CREATE INDEX sugestao_de_correcao_decidido_por_ix
  ON central.sugestao_de_correcao (decidido_por) WHERE decidido_por IS NOT NULL;

ALTER TABLE central.sugestao_de_correcao ENABLE ROW LEVEL SECURITY;
CREATE POLICY sugestao_de_correcao_le_quem_pode ON central.sugestao_de_correcao
  FOR SELECT TO authenticated
  USING (fazenda_id IN (
    SELECT vf.fazenda_id FROM central.vinculo_fazenda vf
    WHERE vf.usuario_id = (SELECT auth.uid()) AND vf.papel_vinculo NOT IN ('usuario_fazenda', 'dono_cliente')
  ));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.sugestao_de_correcao AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER sugestao_de_correcao_recusa_delete BEFORE DELETE ON central.sugestao_de_correcao
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER sugestao_de_correcao_audita AFTER INSERT OR UPDATE ON central.sugestao_de_correcao
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
REVOKE ALL ON central.sugestao_de_correcao FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.sugestao_de_correcao TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.sugestao_de_correcao TO service_role;

CREATE FUNCTION central.sugerir_correcao_do_evento() RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_vezes integer;
  v_cocho text;
BEGIN
  IF NEW.tipo <> 'distribuicao'
    OR NEW.situacao NOT IN ('aceito', 'aguardando_aprovacao')
    OR NOT (NEW.payload ? 'cochoId') THEN
    RETURN NULL;
  END IF;
  SELECT count(*) INTO v_vezes
  FROM central.evento e
  WHERE e.fazenda_id = NEW.fazenda_id
    AND e.tipo = 'distribuicao'
    AND e.dia_fato = NEW.dia_fato
    AND e.payload ->> 'cochoId' = NEW.payload ->> 'cochoId'
    AND e.situacao IN ('aceito', 'aguardando_aprovacao')
    AND e.registrado_em > now() - interval '30 days';
  IF v_vezes < 2 THEN
    RETURN NULL;
  END IF;
  SELECT c.nome INTO v_cocho
  FROM central.cocho c
  WHERE c.id::text = NEW.payload ->> 'cochoId' AND c.fazenda_id = NEW.fazenda_id;
  INSERT INTO central.sugestao_de_correcao (fazenda_id, regra, evento_id, titulo, descricao, destaque, sugestao)
  VALUES (
    NEW.fazenda_id,
    'distribuicao_repetida',
    NEW.id,
    'Distribuição repetida · ' || coalesce(v_cocho, 'cocho') || ' · ' || to_char(NEW.dia_fato, 'DD/MM'),
    'Mesmo cocho e mesmo dia lançados ' || v_vezes || ' vezes. O consumo do lote pode dobrar.',
    v_vezes || '×',
    'Apagar o lançamento repetido'
  )
  ON CONFLICT (fazenda_id, regra, evento_id) WHERE situacao = 'aberta' DO NOTHING;
  RETURN NULL;
END
$$;
REVOKE ALL ON FUNCTION central.sugerir_correcao_do_evento() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER evento_sugere_correcao AFTER INSERT ON central.evento
  FOR EACH ROW EXECUTE FUNCTION central.sugerir_correcao_do_evento();

CREATE FUNCTION central.decidir_sugestao(p_sugestao_id uuid, p_decisao text, p_motivo text, p_autor_id uuid)
RETURNS central.sugestao_de_correcao
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_sugestao central.sugestao_de_correcao;
BEGIN
  SELECT * INTO v_sugestao FROM central.sugestao_de_correcao s WHERE s.id = p_sugestao_id FOR UPDATE;
  IF v_sugestao.id IS NULL THEN
    RAISE EXCEPTION 'central.sugestao_de_correcao: sugestão não encontrada' USING ERRCODE = 'no_data_found';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM central.vinculo_fazenda vf
    WHERE vf.fazenda_id = v_sugestao.fazenda_id AND vf.usuario_id = p_autor_id
      AND vf.papel_vinculo IN ('consultor_responsavel', 'consultor_secundario', 'gestor_regiao', 'diretoria', 'diretoria_tecnica')
  ) THEN
    RAISE EXCEPTION 'central.sugestao_de_correcao: sem permissão na fazenda' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF v_sugestao.situacao <> 'aberta' THEN
    RAISE EXCEPTION 'central.sugestao_de_correcao: sugestão já decidida' USING ERRCODE = 'check_violation';
  END IF;
  IF p_decisao NOT IN ('aceita', 'recusada') THEN
    RAISE EXCEPTION 'central.sugestao_de_correcao: decisão inválida' USING ERRCODE = 'check_violation';
  END IF;
  IF p_decisao = 'recusada' AND btrim(coalesce(p_motivo, '')) = '' THEN
    RAISE EXCEPTION 'central.sugestao_de_correcao: motivo obrigatório' USING ERRCODE = 'check_violation';
  END IF;
  PERFORM set_config('central.autor_id', p_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  UPDATE central.sugestao_de_correcao
  SET situacao = p_decisao,
    motivo = nullif(btrim(coalesce(p_motivo, '')), ''),
    decidido_por = p_autor_id,
    decidido_em = now(),
    versao = versao + 1
  WHERE id = p_sugestao_id
  RETURNING * INTO v_sugestao;
  RETURN v_sugestao;
END
$$;
REVOKE ALL ON FUNCTION central.decidir_sugestao(uuid, text, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.decidir_sugestao(uuid, text, text, uuid) TO service_role;
