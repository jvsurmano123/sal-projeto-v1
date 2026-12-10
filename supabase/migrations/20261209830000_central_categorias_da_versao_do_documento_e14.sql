CREATE FUNCTION central.categorias_da_versao_do_documento(p_documento_versao_id uuid)
RETURNS TABLE (id uuid, codigo text, nome text, tecnica boolean, ordem integer)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT k.id, k.codigo, k.nome, k.tecnica, k.ordem
  FROM central.documento_versao d
  JOIN central.padrao_versao v
    ON v.tipo = 'categorias'
   AND v.numero = (d.padrao_versoes ->> 'categorias')::integer
  JOIN central.categoria_animal k
    ON k.padrao_versao_id = v.id
   AND k.padrao_tipo = 'categorias'
  WHERE d.id = p_documento_versao_id
  ORDER BY k.ordem
$$;

REVOKE ALL ON FUNCTION central.categorias_da_versao_do_documento(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.categorias_da_versao_do_documento(uuid) TO authenticated, service_role;
