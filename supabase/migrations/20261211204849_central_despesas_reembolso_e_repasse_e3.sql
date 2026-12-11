ALTER TABLE central.despesa_do_consultor
  ADD COLUMN repassar boolean NOT NULL DEFAULT true,
  ADD COLUMN sem_comprovante boolean NOT NULL DEFAULT false,
  ADD COLUMN motivo_sem_comprovante text,
  ADD COLUMN valor_por_km numeric(12, 4),
  ADD COLUMN motivo_do_ajuste text,
  ADD COLUMN enviada_em timestamptz,
  ADD COLUMN decidida_em timestamptz,
  ADD COLUMN decidida_por uuid REFERENCES central.usuario (id);

ALTER TABLE central.despesa_do_consultor
  DROP CONSTRAINT despesa_do_consultor_situacao_ck,
  ADD CONSTRAINT despesa_do_consultor_situacao_ck
    CHECK (situacao IN ('lancada', 'enviada', 'aprovada', 'recusada', 'anulada'));

ALTER TABLE central.despesa_do_consultor
  DROP CONSTRAINT despesa_do_consultor_motivo_ck,
  ADD CONSTRAINT despesa_do_consultor_motivo_ck
    CHECK ((situacao IN ('anulada', 'recusada')) = (motivo IS NOT NULL AND btrim(motivo) <> ''));

ALTER TABLE central.despesa_do_consultor
  ADD CONSTRAINT despesa_do_consultor_motivo_sem_comprovante_ck
    CHECK (NOT sem_comprovante OR (motivo_sem_comprovante IS NOT NULL AND btrim(motivo_sem_comprovante) <> ''));

ALTER TABLE central.despesa_do_consultor
  ADD CONSTRAINT despesa_do_consultor_comprovante_ck
    CHECK (
      situacao <> 'lancada'
      OR categoria = 'km'
      OR foto_ref IS NOT NULL
      OR (sem_comprovante AND motivo_sem_comprovante IS NOT NULL AND btrim(motivo_sem_comprovante) <> '')
    ) NOT VALID;

ALTER TABLE central.despesa_do_consultor
  ADD CONSTRAINT despesa_do_consultor_valor_do_km_ck
    CHECK (situacao <> 'lancada' OR categoria <> 'km' OR (valor_por_km IS NOT NULL AND valor_por_km > 0))
    NOT VALID;

CREATE INDEX despesa_do_consultor_consultor_id_situacao_ix
  ON central.despesa_do_consultor (consultor_id, situacao);
CREATE INDEX despesa_do_consultor_decidida_por_ix
  ON central.despesa_do_consultor (decidida_por) WHERE decidida_por IS NOT NULL;

CREATE TABLE central.despesa_parte (
  id uuid NOT NULL,
  despesa_id uuid NOT NULL,
  cliente_id uuid,
  valor numeric(12, 2) NOT NULL,
  repassar boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT despesa_parte_pk PRIMARY KEY (id),
  CONSTRAINT despesa_parte_despesa_id_fk FOREIGN KEY (despesa_id) REFERENCES central.despesa_do_consultor (id),
  CONSTRAINT despesa_parte_cliente_id_fk FOREIGN KEY (cliente_id) REFERENCES central.cliente (id),
  CONSTRAINT despesa_parte_valor_ck CHECK (valor > 0),
  CONSTRAINT despesa_parte_repassar_ck CHECK (NOT repassar OR cliente_id IS NOT NULL)
);

CREATE INDEX despesa_parte_despesa_id_ix ON central.despesa_parte (despesa_id);
CREATE INDEX despesa_parte_cliente_id_ix ON central.despesa_parte (cliente_id) WHERE cliente_id IS NOT NULL;

ALTER TABLE central.despesa_parte ENABLE ROW LEVEL SECURITY;

CREATE POLICY despesa_parte_le_as_da_propria_despesa ON central.despesa_parte
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM central.despesa_do_consultor d
    WHERE d.id = despesa_id AND d.consultor_id = (SELECT auth.uid())
  ));
CREATE POLICY despesa_parte_le_as_da_equipe ON central.despesa_parte
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM central.despesa_do_consultor d
    WHERE d.id = despesa_id AND d.consultor_id IN (SELECT central.pessoas_da_equipe_que_vejo())
  ));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.despesa_parte AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER despesa_parte_audita AFTER INSERT OR UPDATE ON central.despesa_parte
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
REVOKE ALL ON central.despesa_parte FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.despesa_parte TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON central.despesa_parte TO service_role;

CREATE TABLE central.despesa_envio_do_mes (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  consultor_id uuid NOT NULL,
  mes date NOT NULL,
  enviado_em timestamptz NOT NULL DEFAULT now(),
  enviado_por uuid NOT NULL,
  CONSTRAINT despesa_envio_do_mes_pk PRIMARY KEY (id),
  CONSTRAINT despesa_envio_do_mes_consultor_id_mes_uq UNIQUE (consultor_id, mes),
  CONSTRAINT despesa_envio_do_mes_consultor_id_fk FOREIGN KEY (consultor_id) REFERENCES central.usuario (id),
  CONSTRAINT despesa_envio_do_mes_enviado_por_fk FOREIGN KEY (enviado_por) REFERENCES central.usuario (id),
  CONSTRAINT despesa_envio_do_mes_mes_ck CHECK (mes = date_trunc('month', mes)::date)
);

CREATE INDEX despesa_envio_do_mes_consultor_id_ix ON central.despesa_envio_do_mes (consultor_id, mes DESC);
CREATE INDEX despesa_envio_do_mes_enviado_por_ix ON central.despesa_envio_do_mes (enviado_por);

ALTER TABLE central.despesa_envio_do_mes ENABLE ROW LEVEL SECURITY;

CREATE POLICY despesa_envio_do_mes_le_as_proprias ON central.despesa_envio_do_mes
  FOR SELECT TO authenticated
  USING (consultor_id = (SELECT auth.uid()));
CREATE POLICY despesa_envio_do_mes_le_as_da_equipe ON central.despesa_envio_do_mes
  FOR SELECT TO authenticated
  USING (consultor_id IN (SELECT central.pessoas_da_equipe_que_vejo()));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.despesa_envio_do_mes AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER despesa_envio_do_mes_recusa_delete BEFORE DELETE ON central.despesa_envio_do_mes
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER despesa_envio_do_mes_audita AFTER INSERT ON central.despesa_envio_do_mes
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
REVOKE ALL ON central.despesa_envio_do_mes FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.despesa_envio_do_mes TO authenticated;
GRANT SELECT, INSERT ON central.despesa_envio_do_mes TO service_role;

CREATE FUNCTION central.conferir_partes_da_despesa() RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_ids uuid[];
  v_id uuid;
  v_partes integer;
  v_soma numeric(12, 2);
  v_valor numeric(12, 2);
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_ids := ARRAY[OLD.despesa_id];
  ELSIF TG_OP = 'UPDATE' AND OLD.despesa_id IS DISTINCT FROM NEW.despesa_id THEN
    v_ids := ARRAY[OLD.despesa_id, NEW.despesa_id];
  ELSE
    v_ids := ARRAY[NEW.despesa_id];
  END IF;
  FOREACH v_id IN ARRAY v_ids LOOP
    SELECT count(*), coalesce(sum(valor), 0) INTO v_partes, v_soma
    FROM central.despesa_parte WHERE despesa_id = v_id;
    SELECT valor INTO v_valor FROM central.despesa_do_consultor WHERE id = v_id;
    IF v_partes > 0 AND v_soma IS DISTINCT FROM v_valor THEN
      RAISE EXCEPTION 'central.despesa_parte: as partes somam % e a despesa vale %', v_soma, v_valor
        USING ERRCODE = 'check_violation';
    END IF;
  END LOOP;
  RETURN NULL;
END
$$;

CREATE CONSTRAINT TRIGGER despesa_parte_confere_a_soma
  AFTER INSERT OR UPDATE OR DELETE ON central.despesa_parte
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION central.conferir_partes_da_despesa();

CREATE FUNCTION central.conferir_partes_do_valor_da_despesa() RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_partes integer;
  v_soma numeric(12, 2);
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.valor IS NOT DISTINCT FROM OLD.valor THEN
    RETURN NULL;
  END IF;
  SELECT count(*), coalesce(sum(valor), 0) INTO v_partes, v_soma
  FROM central.despesa_parte WHERE despesa_id = NEW.id;
  IF v_partes > 0 AND v_soma IS DISTINCT FROM NEW.valor THEN
    RAISE EXCEPTION 'central.despesa_do_consultor: as partes somam % e a despesa vale %', v_soma, NEW.valor
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END
$$;

CREATE CONSTRAINT TRIGGER despesa_do_consultor_confere_as_partes
  AFTER INSERT OR UPDATE ON central.despesa_do_consultor
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION central.conferir_partes_do_valor_da_despesa();

CREATE OR REPLACE FUNCTION central.gravar_despesa(
  p_chave uuid, p_autor_id uuid, p_versao_esperada integer, p_conteudo jsonb, p_linha jsonb, p_partes jsonb
)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_linha central.despesa_do_consultor;
  v_mes date;
  v_dia_anterior date;
  v_dono uuid;
  v_situacao_anterior text;
  v_padrao numeric(12, 4);
  v_soma numeric(12, 2);
BEGIN
  IF NOT central.abrir_comando_da_gestao(
    p_chave, p_autor_id, 'despesa_do_consultor', p_conteudo, coalesce((p_linha ->> 'id')::uuid, p_autor_id)
  ) THEN
    RETURN;
  END IF;
  v_linha := jsonb_populate_record(NULL::central.despesa_do_consultor,
    p_linha || jsonb_build_object(
      'criado_em', now(),
      'repassar', coalesce((p_linha ->> 'repassar')::boolean, true),
      'sem_comprovante', coalesce((p_linha ->> 'sem_comprovante')::boolean, false)));
  IF v_linha.consultor_id IS DISTINCT FROM p_autor_id THEN
    RAISE EXCEPTION 'central.despesa_do_consultor: só a própria pessoa grava a despesa' USING ERRCODE = 'check_violation';
  END IF;
  IF v_linha.dia IS NULL THEN
    RAISE EXCEPTION 'central.despesa_do_consultor: a despesa precisa do dia' USING ERRCODE = 'not_null_violation';
  END IF;
  IF v_linha.situacao NOT IN ('lancada', 'anulada') THEN
    RAISE EXCEPTION 'central.despesa_do_consultor: a situação % não é do consultor', v_linha.situacao
      USING ERRCODE = 'check_violation';
  END IF;
  IF v_linha.visita_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM central.visita v WHERE v.id = v_linha.visita_id AND v.consultor_id = p_autor_id
  ) THEN
    RAISE EXCEPTION 'central.despesa_do_consultor: a visita é de outro consultor' USING ERRCODE = 'foreign_key_violation';
  END IF;
  v_mes := date_trunc('month', v_linha.dia)::date;
  IF p_versao_esperada > 0 THEN
    SELECT dia, consultor_id, situacao INTO v_dia_anterior, v_dono, v_situacao_anterior
    FROM central.despesa_do_consultor WHERE id = v_linha.id;
    IF FOUND THEN
      IF v_dono <> p_autor_id THEN
        RAISE EXCEPTION 'central.despesa_do_consultor: só a própria pessoa grava a despesa' USING ERRCODE = 'check_violation';
      END IF;
      IF v_situacao_anterior <> 'lancada' THEN
        RAISE EXCEPTION 'central.despesa_do_consultor: a despesa % já saiu da mão do consultor', v_linha.id
          USING ERRCODE = 'check_violation';
      END IF;
      IF EXISTS (
        SELECT 1 FROM central.despesa_envio_do_mes e
        WHERE e.consultor_id = p_autor_id AND e.mes = date_trunc('month', v_dia_anterior)::date
      ) THEN
        RAISE EXCEPTION 'central.despesa_do_consultor: o mês da despesa % já foi enviado e está travado', v_linha.id
          USING ERRCODE = 'check_violation';
      END IF;
    END IF;
  END IF;
  IF EXISTS (
    SELECT 1 FROM central.despesa_envio_do_mes e WHERE e.consultor_id = p_autor_id AND e.mes = v_mes
  ) THEN
    RAISE EXCEPTION 'central.despesa_do_consultor: o mês de % já foi enviado e está travado', v_mes
      USING ERRCODE = 'check_violation';
  END IF;
  IF v_linha.categoria = 'km' THEN
    SELECT valor INTO v_padrao FROM central.km_padrao_vigente LIMIT 1;
    IF v_padrao IS NULL THEN
      RAISE EXCEPTION 'central.despesa_do_consultor: sem km padrão vigente (D-978)' USING ERRCODE = 'check_violation';
    END IF;
    IF v_linha.km IS NULL OR v_linha.km <= 0 THEN
      RAISE EXCEPTION 'central.despesa_do_consultor: a despesa de km exige a quilometragem' USING ERRCODE = 'check_violation';
    END IF;
    v_linha.valor_por_km := coalesce(NULLIF((p_linha ->> 'valor_por_km')::numeric, 0), v_padrao);
    IF v_linha.valor_por_km <= 0 THEN
      RAISE EXCEPTION 'central.despesa_do_consultor: o valor por km precisa ser positivo' USING ERRCODE = 'check_violation';
    END IF;
    IF v_linha.valor_por_km <> v_padrao AND btrim(coalesce(v_linha.motivo_do_ajuste, '')) = '' THEN
      RAISE EXCEPTION 'central.despesa_do_consultor: o ajuste do km exige motivo' USING ERRCODE = 'check_violation';
    END IF;
    IF v_linha.valor_por_km = v_padrao THEN
      v_linha.motivo_do_ajuste := NULL;
    END IF;
    v_linha.valor := round(v_linha.km * v_linha.valor_por_km, 2);
  ELSE
    v_linha.km := NULL;
    v_linha.valor_por_km := NULL;
    v_linha.motivo_do_ajuste := NULL;
  END IF;
  IF v_linha.sem_comprovante AND btrim(coalesce(v_linha.motivo_sem_comprovante, '')) = '' THEN
    RAISE EXCEPTION 'central.despesa_do_consultor: sem comprovante exige motivo (D-976)' USING ERRCODE = 'check_violation';
  END IF;
  IF NOT v_linha.sem_comprovante THEN
    v_linha.motivo_sem_comprovante := NULL;
  END IF;
  IF v_linha.categoria <> 'km' AND v_linha.foto_ref IS NULL AND NOT v_linha.sem_comprovante THEN
    RAISE EXCEPTION 'central.despesa_do_consultor: anexe o recibo ou diga por que não há (D-976)'
      USING ERRCODE = 'check_violation';
  END IF;
  IF p_versao_esperada = 0 THEN
    INSERT INTO central.despesa_do_consultor SELECT v_linha.*;
  ELSE
    UPDATE central.despesa_do_consultor t SET versao = v_linha.versao,
      dia = v_linha.dia,
      categoria = v_linha.categoria,
      km = v_linha.km,
      valor = v_linha.valor,
      detalhe = v_linha.detalhe,
      foto_ref = v_linha.foto_ref,
      visita_id = v_linha.visita_id,
      situacao = v_linha.situacao,
      motivo = v_linha.motivo,
      repassar = v_linha.repassar,
      sem_comprovante = v_linha.sem_comprovante,
      motivo_sem_comprovante = v_linha.motivo_sem_comprovante,
      valor_por_km = v_linha.valor_por_km,
      motivo_do_ajuste = v_linha.motivo_do_ajuste
    WHERE t.id = v_linha.id AND t.versao = p_versao_esperada AND t.consultor_id = p_autor_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'central.despesa_do_consultor: o registro % mudou depois da leitura', v_linha.id
        USING ERRCODE = 'serialization_failure';
    END IF;
  END IF;
  IF p_partes IS NOT NULL THEN
    DELETE FROM central.despesa_parte WHERE despesa_id = v_linha.id;
    IF jsonb_array_length(p_partes) > 0 THEN
      INSERT INTO central.despesa_parte (id, despesa_id, cliente_id, valor, repassar)
      SELECT coalesce((parte ->> 'id')::uuid, gen_random_uuid()), v_linha.id,
        NULLIF(parte ->> 'clienteId', '')::uuid, (parte ->> 'valor')::numeric,
        coalesce((parte ->> 'repassar')::boolean, true)
      FROM jsonb_array_elements(p_partes) AS parte;
      SELECT sum(valor) INTO v_soma FROM central.despesa_parte WHERE despesa_id = v_linha.id;
      IF v_soma IS DISTINCT FROM v_linha.valor THEN
        RAISE EXCEPTION 'central.despesa_parte: as partes somam % e a despesa vale %', v_soma, v_linha.valor
          USING ERRCODE = 'check_violation';
      END IF;
    END IF;
  END IF;
END
$$;

REVOKE ALL ON FUNCTION central.gravar_despesa(uuid, uuid, integer, jsonb, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.gravar_despesa(uuid, uuid, integer, jsonb, jsonb, jsonb) TO service_role;

CREATE OR REPLACE FUNCTION central.guardar_despesa_do_consultor(
  p_chave uuid, p_autor_id uuid, p_versao_esperada integer, p_conteudo jsonb, p_linha jsonb
)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  PERFORM central.gravar_despesa(p_chave, p_autor_id, p_versao_esperada, p_conteudo, p_linha, NULL);
END
$$;

REVOKE ALL ON FUNCTION central.guardar_despesa_do_consultor(uuid, uuid, integer, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.guardar_despesa_do_consultor(uuid, uuid, integer, jsonb, jsonb) TO service_role;

CREATE OR REPLACE FUNCTION central.gravar_despesa_com_partes(
  p_chave uuid, p_autor_id uuid, p_versao_esperada integer, p_conteudo jsonb, p_linha jsonb, p_partes jsonb
)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  PERFORM central.gravar_despesa(p_chave, p_autor_id, p_versao_esperada, p_conteudo, p_linha, p_partes);
END
$$;

REVOKE ALL ON FUNCTION central.gravar_despesa_com_partes(uuid, uuid, integer, jsonb, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.gravar_despesa_com_partes(uuid, uuid, integer, jsonb, jsonb, jsonb) TO service_role;

CREATE FUNCTION central.enviar_despesas_do_mes(p_chave uuid, p_autor_id uuid, p_mes date)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_mes date;
  v_enviadas integer;
BEGIN
  v_mes := date_trunc('month', p_mes)::date;
  PERFORM pg_advisory_xact_lock(hashtextextended('central.despesa_envio:' || p_autor_id::text || ':' || v_mes::text, 0));
  IF NOT central.abrir_comando_da_gestao(
    p_chave, p_autor_id, 'despesa_envio_do_mes', jsonb_build_object('mes', v_mes), p_autor_id
  ) THEN
    RETURN;
  END IF;
  IF EXISTS (SELECT 1 FROM central.despesa_envio_do_mes e WHERE e.consultor_id = p_autor_id AND e.mes = v_mes) THEN
    RETURN;
  END IF;
  UPDATE central.despesa_do_consultor
  SET situacao = 'enviada', versao = versao + 1, enviada_em = now()
  WHERE consultor_id = p_autor_id AND situacao = 'lancada'
    AND dia >= v_mes AND dia < (v_mes + interval '1 month')::date;
  GET DIAGNOSTICS v_enviadas = ROW_COUNT;
  IF v_enviadas = 0 THEN
    RAISE EXCEPTION 'central.despesa_do_consultor: não há despesa lançada em %', v_mes USING ERRCODE = 'check_violation';
  END IF;
  INSERT INTO central.despesa_envio_do_mes (consultor_id, mes, enviado_por)
  VALUES (p_autor_id, v_mes, p_autor_id);
END
$$;

REVOKE ALL ON FUNCTION central.enviar_despesas_do_mes(uuid, uuid, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.enviar_despesas_do_mes(uuid, uuid, date) TO service_role;

CREATE FUNCTION central.avisar_despesa_recusada(p_consultor_id uuid, p_despesa_id uuid, p_motivo text)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT central.avisar_com_ocorrencia(
    ARRAY[p_consultor_id], NULL, 'decisao_do_pedido', p_despesa_id, 'despesa_recusada',
    'warning', 'Despesa recusada', 'Motivo: ' || p_motivo)
$$;

REVOKE ALL ON FUNCTION central.avisar_despesa_recusada(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.avisar_despesa_recusada(uuid, uuid, text) TO service_role;

CREATE FUNCTION central.decidir_despesa(
  p_chave uuid, p_decisor_id uuid, p_despesa_id uuid, p_decisao text, p_motivo text
)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_despesa central.despesa_do_consultor;
BEGIN
  IF NOT central.abrir_comando_da_gestao(
    p_chave, p_decisor_id, 'despesa_do_consultor',
    jsonb_build_object('despesa', p_despesa_id, 'decisao', p_decisao, 'motivo', p_motivo), p_despesa_id
  ) THEN
    RETURN;
  END IF;
  SELECT * INTO v_despesa FROM central.despesa_do_consultor WHERE id = p_despesa_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'central.despesa_do_consultor: a despesa % não existe', p_despesa_id
      USING ERRCODE = 'foreign_key_violation';
  END IF;
  IF p_decisao NOT IN ('aprovada', 'recusada') THEN
    RAISE EXCEPTION 'central.despesa_do_consultor: a decisão % não existe', p_decisao USING ERRCODE = 'check_violation';
  END IF;
  IF p_decisao = 'recusada' AND btrim(coalesce(p_motivo, '')) = '' THEN
    RAISE EXCEPTION 'central.despesa_do_consultor: recusar exige motivo (D-636)' USING ERRCODE = 'check_violation';
  END IF;
  IF v_despesa.situacao <> 'enviada' THEN
    RAISE EXCEPTION 'central.despesa_do_consultor: a despesa % não está enviada', p_despesa_id
      USING ERRCODE = 'check_violation';
  END IF;
  IF NOT EXISTS (
    SELECT 1
    FROM central.equipe_maxima c
    WHERE c.usuario_id = v_despesa.consultor_id AND c.ativo AND c.papel = 'consultor'
      AND (
        c.regiao_id IN (
          SELECT g.regiao_id FROM central.equipe_maxima g
          WHERE g.usuario_id = p_decisor_id AND g.ativo AND g.papel = 'gestor' AND g.regiao_id IS NOT NULL
        )
        OR EXISTS (
          SELECT 1 FROM central.equipe_maxima d
          WHERE d.usuario_id = p_decisor_id AND d.ativo AND d.papel IN ('diretoria', 'diretoria_tecnica')
        )
      )
  ) THEN
    RAISE EXCEPTION 'central.despesa_do_consultor: só o gestor da região aprova (D-636)'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  UPDATE central.despesa_do_consultor
  SET situacao = p_decisao,
    motivo = CASE WHEN p_decisao = 'recusada' THEN btrim(p_motivo) END,
    versao = versao + 1,
    decidida_em = now(),
    decidida_por = p_decisor_id
  WHERE id = p_despesa_id;
  IF p_decisao = 'recusada' THEN
    PERFORM central.avisar_despesa_recusada(v_despesa.consultor_id, p_despesa_id, btrim(p_motivo));
  END IF;
END
$$;

REVOKE ALL ON FUNCTION central.decidir_despesa(uuid, uuid, uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.decidir_despesa(uuid, uuid, uuid, text, text) TO service_role;

CREATE TABLE central.anexo (
  id uuid NOT NULL,
  dono_tipo text NOT NULL,
  dono_id uuid NOT NULL,
  caminho text NOT NULL,
  bytes integer NOT NULL,
  enviado_por uuid NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT anexo_pk PRIMARY KEY (id),
  CONSTRAINT anexo_enviado_por_fk FOREIGN KEY (enviado_por) REFERENCES central.usuario (id),
  CONSTRAINT anexo_dono_tipo_ck CHECK (dono_tipo IN ('despesa', 'chamado')),
  CONSTRAINT anexo_caminho_uq UNIQUE (caminho),
  CONSTRAINT anexo_caminho_ck CHECK (caminho = dono_tipo || '/' || dono_id::text || '/' || id::text || '.jpg'),
  CONSTRAINT anexo_bytes_ck CHECK (bytes > 0 AND bytes <= 2097152)
);

CREATE INDEX anexo_dono_ix ON central.anexo (dono_tipo, dono_id);
CREATE INDEX anexo_enviado_por_ix ON central.anexo (enviado_por);

ALTER TABLE central.anexo ENABLE ROW LEVEL SECURITY;

CREATE POLICY anexo_le_pelo_dono_ou_gestor ON central.anexo
  FOR SELECT TO authenticated
  USING (
    enviado_por = (SELECT auth.uid())
    OR (
      dono_tipo = 'despesa'
      AND EXISTS (
        SELECT 1 FROM central.despesa_do_consultor d
        WHERE d.id = dono_id
          AND (d.consultor_id = (SELECT auth.uid()) OR d.consultor_id IN (SELECT central.pessoas_da_equipe_que_vejo()))
      )
    )
  );
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.anexo AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER anexo_recusa_delete BEFORE DELETE ON central.anexo
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER anexo_audita AFTER INSERT ON central.anexo
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
REVOKE ALL ON central.anexo FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.anexo TO authenticated;
GRANT SELECT, INSERT ON central.anexo TO service_role;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('anexos', 'anexos', false, 2097152, ARRAY['image/jpeg'])
ON CONFLICT (id) DO NOTHING;

CREATE POLICY anexos_le_pelo_dono_ou_gestor ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'anexos'
    AND EXISTS (SELECT 1 FROM central.anexo a WHERE a.caminho = objects.name)
    AND (SELECT central.sessao_cumpre_o_segundo_fator())
  );

CREATE FUNCTION central.ve_valores_em_reais_da_pessoa(p_usuario_id uuid, p_fazenda_id uuid) RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM central.vinculo_fazenda vf
    WHERE vf.usuario_id = p_usuario_id
      AND vf.fazenda_id = p_fazenda_id
      AND (
        vf.papel_vinculo <> 'usuario_fazenda'
        OR EXISTS (
          SELECT 1
          FROM central.usuario_fazenda uf
          WHERE uf.usuario_id = vf.usuario_id
            AND uf.fazenda_id = p_fazenda_id
            AND uf.ativo
            AND (
              (uf.perfil IN ('admin', 'gerente') AND NOT EXISTS (
                SELECT 1
                FROM jsonb_array_elements(uf.excecoes) e
                WHERE e ->> 'permissao' = 'ver_valores' AND e ->> 'estado' = 'desliga'
              ))
              OR EXISTS (
                SELECT 1
                FROM jsonb_array_elements(uf.excecoes) e
                WHERE e ->> 'permissao' = 'ver_valores' AND e ->> 'estado' = 'liga'
              )
            )
        )
      )
  )
$$;

REVOKE ALL ON FUNCTION central.ve_valores_em_reais_da_pessoa(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.ve_valores_em_reais_da_pessoa(uuid, uuid) TO service_role;

CREATE FUNCTION central.ve_valores_em_reais_do_cliente(p_cliente_id uuid) RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM central.fazenda f
    WHERE f.cliente_id = p_cliente_id AND central.ve_valores_em_reais(f.id)
  )
$$;

REVOKE ALL ON FUNCTION central.ve_valores_em_reais_do_cliente(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.ve_valores_em_reais_do_cliente(uuid) TO authenticated, service_role;

CREATE FUNCTION central.ler_extrato_do_cliente(
  p_usuario_id uuid, p_cliente_id uuid, p_competencia date
)
RETURNS TABLE (dia date, visita_id uuid, categoria text, valor numeric, foto_ref text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM central.fazenda f
    WHERE f.cliente_id = p_cliente_id
      AND central.ve_valores_em_reais_da_pessoa(p_usuario_id, f.id)
  ) THEN
    RAISE EXCEPTION 'central.ler_extrato_do_cliente: a pessoa % não vê os valores do cliente %',
      p_usuario_id, p_cliente_id
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN QUERY
    SELECT d.dia, d.visita_id, d.categoria, pt.valor, d.foto_ref
    FROM central.despesa_parte pt
    JOIN central.despesa_do_consultor d ON d.id = pt.despesa_id
    WHERE pt.cliente_id = p_cliente_id
      AND pt.repassar
      AND d.situacao = 'aprovada'
      AND d.dia >= date_trunc('month', p_competencia)::date
      AND d.dia < (date_trunc('month', p_competencia) + interval '1 month')::date
    ORDER BY d.dia, d.categoria;
END
$$;

REVOKE ALL ON FUNCTION central.ler_extrato_do_cliente(uuid, uuid, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.ler_extrato_do_cliente(uuid, uuid, date) TO service_role;

CREATE TABLE central.despesa_documento (
  id uuid NOT NULL,
  tipo text NOT NULL,
  competencia date NOT NULL,
  cliente_id uuid,
  consultor_id uuid,
  caminho text NOT NULL,
  sha256 text NOT NULL,
  bytes integer NOT NULL,
  gerado_por uuid NOT NULL,
  gerado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT despesa_documento_pk PRIMARY KEY (id),
  CONSTRAINT despesa_documento_cliente_id_fk FOREIGN KEY (cliente_id) REFERENCES central.cliente (id),
  CONSTRAINT despesa_documento_consultor_id_fk FOREIGN KEY (consultor_id) REFERENCES central.usuario (id),
  CONSTRAINT despesa_documento_gerado_por_fk FOREIGN KEY (gerado_por) REFERENCES central.usuario (id),
  CONSTRAINT despesa_documento_tipo_ck CHECK (tipo IN ('reembolso', 'extrato')),
  CONSTRAINT despesa_documento_competencia_ck CHECK (competencia = date_trunc('month', competencia)::date),
  CONSTRAINT despesa_documento_dono_ck CHECK (
    (tipo = 'reembolso' AND consultor_id IS NOT NULL AND cliente_id IS NULL)
    OR (tipo = 'extrato' AND cliente_id IS NOT NULL AND consultor_id IS NULL)
  ),
  CONSTRAINT despesa_documento_caminho_uq UNIQUE (caminho),
  CONSTRAINT despesa_documento_sha256_ck CHECK (sha256 ~ '^[0-9a-f]{64}$'),
  CONSTRAINT despesa_documento_bytes_ck CHECK (bytes > 0)
);

CREATE INDEX despesa_documento_consulta_ix ON central.despesa_documento (tipo, competencia);
CREATE INDEX despesa_documento_cliente_id_ix ON central.despesa_documento (cliente_id) WHERE cliente_id IS NOT NULL;
CREATE INDEX despesa_documento_consultor_id_ix ON central.despesa_documento (consultor_id) WHERE consultor_id IS NOT NULL;
CREATE INDEX despesa_documento_gerado_por_ix ON central.despesa_documento (gerado_por);

ALTER TABLE central.despesa_documento ENABLE ROW LEVEL SECURITY;

CREATE POLICY despesa_documento_le_o_dono_ou_gestor ON central.despesa_documento
  FOR SELECT TO authenticated
  USING (
    (
      tipo = 'reembolso'
      AND (consultor_id = (SELECT auth.uid()) OR consultor_id IN (SELECT central.pessoas_da_equipe_que_vejo()))
    )
    OR (tipo = 'extrato' AND central.ve_valores_em_reais_do_cliente(cliente_id))
  );
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.despesa_documento AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER despesa_documento_recusa_delete BEFORE DELETE ON central.despesa_documento
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER despesa_documento_audita AFTER INSERT ON central.despesa_documento
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
REVOKE ALL ON central.despesa_documento FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.despesa_documento TO authenticated;
GRANT SELECT, INSERT ON central.despesa_documento TO service_role;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('despesa-documentos', 'despesa-documentos', false, 20971520, ARRAY['application/pdf'])
ON CONFLICT (id) DO NOTHING;

CREATE POLICY despesa_documentos_le_pelo_dono_ou_gestor ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'despesa-documentos'
    AND EXISTS (SELECT 1 FROM central.despesa_documento d WHERE d.caminho = objects.name)
    AND (SELECT central.sessao_cumpre_o_segundo_fator())
  );

CREATE FUNCTION central.avisar_extrato_disponivel(
  p_cliente_id uuid, p_documento_id uuid, p_competencia date
)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT central.avisar_com_ocorrencia(
    ARRAY(
      SELECT DISTINCT vf.usuario_id
      FROM central.fazenda f
      JOIN central.vinculo_fazenda vf ON vf.fazenda_id = f.id
      WHERE f.cliente_id = p_cliente_id
        AND central.ve_valores_em_reais_da_pessoa(vf.usuario_id, f.id)
    ),
    NULL, 'extrato_de_despesas', p_documento_id, 'extrato_do_mes', 'info',
    'Extrato de despesas disponível',
    'O extrato de ' || to_char(p_competencia, 'MM/YYYY') || ' já pode ser baixado.'
  )
$$;

REVOKE ALL ON FUNCTION central.avisar_extrato_disponivel(uuid, uuid, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.avisar_extrato_disponivel(uuid, uuid, date) TO service_role;
