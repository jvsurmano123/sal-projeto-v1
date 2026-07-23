-- Permite leitura anonima da tabela mortes (seguranca via filtro farm_id no app)
-- Mesmo padrao da tabela transferencias (migration 0020)
CREATE POLICY "allow_anon_read_mortes" ON mortes FOR SELECT TO anon USING (true);
