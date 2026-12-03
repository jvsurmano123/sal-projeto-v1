ALTER TABLE central.evento
  DROP CONSTRAINT evento_tipo_ck,
  ADD CONSTRAINT evento_tipo_ck CHECK (
    tipo IN (
      'lote_criado', 'compra', 'venda', 'abate', 'transferencia', 'transferencia_fazenda', 'nascimento',
      'morte', 'desmama', 'mudanca_categoria', 'pesagem', 'cocho_configurado', 'distribuicao', 'batida',
      'estoque_entrada', 'estoque_baixa', 'estoque_ajuste', 'aplicacao_sanitaria', 'trato_executado',
      'avaliacao_pasto', 'chuva', 'vedacao', 'lote_encerrado', 'contagem_ajustada', 'correcao', 'anulacao',
      'acao_feita', 'acao_comentada', 'pop_lido'
    )
  );

CREATE TABLE central.evento_agregado (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  fazenda_id uuid NOT NULL,
  sequencia bigint GENERATED ALWAYS AS IDENTITY,
  evento_id uuid NOT NULL,
  agregado text NOT NULL,
  versao integer NOT NULL,
  aparelho_id text,
  CONSTRAINT evento_agregado_pk PRIMARY KEY (id),
  CONSTRAINT evento_agregado_fazenda_id_agregado_versao_uq UNIQUE (fazenda_id, agregado, versao),
  CONSTRAINT evento_agregado_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT evento_agregado_evento_id_fk FOREIGN KEY (evento_id, fazenda_id) REFERENCES central.evento (id, fazenda_id),
  CONSTRAINT evento_agregado_agregado_ck CHECK (agregado ~ '^(lote|pasto|insumo|suplemento|retiro|acao|fazenda):[0-9a-f-]{36}$'),
  CONSTRAINT evento_agregado_versao_ck CHECK (versao >= 1)
);
CREATE INDEX evento_agregado_evento_id_fazenda_id_ix ON central.evento_agregado (evento_id, fazenda_id);
CREATE INDEX evento_agregado_fazenda_id_sequencia_ix ON central.evento_agregado (fazenda_id, sequencia);

CREATE TABLE central.evento_revisao (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  fazenda_id uuid NOT NULL,
  evento_id uuid NOT NULL,
  motivo text NOT NULL,
  detalhe jsonb NOT NULL DEFAULT '{}',
  criado_em timestamptz NOT NULL DEFAULT now(),
  resolvido_por uuid,
  resolucao text,
  resolvido_em timestamptz,
  CONSTRAINT evento_revisao_pk PRIMARY KEY (id),
  CONSTRAINT evento_revisao_evento_id_fazenda_id_uq UNIQUE (evento_id, fazenda_id),
  CONSTRAINT evento_revisao_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT evento_revisao_evento_id_fk FOREIGN KEY (evento_id, fazenda_id) REFERENCES central.evento (id, fazenda_id),
  CONSTRAINT evento_revisao_resolvido_por_fk FOREIGN KEY (resolvido_por) REFERENCES central.usuario (id),
  CONSTRAINT evento_revisao_motivo_ck CHECK (motivo IN ('conflito_versao', 'invalido_no_servidor')),
  CONSTRAINT evento_revisao_resolucao_ck CHECK (resolucao IN ('aceito', 'rejeitado')),
  CONSTRAINT evento_revisao_resolvida_ck CHECK ((resolvido_por IS NULL) = (resolucao IS NULL) AND (resolvido_por IS NULL) = (resolvido_em IS NULL))
);
CREATE INDEX evento_revisao_fazenda_id_ix ON central.evento_revisao (fazenda_id) WHERE resolucao IS NULL;
CREATE INDEX evento_revisao_fazenda_id_todas_ix ON central.evento_revisao (fazenda_id, criado_em);
CREATE INDEX evento_revisao_resolvido_por_ix ON central.evento_revisao (resolvido_por);

CREATE TABLE central.evento_aprovacao (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  fazenda_id uuid NOT NULL,
  evento_id uuid NOT NULL,
  decidido_por uuid NOT NULL,
  decisao text NOT NULL,
  motivo text,
  decidido_em timestamptz NOT NULL,
  CONSTRAINT evento_aprovacao_pk PRIMARY KEY (id),
  CONSTRAINT evento_aprovacao_evento_id_fazenda_id_uq UNIQUE (evento_id, fazenda_id),
  CONSTRAINT evento_aprovacao_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT evento_aprovacao_evento_id_fk FOREIGN KEY (evento_id, fazenda_id) REFERENCES central.evento (id, fazenda_id),
  CONSTRAINT evento_aprovacao_decidido_por_fk FOREIGN KEY (decidido_por) REFERENCES central.usuario (id),
  CONSTRAINT evento_aprovacao_decisao_ck CHECK (decisao IN ('aprovado', 'rejeitado')),
  CONSTRAINT evento_aprovacao_motivo_ck CHECK (decisao = 'aprovado' OR btrim(coalesce(motivo, '')) <> '')
);
CREATE INDEX evento_aprovacao_fazenda_id_ix ON central.evento_aprovacao (fazenda_id);
CREATE INDEX evento_aprovacao_decidido_por_ix ON central.evento_aprovacao (decidido_por);

CREATE TABLE central.pluviometro (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  retiro_id uuid NOT NULL,
  nome text NOT NULL,
  ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pluviometro_pk PRIMARY KEY (id),
  CONSTRAINT pluviometro_fazenda_id_nome_uq UNIQUE (fazenda_id, nome),
  CONSTRAINT pluviometro_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT pluviometro_retiro_id_fk FOREIGN KEY (retiro_id, fazenda_id) REFERENCES central.retiro (id, fazenda_id),
  CONSTRAINT pluviometro_nome_ck CHECK (btrim(nome) <> '')
);
CREATE INDEX pluviometro_retiro_id_fazenda_id_ix ON central.pluviometro (retiro_id, fazenda_id);

CREATE TABLE central.acao (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  titulo text NOT NULL,
  detalhe text,
  area text NOT NULL,
  prioridade text NOT NULL,
  prazo date NOT NULL,
  responsavel_id uuid NOT NULL,
  origem text NOT NULL,
  situacao text NOT NULL DEFAULT 'aberta',
  feita_em date,
  feita_por uuid,
  criado_por uuid NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT acao_pk PRIMARY KEY (id),
  CONSTRAINT acao_id_fazenda_id_uq UNIQUE (id, fazenda_id),
  CONSTRAINT acao_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT acao_responsavel_id_fk FOREIGN KEY (responsavel_id) REFERENCES central.usuario (id),
  CONSTRAINT acao_feita_por_fk FOREIGN KEY (feita_por) REFERENCES central.usuario (id),
  CONSTRAINT acao_criado_por_fk FOREIGN KEY (criado_por) REFERENCES central.usuario (id),
  CONSTRAINT acao_titulo_ck CHECK (btrim(titulo) <> ''),
  CONSTRAINT acao_area_ck CHECK (area IN ('nutricao', 'rebanho', 'pasto', 'sanitario', 'tratos', 'estoque', 'gestao')),
  CONSTRAINT acao_prioridade_ck CHECK (prioridade IN ('alta', 'media', 'baixa')),
  CONSTRAINT acao_origem_ck CHECK (origem IN ('visita', 'alerta', 'manual', 'plano')),
  CONSTRAINT acao_situacao_ck CHECK (situacao IN ('aberta', 'feita', 'cancelada')),
  CONSTRAINT acao_feita_ck CHECK ((situacao = 'feita') = (feita_em IS NOT NULL) AND (feita_em IS NULL) = (feita_por IS NULL))
);
CREATE INDEX acao_fazenda_id_prazo_ix ON central.acao (fazenda_id, prazo);
CREATE INDEX acao_responsavel_id_ix ON central.acao (responsavel_id);
CREATE INDEX acao_feita_por_ix ON central.acao (feita_por);
CREATE INDEX acao_criado_por_ix ON central.acao (criado_por);

CREATE TABLE central.evento_foto (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  evento_id uuid NOT NULL,
  caminho text NOT NULL,
  bytes integer NOT NULL,
  tirada_em timestamptz NOT NULL,
  latitude numeric(9, 6),
  longitude numeric(9, 6),
  precisao_m numeric(8, 2),
  enviada_por uuid NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT evento_foto_pk PRIMARY KEY (id),
  CONSTRAINT evento_foto_caminho_uq UNIQUE (caminho),
  CONSTRAINT evento_foto_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT evento_foto_evento_id_fk FOREIGN KEY (evento_id, fazenda_id) REFERENCES central.evento (id, fazenda_id),
  CONSTRAINT evento_foto_enviada_por_fk FOREIGN KEY (enviada_por) REFERENCES central.usuario (id),
  CONSTRAINT evento_foto_bytes_ck CHECK (bytes > 0),
  CONSTRAINT evento_foto_caminho_ck CHECK (caminho = fazenda_id::text || '/' || evento_id::text || '/' || id::text || '.jpg')
);
CREATE INDEX evento_foto_fazenda_id_ix ON central.evento_foto (fazenda_id);
CREATE INDEX evento_foto_evento_id_fazenda_id_ix ON central.evento_foto (evento_id, fazenda_id);
CREATE INDEX evento_foto_enviada_por_ix ON central.evento_foto (enviada_por);

CREATE TABLE central.aparelho (
  id text NOT NULL,
  fazenda_id uuid NOT NULL,
  usuario_id uuid NOT NULL,
  ultimo_envio_em timestamptz NOT NULL,
  pendentes integer NOT NULL DEFAULT 0,
  versao_app text,
  CONSTRAINT aparelho_pk PRIMARY KEY (id, fazenda_id),
  CONSTRAINT aparelho_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT aparelho_usuario_id_fk FOREIGN KEY (usuario_id) REFERENCES central.usuario (id),
  CONSTRAINT aparelho_id_ck CHECK (btrim(id) <> ''),
  CONSTRAINT aparelho_pendentes_ck CHECK (pendentes >= 0)
);
CREATE INDEX aparelho_fazenda_id_ix ON central.aparelho (fazenda_id);
CREATE INDEX aparelho_usuario_id_ix ON central.aparelho (usuario_id);


ALTER TABLE central.evento_agregado ENABLE ROW LEVEL SECURITY;
CREATE POLICY evento_agregado_le_por_vinculo ON central.evento_agregado
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.evento_agregado AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER evento_agregado_recusa_delete BEFORE DELETE ON central.evento_agregado
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
REVOKE ALL ON central.evento_agregado FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.evento_agregado TO authenticated;
GRANT SELECT, INSERT ON central.evento_agregado TO service_role;

ALTER TABLE central.evento_revisao ENABLE ROW LEVEL SECURITY;
CREATE POLICY evento_revisao_le_por_vinculo ON central.evento_revisao
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.evento_revisao AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER evento_revisao_recusa_delete BEFORE DELETE ON central.evento_revisao
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
REVOKE ALL ON central.evento_revisao FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.evento_revisao TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.evento_revisao TO service_role;

ALTER TABLE central.evento_aprovacao ENABLE ROW LEVEL SECURITY;
CREATE POLICY evento_aprovacao_le_por_vinculo ON central.evento_aprovacao
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.evento_aprovacao AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER evento_aprovacao_recusa_delete BEFORE DELETE ON central.evento_aprovacao
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
REVOKE ALL ON central.evento_aprovacao FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.evento_aprovacao TO authenticated;
GRANT SELECT, INSERT ON central.evento_aprovacao TO service_role;

ALTER TABLE central.pluviometro ENABLE ROW LEVEL SECURITY;
CREATE POLICY pluviometro_le_por_vinculo ON central.pluviometro
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.pluviometro AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER pluviometro_recusa_delete BEFORE DELETE ON central.pluviometro
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
REVOKE ALL ON central.pluviometro FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.pluviometro TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.pluviometro TO service_role;

ALTER TABLE central.acao ENABLE ROW LEVEL SECURITY;
CREATE POLICY acao_le_por_vinculo ON central.acao
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.acao AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER acao_recusa_delete BEFORE DELETE ON central.acao
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
REVOKE ALL ON central.acao FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.acao TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.acao TO service_role;

ALTER TABLE central.evento_foto ENABLE ROW LEVEL SECURITY;
CREATE POLICY evento_foto_le_por_vinculo ON central.evento_foto
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.evento_foto AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER evento_foto_recusa_delete BEFORE DELETE ON central.evento_foto
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
REVOKE ALL ON central.evento_foto FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.evento_foto TO authenticated;
GRANT SELECT, INSERT ON central.evento_foto TO service_role;

ALTER TABLE central.aparelho ENABLE ROW LEVEL SECURITY;
CREATE POLICY aparelho_le_por_vinculo ON central.aparelho
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.aparelho AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER aparelho_recusa_delete BEFORE DELETE ON central.aparelho
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
REVOKE ALL ON central.aparelho FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.aparelho TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.aparelho TO service_role;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('campo-fotos', 'campo-fotos', false, 2097152, ARRAY['image/jpeg']);

CREATE POLICY campo_fotos_le_por_vinculo ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'campo-fotos'
    AND split_part(name, '/', 1) IN (
      SELECT vf.fazenda_id::text FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())
    )
    AND (SELECT central.sessao_cumpre_o_segundo_fator())
  );

