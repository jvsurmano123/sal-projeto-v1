ALTER TABLE central.padrao_versao
  DROP CONSTRAINT padrao_versao_tipo_ck,
  ADD CONSTRAINT padrao_versao_tipo_ck CHECK (
    tipo IN ('categorias', 'forrageiras', 'parametros_manejo', 'racas', 'causas_morte')
  );

CREATE TABLE central.raca (
  id uuid NOT NULL,
  padrao_versao_id uuid NOT NULL,
  padrao_tipo text NOT NULL DEFAULT 'racas',
  codigo text NOT NULL,
  nome text NOT NULL,
  ordem integer NOT NULL,
  CONSTRAINT raca_pk PRIMARY KEY (id),
  CONSTRAINT raca_padrao_versao_id_padrao_tipo_codigo_uq UNIQUE (padrao_versao_id, padrao_tipo, codigo),
  CONSTRAINT raca_padrao_versao_id_fk FOREIGN KEY (padrao_versao_id, padrao_tipo)
    REFERENCES central.padrao_versao (id, tipo),
  CONSTRAINT raca_padrao_tipo_ck CHECK (padrao_tipo = 'racas'),
  CONSTRAINT raca_codigo_ck CHECK (codigo ~ '^[a-z][a-z0-9_]*$'),
  CONSTRAINT raca_nome_ck CHECK (btrim(nome) <> '')
);

CREATE TABLE central.raca_fazenda (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  codigo text NOT NULL,
  nome text NOT NULL,
  ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT raca_fazenda_pk PRIMARY KEY (id),
  CONSTRAINT raca_fazenda_id_fazenda_id_uq UNIQUE (id, fazenda_id),
  CONSTRAINT raca_fazenda_fazenda_id_codigo_uq UNIQUE (fazenda_id, codigo),
  CONSTRAINT raca_fazenda_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT raca_fazenda_codigo_ck CHECK (codigo ~ '^[a-z][a-z0-9_]*$'),
  CONSTRAINT raca_fazenda_nome_ck CHECK (btrim(nome) <> '')
);

CREATE TABLE central.causa_morte (
  id uuid NOT NULL,
  padrao_versao_id uuid NOT NULL,
  padrao_tipo text NOT NULL DEFAULT 'causas_morte',
  codigo text NOT NULL,
  nome text NOT NULL,
  grupo text NOT NULL,
  exige_descricao boolean NOT NULL DEFAULT false,
  ordem integer NOT NULL,
  CONSTRAINT causa_morte_pk PRIMARY KEY (id),
  CONSTRAINT causa_morte_padrao_versao_id_padrao_tipo_codigo_uq UNIQUE (padrao_versao_id, padrao_tipo, codigo),
  CONSTRAINT causa_morte_padrao_versao_id_fk FOREIGN KEY (padrao_versao_id, padrao_tipo)
    REFERENCES central.padrao_versao (id, tipo),
  CONSTRAINT causa_morte_padrao_tipo_ck CHECK (padrao_tipo = 'causas_morte'),
  CONSTRAINT causa_morte_codigo_ck CHECK (codigo ~ '^[a-z][a-z0-9_]*$'),
  CONSTRAINT causa_morte_nome_ck CHECK (btrim(nome) <> ''),
  CONSTRAINT causa_morte_grupo_ck CHECK (
    grupo IN ('doenca', 'intoxicacao', 'nutricional', 'reproducao', 'acidente', 'outros')
  )
);

CREATE TRIGGER raca_recusa_mudanca_publicada BEFORE INSERT OR UPDATE ON central.raca
  FOR EACH ROW EXECUTE FUNCTION central.padrao_recusar_mudanca_em_versao_publicada();
CREATE TRIGGER causa_morte_recusa_mudanca_publicada BEFORE INSERT OR UPDATE ON central.causa_morte
  FOR EACH ROW EXECUTE FUNCTION central.padrao_recusar_mudanca_em_versao_publicada();
CREATE TRIGGER raca_recusa_delete BEFORE DELETE ON central.raca
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER raca_fazenda_recusa_delete BEFORE DELETE ON central.raca_fazenda
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER causa_morte_recusa_delete BEFORE DELETE ON central.causa_morte
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();

ALTER TABLE central.raca ENABLE ROW LEVEL SECURITY;
ALTER TABLE central.raca_fazenda ENABLE ROW LEVEL SECURITY;
ALTER TABLE central.causa_morte ENABLE ROW LEVEL SECURITY;

CREATE POLICY raca_le_por_vinculo_ou_equipe_maxima ON central.raca
  FOR SELECT TO authenticated USING ((SELECT central.pode_ler_padrao_maxima()));
CREATE POLICY raca_fazenda_le_por_vinculo ON central.raca_fazenda
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));
CREATE POLICY causa_morte_le_por_vinculo_ou_equipe_maxima ON central.causa_morte
  FOR SELECT TO authenticated USING ((SELECT central.pode_ler_padrao_maxima()));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.raca AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.raca_fazenda AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.causa_morte AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));

REVOKE ALL ON central.raca, central.raca_fazenda, central.causa_morte FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.raca, central.raca_fazenda, central.causa_morte TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.raca, central.causa_morte TO service_role;
GRANT SELECT, INSERT ON central.raca_fazenda TO service_role;
GRANT UPDATE (nome, ativo) ON central.raca_fazenda TO service_role;

ALTER TABLE central.lote_composicao
  ADD COLUMN raca_fazenda_id uuid,
  DROP CONSTRAINT lote_composicao_lote_id_categoria_id_sexo_era_raca_id_uq,
  ADD CONSTRAINT lote_composicao_linha_uq
    UNIQUE NULLS NOT DISTINCT (lote_id, categoria_id, sexo, era, raca_id, raca_fazenda_id),
  ADD CONSTRAINT lote_composicao_raca_id_fk FOREIGN KEY (raca_id) REFERENCES central.raca (id),
  ADD CONSTRAINT lote_composicao_raca_fazenda_id_fk FOREIGN KEY (raca_fazenda_id, fazenda_id)
    REFERENCES central.raca_fazenda (id, fazenda_id),
  ADD CONSTRAINT lote_composicao_uma_raca_ck CHECK (raca_id IS NULL OR raca_fazenda_id IS NULL);

CREATE INDEX lote_composicao_raca_id_ix ON central.lote_composicao (raca_id) WHERE raca_id IS NOT NULL;
CREATE INDEX lote_composicao_raca_fazenda_id_ix ON central.lote_composicao (raca_fazenda_id, fazenda_id)
  WHERE raca_fazenda_id IS NOT NULL;

INSERT INTO central.padrao_versao (id, tipo, numero, notas) VALUES
  ('5a000001-0000-4000-8000-000000000020', 'racas', 1,
   'Versão 1 provisória: raças de corte mais comuns no Brasil, até a lista oficial da Máxima (seção 25). Cada fazenda pode cadastrar as suas.'),
  ('5a000001-0000-4000-8000-000000000021', 'causas_morte', 1,
   'Versão 1 provisória: as 28 causas de morte da D-906 (referencias/categorias-e-causas-de-morte.md), até a lista oficial da Máxima (D-334, seção 25).');

INSERT INTO central.raca (id, padrao_versao_id, codigo, nome, ordem) VALUES
  ('5a000010-0000-4000-8000-000000000001', '5a000001-0000-4000-8000-000000000020', 'nelore', 'Nelore', 1),
  ('5a000010-0000-4000-8000-000000000002', '5a000001-0000-4000-8000-000000000020', 'cruzado', 'Cruzado (meio-sangue)', 2),
  ('5a000010-0000-4000-8000-000000000003', '5a000001-0000-4000-8000-000000000020', 'angus', 'Angus', 3),
  ('5a000010-0000-4000-8000-000000000004', '5a000001-0000-4000-8000-000000000020', 'brahman', 'Brahman', 4),
  ('5a000010-0000-4000-8000-000000000005', '5a000001-0000-4000-8000-000000000020', 'guzera', 'Guzerá', 5),
  ('5a000010-0000-4000-8000-000000000006', '5a000001-0000-4000-8000-000000000020', 'gir', 'Gir', 6),
  ('5a000010-0000-4000-8000-000000000007', '5a000001-0000-4000-8000-000000000020', 'tabapua', 'Tabapuã', 7),
  ('5a000010-0000-4000-8000-000000000008', '5a000001-0000-4000-8000-000000000020', 'senepol', 'Senepol', 8),
  ('5a000010-0000-4000-8000-000000000009', '5a000001-0000-4000-8000-000000000020', 'hereford', 'Hereford', 9),
  ('5a000010-0000-4000-8000-000000000010', '5a000001-0000-4000-8000-000000000020', 'braford', 'Braford', 10),
  ('5a000010-0000-4000-8000-000000000011', '5a000001-0000-4000-8000-000000000020', 'brangus', 'Brangus', 11),
  ('5a000010-0000-4000-8000-000000000012', '5a000001-0000-4000-8000-000000000020', 'sem_raca_definida', 'Sem raça definida', 12);

INSERT INTO central.causa_morte (id, padrao_versao_id, codigo, nome, grupo, exige_descricao, ordem) VALUES
  ('5a000011-0000-4000-8000-000000000001', '5a000001-0000-4000-8000-000000000021', 'tristeza_parasitaria', 'Tristeza parasitária (babesiose/anaplasmose)', 'doenca', false, 1),
  ('5a000011-0000-4000-8000-000000000002', '5a000001-0000-4000-8000-000000000021', 'clostridiose', 'Clostridiose (carbúnculo sintomático, gangrena gasosa, enterotoxemia)', 'doenca', false, 2),
  ('5a000011-0000-4000-8000-000000000003', '5a000001-0000-4000-8000-000000000021', 'botulismo', 'Botulismo', 'doenca', false, 3),
  ('5a000011-0000-4000-8000-000000000004', '5a000001-0000-4000-8000-000000000021', 'raiva', 'Raiva', 'doenca', false, 4),
  ('5a000011-0000-4000-8000-000000000005', '5a000001-0000-4000-8000-000000000021', 'pneumonia', 'Pneumonia / doença respiratória', 'doenca', false, 5),
  ('5a000011-0000-4000-8000-000000000006', '5a000001-0000-4000-8000-000000000021', 'diarreia', 'Diarreia (curso)', 'doenca', false, 6),
  ('5a000011-0000-4000-8000-000000000007', '5a000001-0000-4000-8000-000000000021', 'onfalite', 'Infecção de umbigo (onfaloflebite)', 'doenca', false, 7),
  ('5a000011-0000-4000-8000-000000000008', '5a000001-0000-4000-8000-000000000021', 'verminose', 'Verminose', 'doenca', false, 8),
  ('5a000011-0000-4000-8000-000000000009', '5a000001-0000-4000-8000-000000000021', 'miiase', 'Bicheira (miíase)', 'doenca', false, 9),
  ('5a000011-0000-4000-8000-000000000010', '5a000001-0000-4000-8000-000000000021', 'polioencefalomalacia', 'Polioencefalomalácia', 'doenca', false, 10),
  ('5a000011-0000-4000-8000-000000000011', '5a000001-0000-4000-8000-000000000021', 'outra_doenca', 'Outra doença (descrever)', 'doenca', true, 11),
  ('5a000011-0000-4000-8000-000000000012', '5a000001-0000-4000-8000-000000000021', 'planta_toxica', 'Intoxicação por planta tóxica', 'intoxicacao', false, 12),
  ('5a000011-0000-4000-8000-000000000013', '5a000001-0000-4000-8000-000000000021', 'intoxicacao_ureia', 'Intoxicação por ureia ou suplemento', 'intoxicacao', false, 13),
  ('5a000011-0000-4000-8000-000000000014', '5a000001-0000-4000-8000-000000000021', 'intoxicacao_outra', 'Outra intoxicação (descrever)', 'intoxicacao', true, 14),
  ('5a000011-0000-4000-8000-000000000015', '5a000001-0000-4000-8000-000000000021', 'timpanismo', 'Timpanismo (empanzinamento)', 'nutricional', false, 15),
  ('5a000011-0000-4000-8000-000000000016', '5a000001-0000-4000-8000-000000000021', 'acidose', 'Acidose', 'nutricional', false, 16),
  ('5a000011-0000-4000-8000-000000000017', '5a000001-0000-4000-8000-000000000021', 'desnutricao', 'Desnutrição / caquexia', 'nutricional', false, 17),
  ('5a000011-0000-4000-8000-000000000018', '5a000001-0000-4000-8000-000000000021', 'parto_distocico', 'Parto difícil (distocia)', 'reproducao', false, 18),
  ('5a000011-0000-4000-8000-000000000019', '5a000001-0000-4000-8000-000000000021', 'natimorto', 'Nasceu morto / aborto', 'reproducao', false, 19),
  ('5a000011-0000-4000-8000-000000000020', '5a000001-0000-4000-8000-000000000021', 'cobra', 'Picada de cobra', 'acidente', false, 20),
  ('5a000011-0000-4000-8000-000000000021', '5a000001-0000-4000-8000-000000000021', 'raio', 'Raio / descarga elétrica', 'acidente', false, 21),
  ('5a000011-0000-4000-8000-000000000022', '5a000001-0000-4000-8000-000000000021', 'atolamento', 'Atolamento', 'acidente', false, 22),
  ('5a000011-0000-4000-8000-000000000023', '5a000001-0000-4000-8000-000000000021', 'afogamento', 'Afogamento', 'acidente', false, 23),
  ('5a000011-0000-4000-8000-000000000024', '5a000001-0000-4000-8000-000000000021', 'fratura', 'Fratura ou trauma (queda, briga, manejo)', 'acidente', false, 24),
  ('5a000011-0000-4000-8000-000000000025', '5a000001-0000-4000-8000-000000000021', 'atropelamento', 'Atropelamento', 'acidente', false, 25),
  ('5a000011-0000-4000-8000-000000000026', '5a000001-0000-4000-8000-000000000021', 'predador', 'Ataque de predador (onça, cachorro)', 'acidente', false, 26),
  ('5a000011-0000-4000-8000-000000000027', '5a000001-0000-4000-8000-000000000021', 'desconhecida', 'Causa desconhecida', 'outros', false, 27),
  ('5a000011-0000-4000-8000-000000000028', '5a000001-0000-4000-8000-000000000021', 'outra', 'Outra (descrever)', 'outros', true, 28);

UPDATE central.padrao_versao
SET estado = 'publicada', vigente_desde = '2026-12-03', publicado_em = '2026-12-03 12:00:00+00'
WHERE id IN ('5a000001-0000-4000-8000-000000000020', '5a000001-0000-4000-8000-000000000021');

ALTER TABLE central.categoria_animal
  ADD COLUMN idade_minima_meses smallint,
  ADD COLUMN idade_maxima_meses smallint,
  ADD CONSTRAINT categoria_animal_idade_minima_meses_ck CHECK (idade_minima_meses >= 0),
  ADD CONSTRAINT categoria_animal_idade_maxima_meses_ck CHECK (
    idade_maxima_meses IS NULL OR (idade_minima_meses IS NOT NULL AND idade_maxima_meses > idade_minima_meses)
  );

ALTER TABLE central.categoria_animal DISABLE TRIGGER categoria_animal_recusa_mudanca_publicada;

UPDATE central.categoria_animal AS c
SET idade_minima_meses = i.minima, idade_maxima_meses = i.maxima
FROM (VALUES
  ('bezerro_mamando', 0, 8),
  ('bezerra_mamando', 0, 8),
  ('bezerro_desmamado', 8, 12),
  ('bezerra_desmamada', 8, 12),
  ('garrote', 12, 24),
  ('tourinho', 12, 24),
  ('novilha', 12, 24),
  ('boi_magro', 24, 36),
  ('novilha_erada', 24, 36),
  ('boi_terminacao', 30, NULL),
  ('touro', 24, NULL)
) AS i (codigo, minima, maxima)
WHERE c.padrao_versao_id = '5a000001-0000-4000-8000-000000000001' AND c.codigo = i.codigo;

ALTER TABLE central.categoria_animal ENABLE TRIGGER categoria_animal_recusa_mudanca_publicada;

CREATE INDEX evento_aguardando_aprovacao_ix ON central.evento (fazenda_id, registrado_em, id)
  WHERE situacao = 'aguardando_aprovacao';

CREATE VIEW central.fila_de_aprovacao
WITH (security_invoker = true, security_barrier = true)
AS
SELECT e.id, e.fazenda_id, e.tipo, e.dia_fato, e.registrado_em, e.autor_id, e.origem,
  e.payload, e.payload_versao, e.versoes_conhecidas
FROM central.evento e
WHERE e.situacao = 'aguardando_aprovacao';

REVOKE ALL ON central.fila_de_aprovacao FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.fila_de_aprovacao TO authenticated, service_role;
