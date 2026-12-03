CREATE TABLE central.convite (
  id uuid NOT NULL,
  versao integer NOT NULL DEFAULT 1,
  alvo text NOT NULL,
  fazenda_id uuid,
  perfil text,
  retiros uuid[] NOT NULL DEFAULT '{}',
  regiao_id uuid,
  papel_maxima text,
  email text NOT NULL,
  nome text NOT NULL,
  criado_por uuid NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  expira_em timestamptz NOT NULL,
  situacao text NOT NULL DEFAULT 'pendente',
  aceito_por uuid,
  aceito_em timestamptz,
  revogado_em timestamptz,
  CONSTRAINT convite_pk PRIMARY KEY (id),
  CONSTRAINT convite_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT convite_regiao_id_fk FOREIGN KEY (regiao_id) REFERENCES central.regiao (id),
  CONSTRAINT convite_criado_por_fk FOREIGN KEY (criado_por) REFERENCES central.usuario (id),
  CONSTRAINT convite_aceito_por_fk FOREIGN KEY (aceito_por) REFERENCES central.usuario (id),
  CONSTRAINT convite_versao_ck CHECK (versao >= 1),
  CONSTRAINT convite_nome_ck CHECK (btrim(nome) <> ''),
  CONSTRAINT convite_email_ck CHECK (email = lower(btrim(email)) AND email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  CONSTRAINT convite_validade_ck CHECK (expira_em > criado_em),
  CONSTRAINT convite_alvo_ck CHECK (
    CASE alvo
      WHEN 'fazenda' THEN fazenda_id IS NOT NULL AND regiao_id IS NULL AND papel_maxima IS NULL
        AND perfil IN ('gerente', 'capataz', 'vaqueiro', 'suplementador', 'leitura')
        AND (perfil <> 'capataz' OR cardinality(retiros) > 0)
      WHEN 'maxima' THEN fazenda_id IS NULL AND perfil IS NULL AND cardinality(retiros) = 0
        AND regiao_id IS NOT NULL AND papel_maxima IN ('consultor', 'gestor')
      ELSE false
    END
  ),
  CONSTRAINT convite_situacao_ck CHECK (situacao IN ('pendente', 'aceito', 'revogado')),
  CONSTRAINT convite_aceite_ck CHECK ((situacao = 'aceito') = (aceito_por IS NOT NULL AND aceito_em IS NOT NULL)),
  CONSTRAINT convite_revogacao_ck CHECK ((situacao = 'revogado') = (revogado_em IS NOT NULL))
);
CREATE INDEX convite_fazenda_id_ix ON central.convite (fazenda_id) WHERE fazenda_id IS NOT NULL;
CREATE INDEX convite_regiao_id_ix ON central.convite (regiao_id) WHERE regiao_id IS NOT NULL;
CREATE INDEX convite_criado_por_ix ON central.convite (criado_por);
CREATE INDEX convite_aceito_por_ix ON central.convite (aceito_por) WHERE aceito_por IS NOT NULL;

ALTER TABLE central.convite ENABLE ROW LEVEL SECURITY;
CREATE POLICY convite_le_quem_convidou_ou_o_dono ON central.convite
  FOR SELECT TO authenticated
  USING (criado_por = (SELECT auth.uid())
    OR fazenda_id IN (
      SELECT vf.fazenda_id FROM central.vinculo_fazenda vf
      WHERE vf.usuario_id = (SELECT auth.uid()) AND vf.papel_vinculo = 'dono_cliente'
    )
    OR fazenda_id IN (
      SELECT uf.fazenda_id FROM central.usuario_fazenda uf
      WHERE uf.usuario_id = (SELECT auth.uid()) AND uf.ativo AND uf.perfil = 'admin'
    )
    OR EXISTS (
      SELECT 1 FROM central.equipe_maxima e
      WHERE e.usuario_id = (SELECT auth.uid()) AND e.ativo AND e.papel = 'diretoria'
    ));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.convite AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER convite_recusa_delete BEFORE DELETE ON central.convite
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER convite_audita AFTER INSERT OR UPDATE ON central.convite
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
REVOKE ALL ON central.convite FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.convite TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.convite TO service_role;

CREATE TABLE seguranca.resumo_do_convite (
  convite_id uuid NOT NULL,
  resumo text NOT NULL,
  CONSTRAINT resumo_do_convite_pk PRIMARY KEY (convite_id),
  CONSTRAINT resumo_do_convite_resumo_uq UNIQUE (resumo),
  CONSTRAINT resumo_do_convite_convite_id_fk FOREIGN KEY (convite_id) REFERENCES central.convite (id),
  CONSTRAINT resumo_do_convite_resumo_ck CHECK (resumo ~ '^[0-9a-f]{64}$')
);
ALTER TABLE seguranca.resumo_do_convite ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER resumo_do_convite_recusa_delete BEFORE DELETE ON seguranca.resumo_do_convite
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
REVOKE ALL ON seguranca.resumo_do_convite FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION central.pode_convidar(p_autor_id uuid, p_convite central.convite)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT CASE p_convite.alvo
    WHEN 'fazenda' THEN EXISTS (
        SELECT 1 FROM central.usuario_fazenda uf
        WHERE uf.usuario_id = p_autor_id AND uf.fazenda_id = p_convite.fazenda_id AND uf.ativo AND uf.perfil = 'admin'
      ) OR EXISTS (
        SELECT 1 FROM central.vinculo_fazenda vf
        WHERE vf.usuario_id = p_autor_id AND vf.fazenda_id = p_convite.fazenda_id AND vf.papel_vinculo = 'dono_cliente'
      )
    WHEN 'maxima' THEN EXISTS (
        SELECT 1 FROM central.equipe_maxima e
        WHERE e.usuario_id = p_autor_id AND e.ativo AND e.papel = 'diretoria'
      ) OR (p_convite.papel_maxima = 'consultor' AND EXISTS (
        SELECT 1 FROM central.equipe_maxima e
        WHERE e.usuario_id = p_autor_id AND e.ativo AND e.papel = 'gestor' AND e.regiao_id = p_convite.regiao_id
      ))
    ELSE false
  END
$$;
REVOKE ALL ON FUNCTION central.pode_convidar(uuid, central.convite) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.pode_convidar(uuid, central.convite) TO service_role;

CREATE FUNCTION central.criar_convite(p_autor_id uuid, p_linha jsonb, p_resumo text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_linha central.convite;
BEGIN
  v_linha := jsonb_populate_record(NULL::central.convite, jsonb_build_object('retiros', '[]'::jsonb) || p_linha || jsonb_build_object(
    'versao', 1, 'situacao', 'pendente', 'criado_por', p_autor_id, 'criado_em', now(),
    'aceito_por', NULL, 'aceito_em', NULL, 'revogado_em', NULL));
  IF NOT central.pode_convidar(p_autor_id, v_linha) THEN
    RAISE EXCEPTION 'central.convite: quem convida não pode convidar para este papel' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF EXISTS (
    SELECT 1 FROM unnest(v_linha.retiros) AS r(id)
    WHERE NOT EXISTS (SELECT 1 FROM central.retiro t WHERE t.id = r.id AND t.fazenda_id = v_linha.fazenda_id)
  ) THEN
    RAISE EXCEPTION 'central.convite: há retiro de outra fazenda' USING ERRCODE = 'foreign_key_violation';
  END IF;
  PERFORM set_config('central.autor_id', p_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  INSERT INTO central.convite SELECT v_linha.*;
  INSERT INTO seguranca.resumo_do_convite (convite_id, resumo) VALUES (v_linha.id, p_resumo);
END
$$;
REVOKE ALL ON FUNCTION central.criar_convite(uuid, jsonb, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.criar_convite(uuid, jsonb, text) TO service_role;

CREATE FUNCTION central.revogar_convite(p_autor_id uuid, p_id uuid, p_versao_esperada integer)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_convite central.convite;
BEGIN
  SELECT * INTO v_convite FROM central.convite WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'central.convite: % não existe', p_id USING ERRCODE = 'no_data_found';
  END IF;
  IF v_convite.criado_por <> p_autor_id AND NOT central.pode_convidar(p_autor_id, v_convite) THEN
    RAISE EXCEPTION 'central.convite: quem revoga não pode mexer neste convite' USING ERRCODE = 'insufficient_privilege';
  END IF;
  PERFORM set_config('central.autor_id', p_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  UPDATE central.convite SET situacao = 'revogado', revogado_em = now(), versao = versao + 1
  WHERE id = p_id AND versao = p_versao_esperada AND situacao = 'pendente';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'central.convite: o convite % mudou depois da leitura', p_id USING ERRCODE = 'serialization_failure';
  END IF;
END
$$;
REVOKE ALL ON FUNCTION central.revogar_convite(uuid, uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.revogar_convite(uuid, uuid, integer) TO service_role;

CREATE FUNCTION central.convite_pelo_resumo(p_resumo text)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'id', c.id, 'versao', c.versao, 'alvo', c.alvo, 'fazendaId', c.fazenda_id, 'perfil', c.perfil,
    'retiros', to_jsonb(c.retiros), 'regiaoId', c.regiao_id, 'papelMaxima', c.papel_maxima,
    'email', c.email, 'nome', c.nome, 'criadoPor', c.criado_por, 'expiraEm', c.expira_em, 'situacao', c.situacao,
    'quemConvidou', u.nome, 'fazenda', f.nome, 'regiao', r.nome,
    'nomesDosRetiros', coalesce((
      SELECT jsonb_agg(t.nome ORDER BY t.nome) FROM central.retiro t WHERE t.id = ANY (c.retiros)
    ), '[]'::jsonb)
  )
  FROM seguranca.resumo_do_convite s
  JOIN central.convite c ON c.id = s.convite_id
  JOIN central.usuario u ON u.id = c.criado_por
  LEFT JOIN central.fazenda f ON f.id = c.fazenda_id
  LEFT JOIN central.regiao r ON r.id = c.regiao_id
  WHERE s.resumo = p_resumo
$$;
REVOKE ALL ON FUNCTION central.convite_pelo_resumo(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.convite_pelo_resumo(text) TO service_role;

CREATE FUNCTION central.aceitar_convite(p_convite_id uuid, p_usuario_id uuid, p_nome text)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_convite central.convite;
BEGIN
  SELECT * INTO v_convite FROM central.convite WHERE id = p_convite_id FOR UPDATE;
  IF NOT FOUND OR v_convite.situacao <> 'pendente' OR v_convite.expira_em <= clock_timestamp() THEN
    RAISE EXCEPTION 'central.convite: % não vale mais', p_convite_id USING ERRCODE = 'serialization_failure';
  END IF;
  INSERT INTO central.usuario (id, nome, email, tipo, dois_fatores_obrigatorio)
  VALUES (p_usuario_id, btrim(p_nome), v_convite.email,
    CASE v_convite.alvo WHEN 'maxima' THEN 'maxima' ELSE 'fazenda' END, v_convite.alvo = 'maxima');
  PERFORM set_config('central.autor_id', p_usuario_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  IF v_convite.alvo = 'fazenda' THEN
    INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil, retiros)
    VALUES (gen_random_uuid(), p_usuario_id, v_convite.fazenda_id, v_convite.perfil, v_convite.retiros);
    INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
    VALUES (gen_random_uuid(), p_usuario_id, v_convite.fazenda_id, 'usuario_fazenda', 'usuario_fazenda');
  ELSE
    INSERT INTO central.equipe_maxima (id, usuario_id, papel, regiao_id)
    VALUES (gen_random_uuid(), p_usuario_id, v_convite.papel_maxima, v_convite.regiao_id);
  END IF;
  UPDATE central.convite SET situacao = 'aceito', aceito_por = p_usuario_id, aceito_em = now(), versao = versao + 1
  WHERE id = p_convite_id;
END
$$;
REVOKE ALL ON FUNCTION central.aceitar_convite(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.aceitar_convite(uuid, uuid, text) TO service_role;

CREATE TABLE central.termo_de_uso (
  versao integer NOT NULL,
  publicado_em date NOT NULL,
  resumo text NOT NULL,
  paragrafos text[] NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT termo_de_uso_pk PRIMARY KEY (versao),
  CONSTRAINT termo_de_uso_versao_ck CHECK (versao >= 1),
  CONSTRAINT termo_de_uso_resumo_ck CHECK (btrim(resumo) <> ''),
  CONSTRAINT termo_de_uso_paragrafos_ck CHECK (cardinality(paragrafos) > 0)
);
ALTER TABLE central.termo_de_uso ENABLE ROW LEVEL SECURITY;
CREATE POLICY termo_de_uso_le_quem_entrou ON central.termo_de_uso FOR SELECT TO authenticated USING (true);
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.termo_de_uso AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER termo_de_uso_recusa_delete BEFORE DELETE ON central.termo_de_uso
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
REVOKE ALL ON central.termo_de_uso FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.termo_de_uso TO authenticated;
GRANT SELECT ON central.termo_de_uso TO service_role;

INSERT INTO central.termo_de_uso (versao, publicado_em, resumo, paragrafos) VALUES (
  3, '2026-11-01',
  'Os dados da fazenda são seus. A Máxima usa números sem o nome da fazenda para comparar regiões e melhorar os padrões.',
  ARRAY[
    'Ao aceitar, você também aceita o uso dos dados da fazenda sem o nome (anonimizados) nos comparativos da Máxima, como prevê o contrato.',
    'Fica registrado quem aceitou, a versão do termo, a data e a hora. Se o termo mudar, pedimos de novo.'
  ]
);

CREATE TABLE central.aceite_do_termo (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  usuario_id uuid NOT NULL,
  versao integer NOT NULL,
  dados_anonimizados boolean NOT NULL,
  aceito_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT aceite_do_termo_pk PRIMARY KEY (id),
  CONSTRAINT aceite_do_termo_usuario_id_versao_uq UNIQUE (usuario_id, versao),
  CONSTRAINT aceite_do_termo_usuario_id_fk FOREIGN KEY (usuario_id) REFERENCES central.usuario (id),
  CONSTRAINT aceite_do_termo_versao_fk FOREIGN KEY (versao) REFERENCES central.termo_de_uso (versao),
  CONSTRAINT aceite_do_termo_dados_anonimizados_ck CHECK (dados_anonimizados)
);
CREATE INDEX aceite_do_termo_versao_ix ON central.aceite_do_termo (versao);
ALTER TABLE central.aceite_do_termo ENABLE ROW LEVEL SECURITY;
CREATE POLICY aceite_do_termo_le_o_proprio ON central.aceite_do_termo
  FOR SELECT TO authenticated USING (usuario_id = (SELECT auth.uid()));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.aceite_do_termo AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER aceite_do_termo_recusa_delete BEFORE DELETE ON central.aceite_do_termo
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER aceite_do_termo_audita AFTER INSERT ON central.aceite_do_termo
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
REVOKE ALL ON central.aceite_do_termo FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.aceite_do_termo TO authenticated;

CREATE FUNCTION central.aceitar_termo_de_uso(p_versao integer)
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_usuario uuid := auth.uid();
  v_aceito_em timestamptz;
BEGIN
  IF v_usuario IS NULL OR NOT EXISTS (SELECT 1 FROM central.usuario u WHERE u.id = v_usuario AND u.ativo) THEN
    RAISE EXCEPTION 'central.aceite_do_termo: sem pessoa na sessão' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NOT central.sessao_cumpre_o_segundo_fator() THEN
    RAISE EXCEPTION 'central.aceite_do_termo: falta o segundo fator' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_versao IS DISTINCT FROM (SELECT max(t.versao) FROM central.termo_de_uso t) THEN
    RAISE EXCEPTION 'central.aceite_do_termo: a versão % não é a vigente', p_versao USING ERRCODE = 'check_violation';
  END IF;
  PERFORM set_config('central.autor_id', v_usuario::text, true);
  PERFORM set_config('central.via', 'api', true);
  INSERT INTO central.aceite_do_termo (usuario_id, versao, dados_anonimizados)
  VALUES (v_usuario, p_versao, true)
  ON CONFLICT (usuario_id, versao) DO NOTHING;
  SELECT a.aceito_em INTO v_aceito_em FROM central.aceite_do_termo a WHERE a.usuario_id = v_usuario AND a.versao = p_versao;
  RETURN v_aceito_em;
END
$$;
REVOKE ALL ON FUNCTION central.aceitar_termo_de_uso(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.aceitar_termo_de_uso(integer) TO authenticated;
