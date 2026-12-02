ALTER TABLE migracao.revisao_categoria_lote
  ALTER COLUMN categoria_codigo DROP NOT NULL,
  ALTER COLUMN sexo DROP NOT NULL,
  ALTER COLUMN era DROP NOT NULL,
  ALTER COLUMN revisor_id DROP NOT NULL,
  ALTER COLUMN revisado_em DROP NOT NULL,
  ADD COLUMN motivo text NOT NULL DEFAULT 'categoria',
  ADD COLUMN texto_origem text,
  ADD COLUMN pasto_id uuid,
  ADD COLUMN criado_em timestamptz NOT NULL DEFAULT now(),
  DROP CONSTRAINT revisao_categoria_lote_cabecas_ck,
  ADD CONSTRAINT revisao_categoria_lote_cabecas_ck CHECK (cabecas > 0 OR (revisor_id IS NULL AND cabecas = 0)),
  ADD CONSTRAINT revisao_categoria_lote_motivo_ck CHECK (motivo IN ('categoria', 'sem_local')),
  ADD CONSTRAINT revisao_categoria_lote_pasto_id_fk FOREIGN KEY (pasto_id, fazenda_id) REFERENCES central.pasto (id, fazenda_id),
  ADD CONSTRAINT revisao_categoria_lote_revisado_ck CHECK (
    (revisor_id IS NULL) = (revisado_em IS NULL)
    AND (revisor_id IS NULL OR (categoria_codigo IS NOT NULL AND sexo IS NOT NULL AND era IS NOT NULL))
    AND (revisor_id IS NULL OR motivo <> 'sem_local' OR pasto_id IS NOT NULL)
  );

CREATE INDEX revisao_categoria_lote_pasto_id_ix ON migracao.revisao_categoria_lote (pasto_id, fazenda_id) WHERE pasto_id IS NOT NULL;
