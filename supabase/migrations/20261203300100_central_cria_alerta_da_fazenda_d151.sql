CREATE TABLE central.alerta_da_fazenda (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  versao integer NOT NULL,
  tipo text NOT NULL,
  origem_id uuid,
  gravidade text NOT NULL,
  titulo text NOT NULL,
  detalhe text NOT NULL,
  aberto_em timestamptz NOT NULL,
  situacao text NOT NULL,
  justificativa text,
  tratado_por uuid,
  tratado_em timestamptz,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alerta_da_fazenda_pk PRIMARY KEY (id),
  CONSTRAINT alerta_da_fazenda_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT alerta_da_fazenda_tratado_por_fk FOREIGN KEY (tratado_por) REFERENCES central.usuario (id),
  CONSTRAINT alerta_da_fazenda_versao_ck CHECK (versao >= 1),
  CONSTRAINT alerta_da_fazenda_tipo_ck CHECK (tipo IN ('fazenda_sem_lancamentos', 'acao_vencida')),
  CONSTRAINT alerta_da_fazenda_gravidade_ck CHECK (gravidade IN ('critico', 'atencao')),
  CONSTRAINT alerta_da_fazenda_situacao_ck CHECK (situacao IN ('aberto', 'tratado', 'fechado')),
  CONSTRAINT alerta_da_fazenda_tratado_ck CHECK (
    situacao <> 'tratado' OR (btrim(justificativa) <> '' AND tratado_por IS NOT NULL AND tratado_em IS NOT NULL)
  )
);
CREATE UNIQUE INDEX alerta_da_fazenda_um_por_condicao_uq
  ON central.alerta_da_fazenda (fazenda_id, tipo, origem_id) NULLS NOT DISTINCT WHERE situacao <> 'fechado';
CREATE INDEX alerta_da_fazenda_tratado_por_ix ON central.alerta_da_fazenda (tratado_por) WHERE tratado_por IS NOT NULL;

ALTER TABLE central.alerta_da_fazenda ENABLE ROW LEVEL SECURITY;
CREATE POLICY alerta_da_fazenda_le_quem_pode ON central.alerta_da_fazenda
  FOR SELECT TO authenticated
  USING (fazenda_id IN (
    SELECT vf.fazenda_id FROM central.vinculo_fazenda vf
    WHERE vf.usuario_id = (SELECT auth.uid()) AND vf.papel_vinculo NOT IN ('usuario_fazenda', 'dono_cliente')
  ));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.alerta_da_fazenda AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER alerta_da_fazenda_recusa_delete BEFORE DELETE ON central.alerta_da_fazenda
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER alerta_da_fazenda_audita AFTER INSERT OR UPDATE ON central.alerta_da_fazenda
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
REVOKE ALL ON central.alerta_da_fazenda FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.alerta_da_fazenda TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.alerta_da_fazenda TO service_role;

CREATE FUNCTION central.guardar_alerta_da_fazenda(p_chave uuid, p_autor_id uuid, p_versao_esperada integer, p_conteudo jsonb, p_linha jsonb)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_linha central.alerta_da_fazenda;
BEGIN
  IF NOT central.abrir_comando_da_gestao(p_chave, p_autor_id, 'alerta_da_fazenda', p_conteudo, (p_linha ->> 'id')::uuid) THEN
    RETURN;
  END IF;
  v_linha := jsonb_populate_record(NULL::central.alerta_da_fazenda, p_linha || jsonb_build_object('criado_em', now()));
  IF p_versao_esperada = 0 THEN
    INSERT INTO central.alerta_da_fazenda SELECT v_linha.*;
    RETURN;
  END IF;
  UPDATE central.alerta_da_fazenda t SET versao = v_linha.versao,
    situacao = v_linha.situacao,
    justificativa = v_linha.justificativa,
    tratado_por = v_linha.tratado_por,
    tratado_em = v_linha.tratado_em
  WHERE t.id = v_linha.id AND t.versao = p_versao_esperada;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'central.alerta_da_fazenda: o registro % mudou depois da leitura', v_linha.id USING ERRCODE = 'serialization_failure';
  END IF;
END
$$;

REVOKE ALL ON FUNCTION central.guardar_alerta_da_fazenda(uuid, uuid, integer, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.guardar_alerta_da_fazenda(uuid, uuid, integer, jsonb, jsonb) TO service_role;

CREATE FUNCTION central.atualizar_alertas_da_fazenda(p_agora timestamptz DEFAULT now(), p_dias_sem_lancamento integer DEFAULT 5)
RETURNS void
LANGUAGE sql
SET search_path = ''
AS $$
  WITH condicao AS (
    SELECT f.id AS fazenda_id, 'fazenda_sem_lancamentos' AS tipo, NULL::uuid AS origem_id, 'atencao' AS gravidade,
           'Fazenda sem lançamentos' AS titulo,
           'Nenhum lançamento há mais de ' || p_dias_sem_lancamento || ' dias' AS detalhe
    FROM central.fazenda f
    WHERE f.ativa
      AND EXISTS (SELECT 1 FROM central.evento e WHERE e.fazenda_id = f.id)
      AND NOT EXISTS (
        SELECT 1 FROM central.evento e
        WHERE e.fazenda_id = f.id AND e.registrado_em > p_agora - make_interval(days => p_dias_sem_lancamento)
      )
    UNION ALL
    SELECT a.fazenda_id, 'acao_vencida', a.id,
           CASE a.prioridade WHEN 'alta' THEN 'critico' ELSE 'atencao' END,
           'Ação vencida · ' || a.titulo, 'Venceu em ' || to_char(a.prazo, 'DD/MM/YYYY')
    FROM central.acao_do_plano a
    JOIN central.fazenda f ON f.id = a.fazenda_id AND f.ativa
    WHERE a.situacao = 'aberta' AND a.prazo < (p_agora AT TIME ZONE f.fuso)::date
  ),
  fechado AS (
    UPDATE central.alerta_da_fazenda t SET situacao = 'fechado', versao = t.versao + 1
    WHERE t.situacao <> 'fechado'
      AND NOT EXISTS (
        SELECT 1 FROM condicao c
        WHERE c.fazenda_id = t.fazenda_id AND c.tipo = t.tipo AND c.origem_id IS NOT DISTINCT FROM t.origem_id
      )
  )
  INSERT INTO central.alerta_da_fazenda (id, fazenda_id, versao, tipo, origem_id, gravidade, titulo, detalhe, aberto_em, situacao)
  SELECT gen_random_uuid(), c.fazenda_id, 1, c.tipo, c.origem_id, c.gravidade, c.titulo, c.detalhe, p_agora, 'aberto'
  FROM condicao c
  ON CONFLICT (fazenda_id, tipo, origem_id) WHERE situacao <> 'fechado' DO NOTHING;
$$;
REVOKE ALL ON FUNCTION central.atualizar_alertas_da_fazenda(timestamptz, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.atualizar_alertas_da_fazenda(timestamptz, integer) TO service_role;

DO $$
BEGIN
  IF to_regnamespace('cron') IS NOT NULL THEN
    PERFORM cron.schedule('central_atualiza_alertas_da_fazenda', '20 * * * *', 'SELECT central.atualizar_alertas_da_fazenda()');
  END IF;
END
$$;
