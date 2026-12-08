CREATE TABLE central.sistema_de_terminacao (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  nome text NOT NULL,
  ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sistema_de_terminacao_pk PRIMARY KEY (id),
  CONSTRAINT sistema_de_terminacao_id_fazenda_id_uq UNIQUE (id, fazenda_id),
  CONSTRAINT sistema_de_terminacao_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT sistema_de_terminacao_nome_ck CHECK (btrim(nome) <> '')
);

CREATE INDEX sistema_de_terminacao_fazenda_id_ix ON central.sistema_de_terminacao (fazenda_id);
CREATE UNIQUE INDEX sistema_de_terminacao_fazenda_id_nome_uq
  ON central.sistema_de_terminacao (fazenda_id, lower(btrim(nome))) WHERE ativo;

CREATE TABLE central.curral (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  retiro_id uuid NOT NULL,
  sistema_de_terminacao_id uuid,
  nome text NOT NULL,
  ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT curral_pk PRIMARY KEY (id),
  CONSTRAINT curral_id_fazenda_id_uq UNIQUE (id, fazenda_id),
  CONSTRAINT curral_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT curral_retiro_id_fk FOREIGN KEY (retiro_id, fazenda_id) REFERENCES central.retiro (id, fazenda_id),
  CONSTRAINT curral_sistema_de_terminacao_id_fk FOREIGN KEY (sistema_de_terminacao_id, fazenda_id)
    REFERENCES central.sistema_de_terminacao (id, fazenda_id),
  CONSTRAINT curral_nome_ck CHECK (btrim(nome) <> '')
);

CREATE INDEX curral_fazenda_id_ix ON central.curral (fazenda_id);
CREATE INDEX curral_retiro_id_ix ON central.curral (retiro_id, fazenda_id);
CREATE INDEX curral_sistema_de_terminacao_id_ix ON central.curral (sistema_de_terminacao_id, fazenda_id);
CREATE UNIQUE INDEX curral_retiro_id_nome_uq ON central.curral (retiro_id, lower(btrim(nome))) WHERE ativo;

ALTER TABLE central.pluviometro ADD CONSTRAINT pluviometro_retiro_id_nome_uq
  UNIQUE (retiro_id, nome);

ALTER TABLE central.cocho ADD COLUMN principal boolean NOT NULL DEFAULT false;

CREATE UNIQUE INDEX cocho_principal_por_pasto_uq ON central.cocho (pasto_id) WHERE principal AND ativo;
CREATE UNIQUE INDEX cocho_pasto_id_nome_uq ON central.cocho (pasto_id, lower(btrim(nome))) WHERE ativo;

ALTER TABLE central.sistema_de_terminacao ENABLE ROW LEVEL SECURITY;
CREATE POLICY sistema_de_terminacao_le_por_vinculo ON central.sistema_de_terminacao
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.sistema_de_terminacao AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER sistema_de_terminacao_recusa_delete BEFORE DELETE ON central.sistema_de_terminacao
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER sistema_de_terminacao_audita AFTER INSERT OR UPDATE ON central.sistema_de_terminacao
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
REVOKE ALL ON central.sistema_de_terminacao FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.sistema_de_terminacao TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.sistema_de_terminacao TO service_role;

ALTER TABLE central.curral ENABLE ROW LEVEL SECURITY;
CREATE POLICY curral_le_por_vinculo ON central.curral
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.curral AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER curral_recusa_delete BEFORE DELETE ON central.curral
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER curral_audita AFTER INSERT OR UPDATE ON central.curral
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
REVOKE ALL ON central.curral FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.curral TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.curral TO service_role;

CREATE TRIGGER pluviometro_audita AFTER INSERT OR UPDATE ON central.pluviometro
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();

CREATE FUNCTION central.guardar_retiro(
  p_retiro_id uuid, p_fazenda_id uuid, p_nome text, p_novo boolean, p_autor_id uuid
) RETURNS timestamptz
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_existente central.retiro;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('central.retiro:' || p_fazenda_id::text, 0));
  IF EXISTS (
    SELECT 1 FROM central.retiro r
    WHERE r.fazenda_id = p_fazenda_id AND r.ativo AND r.id <> p_retiro_id AND lower(btrim(r.nome)) = lower(btrim(p_nome))
  ) THEN
    RAISE EXCEPTION 'central.retiro: já existe retiro ativo com o nome % (D-820)', p_nome
      USING ERRCODE = 'exclusion_violation';
  END IF;
  SELECT * INTO v_existente FROM central.retiro WHERE id = p_retiro_id;
  IF p_novo AND FOUND THEN
    IF v_existente.fazenda_id <> p_fazenda_id OR v_existente.nome <> p_nome OR NOT v_existente.ativo THEN
      RAISE EXCEPTION 'central.retiro: a chave % já gravou outro conteúdo (ENG-090)', p_retiro_id
        USING ERRCODE = 'unique_violation';
    END IF;
    RETURN v_existente.criado_em;
  END IF;
  PERFORM set_config('central.autor_id', p_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  IF p_novo THEN
    INSERT INTO central.retiro (id, fazenda_id, nome) VALUES (p_retiro_id, p_fazenda_id, btrim(p_nome));
    RETURN now();
  END IF;
  UPDATE central.retiro SET nome = btrim(p_nome)
  WHERE id = p_retiro_id AND fazenda_id = p_fazenda_id AND ativo AND nome IS DISTINCT FROM btrim(p_nome);
  IF NOT FOUND AND NOT EXISTS (
    SELECT 1 FROM central.retiro r WHERE r.id = p_retiro_id AND r.fazenda_id = p_fazenda_id AND r.ativo
  ) THEN
    RAISE EXCEPTION 'central.retiro: o retiro % não é da fazenda (D-820)', p_retiro_id USING ERRCODE = 'no_data_found';
  END IF;
  RETURN now();
END
$$;

CREATE FUNCTION central.inativar_retiro(p_retiro_id uuid, p_fazenda_id uuid, p_autor_id uuid)
RETURNS timestamptz
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('central.retiro:' || p_fazenda_id::text, 0));
  IF NOT EXISTS (SELECT 1 FROM central.retiro r WHERE r.id = p_retiro_id AND r.fazenda_id = p_fazenda_id AND r.ativo) THEN
    RAISE EXCEPTION 'central.retiro: o retiro % não é da fazenda (D-820)', p_retiro_id USING ERRCODE = 'no_data_found';
  END IF;
  IF EXISTS (
    SELECT 1 FROM central.lote l
    WHERE l.fazenda_id = p_fazenda_id AND l.situacao = 'ativo' AND l.local_tipo = 'pasto'
      AND l.local_id IN (SELECT p.id FROM central.pasto p WHERE p.retiro_id = p_retiro_id AND p.fazenda_id = p_fazenda_id)
  ) OR EXISTS (
    SELECT 1 FROM central.lote l
    WHERE l.fazenda_id = p_fazenda_id AND l.situacao = 'ativo' AND l.local_tipo = 'curral'
      AND l.local_id IN (SELECT c.id FROM central.curral c WHERE c.retiro_id = p_retiro_id AND c.fazenda_id = p_fazenda_id)
  ) THEN
    RAISE EXCEPTION 'central.retiro: há lote ativo no retiro (D-820)' USING ERRCODE = 'check_violation';
  END IF;
  PERFORM set_config('central.autor_id', p_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  UPDATE central.cocho SET ativo = false
  WHERE fazenda_id = p_fazenda_id AND ativo
    AND pasto_id IN (SELECT p.id FROM central.pasto p WHERE p.retiro_id = p_retiro_id AND p.fazenda_id = p_fazenda_id);
  UPDATE central.curral SET ativo = false WHERE fazenda_id = p_fazenda_id AND retiro_id = p_retiro_id AND ativo;
  UPDATE central.pluviometro SET ativo = false WHERE fazenda_id = p_fazenda_id AND retiro_id = p_retiro_id AND ativo;
  UPDATE central.pasto SET ativo = false WHERE fazenda_id = p_fazenda_id AND retiro_id = p_retiro_id AND ativo;
  UPDATE central.retiro SET ativo = false WHERE id = p_retiro_id AND fazenda_id = p_fazenda_id AND ativo;
  RETURN now();
END
$$;

CREATE FUNCTION central.guardar_curral(
  p_curral_id uuid, p_fazenda_id uuid, p_retiro_id uuid, p_nome text, p_novo boolean, p_autor_id uuid, p_sistema_id uuid DEFAULT NULL
)
RETURNS timestamptz
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_existente central.curral;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('central.curral:' || p_fazenda_id::text, 0));
  IF EXISTS (
    SELECT 1 FROM central.curral c
    WHERE c.fazenda_id = p_fazenda_id AND c.ativo AND c.id <> p_curral_id
      AND c.retiro_id = p_retiro_id AND lower(btrim(c.nome)) = lower(btrim(p_nome))
  ) THEN
    RAISE EXCEPTION 'central.curral: já existe curral ativo com o nome % no retiro (D-064)', p_nome
      USING ERRCODE = 'exclusion_violation';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM central.retiro r WHERE r.id = p_retiro_id AND r.fazenda_id = p_fazenda_id AND r.ativo
  ) THEN
    RAISE EXCEPTION 'central.curral: o retiro % não é da fazenda (D-820)', p_retiro_id USING ERRCODE = 'foreign_key_violation';
  END IF;
  IF p_sistema_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM central.sistema_de_terminacao s
    WHERE s.id = p_sistema_id AND s.fazenda_id = p_fazenda_id AND s.ativo
  ) THEN
    RAISE EXCEPTION 'central.curral: o sistema de terminação % não é da fazenda (D-064)', p_sistema_id
      USING ERRCODE = 'foreign_key_violation';
  END IF;
  SELECT * INTO v_existente FROM central.curral WHERE id = p_curral_id;
  IF p_novo AND FOUND THEN
    IF v_existente.fazenda_id <> p_fazenda_id OR v_existente.retiro_id <> p_retiro_id
      OR v_existente.sistema_de_terminacao_id IS DISTINCT FROM p_sistema_id
      OR v_existente.nome <> btrim(p_nome) OR NOT v_existente.ativo THEN
      RAISE EXCEPTION 'central.curral: a chave % já gravou outro conteúdo (ENG-090)', p_curral_id
        USING ERRCODE = 'unique_violation';
    END IF;
    RETURN v_existente.criado_em;
  END IF;
  PERFORM set_config('central.autor_id', p_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  IF p_novo THEN
    INSERT INTO central.curral (id, fazenda_id, retiro_id, sistema_de_terminacao_id, nome)
    VALUES (p_curral_id, p_fazenda_id, p_retiro_id, p_sistema_id, btrim(p_nome));
    RETURN now();
  END IF;
  UPDATE central.curral SET retiro_id = p_retiro_id, sistema_de_terminacao_id = p_sistema_id, nome = btrim(p_nome)
  WHERE id = p_curral_id AND fazenda_id = p_fazenda_id AND ativo
    AND (retiro_id, sistema_de_terminacao_id, nome) IS DISTINCT FROM (p_retiro_id, p_sistema_id, btrim(p_nome));
  IF NOT FOUND AND NOT EXISTS (
    SELECT 1 FROM central.curral c WHERE c.id = p_curral_id AND c.fazenda_id = p_fazenda_id AND c.ativo
  ) THEN
    RAISE EXCEPTION 'central.curral: o curral % não é da fazenda (D-064)', p_curral_id USING ERRCODE = 'no_data_found';
  END IF;
  RETURN now();
END
$$;

CREATE FUNCTION central.inativar_curral(p_curral_id uuid, p_fazenda_id uuid, p_autor_id uuid)
RETURNS timestamptz
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('central.curral:' || p_fazenda_id::text, 0));
  IF NOT EXISTS (
    SELECT 1 FROM central.curral c WHERE c.id = p_curral_id AND c.fazenda_id = p_fazenda_id AND c.ativo
  ) THEN
    RAISE EXCEPTION 'central.curral: o curral % não é da fazenda (D-064)', p_curral_id USING ERRCODE = 'no_data_found';
  END IF;
  IF EXISTS (
    SELECT 1 FROM central.lote l
    WHERE l.fazenda_id = p_fazenda_id AND l.situacao = 'ativo' AND l.local_tipo = 'curral' AND l.local_id = p_curral_id
  ) THEN
    RAISE EXCEPTION 'central.curral: há lote ativo no curral (D-064)' USING ERRCODE = 'check_violation';
  END IF;
  PERFORM set_config('central.autor_id', p_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  UPDATE central.curral SET ativo = false WHERE id = p_curral_id AND fazenda_id = p_fazenda_id AND ativo;
  RETURN now();
END
$$;

CREATE FUNCTION central.guardar_cocho(
  p_cocho_id uuid, p_fazenda_id uuid, p_pasto_id uuid, p_nome text, p_principal boolean, p_novo boolean, p_autor_id uuid
)
RETURNS timestamptz
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_existente central.cocho;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('central.cocho:' || p_fazenda_id::text, 0));
  IF NOT EXISTS (
    SELECT 1 FROM central.pasto p WHERE p.id = p_pasto_id AND p.fazenda_id = p_fazenda_id AND p.ativo
  ) THEN
    RAISE EXCEPTION 'central.cocho: o pasto % não é da fazenda (D-821)', p_pasto_id USING ERRCODE = 'foreign_key_violation';
  END IF;
  IF EXISTS (
    SELECT 1 FROM central.cocho c
    WHERE c.fazenda_id = p_fazenda_id AND c.ativo AND c.id <> p_cocho_id
      AND c.pasto_id = p_pasto_id AND lower(btrim(c.nome)) = lower(btrim(p_nome))
  ) THEN
    RAISE EXCEPTION 'central.cocho: já existe cocho ativo com o nome % no pasto (D-821)', p_nome
      USING ERRCODE = 'exclusion_violation';
  END IF;
  SELECT * INTO v_existente FROM central.cocho WHERE id = p_cocho_id;
  IF p_novo AND FOUND THEN
    IF v_existente.fazenda_id <> p_fazenda_id OR v_existente.pasto_id <> p_pasto_id
      OR v_existente.nome <> btrim(p_nome) OR v_existente.principal <> p_principal OR NOT v_existente.ativo THEN
      RAISE EXCEPTION 'central.cocho: a chave % já gravou outro conteúdo (ENG-090)', p_cocho_id
        USING ERRCODE = 'unique_violation';
    END IF;
    RETURN v_existente.criado_em;
  END IF;
  PERFORM set_config('central.autor_id', p_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  IF p_principal THEN
    UPDATE central.cocho SET principal = false
    WHERE fazenda_id = p_fazenda_id AND ativo AND id <> p_cocho_id AND principal AND pasto_id = p_pasto_id;
  END IF;
  IF p_novo THEN
    INSERT INTO central.cocho (id, fazenda_id, pasto_id, nome, principal)
    VALUES (p_cocho_id, p_fazenda_id, p_pasto_id, btrim(p_nome), p_principal);
    RETURN now();
  END IF;
  UPDATE central.cocho SET pasto_id = p_pasto_id, nome = btrim(p_nome), principal = p_principal
  WHERE id = p_cocho_id AND fazenda_id = p_fazenda_id AND ativo
    AND (pasto_id, nome, principal) IS DISTINCT FROM (p_pasto_id, btrim(p_nome), p_principal);
  IF NOT FOUND AND NOT EXISTS (
    SELECT 1 FROM central.cocho c WHERE c.id = p_cocho_id AND c.fazenda_id = p_fazenda_id AND c.ativo
  ) THEN
    RAISE EXCEPTION 'central.cocho: o cocho % não é da fazenda (D-821)', p_cocho_id USING ERRCODE = 'no_data_found';
  END IF;
  RETURN now();
END
$$;

CREATE FUNCTION central.inativar_cocho(p_cocho_id uuid, p_fazenda_id uuid, p_autor_id uuid)
RETURNS timestamptz
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('central.cocho:' || p_fazenda_id::text, 0));
  PERFORM set_config('central.autor_id', p_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  UPDATE central.cocho SET ativo = false, principal = false
  WHERE id = p_cocho_id AND fazenda_id = p_fazenda_id AND ativo;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'central.cocho: o cocho % não é da fazenda (D-821)', p_cocho_id USING ERRCODE = 'no_data_found';
  END IF;
  RETURN now();
END
$$;

CREATE FUNCTION central.guardar_pluviometro(
  p_pluviometro_id uuid, p_fazenda_id uuid, p_retiro_id uuid, p_nome text, p_novo boolean, p_autor_id uuid
)
RETURNS timestamptz
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_existente central.pluviometro;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('central.pluviometro:' || p_fazenda_id::text, 0));
  IF EXISTS (
    SELECT 1 FROM central.pluviometro p
    WHERE p.fazenda_id = p_fazenda_id AND p.ativo AND p.id <> p_pluviometro_id
      AND p.retiro_id = p_retiro_id AND lower(btrim(p.nome)) = lower(btrim(p_nome))
  ) THEN
    RAISE EXCEPTION 'central.pluviometro: já existe pluviômetro ativo com o nome % no retiro (D-829)', p_nome
      USING ERRCODE = 'exclusion_violation';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM central.retiro r WHERE r.id = p_retiro_id AND r.fazenda_id = p_fazenda_id AND r.ativo
  ) THEN
    RAISE EXCEPTION 'central.pluviometro: o retiro % não é da fazenda (D-820)', p_retiro_id USING ERRCODE = 'foreign_key_violation';
  END IF;
  SELECT * INTO v_existente FROM central.pluviometro WHERE id = p_pluviometro_id;
  IF p_novo AND FOUND THEN
    IF v_existente.fazenda_id <> p_fazenda_id OR v_existente.retiro_id <> p_retiro_id
      OR v_existente.nome <> btrim(p_nome) OR NOT v_existente.ativo THEN
      RAISE EXCEPTION 'central.pluviometro: a chave % já gravou outro conteúdo (ENG-090)', p_pluviometro_id
        USING ERRCODE = 'unique_violation';
    END IF;
    RETURN v_existente.criado_em;
  END IF;
  PERFORM set_config('central.autor_id', p_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  IF p_novo THEN
    INSERT INTO central.pluviometro (id, fazenda_id, retiro_id, nome) VALUES (p_pluviometro_id, p_fazenda_id, p_retiro_id, btrim(p_nome));
    RETURN now();
  END IF;
  UPDATE central.pluviometro SET retiro_id = p_retiro_id, nome = btrim(p_nome)
  WHERE id = p_pluviometro_id AND fazenda_id = p_fazenda_id AND ativo
    AND (retiro_id, nome) IS DISTINCT FROM (p_retiro_id, btrim(p_nome));
  IF NOT FOUND AND NOT EXISTS (
    SELECT 1 FROM central.pluviometro p WHERE p.id = p_pluviometro_id AND p.fazenda_id = p_fazenda_id AND p.ativo
  ) THEN
    RAISE EXCEPTION 'central.pluviometro: o pluviômetro % não é da fazenda (D-829)', p_pluviometro_id
      USING ERRCODE = 'no_data_found';
  END IF;
  RETURN now();
END
$$;

CREATE FUNCTION central.inativar_pluviometro(p_pluviometro_id uuid, p_fazenda_id uuid, p_autor_id uuid)
RETURNS timestamptz
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('central.pluviometro:' || p_fazenda_id::text, 0));
  PERFORM set_config('central.autor_id', p_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  UPDATE central.pluviometro SET ativo = false WHERE id = p_pluviometro_id AND fazenda_id = p_fazenda_id AND ativo;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'central.pluviometro: o pluviômetro % não é da fazenda (D-829)', p_pluviometro_id
      USING ERRCODE = 'no_data_found';
  END IF;
  RETURN now();
END
$$;

CREATE FUNCTION central.guardar_sistema_de_terminacao(
  p_sistema_id uuid, p_fazenda_id uuid, p_nome text, p_novo boolean, p_autor_id uuid
)
RETURNS timestamptz
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_existente central.sistema_de_terminacao;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('central.sistema_de_terminacao:' || p_fazenda_id::text, 0));
  IF EXISTS (
    SELECT 1 FROM central.sistema_de_terminacao s
    WHERE s.fazenda_id = p_fazenda_id AND s.ativo AND s.id <> p_sistema_id AND lower(btrim(s.nome)) = lower(btrim(p_nome))
  ) THEN
    RAISE EXCEPTION 'central.sistema_de_terminacao: já existe sistema ativo com o nome % (D-064)', p_nome
      USING ERRCODE = 'exclusion_violation';
  END IF;
  SELECT * INTO v_existente FROM central.sistema_de_terminacao WHERE id = p_sistema_id;
  IF p_novo AND FOUND THEN
    IF v_existente.fazenda_id <> p_fazenda_id OR v_existente.nome <> btrim(p_nome) OR NOT v_existente.ativo THEN
      RAISE EXCEPTION 'central.sistema_de_terminacao: a chave % já gravou outro conteúdo (ENG-090)', p_sistema_id
        USING ERRCODE = 'unique_violation';
    END IF;
    RETURN v_existente.criado_em;
  END IF;
  PERFORM set_config('central.autor_id', p_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  IF p_novo THEN
    INSERT INTO central.sistema_de_terminacao (id, fazenda_id, nome) VALUES (p_sistema_id, p_fazenda_id, btrim(p_nome));
    RETURN now();
  END IF;
  UPDATE central.sistema_de_terminacao SET nome = btrim(p_nome)
  WHERE id = p_sistema_id AND fazenda_id = p_fazenda_id AND ativo AND nome IS DISTINCT FROM btrim(p_nome);
  IF NOT FOUND AND NOT EXISTS (
    SELECT 1 FROM central.sistema_de_terminacao s WHERE s.id = p_sistema_id AND s.fazenda_id = p_fazenda_id AND s.ativo
  ) THEN
    RAISE EXCEPTION 'central.sistema_de_terminacao: o sistema % não é da fazenda (D-064)', p_sistema_id
      USING ERRCODE = 'no_data_found';
  END IF;
  RETURN now();
END
$$;

CREATE FUNCTION central.inativar_sistema_de_terminacao(p_sistema_id uuid, p_fazenda_id uuid, p_autor_id uuid)
RETURNS timestamptz
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('central.sistema_de_terminacao:' || p_fazenda_id::text, 0));
  PERFORM set_config('central.autor_id', p_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  UPDATE central.sistema_de_terminacao SET ativo = false
  WHERE id = p_sistema_id AND fazenda_id = p_fazenda_id AND ativo;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'central.sistema_de_terminacao: o sistema % não é da fazenda (D-064)', p_sistema_id
      USING ERRCODE = 'no_data_found';
  END IF;
  RETURN now();
END
$$;

CREATE FUNCTION central.definir_capatazes_do_retiro(
  p_retiro_id uuid, p_fazenda_id uuid, p_usuario_ids uuid[], p_autor_id uuid
)
RETURNS timestamptz
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('central.retiro:' || p_fazenda_id::text, 0));
  IF NOT EXISTS (
    SELECT 1 FROM central.retiro r WHERE r.id = p_retiro_id AND r.fazenda_id = p_fazenda_id AND r.ativo
  ) THEN
    RAISE EXCEPTION 'central.retiro: o retiro % não é da fazenda (D-820)', p_retiro_id USING ERRCODE = 'no_data_found';
  END IF;
  IF EXISTS (
    SELECT 1 FROM unnest(p_usuario_ids) AS escolhido(usuario_id)
    WHERE NOT EXISTS (
      SELECT 1 FROM central.usuario_fazenda uf
      WHERE uf.usuario_id = escolhido.usuario_id AND uf.fazenda_id = p_fazenda_id
        AND uf.perfil = 'capataz' AND uf.ativo
    )
  ) THEN
    RAISE EXCEPTION 'central.retiro: só capataz ativo da fazenda pode ser escolhido (D-991)'
      USING ERRCODE = 'check_violation';
  END IF;
  IF EXISTS (
    SELECT 1 FROM central.usuario_fazenda uf
    WHERE uf.fazenda_id = p_fazenda_id AND uf.perfil = 'capataz' AND uf.ativo
      AND p_retiro_id = ANY (uf.retiros) AND NOT (uf.usuario_id = ANY (p_usuario_ids))
      AND cardinality(array_remove(uf.retiros, p_retiro_id)) = 0
  ) THEN
    RAISE EXCEPTION 'central.retiro: o capataz precisa de pelo menos um retiro (D-991)'
      USING ERRCODE = 'check_violation';
  END IF;
  PERFORM set_config('central.autor_id', p_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  UPDATE central.usuario_fazenda uf
  SET retiros = array_remove(uf.retiros, p_retiro_id)
  WHERE uf.fazenda_id = p_fazenda_id AND uf.perfil = 'capataz' AND uf.ativo
    AND p_retiro_id = ANY (uf.retiros) AND NOT (uf.usuario_id = ANY (p_usuario_ids));
  UPDATE central.usuario_fazenda uf
  SET retiros = uf.retiros || p_retiro_id
  WHERE uf.fazenda_id = p_fazenda_id AND uf.perfil = 'capataz' AND uf.ativo
    AND uf.usuario_id = ANY (p_usuario_ids) AND NOT (p_retiro_id = ANY (uf.retiros));
  RETURN now();
END
$$;

REVOKE ALL ON FUNCTION central.guardar_retiro(uuid, uuid, text, boolean, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION central.inativar_retiro(uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION central.guardar_curral(uuid, uuid, uuid, text, boolean, uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION central.inativar_curral(uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION central.guardar_cocho(uuid, uuid, uuid, text, boolean, boolean, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION central.inativar_cocho(uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION central.guardar_pluviometro(uuid, uuid, uuid, text, boolean, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION central.inativar_pluviometro(uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION central.guardar_sistema_de_terminacao(uuid, uuid, text, boolean, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION central.inativar_sistema_de_terminacao(uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION central.definir_capatazes_do_retiro(uuid, uuid, uuid[], uuid) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION central.guardar_retiro(uuid, uuid, text, boolean, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION central.inativar_retiro(uuid, uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION central.guardar_curral(uuid, uuid, uuid, text, boolean, uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION central.inativar_curral(uuid, uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION central.guardar_cocho(uuid, uuid, uuid, text, boolean, boolean, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION central.inativar_cocho(uuid, uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION central.guardar_pluviometro(uuid, uuid, uuid, text, boolean, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION central.inativar_pluviometro(uuid, uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION central.guardar_sistema_de_terminacao(uuid, uuid, text, boolean, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION central.inativar_sistema_de_terminacao(uuid, uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION central.definir_capatazes_do_retiro(uuid, uuid, uuid[], uuid) TO service_role;

CREATE OR REPLACE FUNCTION central.pacote_do_campo(p_fazenda_id uuid) RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'fazendaId', f.id,
    'nome', f.nome,
    'fuso', f.fuso,
    'geradoEm', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'sequencia', coalesce((SELECT max(a.sequencia) FROM central.evento_agregado a WHERE a.fazenda_id = f.id), 0),
    'versoes', coalesce((SELECT jsonb_object_agg(v.agregado, v.versao) FROM (
      SELECT a.agregado, max(a.versao) AS versao FROM central.evento_agregado a WHERE a.fazenda_id = f.id GROUP BY a.agregado
    ) v), '{}'::jsonb),
    'retiros', coalesce((SELECT jsonb_agg(jsonb_build_object('id', r.id, 'nome', r.nome) ORDER BY r.nome)
      FROM central.retiro r WHERE r.fazenda_id = f.id AND r.ativo), '[]'::jsonb),
    'pastos', coalesce((SELECT jsonb_agg(jsonb_build_object('id', p.id, 'nome', p.nome, 'retiroId', p.retiro_id,
        'areaHa', p.area_oficial_ha) ORDER BY p.nome)
      FROM central.pasto p WHERE p.fazenda_id = f.id AND p.ativo), '[]'::jsonb),
    'currais', coalesce((SELECT jsonb_agg(jsonb_build_object('id', c.id, 'nome', c.nome, 'retiroId', c.retiro_id,
        'sistemaDeTerminacaoId', c.sistema_de_terminacao_id) ORDER BY c.nome)
      FROM central.curral c WHERE c.fazenda_id = f.id AND c.ativo), '[]'::jsonb),
    'sistemasDeTerminacao', coalesce((SELECT jsonb_agg(jsonb_build_object('id', s.id, 'nome', s.nome) ORDER BY s.nome)
      FROM central.sistema_de_terminacao s WHERE s.fazenda_id = f.id AND s.ativo), '[]'::jsonb),
    'capatazes', coalesce((SELECT jsonb_agg(jsonb_build_object('usuarioId', uf.usuario_id, 'retiros', to_jsonb(uf.retiros))
        ORDER BY uf.usuario_id)
      FROM central.usuario_fazenda uf WHERE uf.fazenda_id = f.id AND uf.perfil = 'capataz' AND uf.ativo), '[]'::jsonb),
    'vedacoes', coalesce((SELECT jsonb_agg(jsonb_build_object('pastoId', v.pasto_id, 'inicio', v.inicio, 'fim', v.fim,
        'motivo', v.motivo) ORDER BY v.inicio)
      FROM central.periodo_vedacao v WHERE v.fazenda_id = f.id AND v.ativo), '[]'::jsonb),
    'cochos', coalesce((SELECT jsonb_agg(jsonb_build_object('id', c.id, 'nome', c.nome, 'pastoId', c.pasto_id,
        'principal', c.principal) ORDER BY c.nome)
      FROM central.cocho c WHERE c.fazenda_id = f.id AND c.ativo), '[]'::jsonb),
    'cochosDosLotes', coalesce((SELECT jsonb_agg(jsonb_build_object('loteId', lc.lote_id, 'cochoId', lc.cocho_id,
        'suplementoId', lc.suplemento_id, 'categorias', to_jsonb(lc.categorias_atendidas)) ORDER BY lc.cocho_id)
      FROM central.lote_cocho lc WHERE lc.fazenda_id = f.id), '[]'::jsonb),
    'categorias', coalesce((SELECT jsonb_agg(jsonb_build_object('id', k.id, 'codigo', k.codigo, 'nome', k.nome, 'sexo', k.sexo,
        'idadeMinima', k.idade_minima_meses, 'idadeMaxima', k.idade_maxima_meses, 'ordem', k.ordem) ORDER BY k.ordem)
      FROM central.categoria_animal k JOIN central.padrao_versao v ON v.id = k.padrao_versao_id
      WHERE v.estado = 'publicada' AND NOT k.tecnica), '[]'::jsonb),
    'racas', coalesce((SELECT jsonb_agg(x.raca ORDER BY x.ordem, x.nome) FROM (
      SELECT jsonb_build_object('id', r.id, 'nome', r.nome, 'daFazenda', false) AS raca, r.ordem, r.nome
      FROM central.raca r JOIN central.padrao_versao v ON v.id = r.padrao_versao_id WHERE v.estado = 'publicada'
      UNION ALL
      SELECT jsonb_build_object('id', rf.id, 'nome', rf.nome, 'daFazenda', true), 1000, rf.nome
      FROM central.raca_fazenda rf WHERE rf.fazenda_id = f.id AND rf.ativo
    ) x), '[]'::jsonb),
    'causasDeMorte', coalesce((SELECT jsonb_agg(jsonb_build_object('id', c.id, 'nome', c.nome, 'grupo', c.grupo,
        'exigeDescricao', c.exige_descricao) ORDER BY c.ordem)
      FROM central.causa_morte c JOIN central.padrao_versao v ON v.id = c.padrao_versao_id WHERE v.estado = 'publicada'), '[]'::jsonb),
    'lotes', coalesce((SELECT jsonb_agg(jsonb_build_object('id', l.id, 'codigo', l.codigo, 'nome', l.nome,
        'pastoId', CASE WHEN l.local_tipo = 'pasto' THEN l.local_id END, 'ativo', l.situacao = 'ativo',
        'composicao', coalesce((SELECT jsonb_agg(jsonb_build_object('id', c.id, 'categoriaId', c.categoria_id, 'sexo', c.sexo,
            'era', c.era, 'racaId', c.raca_id, 'racaFazendaId', c.raca_fazenda_id, 'cabecas', c.cabecas,
            'pesoMedioKg', c.peso_medio_kg, 'pesoDia', c.peso_data, 'pesoEstimado', c.peso_estimado) ORDER BY c.era, c.id)
          FROM central.lote_composicao c WHERE c.lote_id = l.id AND c.cabecas > 0), '[]'::jsonb)) ORDER BY l.codigo)
      FROM central.lote l WHERE l.fazenda_id = f.id AND l.situacao = 'ativo'), '[]'::jsonb),
    'suplementos', coalesce((SELECT jsonb_agg(jsonb_build_object('id', s.id, 'nome', s.nome, 'tipo', s.tipo,
        'pesoDoSacoKg', (SELECT e.peso_kg FROM central.embalagem e WHERE e.suplemento_id = s.id AND e.ativo ORDER BY e.criado_em, e.id LIMIT 1),
        'sacos', (SELECT sd.sacos FROM central.estoque_saldo sd WHERE sd.suplemento_id = s.id)) ORDER BY s.nome)
      FROM central.suplemento s WHERE s.fazenda_id = f.id AND s.ativo), '[]'::jsonb),
    'formulas', coalesce((SELECT jsonb_agg(jsonb_build_object('id', fv.id, 'suplementoId', fo.suplemento_id, 'numero', fv.numero,
        'vigenteDesde', fv.vigente_desde, 'motivo', fv.motivo,
        'ingredientes', coalesce((SELECT jsonb_agg(jsonb_build_object('insumoId', fi.insumo_fazenda_id, 'inclusao', fi.inclusao)
            ORDER BY fi.inclusao DESC)
          FROM central.formula_ingrediente fi WHERE fi.formula_versao_id = fv.id), '[]'::jsonb)) ORDER BY fo.suplemento_id, fv.numero)
      FROM central.formula_versao fv JOIN central.formula fo ON fo.id = fv.formula_id WHERE fo.fazenda_id = f.id), '[]'::jsonb),
    'pan', coalesce((SELECT jsonb_agg(jsonb_build_object('categoriaId', i.categoria_id, 'mes', i.mes, 'suplementoId', i.suplemento_id,
        'semSuplementacao', i.sem_suplementacao, 'gCabDia', i.g_cab_dia))
      FROM central.documento d JOIN central.pan_item i ON i.documento_versao_id = d.versao_publicada_id
      WHERE d.fazenda_id = f.id AND d.tipo = 'pan'
        AND d.ano = extract(year FROM now() AT TIME ZONE f.fuso)::int), '[]'::jsonb),
    'insumos', coalesce((SELECT jsonb_agg(jsonb_build_object('id', i.id, 'nome', i.nome, 'tipo', i.tipo,
        'quilos', coalesce((SELECT sd.quilos FROM central.estoque_saldo sd WHERE sd.insumo_fazenda_id = i.id), 0)) ORDER BY i.nome)
      FROM central.insumo_fazenda i WHERE i.fazenda_id = f.id AND i.ativo), '[]'::jsonb),
    'embalagens', coalesce((SELECT jsonb_agg(jsonb_build_object('id', e.id, 'insumoId', i.id, 'nome', e.nome, 'quilos', e.quilos) ORDER BY e.quilos)
      FROM central.insumo_embalagem e
      JOIN central.insumo_fazenda i ON i.fazenda_id = f.id
        AND (e.insumo_fazenda_id = i.id OR (e.insumo_catalogo_id IS NOT NULL AND e.insumo_catalogo_id = i.insumo_catalogo_id))
      WHERE e.ativo AND i.ativo), '[]'::jsonb),
    'camadas', coalesce((SELECT jsonb_agg(jsonb_build_object('id', c.id, 'suplementoId', c.suplemento_id,
        'formulaVersaoId', c.formula_versao_id, 'batidaEventoId', c.batida_evento_id, 'produzidaEm', c.produzida_em,
        'sacosProduzidos', c.sacos_produzidos, 'sacosRestantes', c.sacos_restantes) ORDER BY c.produzida_em, c.criado_em, c.id)
      FROM central.estoque_camada c WHERE c.fazenda_id = f.id AND c.sacos_restantes > 0), '[]'::jsonb),
    'calendarioSanitario', coalesce((SELECT jsonb_agg(jsonb_build_object('id', i.id, 'ano', i.ano, 'categoriaId', i.categoria_id,
        'mes', i.mes, 'produtoId', i.produto_id, 'dose', i.dose, 'unidade', i.unidade_dose, 'obrigatorio', i.obrigatorio) ORDER BY i.mes, i.id)
      FROM central.calendario_sanitario_item_vigente i WHERE i.fazenda_id = f.id), '[]'::jsonb),
    'tratos', coalesce((SELECT jsonb_agg(jsonb_build_object('operacaoId', t.operacao_id, 'ano', t.ano, 'mes', t.mes, 'nome', t.nome,
        'insumoId', t.insumo_id, 'doseKgHa', t.dose_kg_ha, 'pastoId', t.pasto_id, 'areaHa', t.area_ha) ORDER BY t.mes, t.nome, t.pasto_id)
      FROM central.trato_operacao_vigente t WHERE t.fazenda_id = f.id), '[]'::jsonb),
    'pluviometros', coalesce((SELECT jsonb_agg(jsonb_build_object('id', p.id, 'nome', p.nome, 'retiroId', p.retiro_id) ORDER BY p.nome)
      FROM central.pluviometro p WHERE p.fazenda_id = f.id AND p.ativo), '[]'::jsonb),
    'acoes', central.acoes_do_campo(f.id, f.fuso),
    'eventos', coalesce((SELECT jsonb_agg(jsonb_build_object('id', e.id, 'tipo', e.tipo, 'diaFato', e.dia_fato,
        'registradoEm', e.registrado_em, 'autorId', e.autor_id, 'situacao', e.situacao, 'payload', e.payload) ORDER BY e.registrado_em, e.id)
      FROM central.evento e
      WHERE e.fazenda_id = f.id
        AND (e.dia_fato >= (now() AT TIME ZONE f.fuso)::date - 62 OR e.situacao IN ('em_revisao', 'aguardando_aprovacao'))
        AND e.tipo NOT IN ('lote_criado', 'cocho_configurado')), '[]'::jsonb)
  )
  FROM central.fazenda f
  WHERE f.id = p_fazenda_id
$$;

REVOKE ALL ON FUNCTION central.pacote_do_campo(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.pacote_do_campo(uuid) TO authenticated, service_role;
