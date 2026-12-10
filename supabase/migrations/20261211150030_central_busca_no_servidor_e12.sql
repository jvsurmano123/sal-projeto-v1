CREATE OR REPLACE FUNCTION central.texto_da_busca_na_central(p_texto text) RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = ''
AS $$
  SELECT translate(lower(coalesce(p_texto, '')), 'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn')
$$;

REVOKE ALL ON FUNCTION central.texto_da_busca_na_central(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.texto_da_busca_na_central(text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION central.buscar_na_central(
  p_termo text,
  p_tipos text[],
  p_limite integer,
  p_deslocamento integer,
  p_fazenda_id uuid DEFAULT NULL
)
RETURNS TABLE (
  tipo text,
  id uuid,
  titulo text,
  subtitulo text,
  fazenda_id uuid,
  cliente_id uuid,
  total bigint
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
#variable_conflict use_column
DECLARE
  v_termo text := central.texto_da_busca_na_central(btrim(p_termo));
  v_escapado text;
  v_contem text;
  v_comeca text;
  v_eu uuid := (SELECT auth.uid());
BEGIN
  IF v_eu IS NULL OR NOT central.sessao_cumpre_o_segundo_fator() THEN
    RAISE EXCEPTION 'a busca exige sessão com o segundo fator' USING ERRCODE = '42501';
  END IF;
  IF char_length(v_termo) < 2 OR char_length(v_termo) > 80 THEN
    RAISE EXCEPTION 'o termo da busca precisa ter de 2 a 80 caracteres' USING ERRCODE = '22023';
  END IF;
  IF p_limite IS NULL OR p_limite < 1 OR p_limite > 50 THEN
    RAISE EXCEPTION 'o limite da busca vai de 1 a 50' USING ERRCODE = '22023';
  END IF;
  IF p_deslocamento IS NULL OR p_deslocamento < 0 THEN
    RAISE EXCEPTION 'o deslocamento da busca não pode ser negativo' USING ERRCODE = '22023';
  END IF;
  IF p_tipos IS NULL OR cardinality(p_tipos) = 0
    OR NOT (p_tipos <@ ARRAY['cliente', 'fazenda', 'lote', 'pasto', 'entrega', 'documento']) THEN
    RAISE EXCEPTION 'tipo de resultado desconhecido na busca' USING ERRCODE = '22023';
  END IF;

  v_escapado := replace(replace(replace(v_termo, '\', '\\'), '%', '\%'), '_', '\_');
  v_contem := '%' || v_escapado || '%';
  v_comeca := v_escapado || '%';

  RETURN QUERY
  WITH nome_do_documento (tipo, nome) AS (
    VALUES
      ('projecao_rebanho', 'Projeção do rebanho'),
      ('pan', 'PAN'),
      ('plano_tatico', 'Plano tático'),
      ('dieta_planejada', 'Dieta planejada'),
      ('calendario_sanitario', 'Calendário sanitário'),
      ('tratos', 'Plano de tratos'),
      ('planejamento_alimentar', 'Planejamento alimentar'),
      ('metas', 'Metas'),
      ('fechamento_consumo', 'Fechamento de consumo'),
      ('carga_suporte', 'Capacidade de suporte'),
      ('relatorio_visita', 'Relatório de visita'),
      ('retrospectiva', 'Retrospectiva'),
      ('dossie_credito', 'Dossiê de crédito')
  ),
  fazenda_visivel AS (
    SELECT fz.id, fz.cliente_id, fz.nome, fz.municipio, fz.uf, fz.fuso
    FROM central.fazenda fz
    WHERE fz.ativa AND (p_fazenda_id IS NULL OR fz.id = p_fazenda_id)
  ),
  documento_com_nome AS (
    SELECT d.id, d.fazenda_id, d.estado,
      coalesce(n.nome, 'Documento') || coalesce(' ' || d.ano::text, '') AS nome
    FROM central.documento d
    LEFT JOIN nome_do_documento n ON n.tipo = d.tipo
  ),
  candidatos AS (
    SELECT 'cliente'::text AS tipo, c.id, c.nome AS titulo,
      'Cliente · ' || (SELECT count(*) FROM fazenda_visivel f WHERE f.cliente_id = c.id)::text || ' fazenda(s)'
        AS subtitulo,
      (SELECT f.id FROM fazenda_visivel f WHERE f.cliente_id = c.id ORDER BY f.nome, f.id LIMIT 1) AS fazenda_id,
      c.id AS cliente_id,
      central.texto_da_busca_na_central(c.nome) AS chave,
      central.texto_da_busca_na_central(c.nome) AS alvo
    FROM central.cliente c
    WHERE 'cliente' = ANY (p_tipos)
      AND c.ativo
      AND EXISTS (SELECT 1 FROM fazenda_visivel f WHERE f.cliente_id = c.id)
    UNION ALL
    SELECT 'fazenda', f.id, f.nome,
      coalesce(c.nome, 'Cliente') || coalesce(' · ' || f.municipio || coalesce(', ' || f.uf, ''), ''),
      f.id, f.cliente_id,
      central.texto_da_busca_na_central(f.nome),
      central.texto_da_busca_na_central(f.nome)
    FROM fazenda_visivel f
    LEFT JOIN central.cliente c ON c.id = f.cliente_id
    WHERE 'fazenda' = ANY (p_tipos)
    UNION ALL
    SELECT 'lote', l.id, 'Lote ' || l.nome, f.nome || ' · ' || l.codigo, f.id, f.cliente_id,
      central.texto_da_busca_na_central(l.nome),
      central.texto_da_busca_na_central(l.nome || ' ' || l.codigo)
    FROM central.lote l
    JOIN fazenda_visivel f ON f.id = l.fazenda_id
    WHERE 'lote' = ANY (p_tipos) AND l.situacao = 'ativo'
    UNION ALL
    SELECT 'pasto', p.id, p.nome, f.nome || ' · ' || coalesce(r.nome, 'sem retiro'), f.id, f.cliente_id,
      central.texto_da_busca_na_central(p.nome),
      central.texto_da_busca_na_central(p.nome)
    FROM central.pasto p
    JOIN fazenda_visivel f ON f.id = p.fazenda_id
    LEFT JOIN central.retiro r ON r.id = p.retiro_id
    WHERE 'pasto' = ANY (p_tipos) AND p.ativo
    UNION ALL
    SELECT 'documento', d.id, d.nome,
      f.nome || ' · ' || CASE WHEN d.estado = 'publicado' THEN 'Publicado' ELSE 'Rascunho' END,
      f.id, f.cliente_id,
      central.texto_da_busca_na_central(d.nome),
      central.texto_da_busca_na_central(d.nome)
    FROM documento_com_nome d
    JOIN fazenda_visivel f ON f.id = d.fazenda_id
    WHERE 'documento' = ANY (p_tipos)
      AND (
        d.estado = 'publicado'
        OR EXISTS (
          SELECT 1 FROM central.vinculo_fazenda vf
          WHERE vf.usuario_id = v_eu
            AND vf.fazenda_id = d.fazenda_id
            AND vf.papel_vinculo NOT IN ('usuario_fazenda', 'dono_cliente')
        )
      )
    UNION ALL
    SELECT 'entrega', e.id, d.nome,
      f.nome || ' · v' || v.numero::text || ' · entregue ' || to_char(e.entregue_em AT TIME ZONE f.fuso, 'DD/MM/YYYY'),
      f.id, f.cliente_id,
      central.texto_da_busca_na_central(d.nome),
      central.texto_da_busca_na_central(d.nome)
    FROM central.entrega e
    JOIN central.documento_versao v ON v.id = e.documento_versao_id
    JOIN documento_com_nome d ON d.id = v.documento_id
    JOIN fazenda_visivel f ON f.id = e.fazenda_id
    WHERE 'entrega' = ANY (p_tipos)
  ),
  achados AS (
    SELECT k.*, CASE WHEN k.chave LIKE v_comeca ESCAPE '\' THEN 0 ELSE 1 END AS relevancia
    FROM candidatos k
    WHERE k.alvo LIKE v_contem ESCAPE '\'
  )
  SELECT a.tipo, a.id, a.titulo, a.subtitulo, a.fazenda_id, a.cliente_id, count(*) OVER () AS total
  FROM achados a
  ORDER BY a.relevancia, a.chave, a.tipo, a.id
  LIMIT p_limite
  OFFSET p_deslocamento;
END
$$;

REVOKE ALL ON FUNCTION central.buscar_na_central(text, text[], integer, integer, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.buscar_na_central(text, text[], integer, integer, uuid) TO authenticated, service_role;
