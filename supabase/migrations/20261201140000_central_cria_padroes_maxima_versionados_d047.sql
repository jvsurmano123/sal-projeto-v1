CREATE TABLE central.padrao_versao (
  id uuid NOT NULL,
  tipo text NOT NULL,
  numero integer NOT NULL,
  estado text NOT NULL DEFAULT 'rascunho',
  vigente_desde date,
  publicado_por uuid,
  publicado_em timestamptz,
  notas text,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT padrao_versao_pk PRIMARY KEY (id),
  CONSTRAINT padrao_versao_id_tipo_uq UNIQUE (id, tipo),
  CONSTRAINT padrao_versao_tipo_numero_uq UNIQUE (tipo, numero),
  CONSTRAINT padrao_versao_publicado_por_fk FOREIGN KEY (publicado_por) REFERENCES central.usuario (id),
  CONSTRAINT padrao_versao_tipo_ck CHECK (tipo IN ('categorias', 'forrageiras', 'parametros_manejo')),
  CONSTRAINT padrao_versao_numero_ck CHECK (numero >= 1),
  CONSTRAINT padrao_versao_estado_ck CHECK (estado IN ('rascunho', 'publicada')),
  CONSTRAINT padrao_versao_publicada_ck CHECK (
    (estado = 'publicada') = (vigente_desde IS NOT NULL AND publicado_em IS NOT NULL)
  )
);

CREATE INDEX padrao_versao_publicado_por_ix ON central.padrao_versao (publicado_por) WHERE publicado_por IS NOT NULL;

CREATE TABLE central.categoria_animal (
  id uuid NOT NULL,
  padrao_versao_id uuid NOT NULL,
  padrao_tipo text NOT NULL DEFAULT 'categorias',
  codigo text NOT NULL,
  nome text NOT NULL,
  sexo text,
  ua_referencia numeric(4, 2),
  classe_tamanho_lote text,
  tecnica boolean NOT NULL DEFAULT false,
  ordem integer NOT NULL,
  CONSTRAINT categoria_animal_pk PRIMARY KEY (id),
  CONSTRAINT categoria_animal_padrao_versao_id_padrao_tipo_codigo_uq UNIQUE (padrao_versao_id, padrao_tipo, codigo),
  CONSTRAINT categoria_animal_padrao_versao_id_fk FOREIGN KEY (padrao_versao_id, padrao_tipo)
    REFERENCES central.padrao_versao (id, tipo),
  CONSTRAINT categoria_animal_padrao_tipo_ck CHECK (padrao_tipo = 'categorias'),
  CONSTRAINT categoria_animal_codigo_ck CHECK (codigo ~ '^[a-z][a-z0-9_]*$'),
  CONSTRAINT categoria_animal_nome_ck CHECK (btrim(nome) <> ''),
  CONSTRAINT categoria_animal_sexo_ck CHECK (sexo IN ('macho', 'femea')),
  CONSTRAINT categoria_animal_ua_referencia_ck CHECK (ua_referencia > 0),
  CONSTRAINT categoria_animal_classe_tamanho_lote_ck CHECK (
    classe_tamanho_lote IN ('bezerros', 'garrotes', 'engorda', 'bezerras', 'novilhas_vacas')
  ),
  CONSTRAINT categoria_animal_tecnica_ck CHECK (
    (tecnica AND sexo IS NULL AND ua_referencia IS NULL AND classe_tamanho_lote IS NULL)
    OR (NOT tecnica AND sexo IS NOT NULL AND ua_referencia IS NOT NULL AND classe_tamanho_lote IS NOT NULL)
  )
);

CREATE TABLE central.forrageira (
  id uuid NOT NULL,
  padrao_versao_id uuid NOT NULL,
  padrao_tipo text NOT NULL DEFAULT 'forrageiras',
  codigo text NOT NULL,
  sigla text NOT NULL,
  nome text NOT NULL,
  producao_potencial_kg_ms_ha numeric(10, 2) NOT NULL,
  diferimento_kg_ms_ha numeric(10, 2) NOT NULL,
  densidade_kg_ms_cm numeric(8, 2) NOT NULL,
  dias_safra integer NOT NULL,
  altura_entrada_cm numeric(6, 2),
  altura_saida_cm numeric(6, 2),
  provisorio boolean NOT NULL DEFAULT false,
  ordem integer NOT NULL,
  CONSTRAINT forrageira_pk PRIMARY KEY (id),
  CONSTRAINT forrageira_padrao_versao_id_padrao_tipo_codigo_uq UNIQUE (padrao_versao_id, padrao_tipo, codigo),
  CONSTRAINT forrageira_padrao_versao_id_fk FOREIGN KEY (padrao_versao_id, padrao_tipo)
    REFERENCES central.padrao_versao (id, tipo),
  CONSTRAINT forrageira_padrao_tipo_ck CHECK (padrao_tipo = 'forrageiras'),
  CONSTRAINT forrageira_codigo_ck CHECK (codigo ~ '^[a-z][a-z0-9_]*$'),
  CONSTRAINT forrageira_sigla_ck CHECK (btrim(sigla) <> ''),
  CONSTRAINT forrageira_nome_ck CHECK (btrim(nome) <> ''),
  CONSTRAINT forrageira_producao_potencial_kg_ms_ha_ck CHECK (producao_potencial_kg_ms_ha > 0),
  CONSTRAINT forrageira_diferimento_kg_ms_ha_ck CHECK (
    diferimento_kg_ms_ha >= 0 AND diferimento_kg_ms_ha <= producao_potencial_kg_ms_ha
  ),
  CONSTRAINT forrageira_densidade_kg_ms_cm_ck CHECK (densidade_kg_ms_cm > 0),
  CONSTRAINT forrageira_dias_safra_ck CHECK (dias_safra BETWEEN 1 AND 364),
  CONSTRAINT forrageira_alturas_ck CHECK (
    (altura_entrada_cm IS NULL AND altura_saida_cm IS NULL)
    OR (altura_saida_cm > 0 AND altura_entrada_cm > altura_saida_cm)
  )
);

CREATE TABLE central.parametro_manejo (
  id uuid NOT NULL,
  padrao_versao_id uuid NOT NULL,
  padrao_tipo text NOT NULL DEFAULT 'parametros_manejo',
  oferta_forragem_aguas numeric(6, 4) NOT NULL,
  oferta_forragem_seca numeric(6, 4) NOT NULL,
  consumo_pv numeric(6, 4) NOT NULL,
  relacao_limite_na_meta numeric(5, 2) NOT NULL,
  relacao_limite_atencao numeric(5, 2) NOT NULL,
  mes_inicio_aguas smallint NOT NULL,
  silagem_materia_seca numeric(6, 4) NOT NULL,
  silagem_produtividade_t_ha numeric(8, 2) NOT NULL,
  CONSTRAINT parametro_manejo_pk PRIMARY KEY (id),
  CONSTRAINT parametro_manejo_padrao_versao_id_padrao_tipo_uq UNIQUE (padrao_versao_id, padrao_tipo),
  CONSTRAINT parametro_manejo_padrao_versao_id_fk FOREIGN KEY (padrao_versao_id, padrao_tipo)
    REFERENCES central.padrao_versao (id, tipo),
  CONSTRAINT parametro_manejo_padrao_tipo_ck CHECK (padrao_tipo = 'parametros_manejo'),
  CONSTRAINT parametro_manejo_oferta_forragem_aguas_ck CHECK (oferta_forragem_aguas > 0 AND oferta_forragem_aguas <= 1),
  CONSTRAINT parametro_manejo_oferta_forragem_seca_ck CHECK (oferta_forragem_seca > 0 AND oferta_forragem_seca <= 1),
  CONSTRAINT parametro_manejo_consumo_pv_ck CHECK (consumo_pv > 0 AND consumo_pv <= 1),
  CONSTRAINT parametro_manejo_relacao_limites_ck CHECK (
    relacao_limite_na_meta > 0 AND relacao_limite_atencao > relacao_limite_na_meta
  ),
  CONSTRAINT parametro_manejo_mes_inicio_aguas_ck CHECK (mes_inicio_aguas BETWEEN 1 AND 12),
  CONSTRAINT parametro_manejo_silagem_materia_seca_ck CHECK (silagem_materia_seca > 0 AND silagem_materia_seca <= 1),
  CONSTRAINT parametro_manejo_silagem_produtividade_t_ha_ck CHECK (silagem_produtividade_t_ha > 0)
);

CREATE TABLE central.tamanho_maximo_lote (
  id uuid NOT NULL,
  padrao_versao_id uuid NOT NULL,
  padrao_tipo text NOT NULL DEFAULT 'parametros_manejo',
  classe text NOT NULL,
  nome text NOT NULL,
  sexo text NOT NULL,
  peso_minimo_kg numeric(8, 2) NOT NULL,
  peso_maximo_kg numeric(8, 2),
  maximo_cabecas integer NOT NULL,
  ordem integer NOT NULL,
  CONSTRAINT tamanho_maximo_lote_pk PRIMARY KEY (id),
  CONSTRAINT tamanho_maximo_lote_padrao_versao_id_padrao_tipo_classe_uq UNIQUE (padrao_versao_id, padrao_tipo, classe),
  CONSTRAINT tamanho_maximo_lote_padrao_versao_id_fk FOREIGN KEY (padrao_versao_id, padrao_tipo)
    REFERENCES central.padrao_versao (id, tipo),
  CONSTRAINT tamanho_maximo_lote_padrao_tipo_ck CHECK (padrao_tipo = 'parametros_manejo'),
  CONSTRAINT tamanho_maximo_lote_classe_ck CHECK (
    classe IN ('bezerros', 'garrotes', 'engorda', 'bezerras', 'novilhas_vacas')
  ),
  CONSTRAINT tamanho_maximo_lote_nome_ck CHECK (btrim(nome) <> ''),
  CONSTRAINT tamanho_maximo_lote_sexo_ck CHECK (sexo IN ('macho', 'femea')),
  CONSTRAINT tamanho_maximo_lote_pesos_ck CHECK (
    peso_minimo_kg >= 0 AND (peso_maximo_kg IS NULL OR peso_maximo_kg > peso_minimo_kg)
  ),
  CONSTRAINT tamanho_maximo_lote_maximo_cabecas_ck CHECK (maximo_cabecas > 0)
);

CREATE TABLE central.curva_ganho (
  id uuid NOT NULL,
  padrao_versao_id uuid NOT NULL,
  padrao_tipo text NOT NULL DEFAULT 'parametros_manejo',
  grupo text NOT NULL,
  nome text NOT NULL,
  ganho_arrobas_ano numeric(6, 2) NOT NULL,
  peso_saida_kg numeric(8, 2) NOT NULL,
  fracao_jan numeric(5, 4) NOT NULL,
  fracao_fev numeric(5, 4) NOT NULL,
  fracao_mar numeric(5, 4) NOT NULL,
  fracao_abr numeric(5, 4) NOT NULL,
  fracao_mai numeric(5, 4) NOT NULL,
  fracao_jun numeric(5, 4) NOT NULL,
  fracao_jul numeric(5, 4) NOT NULL,
  fracao_ago numeric(5, 4) NOT NULL,
  fracao_set numeric(5, 4) NOT NULL,
  fracao_out numeric(5, 4) NOT NULL,
  fracao_nov numeric(5, 4) NOT NULL,
  fracao_dez numeric(5, 4) NOT NULL,
  ordem integer NOT NULL,
  CONSTRAINT curva_ganho_pk PRIMARY KEY (id),
  CONSTRAINT curva_ganho_padrao_versao_id_padrao_tipo_grupo_uq UNIQUE (padrao_versao_id, padrao_tipo, grupo),
  CONSTRAINT curva_ganho_padrao_versao_id_fk FOREIGN KEY (padrao_versao_id, padrao_tipo)
    REFERENCES central.padrao_versao (id, tipo),
  CONSTRAINT curva_ganho_padrao_tipo_ck CHECK (padrao_tipo = 'parametros_manejo'),
  CONSTRAINT curva_ganho_grupo_ck CHECK (grupo ~ '^[A-Z]+$'),
  CONSTRAINT curva_ganho_nome_ck CHECK (btrim(nome) <> ''),
  CONSTRAINT curva_ganho_ganho_arrobas_ano_ck CHECK (ganho_arrobas_ano > 0),
  CONSTRAINT curva_ganho_peso_saida_kg_ck CHECK (peso_saida_kg > 0),
  CONSTRAINT curva_ganho_fracoes_ck CHECK (
    fracao_jan BETWEEN 0 AND 1 AND fracao_fev BETWEEN 0 AND 1 AND fracao_mar BETWEEN 0 AND 1
    AND fracao_abr BETWEEN 0 AND 1 AND fracao_mai BETWEEN 0 AND 1 AND fracao_jun BETWEEN 0 AND 1
    AND fracao_jul BETWEEN 0 AND 1 AND fracao_ago BETWEEN 0 AND 1 AND fracao_set BETWEEN 0 AND 1
    AND fracao_out BETWEEN 0 AND 1 AND fracao_nov BETWEEN 0 AND 1 AND fracao_dez BETWEEN 0 AND 1
  ),
  CONSTRAINT curva_ganho_soma_fracoes_ck CHECK (
    fracao_jan + fracao_fev + fracao_mar + fracao_abr + fracao_mai + fracao_jun
    + fracao_jul + fracao_ago + fracao_set + fracao_out + fracao_nov + fracao_dez = 1
  )
);

CREATE TABLE central.padrao_ajuste_fazenda (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  padrao_versao_id uuid NOT NULL,
  padrao_tipo text NOT NULL,
  pasto_id uuid,
  chave text NOT NULL,
  valor numeric(12, 4) NOT NULL,
  justificativa text NOT NULL,
  autor_id uuid NOT NULL,
  afeta_benchmark boolean NOT NULL DEFAULT false,
  ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT padrao_ajuste_fazenda_pk PRIMARY KEY (id),
  CONSTRAINT padrao_ajuste_fazenda_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT padrao_ajuste_fazenda_padrao_versao_id_fk FOREIGN KEY (padrao_versao_id, padrao_tipo)
    REFERENCES central.padrao_versao (id, tipo),
  CONSTRAINT padrao_ajuste_fazenda_pasto_id_fk FOREIGN KEY (pasto_id, fazenda_id) REFERENCES central.pasto (id, fazenda_id),
  CONSTRAINT padrao_ajuste_fazenda_autor_id_fk FOREIGN KEY (autor_id) REFERENCES central.usuario (id),
  CONSTRAINT padrao_ajuste_fazenda_chave_ck CHECK (chave ~ '^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)*$'),
  CONSTRAINT padrao_ajuste_fazenda_justificativa_ck CHECK (btrim(justificativa) <> '')
);

CREATE INDEX padrao_ajuste_fazenda_fazenda_id_ix ON central.padrao_ajuste_fazenda (fazenda_id);
CREATE INDEX padrao_ajuste_fazenda_padrao_versao_id_ix ON central.padrao_ajuste_fazenda (padrao_versao_id, padrao_tipo);
CREATE INDEX padrao_ajuste_fazenda_pasto_id_ix ON central.padrao_ajuste_fazenda (pasto_id, fazenda_id) WHERE pasto_id IS NOT NULL;
CREATE INDEX padrao_ajuste_fazenda_autor_id_ix ON central.padrao_ajuste_fazenda (autor_id);
CREATE UNIQUE INDEX padrao_ajuste_fazenda_ativo_uq ON central.padrao_ajuste_fazenda (fazenda_id, padrao_tipo, chave, pasto_id)
  NULLS NOT DISTINCT WHERE ativo;

CREATE FUNCTION central.pode_ler_padrao_maxima() RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (SELECT 1 FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid()))
    OR EXISTS (SELECT 1 FROM central.usuario u WHERE u.id = (SELECT auth.uid()) AND u.tipo = 'maxima' AND u.ativo)
$$;

REVOKE ALL ON FUNCTION central.pode_ler_padrao_maxima() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.pode_ler_padrao_maxima() TO authenticated;

CREATE FUNCTION central.padrao_versao_recusar_mudanca_publicada() RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF OLD.estado = 'publicada' THEN
    RAISE EXCEPTION 'central.padrao_versao: versão publicada não muda; crie uma versão nova (D-047)'
      USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END
$$;

REVOKE ALL ON FUNCTION central.padrao_versao_recusar_mudanca_publicada() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER padrao_versao_recusa_mudanca_publicada BEFORE UPDATE ON central.padrao_versao
  FOR EACH ROW EXECUTE FUNCTION central.padrao_versao_recusar_mudanca_publicada();

CREATE FUNCTION central.padrao_recusar_mudanca_em_versao_publicada() RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF (TG_OP <> 'INSERT' AND EXISTS (
        SELECT 1 FROM central.padrao_versao v WHERE v.id = OLD.padrao_versao_id AND v.estado = 'publicada'))
     OR (TG_OP <> 'DELETE' AND EXISTS (
        SELECT 1 FROM central.padrao_versao v WHERE v.id = NEW.padrao_versao_id AND v.estado = 'publicada')) THEN
    RAISE EXCEPTION 'central.%: versão publicada de padrão não muda; crie uma versão nova (D-047)', TG_TABLE_NAME
      USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END
$$;

REVOKE ALL ON FUNCTION central.padrao_recusar_mudanca_em_versao_publicada() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER categoria_animal_recusa_mudanca_publicada BEFORE INSERT OR UPDATE ON central.categoria_animal
  FOR EACH ROW EXECUTE FUNCTION central.padrao_recusar_mudanca_em_versao_publicada();
CREATE TRIGGER forrageira_recusa_mudanca_publicada BEFORE INSERT OR UPDATE ON central.forrageira
  FOR EACH ROW EXECUTE FUNCTION central.padrao_recusar_mudanca_em_versao_publicada();
CREATE TRIGGER parametro_manejo_recusa_mudanca_publicada BEFORE INSERT OR UPDATE ON central.parametro_manejo
  FOR EACH ROW EXECUTE FUNCTION central.padrao_recusar_mudanca_em_versao_publicada();
CREATE TRIGGER tamanho_maximo_lote_recusa_mudanca_publicada BEFORE INSERT OR UPDATE ON central.tamanho_maximo_lote
  FOR EACH ROW EXECUTE FUNCTION central.padrao_recusar_mudanca_em_versao_publicada();
CREATE TRIGGER curva_ganho_recusa_mudanca_publicada BEFORE INSERT OR UPDATE ON central.curva_ganho
  FOR EACH ROW EXECUTE FUNCTION central.padrao_recusar_mudanca_em_versao_publicada();

CREATE TRIGGER padrao_versao_recusa_delete BEFORE DELETE ON central.padrao_versao
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER categoria_animal_recusa_delete BEFORE DELETE ON central.categoria_animal
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER forrageira_recusa_delete BEFORE DELETE ON central.forrageira
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER parametro_manejo_recusa_delete BEFORE DELETE ON central.parametro_manejo
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER tamanho_maximo_lote_recusa_delete BEFORE DELETE ON central.tamanho_maximo_lote
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER curva_ganho_recusa_delete BEFORE DELETE ON central.curva_ganho
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER padrao_ajuste_fazenda_recusa_delete BEFORE DELETE ON central.padrao_ajuste_fazenda
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();

ALTER TABLE central.padrao_versao ENABLE ROW LEVEL SECURITY;
ALTER TABLE central.categoria_animal ENABLE ROW LEVEL SECURITY;
ALTER TABLE central.forrageira ENABLE ROW LEVEL SECURITY;
ALTER TABLE central.parametro_manejo ENABLE ROW LEVEL SECURITY;
ALTER TABLE central.tamanho_maximo_lote ENABLE ROW LEVEL SECURITY;
ALTER TABLE central.curva_ganho ENABLE ROW LEVEL SECURITY;
ALTER TABLE central.padrao_ajuste_fazenda ENABLE ROW LEVEL SECURITY;

CREATE POLICY padrao_versao_le_por_vinculo_ou_equipe_maxima ON central.padrao_versao
  FOR SELECT TO authenticated USING ((SELECT central.pode_ler_padrao_maxima()));
CREATE POLICY categoria_animal_le_por_vinculo_ou_equipe_maxima ON central.categoria_animal
  FOR SELECT TO authenticated USING ((SELECT central.pode_ler_padrao_maxima()));
CREATE POLICY forrageira_le_por_vinculo_ou_equipe_maxima ON central.forrageira
  FOR SELECT TO authenticated USING ((SELECT central.pode_ler_padrao_maxima()));
CREATE POLICY parametro_manejo_le_por_vinculo_ou_equipe_maxima ON central.parametro_manejo
  FOR SELECT TO authenticated USING ((SELECT central.pode_ler_padrao_maxima()));
CREATE POLICY tamanho_maximo_lote_le_por_vinculo_ou_equipe_maxima ON central.tamanho_maximo_lote
  FOR SELECT TO authenticated USING ((SELECT central.pode_ler_padrao_maxima()));
CREATE POLICY curva_ganho_le_por_vinculo_ou_equipe_maxima ON central.curva_ganho
  FOR SELECT TO authenticated USING ((SELECT central.pode_ler_padrao_maxima()));
CREATE POLICY padrao_ajuste_fazenda_le_por_vinculo ON central.padrao_ajuste_fazenda
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));

REVOKE ALL ON central.padrao_versao, central.categoria_animal, central.forrageira, central.parametro_manejo,
  central.tamanho_maximo_lote, central.curva_ganho, central.padrao_ajuste_fazenda
  FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.padrao_versao, central.categoria_animal, central.forrageira, central.parametro_manejo,
  central.tamanho_maximo_lote, central.curva_ganho, central.padrao_ajuste_fazenda
  TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.padrao_versao, central.categoria_animal, central.forrageira,
  central.parametro_manejo, central.tamanho_maximo_lote, central.curva_ganho
  TO service_role;
GRANT SELECT, INSERT ON central.padrao_ajuste_fazenda TO service_role;
GRANT UPDATE (ativo) ON central.padrao_ajuste_fazenda TO service_role;
