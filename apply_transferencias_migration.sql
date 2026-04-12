-- ============================================
-- MIGRAÇÃO: Tabela de Transferências
-- Execute este script no SQL Editor do Supabase
-- ============================================

-- 1. Criar tabela de transferências (se não existir)
CREATE TABLE IF NOT EXISTS transferencias (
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

-- 2. Habilitar RLS
ALTER TABLE transferencias ENABLE ROW LEVEL SECURITY;

-- 3. Remover políticas antigas (se existirem)
DROP POLICY IF EXISTS "Usuarios podem ler transferencias" ON transferencias;
DROP POLICY IF EXISTS "Usuarios podem criar transferencias" ON transferencias;
DROP POLICY IF EXISTS "Usuarios podem atualizar suas transferencias" ON transferencias;

-- 4. Criar políticas RLS
CREATE POLICY "Usuarios podem ler transferencias"
  ON transferencias FOR SELECT
  USING (true);

CREATE POLICY "Usuarios podem criar transferencias"
  ON transferencias FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Usuarios podem atualizar suas transferencias"
  ON transferencias FOR UPDATE
  USING (usuario_id = auth.uid());

-- 5. Criar índices para performance
CREATE INDEX IF NOT EXISTS idx_transferencias_usuario_id ON transferencias(usuario_id);
CREATE INDEX IF NOT EXISTS idx_transferencias_created_at ON transferencias(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transferencias_status ON transferencias(status);
CREATE INDEX IF NOT EXISTS idx_transferencias_pasture_origem ON transferencias(pasture_origem_id);

-- 6. Verificar se a função executar_transferencia existe
-- Se não existir, você precisará executar a migração 0005_rpc_executar_transferencia.sql

SELECT 'Migração aplicada com sucesso!' as resultado;
