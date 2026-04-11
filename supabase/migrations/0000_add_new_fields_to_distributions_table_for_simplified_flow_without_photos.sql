-- Add new fields to distributions table
ALTER TABLE distributions 
ADD COLUMN IF NOT EXISTS cocho_quality TEXT CHECK (cocho_quality IN ('good', 'bad')),
ADD COLUMN IF NOT EXISTS has_reservoir BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS reservoir_bags_before INTEGER,
ADD COLUMN IF NOT EXISTS reservoir_bags_added INTEGER,
ADD COLUMN IF NOT EXISTS cocho_bags_added INTEGER;

-- Create indexes for common queries
CREATE INDEX IF NOT EXISTS idx_distributions_cocho_quality ON distributions(cocho_quality);
CREATE INDEX IF NOT EXISTS idx_distributions_has_reservoir ON distributions(has_reservoir);

-- Add comments for documentation
COMMENT ON COLUMN distributions.cocho_quality IS 'Qualidade do cocho no momento do abastecimento: good (boa) ou bad (ruim)';
COMMENT ON COLUMN distributions.has_reservoir IS 'Indica se o pasto possui reservatório de sal';
COMMENT ON COLUMN distributions.reservoir_bags_before IS 'Quantidade de sacos no reservatório ANTES do abastecimento';
COMMENT ON COLUMN distributions.reservoir_bags_added IS 'Quantidade de sacos ADICIONADOS ao reservatório';
COMMENT ON COLUMN distributions.cocho_bags_added IS 'Quantidade de sacos colocados diretamente no cocho';