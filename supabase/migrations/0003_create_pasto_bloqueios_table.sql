-- Transferencia de Lotes entre Pastos
-- Tabela de bloqueios temporarios de pasture

CREATE TABLE pasture_bloqueios (
  pasture_id UUID PRIMARY KEY REFERENCES pastures(id) ON DELETE CASCADE,
  usuario_id UUID NOT NULL,
  usuario_nome VARCHAR(100) NOT NULL,
  bloqueado_em TIMESTAMPTZ DEFAULT NOW(),
  expira_em TIMESTAMPTZ NOT NULL
);

ALTER TABLE pasture_bloqueios ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Usuarios podem ler bloqueios"
  ON pasture_bloqueios FOR SELECT
  USING (true);

CREATE POLICY "Usuarios podem criar bloqueios"
  ON pasture_bloqueios FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Usuarios podem deletar seus bloqueios"
  ON pasture_bloqueios FOR DELETE
  USING (usuario_id = auth.uid());

-- Trigger para limpeza automatica de bloqueios expirados
CREATE OR REPLACE FUNCTION limpar_bloqueios_expirados()
RETURNS TRIGGER AS $$
BEGIN
  DELETE FROM pasture_bloqueios WHERE expira_em < NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_limpar_bloqueios
  BEFORE INSERT OR UPDATE ON pasture_bloqueios
  FOR EACH STATEMENT
  EXECUTE FUNCTION limpar_bloqueios_expirados();
