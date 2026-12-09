CREATE TABLE central.fato_de_aviso (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  fazenda_id uuid NOT NULL,
  tipo text NOT NULL,
  ocorrencia text NOT NULL,
  origem_id uuid,
  papeis_destinatarios text[] NOT NULL DEFAULT '{}',
  perfis_destinatarios text[] NOT NULL DEFAULT '{}',
  gravidade text NOT NULL,
  titulo text NOT NULL,
  texto text NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fato_de_aviso_pk PRIMARY KEY (id),
  CONSTRAINT fato_de_aviso_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT fato_de_aviso_tipo_ocorrencia_uq UNIQUE (tipo, ocorrencia),
  CONSTRAINT fato_de_aviso_tipo_ck CHECK (tipo IN ('transferencia_sem_resposta', 'nps_sem_resposta')),
  CONSTRAINT fato_de_aviso_gravidade_ck CHECK (gravidade IN ('critico', 'atencao')),
  CONSTRAINT fato_de_aviso_ocorrencia_ck CHECK (btrim(ocorrencia) <> ''),
  CONSTRAINT fato_de_aviso_titulo_ck CHECK (btrim(titulo) <> ''),
  CONSTRAINT fato_de_aviso_papeis_ck CHECK (
    papeis_destinatarios <@ ARRAY['dono_cliente', 'consultor_responsavel', 'consultor_secundario', 'gestor_regiao', 'diretoria']::text[]
  ),
  CONSTRAINT fato_de_aviso_perfis_ck CHECK (
    perfis_destinatarios <@ ARRAY['admin', 'gerente', 'capataz', 'vaqueiro', 'suplementador', 'leitura']::text[]
  ),
  CONSTRAINT fato_de_aviso_destinatarios_ck CHECK (
    cardinality(papeis_destinatarios) + cardinality(perfis_destinatarios) > 0
  )
);
CREATE INDEX fato_de_aviso_fazenda_id_criado_em_ix ON central.fato_de_aviso (fazenda_id, criado_em DESC);

ALTER TABLE central.fato_de_aviso ENABLE ROW LEVEL SECURITY;
CREATE POLICY fato_de_aviso_le_quem_pode ON central.fato_de_aviso
  FOR SELECT TO authenticated
  USING (fazenda_id IN (
    SELECT vf.fazenda_id FROM central.vinculo_fazenda vf
    WHERE vf.usuario_id = (SELECT auth.uid()) AND vf.papel_vinculo NOT IN ('usuario_fazenda', 'dono_cliente')
  ));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.fato_de_aviso AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER fato_de_aviso_recusa_delete BEFORE DELETE ON central.fato_de_aviso
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
REVOKE ALL ON central.fato_de_aviso FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.fato_de_aviso TO authenticated;
GRANT SELECT, INSERT ON central.fato_de_aviso TO service_role;

CREATE FUNCTION central.abrir_alertas_do_motor(p_fazenda_id uuid, p_aberto_em timestamptz, p_alertas jsonb)
RETURNS integer
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_abertos integer;
BEGIN
  INSERT INTO central.alerta_da_fazenda (id, fazenda_id, versao, tipo, origem_id, gravidade, titulo, detalhe, aberto_em, situacao)
  SELECT gen_random_uuid(), p_fazenda_id, 1, a.tipo, a.origem_id, a.gravidade, a.titulo, a.detalhe, p_aberto_em, 'aberto'
  FROM jsonb_to_recordset(p_alertas) AS a(tipo text, origem_id uuid, gravidade text, titulo text, detalhe text)
  ON CONFLICT (fazenda_id, tipo, origem_id) WHERE situacao <> 'fechado' DO NOTHING;
  GET DIAGNOSTICS v_abertos = ROW_COUNT;
  RETURN v_abertos;
END
$$;
REVOKE ALL ON FUNCTION central.abrir_alertas_do_motor(uuid, timestamptz, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.abrir_alertas_do_motor(uuid, timestamptz, jsonb) TO service_role;

CREATE FUNCTION central.fechar_alertas_do_motor(p_ids uuid[])
RETURNS integer
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_fechados integer;
BEGIN
  UPDATE central.alerta_da_fazenda t SET situacao = 'fechado', versao = t.versao + 1
  WHERE t.id = ANY (p_ids) AND t.situacao <> 'fechado';
  GET DIAGNOSTICS v_fechados = ROW_COUNT;
  RETURN v_fechados;
END
$$;
REVOKE ALL ON FUNCTION central.fechar_alertas_do_motor(uuid[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.fechar_alertas_do_motor(uuid[]) TO service_role;

CREATE FUNCTION central.enfileirar_recalculo_das_fazendas()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_enfileirados integer;
BEGIN
  UPDATE central.alerta_da_fazenda t
  SET situacao = 'fechado', versao = t.versao + 1
  WHERE t.situacao <> 'fechado'
    AND t.tipo IN ('fazenda_sem_lancamentos', 'acao_vencida')
    AND t.fazenda_id IN (SELECT f.id FROM central.fazenda f WHERE NOT f.ativa);
  WITH segredo AS (
    SELECT
      (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'central_url') AS url,
      (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'central_chave_secreta') AS chave
  ),
  pedido AS (
    SELECT net.http_post(
      url := rtrim(s.url, '/') || '/functions/v1/recalcular-derivados',
      body := jsonb_build_object('fazendaId', f.id),
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || s.chave,
        'apikey', s.chave
      ),
      timeout_milliseconds := 5000
    ) AS id
    FROM central.fazenda f CROSS JOIN segredo s
    WHERE f.ativa
  )
  SELECT count(*)::integer INTO v_enfileirados FROM pedido;
  RETURN v_enfileirados;
END
$$;
REVOKE ALL ON FUNCTION central.enfileirar_recalculo_das_fazendas() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.enfileirar_recalculo_das_fazendas() TO service_role;
