-- Transferencia de Lotes entre Pastos
-- Tabela de transferencias

CREATE TABLE transferencias (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pasture_origem_id UUID NOT NULL REFERENCES pastures(id),
  tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('total', 'parcial')),
  quantidade_total INTEGER NOT NULL CHECK (quantidade_total > 0),
  destinos JSONB NOT NULL,
  usuario_id UUID NOT NULL,
  usuario_nome VARCHAR(100) NOT NULL,
  status VARCHAR(20) NOT NULL CHECK (status IN ('pendente', 'concluida', 'falha')),
  erro_mensagem TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  synced_at TIMESTAMPTZ
);

ALTER TABLE transferencias ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Usuarios podem ler transferencias"
  ON transferencias FOR SELECT
  USING (true);

CREATE POLICY "Usuarios podem criar transferencias"
  ON transferencias FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Usuarios podem atualizar suas transferencias"
  ON transferencias FOR UPDATE
  USING (usuario_id = auth.uid());
