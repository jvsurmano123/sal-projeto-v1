-- Migration: Add notes field to distributions table
-- Allows users to add optional observations when registering a distribution in field mode.
-- The field is nullable and syncs with the offline queue.

ALTER TABLE distributions
  ADD COLUMN IF NOT EXISTS notes text;

COMMENT ON COLUMN distributions.notes IS 'Observação opcional preenchida pelo usuário durante o abastecimento em campo.';
