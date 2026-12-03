CREATE TABLE central.comando_da_gestao (
  id uuid NOT NULL,
  autor_id uuid NOT NULL,
  tabela text NOT NULL,
  registro_id uuid NOT NULL,
  conteudo jsonb NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT comando_da_gestao_pk PRIMARY KEY (id),
  CONSTRAINT comando_da_gestao_autor_id_fk FOREIGN KEY (autor_id) REFERENCES central.usuario (id)
);
CREATE INDEX comando_da_gestao_autor_id_ix ON central.comando_da_gestao (autor_id);
ALTER TABLE central.comando_da_gestao ENABLE ROW LEVEL SECURITY;
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.comando_da_gestao AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER comando_da_gestao_recusa_delete BEFORE DELETE ON central.comando_da_gestao
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
REVOKE ALL ON central.comando_da_gestao FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON central.comando_da_gestao TO service_role;

CREATE FUNCTION central.abrir_comando_da_gestao(
  p_chave uuid, p_autor_id uuid, p_tabela text, p_conteudo jsonb, p_registro_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_existente central.comando_da_gestao;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('central.comando_da_gestao:' || p_chave::text, 0));
  SELECT * INTO v_existente FROM central.comando_da_gestao WHERE id = p_chave;
  IF FOUND THEN
    IF v_existente.autor_id <> p_autor_id OR v_existente.tabela <> p_tabela
      OR v_existente.conteudo IS DISTINCT FROM p_conteudo THEN
      RAISE EXCEPTION 'central.comando_da_gestao: a chave % já gravou outro conteúdo (ENG-090)', p_chave
        USING ERRCODE = 'unique_violation';
    END IF;
    RETURN false;
  END IF;
  PERFORM set_config('central.autor_id', p_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  INSERT INTO central.comando_da_gestao (id, autor_id, tabela, registro_id, conteudo)
  VALUES (p_chave, p_autor_id, p_tabela, p_registro_id, p_conteudo);
  RETURN true;
END
$$;
REVOKE ALL ON FUNCTION central.abrir_comando_da_gestao(uuid, uuid, text, jsonb, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.abrir_comando_da_gestao(uuid, uuid, text, jsonb, uuid) TO service_role;

CREATE TABLE central.visita (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  versao integer NOT NULL,
  consultor_id uuid NOT NULL,
  dia date NOT NULL,
  hora text NOT NULL,
  objetivo text NOT NULL,
  situacao text NOT NULL,
  roteiro jsonb NOT NULL,
  km_inicial numeric,
  km_final numeric,
  checkin_em timestamptz,
  checkout_em timestamptz,
  relatorio text NOT NULL,
  motivo text,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT visita_pk PRIMARY KEY (id),
  CONSTRAINT visita_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT visita_consultor_id_fk FOREIGN KEY (consultor_id) REFERENCES central.usuario (id),
  CONSTRAINT visita_versao_ck CHECK (versao >= 1),
  CONSTRAINT visita_hora_ck CHECK (hora ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  CONSTRAINT visita_objetivo_ck CHECK (btrim(objetivo) <> ''),
  CONSTRAINT visita_situacao_ck CHECK (situacao IN ('agendada', 'em_andamento', 'concluida', 'cancelada')),
  CONSTRAINT visita_roteiro_ck CHECK (jsonb_typeof(roteiro) = 'array'),
  CONSTRAINT visita_km_ck CHECK (km_inicial >= 0 AND km_final >= km_inicial),
  CONSTRAINT visita_checkin_ck CHECK (situacao NOT IN ('em_andamento', 'concluida') OR (checkin_em IS NOT NULL AND km_inicial IS NOT NULL)),
  CONSTRAINT visita_checkout_ck CHECK ((situacao = 'concluida') = (checkout_em IS NOT NULL AND km_final IS NOT NULL)),
  CONSTRAINT visita_motivo_ck CHECK ((situacao = 'cancelada') = (motivo IS NOT NULL))
);
CREATE INDEX visita_fazenda_id_dia_ix ON central.visita (fazenda_id, dia);
CREATE INDEX visita_consultor_id_dia_ix ON central.visita (consultor_id, dia);

ALTER TABLE central.visita ENABLE ROW LEVEL SECURITY;
CREATE POLICY visita_le_quem_pode ON central.visita
  FOR SELECT TO authenticated
  USING (fazenda_id IN (
    SELECT vf.fazenda_id FROM central.vinculo_fazenda vf
    WHERE vf.usuario_id = (SELECT auth.uid()) AND vf.papel_vinculo NOT IN ('usuario_fazenda', 'dono_cliente')
  ));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.visita AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER visita_recusa_delete BEFORE DELETE ON central.visita
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER visita_audita AFTER INSERT OR UPDATE ON central.visita
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
REVOKE ALL ON central.visita FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.visita TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.visita TO service_role;

CREATE FUNCTION central.guardar_visita(p_chave uuid, p_autor_id uuid, p_versao_esperada integer, p_conteudo jsonb, p_linha jsonb)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_linha central.visita;
BEGIN
  IF NOT central.abrir_comando_da_gestao(p_chave, p_autor_id, 'visita', p_conteudo, (p_linha ->> 'id')::uuid) THEN
    RETURN;
  END IF;
  v_linha := jsonb_populate_record(NULL::central.visita, p_linha || jsonb_build_object('criado_em', now()));
  IF p_versao_esperada = 0 THEN
    INSERT INTO central.visita SELECT v_linha.*;
    RETURN;
  END IF;
  UPDATE central.visita t SET versao = v_linha.versao,
    dia = v_linha.dia,
    hora = v_linha.hora,
    objetivo = v_linha.objetivo,
    situacao = v_linha.situacao,
    roteiro = v_linha.roteiro,
    km_inicial = v_linha.km_inicial,
    km_final = v_linha.km_final,
    checkin_em = v_linha.checkin_em,
    checkout_em = v_linha.checkout_em,
    relatorio = v_linha.relatorio,
    motivo = v_linha.motivo
  WHERE t.id = v_linha.id AND t.versao = p_versao_esperada;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'central.visita: o registro % mudou depois da leitura', v_linha.id USING ERRCODE = 'serialization_failure';
  END IF;
END
$$;

REVOKE ALL ON FUNCTION central.guardar_visita(uuid, uuid, integer, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.guardar_visita(uuid, uuid, integer, jsonb, jsonb) TO service_role;

CREATE TABLE central.acao_do_plano (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  versao integer NOT NULL,
  titulo text NOT NULL,
  detalhe text NOT NULL,
  area text NOT NULL,
  prioridade text NOT NULL,
  origem text NOT NULL,
  origem_id uuid,
  prazo date NOT NULL,
  responsavel_id uuid NOT NULL,
  situacao text NOT NULL,
  motivo text,
  feita_por uuid,
  feita_em timestamptz,
  validada_por uuid,
  validada_em timestamptz,
  criada_por uuid NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT acao_do_plano_pk PRIMARY KEY (id),
  CONSTRAINT acao_do_plano_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT acao_do_plano_responsavel_id_fk FOREIGN KEY (responsavel_id) REFERENCES central.usuario (id),
  CONSTRAINT acao_do_plano_feita_por_fk FOREIGN KEY (feita_por) REFERENCES central.usuario (id),
  CONSTRAINT acao_do_plano_validada_por_fk FOREIGN KEY (validada_por) REFERENCES central.usuario (id),
  CONSTRAINT acao_do_plano_criada_por_fk FOREIGN KEY (criada_por) REFERENCES central.usuario (id),
  CONSTRAINT acao_do_plano_versao_ck CHECK (versao >= 1),
  CONSTRAINT acao_do_plano_titulo_ck CHECK (btrim(titulo) <> ''),
  CONSTRAINT acao_do_plano_area_ck CHECK (area IN ('nutricao', 'pastagem', 'rebanho', 'sanitario', 'gestao')),
  CONSTRAINT acao_do_plano_prioridade_ck CHECK (prioridade IN ('baixa', 'media', 'alta')),
  CONSTRAINT acao_do_plano_origem_ck CHECK (origem IN ('avulsa', 'visita', 'alerta') AND (origem = 'avulsa') = (origem_id IS NULL)),
  CONSTRAINT acao_do_plano_situacao_ck CHECK (situacao IN ('aberta', 'feita', 'validada', 'cancelada')),
  CONSTRAINT acao_do_plano_feita_ck CHECK ((situacao IN ('feita', 'validada')) = (feita_por IS NOT NULL AND feita_em IS NOT NULL)),
  CONSTRAINT acao_do_plano_validada_ck CHECK ((situacao = 'validada') = (validada_por IS NOT NULL AND validada_em IS NOT NULL)),
  CONSTRAINT acao_do_plano_cancelada_ck CHECK (situacao <> 'cancelada' OR motivo IS NOT NULL)
);
CREATE INDEX acao_do_plano_fazenda_id_situacao_ix ON central.acao_do_plano (fazenda_id, situacao);
CREATE INDEX acao_do_plano_responsavel_id_ix ON central.acao_do_plano (responsavel_id);
CREATE INDEX acao_do_plano_feita_por_ix ON central.acao_do_plano (feita_por) WHERE feita_por IS NOT NULL;
CREATE INDEX acao_do_plano_validada_por_ix ON central.acao_do_plano (validada_por) WHERE validada_por IS NOT NULL;
CREATE INDEX acao_do_plano_criada_por_ix ON central.acao_do_plano (criada_por);

ALTER TABLE central.acao_do_plano ENABLE ROW LEVEL SECURITY;
CREATE POLICY acao_do_plano_le_quem_pode ON central.acao_do_plano
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.acao_do_plano AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER acao_do_plano_recusa_delete BEFORE DELETE ON central.acao_do_plano
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER acao_do_plano_audita AFTER INSERT OR UPDATE ON central.acao_do_plano
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
REVOKE ALL ON central.acao_do_plano FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.acao_do_plano TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.acao_do_plano TO service_role;

CREATE FUNCTION central.guardar_acao_do_plano(p_chave uuid, p_autor_id uuid, p_versao_esperada integer, p_conteudo jsonb, p_linha jsonb)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_linha central.acao_do_plano;
BEGIN
  IF NOT central.abrir_comando_da_gestao(p_chave, p_autor_id, 'acao_do_plano', p_conteudo, (p_linha ->> 'id')::uuid) THEN
    RETURN;
  END IF;
  v_linha := jsonb_populate_record(NULL::central.acao_do_plano, p_linha || jsonb_build_object('criado_em', now()));
  IF p_versao_esperada = 0 AND NOT EXISTS (
    SELECT 1 FROM central.vinculo_fazenda vf
    WHERE vf.fazenda_id = v_linha.fazenda_id AND vf.usuario_id = v_linha.responsavel_id
  ) THEN
    RAISE EXCEPTION 'central.acao_do_plano: o responsável não tem vínculo com a fazenda' USING ERRCODE = 'foreign_key_violation';
  END IF;
  IF p_versao_esperada = 0 THEN
    INSERT INTO central.acao_do_plano SELECT v_linha.*;
    RETURN;
  END IF;
  UPDATE central.acao_do_plano t SET versao = v_linha.versao,
    situacao = v_linha.situacao,
    motivo = v_linha.motivo,
    feita_por = v_linha.feita_por,
    feita_em = v_linha.feita_em,
    validada_por = v_linha.validada_por,
    validada_em = v_linha.validada_em
  WHERE t.id = v_linha.id AND t.versao = p_versao_esperada;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'central.acao_do_plano: o registro % mudou depois da leitura', v_linha.id USING ERRCODE = 'serialization_failure';
  END IF;
END
$$;

REVOKE ALL ON FUNCTION central.guardar_acao_do_plano(uuid, uuid, integer, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.guardar_acao_do_plano(uuid, uuid, integer, jsonb, jsonb) TO service_role;
