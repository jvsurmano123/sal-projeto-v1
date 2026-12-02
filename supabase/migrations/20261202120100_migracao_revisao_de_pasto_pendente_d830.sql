ALTER TABLE migracao.revisao_forrageira_pasto
  ALTER COLUMN forrageira_codigo DROP NOT NULL,
  ALTER COLUMN revisor_id DROP NOT NULL,
  ALTER COLUMN revisado_em DROP NOT NULL,
  ADD COLUMN aee_fracao numeric(5, 4),
  ADD COLUMN criado_em timestamptz NOT NULL DEFAULT now(),
  ADD CONSTRAINT revisao_forrageira_pasto_aee_fracao_ck CHECK (aee_fracao > 0 AND aee_fracao <= 1),
  ADD CONSTRAINT revisao_forrageira_pasto_revisado_ck CHECK (
    (revisor_id IS NULL) = (revisado_em IS NULL)
    AND (revisor_id IS NULL OR forrageira_codigo IS NOT NULL)
  );
