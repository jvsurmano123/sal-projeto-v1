CREATE UNIQUE INDEX despesa_parte_despesa_id_cliente_id_uq
  ON central.despesa_parte (despesa_id, cliente_id) NULLS NOT DISTINCT;

CREATE VIEW central.despesa_custo_da_maxima WITH (security_invoker = true) AS
SELECT
  d.consultor_id,
  date_trunc('month', d.dia)::date AS competencia,
  sum(coalesce(p.valor, d.valor)) AS total,
  sum(CASE WHEN coalesce(p.repassar, d.repassar) THEN coalesce(p.valor, d.valor) ELSE 0 END) AS repassado,
  sum(CASE WHEN coalesce(p.repassar, d.repassar) THEN 0 ELSE coalesce(p.valor, d.valor) END) AS absorvido
FROM central.despesa_do_consultor d
LEFT JOIN central.despesa_parte p ON p.despesa_id = d.id
WHERE d.situacao = 'aprovada'
GROUP BY d.consultor_id, date_trunc('month', d.dia)::date;

REVOKE ALL ON central.despesa_custo_da_maxima FROM PUBLIC, anon;
GRANT SELECT ON central.despesa_custo_da_maxima TO authenticated, service_role;
