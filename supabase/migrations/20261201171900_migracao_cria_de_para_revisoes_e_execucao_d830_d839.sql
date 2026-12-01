CREATE SCHEMA migracao;

REVOKE ALL ON SCHEMA migracao FROM PUBLIC;
GRANT USAGE ON SCHEMA migracao TO authenticated, service_role;

CREATE FUNCTION migracao.normalizar_texto(p_texto text) RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = ''
AS $$
  SELECT btrim(regexp_replace(
    lower(translate(
      p_texto,
      'ÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑáàâãäéèêëíìîïóòôõöúùûüçñ_',
      'aaaaaeeeeiiiiooooouuuucnaaaaaeeeeiiiiooooouuuucn '
    )),
    '\s+', ' ', 'g'
  ))
$$;

REVOKE ALL ON FUNCTION migracao.normalizar_texto(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION migracao.normalizar_texto(text) TO service_role;

CREATE TABLE migracao.execucao (
  id uuid NOT NULL,
  ambiente text NOT NULL,
  executada_por text NOT NULL,
  versao_script text NOT NULL,
  situacao text NOT NULL DEFAULT 'rodando',
  iniciada_em timestamptz NOT NULL DEFAULT now(),
  terminada_em timestamptz,
  contagens jsonb NOT NULL DEFAULT '{}'::jsonb,
  erro text,
  CONSTRAINT execucao_pk PRIMARY KEY (id),
  CONSTRAINT execucao_ambiente_ck CHECK (ambiente IN ('local', 'homologacao', 'producao')),
  CONSTRAINT execucao_executada_por_ck CHECK (btrim(executada_por) <> ''),
  CONSTRAINT execucao_versao_script_ck CHECK (btrim(versao_script) <> ''),
  CONSTRAINT execucao_situacao_ck CHECK (situacao IN ('rodando', 'concluida', 'falhou')),
  CONSTRAINT execucao_terminada_em_ck CHECK (
    (situacao = 'rodando') = (terminada_em IS NULL)
    AND (terminada_em IS NULL OR terminada_em >= iniciada_em)
  ),
  CONSTRAINT execucao_contagens_ck CHECK (jsonb_typeof(contagens) = 'object'),
  CONSTRAINT execucao_erro_ck CHECK ((situacao = 'falhou') = (erro IS NOT NULL) AND btrim(erro) <> '')
);

CREATE UNIQUE INDEX execucao_uma_rodando_uq ON migracao.execucao ((true)) WHERE situacao = 'rodando';

CREATE TABLE migracao.de_para (
  id uuid NOT NULL,
  tabela_origem text NOT NULL,
  id_origem uuid NOT NULL,
  tabela_destino text NOT NULL,
  id_destino uuid NOT NULL,
  execucao_id uuid NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT de_para_pk PRIMARY KEY (id),
  CONSTRAINT de_para_execucao_id_fk FOREIGN KEY (execucao_id) REFERENCES migracao.execucao (id),
  CONSTRAINT de_para_tabela_origem_id_origem_tabela_destino_id_destino_uq
    UNIQUE (tabela_origem, id_origem, tabela_destino, id_destino),
  CONSTRAINT de_para_tabela_destino_id_destino_uq UNIQUE (tabela_destino, id_destino),
  CONSTRAINT de_para_tabela_origem_ck CHECK (tabela_origem ~ '^[a-z][a-z0-9_]*$'),
  CONSTRAINT de_para_tabela_destino_ck CHECK (tabela_destino ~ '^[a-z][a-z0-9_]*$')
);

CREATE INDEX de_para_execucao_id_ix ON migracao.de_para (execucao_id);

CREATE TABLE migracao.de_para_categoria (
  id uuid NOT NULL,
  texto_origem text NOT NULL,
  texto_normalizado text GENERATED ALWAYS AS (migracao.normalizar_texto(texto_origem)) STORED,
  categoria_codigo text NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT de_para_categoria_pk PRIMARY KEY (id),
  CONSTRAINT de_para_categoria_texto_normalizado_uq UNIQUE (texto_normalizado),
  CONSTRAINT de_para_categoria_texto_origem_ck CHECK (btrim(texto_origem) <> ''),
  CONSTRAINT de_para_categoria_categoria_codigo_ck CHECK (categoria_codigo ~ '^[a-z][a-z0-9_]*$')
);

CREATE TABLE migracao.de_para_forrageira (
  id uuid NOT NULL,
  campo_origem text NOT NULL,
  texto_origem text NOT NULL,
  texto_normalizado text GENERATED ALWAYS AS (migracao.normalizar_texto(texto_origem)) STORED,
  forrageira_codigo text,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT de_para_forrageira_pk PRIMARY KEY (id),
  CONSTRAINT de_para_forrageira_campo_origem_texto_normalizado_uq UNIQUE (campo_origem, texto_normalizado),
  CONSTRAINT de_para_forrageira_campo_origem_ck CHECK (campo_origem IN ('grass_type', 'grass_species')),
  CONSTRAINT de_para_forrageira_texto_origem_ck CHECK (btrim(texto_origem) <> ''),
  CONSTRAINT de_para_forrageira_forrageira_codigo_ck CHECK (forrageira_codigo ~ '^[a-z][a-z0-9_]*$')
);

CREATE TABLE migracao.revisao_categoria_lote (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  lote_origem_id uuid NOT NULL,
  linha smallint NOT NULL,
  categoria_codigo text NOT NULL,
  sexo text NOT NULL,
  era date NOT NULL,
  era_estimada boolean NOT NULL DEFAULT true,
  raca text,
  cabecas integer NOT NULL,
  revisor_id uuid NOT NULL,
  revisado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT revisao_categoria_lote_pk PRIMARY KEY (id),
  CONSTRAINT revisao_categoria_lote_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT revisao_categoria_lote_revisor_id_fk FOREIGN KEY (revisor_id) REFERENCES central.usuario (id),
  CONSTRAINT revisao_categoria_lote_lote_origem_id_linha_uq UNIQUE (lote_origem_id, linha),
  CONSTRAINT revisao_categoria_lote_linha_ck CHECK (linha >= 1),
  CONSTRAINT revisao_categoria_lote_categoria_codigo_ck CHECK (
    categoria_codigo ~ '^[a-z][a-z0-9_]*$' AND categoria_codigo <> 'a_revisar'
  ),
  CONSTRAINT revisao_categoria_lote_sexo_ck CHECK (sexo IN ('macho', 'femea')),
  CONSTRAINT revisao_categoria_lote_era_ck CHECK (extract(day FROM era) = 1),
  CONSTRAINT revisao_categoria_lote_raca_ck CHECK (btrim(raca) <> ''),
  CONSTRAINT revisao_categoria_lote_cabecas_ck CHECK (cabecas > 0)
);

CREATE INDEX revisao_categoria_lote_fazenda_id_ix ON migracao.revisao_categoria_lote (fazenda_id);
CREATE INDEX revisao_categoria_lote_revisor_id_ix ON migracao.revisao_categoria_lote (revisor_id);

CREATE TABLE migracao.revisao_forrageira_pasto (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  pasto_origem_id uuid NOT NULL,
  forrageira_codigo text NOT NULL,
  revisor_id uuid NOT NULL,
  revisado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT revisao_forrageira_pasto_pk PRIMARY KEY (id),
  CONSTRAINT revisao_forrageira_pasto_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT revisao_forrageira_pasto_revisor_id_fk FOREIGN KEY (revisor_id) REFERENCES central.usuario (id),
  CONSTRAINT revisao_forrageira_pasto_pasto_origem_id_uq UNIQUE (pasto_origem_id),
  CONSTRAINT revisao_forrageira_pasto_forrageira_codigo_ck CHECK (forrageira_codigo ~ '^[a-z][a-z0-9_]*$')
);

CREATE INDEX revisao_forrageira_pasto_fazenda_id_ix ON migracao.revisao_forrageira_pasto (fazenda_id);
CREATE INDEX revisao_forrageira_pasto_revisor_id_ix ON migracao.revisao_forrageira_pasto (revisor_id);

CREATE TRIGGER execucao_recusa_delete BEFORE DELETE ON migracao.execucao
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER revisao_categoria_lote_recusa_delete BEFORE DELETE ON migracao.revisao_categoria_lote
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER revisao_forrageira_pasto_recusa_delete BEFORE DELETE ON migracao.revisao_forrageira_pasto
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();

CREATE FUNCTION migracao.e_equipe_maxima_da_fazenda(p_fazenda_id uuid) RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM central.vinculo_fazenda vf
    JOIN central.usuario u ON u.id = vf.usuario_id AND u.tipo = 'maxima' AND u.ativo
    WHERE vf.usuario_id = (SELECT auth.uid())
      AND vf.fazenda_id = p_fazenda_id
      AND vf.papel_vinculo IN (
        'consultor_responsavel', 'consultor_secundario', 'gestor_regiao', 'diretoria', 'diretoria_tecnica'
      )
  )
$$;

REVOKE ALL ON FUNCTION migracao.e_equipe_maxima_da_fazenda(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION migracao.e_equipe_maxima_da_fazenda(uuid) TO authenticated;

ALTER TABLE migracao.execucao ENABLE ROW LEVEL SECURITY;
ALTER TABLE migracao.de_para ENABLE ROW LEVEL SECURITY;
ALTER TABLE migracao.de_para_categoria ENABLE ROW LEVEL SECURITY;
ALTER TABLE migracao.de_para_forrageira ENABLE ROW LEVEL SECURITY;
ALTER TABLE migracao.revisao_categoria_lote ENABLE ROW LEVEL SECURITY;
ALTER TABLE migracao.revisao_forrageira_pasto ENABLE ROW LEVEL SECURITY;

CREATE POLICY revisao_categoria_lote_le_equipe_maxima_da_carteira ON migracao.revisao_categoria_lote
  FOR SELECT TO authenticated
  USING (migracao.e_equipe_maxima_da_fazenda(fazenda_id));

CREATE POLICY revisao_forrageira_pasto_le_equipe_maxima_da_carteira ON migracao.revisao_forrageira_pasto
  FOR SELECT TO authenticated
  USING (migracao.e_equipe_maxima_da_fazenda(fazenda_id));

REVOKE ALL ON migracao.execucao, migracao.de_para, migracao.de_para_categoria, migracao.de_para_forrageira,
  migracao.revisao_categoria_lote, migracao.revisao_forrageira_pasto
  FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON migracao.revisao_categoria_lote, migracao.revisao_forrageira_pasto TO authenticated;
GRANT SELECT, INSERT, UPDATE ON migracao.execucao, migracao.de_para_categoria, migracao.de_para_forrageira,
  migracao.revisao_categoria_lote, migracao.revisao_forrageira_pasto TO service_role;
GRANT SELECT, INSERT ON migracao.de_para TO service_role;
