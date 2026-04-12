-- Transferencia de Lotes entre Pastos
-- Indices para performance

-- Indices para transferencias
CREATE INDEX idx_transferencias_usuario_id ON transferencias(usuario_id);
CREATE INDEX idx_transferencias_created_at ON transferencias(created_at DESC);
CREATE INDEX idx_transferencias_status ON transferencias(status);

-- Indices para pasture_bloqueios
CREATE INDEX idx_bloqueios_pasture_expira ON pasture_bloqueios(pasture_id, expira_em);
