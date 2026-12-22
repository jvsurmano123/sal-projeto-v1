ALTER TABLE central.entrega ADD COLUMN relatorio jsonb;

ALTER TABLE central.entrega ADD CONSTRAINT entrega_relatorio_ck CHECK (
  relatorio IS NULL OR (
    jsonb_typeof(relatorio) = 'object'
    AND relatorio ?& ARRAY['dia', 'consultor', 'resumo', 'combinamos', 'marca', 'marcaDaEdicao']
    AND jsonb_typeof(relatorio -> 'combinamos') = 'array'
  )
);

ALTER TABLE central.visita ADD COLUMN roteiro_versao_id uuid;

ALTER TABLE central.visita
  ADD CONSTRAINT visita_roteiro_versao_id_fk FOREIGN KEY (roteiro_versao_id) REFERENCES central.padrao_versao (id);

CREATE INDEX visita_roteiro_versao_id_ix ON central.visita (roteiro_versao_id) WHERE roteiro_versao_id IS NOT NULL;

CREATE TABLE central.relatorio_da_visita (
  visita_id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  versao integer NOT NULL,
  resumo text,
  fotos jsonb NOT NULL DEFAULT '[]'::jsonb,
  atualizado_por uuid NOT NULL,
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT relatorio_da_visita_pk PRIMARY KEY (visita_id),
  CONSTRAINT relatorio_da_visita_visita_id_fk FOREIGN KEY (visita_id) REFERENCES central.visita (id),
  CONSTRAINT relatorio_da_visita_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT relatorio_da_visita_atualizado_por_fk FOREIGN KEY (atualizado_por) REFERENCES central.usuario (id),
  CONSTRAINT relatorio_da_visita_versao_ck CHECK (versao >= 1),
  CONSTRAINT relatorio_da_visita_fotos_ck CHECK (jsonb_typeof(fotos) = 'array')
);

CREATE INDEX relatorio_da_visita_fazenda_id_ix ON central.relatorio_da_visita (fazenda_id);
CREATE INDEX relatorio_da_visita_atualizado_por_ix ON central.relatorio_da_visita (atualizado_por);

CREATE FUNCTION central.auditar_relatorio_da_visita() RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND to_jsonb(OLD) = to_jsonb(NEW) THEN
    RETURN NULL;
  END IF;
  INSERT INTO central.auditoria (tabela, registro_id, operacao, antes, depois, autor_id, via)
  VALUES (
    TG_TABLE_NAME,
    NEW.visita_id,
    lower(TG_OP),
    CASE WHEN TG_OP = 'INSERT' THEN NULL ELSE to_jsonb(OLD) END,
    to_jsonb(NEW),
    nullif(current_setting('central.autor_id', true), '')::uuid,
    coalesce(nullif(current_setting('central.via', true), ''), 'sistema')
  );
  RETURN NULL;
END
$$;

REVOKE ALL ON FUNCTION central.auditar_relatorio_da_visita() FROM PUBLIC, anon, authenticated;

ALTER TABLE central.relatorio_da_visita ENABLE ROW LEVEL SECURITY;
CREATE POLICY relatorio_da_visita_le_quem_pode ON central.relatorio_da_visita
  FOR SELECT TO authenticated
  USING (fazenda_id IN (
    SELECT vf.fazenda_id FROM central.vinculo_fazenda vf
    WHERE vf.usuario_id = (SELECT auth.uid()) AND vf.papel_vinculo NOT IN ('usuario_fazenda', 'dono_cliente')
  ));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.relatorio_da_visita AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER relatorio_da_visita_recusa_delete BEFORE DELETE ON central.relatorio_da_visita
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER relatorio_da_visita_audita AFTER INSERT OR UPDATE ON central.relatorio_da_visita
  FOR EACH ROW EXECUTE FUNCTION central.auditar_relatorio_da_visita();
REVOKE ALL ON central.relatorio_da_visita FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.relatorio_da_visita TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.relatorio_da_visita TO service_role;

CREATE FUNCTION central.guardar_relatorio_da_visita(
  p_chave uuid, p_autor_id uuid, p_versao_esperada integer, p_conteudo jsonb, p_linha jsonb
)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_linha central.relatorio_da_visita;
  v_visita central.visita;
BEGIN
  v_linha := jsonb_populate_record(NULL::central.relatorio_da_visita, p_linha);
  IF NOT central.abrir_comando_da_gestao(p_chave, p_autor_id, 'relatorio_da_visita', p_conteudo, v_linha.visita_id) THEN
    RETURN;
  END IF;

  SELECT * INTO v_visita FROM central.visita vi WHERE vi.id = v_linha.visita_id;
  IF NOT FOUND OR v_visita.fazenda_id IS DISTINCT FROM v_linha.fazenda_id THEN
    RAISE EXCEPTION 'central.relatorio_da_visita: a visita % não é desta fazenda', v_linha.visita_id
      USING ERRCODE = 'foreign_key_violation';
  END IF;
  IF v_visita.situacao <> 'concluida' THEN
    RAISE EXCEPTION 'central.relatorio_da_visita: o relatório só se escreve depois do check-out'
      USING ERRCODE = 'check_violation';
  END IF;
  IF NOT EXISTS (
    SELECT 1
    FROM central.vinculo_fazenda vf
    JOIN central.usuario u ON u.id = vf.usuario_id AND u.ativo AND u.tipo = 'maxima'
    WHERE vf.usuario_id = p_autor_id AND vf.fazenda_id = v_visita.fazenda_id
      AND (vf.papel_vinculo = 'consultor_responsavel' OR v_visita.consultor_id = p_autor_id)
  ) THEN
    RAISE EXCEPTION 'central.relatorio_da_visita: escreve quem fez a visita ou o consultor responsável'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF p_versao_esperada = 0 THEN
    INSERT INTO central.relatorio_da_visita (visita_id, fazenda_id, versao, resumo, fotos, atualizado_por, atualizado_em)
    VALUES (v_linha.visita_id, v_linha.fazenda_id, v_linha.versao, v_linha.resumo, coalesce(v_linha.fotos, '[]'::jsonb),
      p_autor_id, coalesce(v_linha.atualizado_em, now()))
    ON CONFLICT (visita_id) DO NOTHING;
  ELSE
    UPDATE central.relatorio_da_visita r SET versao = v_linha.versao,
      resumo = v_linha.resumo,
      fotos = coalesce(v_linha.fotos, '[]'::jsonb),
      atualizado_por = p_autor_id,
      atualizado_em = coalesce(v_linha.atualizado_em, now())
    WHERE r.visita_id = v_linha.visita_id AND r.versao = p_versao_esperada;
  END IF;
  IF FOUND THEN
    RETURN;
  END IF;
  IF EXISTS (
    SELECT 1 FROM central.relatorio_da_visita r
    WHERE r.visita_id = v_linha.visita_id AND r.versao = v_linha.versao
      AND r.resumo IS NOT DISTINCT FROM v_linha.resumo AND r.fotos = coalesce(v_linha.fotos, '[]'::jsonb)
  ) THEN
    RETURN;
  END IF;
  RAISE EXCEPTION 'central.relatorio_da_visita: o registro % mudou depois da leitura', v_linha.visita_id
    USING ERRCODE = 'serialization_failure';
END
$$;

REVOKE ALL ON FUNCTION central.guardar_relatorio_da_visita(uuid, uuid, integer, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.guardar_relatorio_da_visita(uuid, uuid, integer, jsonb, jsonb) TO service_role;

CREATE OR REPLACE FUNCTION central.guardar_visita(
  p_chave uuid, p_autor_id uuid, p_versao_esperada integer, p_conteudo jsonb, p_linha jsonb
)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_linha central.visita;
  v_relatorio_antes text;
BEGIN
  IF NOT central.abrir_comando_da_gestao(p_chave, p_autor_id, 'visita', p_conteudo, (p_linha ->> 'id')::uuid) THEN
    RETURN;
  END IF;
  v_linha := jsonb_populate_record(NULL::central.visita, p_linha || jsonb_build_object('criado_em', now()));
  IF p_versao_esperada = 0 THEN
    INSERT INTO central.visita SELECT v_linha.*;
    RETURN;
  END IF;
  SELECT t.relatorio INTO v_relatorio_antes FROM central.visita t
  WHERE t.id = v_linha.id AND t.versao = p_versao_esperada
  FOR UPDATE;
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
    motivo = v_linha.motivo,
    roteiro_versao_id = coalesce(t.roteiro_versao_id, v_linha.roteiro_versao_id)
  WHERE t.id = v_linha.id AND t.versao = p_versao_esperada;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'central.visita: o registro % mudou depois da leitura', v_linha.id USING ERRCODE = 'serialization_failure';
  END IF;

  IF p_conteudo ->> 'tipo' = 'salvar_relatorio' THEN
    IF EXISTS (
      SELECT 1 FROM central.relatorio_da_visita r
      WHERE r.visita_id = v_linha.id AND r.resumo IS NOT NULL AND r.resumo <> v_linha.relatorio
        AND NOT starts_with(v_relatorio_antes, r.resumo)
    ) THEN
      RAISE EXCEPTION 'central.relatorio_da_visita: o resumo da visita % foi escrito em outra tela', v_linha.id
        USING ERRCODE = 'serialization_failure';
    END IF;
    INSERT INTO central.relatorio_da_visita AS r (visita_id, fazenda_id, versao, resumo, atualizado_por)
    SELECT t.id, t.fazenda_id, 1, t.relatorio, p_autor_id FROM central.visita t WHERE t.id = v_linha.id
    ON CONFLICT (visita_id) DO UPDATE SET versao = r.versao + 1, resumo = EXCLUDED.resumo,
      atualizado_por = EXCLUDED.atualizado_por, atualizado_em = now()
    WHERE r.resumo IS DISTINCT FROM EXCLUDED.resumo;
  END IF;
END
$$;

REVOKE ALL ON FUNCTION central.guardar_visita(uuid, uuid, integer, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.guardar_visita(uuid, uuid, integer, jsonb, jsonb) TO service_role;
