-- Fixtures COMITADAS num banco clonado (sal_dados), para os testes que precisam
-- de dados visíveis em mais de uma sessão: arquivamento_de_lotes.sql (feito para
-- rodar sobre dados reais) e os cenários de concorrência do montar.sh.
BEGIN;
\ir fixtures.sql

-- Lote com distribuição num retiro com capataz (o teste de arquivamento procura
-- um capataz com histórico) e um lote sem pasto com distribuição.
INSERT INTO lots (id, farm_id, name, pasture_id, animal_count) VALUES
  ('40400000-0000-0000-0000-000000000001', :'farm_a', 'Q4', :'q4', 3),
  ('40400000-0000-0000-0000-000000000002', :'farm_a', 'Sem pasto', NULL, 3),
  -- concorrência: origem da transferência (Q2) e lote para o deadlock (Q1)
  ('40400000-0000-0000-0000-000000000003', :'farm_a', 'Concorrência Q2', :'q2', 20),
  ('40400000-0000-0000-0000-000000000004', :'farm_a', 'Deadlock Q1', :'q1', 10);
INSERT INTO distributions (lot_id, amount_delivered_kg) VALUES
  ('40400000-0000-0000-0000-000000000001', 1),
  ('40400000-0000-0000-0000-000000000002', 1);
COMMIT;
