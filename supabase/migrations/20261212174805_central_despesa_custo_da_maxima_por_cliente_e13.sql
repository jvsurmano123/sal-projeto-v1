CREATE VIEW central.despesa_custo_da_maxima_por_cliente WITH (security_invoker = true) AS
SELECT
  d.consultor_id,
  p.cliente_id,
  date_trunc('month', d.dia)::date AS competencia,
  sum(coalesce(p.valor, d.valor)) AS total,
  sum(CASE WHEN coalesce(p.repassar, d.repassar) THEN coalesce(p.valor, d.valor) ELSE 0 END) AS repassado,
  sum(CASE WHEN coalesce(p.repassar, d.repassar) THEN 0 ELSE coalesce(p.valor, d.valor) END) AS absorvido
FROM central.despesa_do_consultor d
LEFT JOIN central.despesa_parte p ON p.despesa_id = d.id
WHERE d.situacao = 'aprovada'
GROUP BY d.consultor_id, p.cliente_id, date_trunc('month', d.dia)::date;

REVOKE ALL ON central.despesa_custo_da_maxima_por_cliente FROM PUBLIC, anon;
GRANT SELECT ON central.despesa_custo_da_maxima_por_cliente TO authenticated, service_role;
