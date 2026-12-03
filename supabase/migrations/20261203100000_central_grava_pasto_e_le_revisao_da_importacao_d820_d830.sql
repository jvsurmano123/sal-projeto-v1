CREATE FUNCTION central.guardar_pasto(
  p_pasto_id uuid, p_fazenda_id uuid, p_retiro_id uuid, p_nome text, p_area_ha numeric, p_novo boolean, p_autor_id uuid
)
RETURNS timestamptz
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_existente central.pasto;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('central.pasto:' || p_fazenda_id::text, 0));
  IF EXISTS (
    SELECT 1 FROM central.pasto p
    WHERE p.fazenda_id = p_fazenda_id AND p.ativo AND p.id <> p_pasto_id AND lower(btrim(p.nome)) = lower(btrim(p_nome))
  ) THEN
    RAISE EXCEPTION 'central.pasto: já existe pasto ativo com o nome % (D-820)', p_nome
      USING ERRCODE = 'exclusion_violation';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM central.retiro r WHERE r.id = p_retiro_id AND r.fazenda_id = p_fazenda_id AND r.ativo
  ) THEN
    RAISE EXCEPTION 'central.pasto: o retiro % não é da fazenda (D-820)', p_retiro_id
      USING ERRCODE = 'foreign_key_violation';
  END IF;

  SELECT * INTO v_existente FROM central.pasto WHERE id = p_pasto_id;
  IF p_novo AND FOUND THEN
    IF v_existente.fazenda_id <> p_fazenda_id OR v_existente.retiro_id <> p_retiro_id OR v_existente.nome <> p_nome
      OR v_existente.area_oficial_ha IS DISTINCT FROM p_area_ha OR NOT v_existente.ativo THEN
      RAISE EXCEPTION 'central.pasto: a chave % já gravou outro conteúdo (ENG-090)', p_pasto_id
        USING ERRCODE = 'unique_violation';
    END IF;
    RETURN v_existente.criado_em;
  END IF;

  PERFORM set_config('central.autor_id', p_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  IF p_novo THEN
    INSERT INTO central.pasto (id, fazenda_id, retiro_id, nome, area_oficial_ha)
    VALUES (p_pasto_id, p_fazenda_id, p_retiro_id, p_nome, p_area_ha);
    RETURN now();
  END IF;
  UPDATE central.pasto SET retiro_id = p_retiro_id, nome = p_nome, area_oficial_ha = p_area_ha
  WHERE id = p_pasto_id AND fazenda_id = p_fazenda_id AND ativo
    AND (retiro_id, nome, area_oficial_ha) IS DISTINCT FROM (p_retiro_id, p_nome, p_area_ha);
  IF NOT FOUND AND NOT EXISTS (
    SELECT 1 FROM central.pasto p WHERE p.id = p_pasto_id AND p.fazenda_id = p_fazenda_id AND p.ativo
  ) THEN
    RAISE EXCEPTION 'central.pasto: o pasto % não é da fazenda (D-820)', p_pasto_id USING ERRCODE = 'no_data_found';
  END IF;
  RETURN now();
END
$$;

CREATE FUNCTION central.inativar_pastos(p_fazenda_id uuid, p_pasto_ids uuid[], p_autor_id uuid)
RETURNS timestamptz
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('central.pasto:' || p_fazenda_id::text, 0));
  IF (
    SELECT count(*) FROM central.pasto p WHERE p.fazenda_id = p_fazenda_id AND p.id = ANY (p_pasto_ids)
  ) <> (SELECT count(DISTINCT id) FROM unnest(p_pasto_ids) AS id) THEN
    RAISE EXCEPTION 'central.pasto: há pasto que não é da fazenda (D-820)' USING ERRCODE = 'no_data_found';
  END IF;
  IF EXISTS (
    SELECT 1 FROM central.lote l
    WHERE l.fazenda_id = p_fazenda_id AND l.situacao = 'ativo' AND l.local_tipo = 'pasto'
      AND l.local_id = ANY (p_pasto_ids)
  ) THEN
    RAISE EXCEPTION 'central.pasto: há lote ativo no pasto (D-820)' USING ERRCODE = 'check_violation';
  END IF;
  PERFORM set_config('central.autor_id', p_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  UPDATE central.pasto SET ativo = false WHERE fazenda_id = p_fazenda_id AND id = ANY (p_pasto_ids) AND ativo;
  RETURN now();
END
$$;

REVOKE ALL ON FUNCTION central.guardar_pasto(uuid, uuid, uuid, text, numeric, boolean, uuid)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION central.inativar_pastos(uuid, uuid[], uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.guardar_pasto(uuid, uuid, uuid, text, numeric, boolean, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION central.inativar_pastos(uuid, uuid[], uuid) TO service_role;

CREATE FUNCTION central.ler_suplemento_atual_dos_lotes(p_fazenda_id uuid)
RETURNS TABLE (lote_id uuid, suplemento_id uuid)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT s.lote_id, s.suplemento_id
  FROM migracao.suplemento_atual_lote s
  WHERE s.fazenda_id = p_fazenda_id AND s.lote_id IS NOT NULL
$$;

REVOKE ALL ON FUNCTION central.ler_suplemento_atual_dos_lotes(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.ler_suplemento_atual_dos_lotes(uuid) TO authenticated, service_role;

CREATE FUNCTION central.ler_revisao_da_importacao(p_fazenda_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'fuso', f.fuso,
    'total_de_lotes', (SELECT count(*) FROM central.lote l WHERE l.fazenda_id = f.id
      AND EXISTS (SELECT 1 FROM migracao.de_para d WHERE d.tabela_destino = 'lote' AND d.id_destino = l.id)),
    'total_de_pastos', (SELECT count(*) FROM central.pasto p WHERE p.fazenda_id = f.id
      AND EXISTS (SELECT 1 FROM migracao.de_para d WHERE d.tabela_destino = 'pasto' AND d.id_destino = p.id)),
    'lotes', (
      SELECT coalesce(jsonb_agg(lote.linha ORDER BY lote.linha ->> 'nome'), '[]'::jsonb)
      FROM (
        SELECT DISTINCT ON (l.id) jsonb_build_object(
          'lote_id', l.id, 'nome', l.nome, 'motivo', r.motivo, 'sexo', r.sexo,
          'cabecas', (SELECT coalesce(sum(c.cabecas), 0) FROM central.lote_composicao c WHERE c.lote_id = l.id),
          'peso_medio_kg', (SELECT sum(c.cabecas * c.peso_medio_kg) / nullif(sum(c.cabecas), 0)
            FROM central.lote_composicao c WHERE c.lote_id = l.id AND c.peso_medio_kg IS NOT NULL),
          'pasto', p.nome,
          'suplemento', (SELECT s.nome FROM migracao.suplemento_atual_lote a
            JOIN central.suplemento s ON s.id = a.suplemento_id
            WHERE a.lote_origem_id = r.lote_origem_id AND a.fazenda_id = f.id LIMIT 1),
          'categoria', r.categoria_codigo, 'revisor', u.nome, 'revisado_em', r.revisado_em
        ) AS linha
        FROM migracao.revisao_categoria_lote r
        JOIN migracao.de_para d ON d.id_origem = r.lote_origem_id AND d.tabela_destino = 'lote'
        JOIN central.lote l ON l.id = d.id_destino AND l.fazenda_id = f.id
        LEFT JOIN central.pasto p ON p.id = l.local_id AND p.fazenda_id = f.id AND l.local_tipo = 'pasto'
        LEFT JOIN central.usuario u ON u.id = r.revisor_id
        WHERE r.fazenda_id = f.id
        ORDER BY l.id, r.linha
      ) lote
    ),
    'pastos', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'pasto_id', p.id, 'nome', p.nome, 'retiro', t.nome, 'area_ha', p.area_oficial_ha, 'aee_fracao', r.aee_fracao,
        'forrageira', r.forrageira_codigo, 'revisor', u.nome, 'revisado_em', r.revisado_em
      ) ORDER BY p.nome), '[]'::jsonb)
      FROM migracao.revisao_forrageira_pasto r
      JOIN migracao.de_para d ON d.id_origem = r.pasto_origem_id AND d.tabela_destino = 'pasto'
      JOIN central.pasto p ON p.id = d.id_destino AND p.fazenda_id = f.id
      JOIN central.retiro t ON t.id = p.retiro_id AND t.fazenda_id = f.id
      LEFT JOIN central.usuario u ON u.id = r.revisor_id
      WHERE r.fazenda_id = f.id
    ),
    'conclusao', (
      SELECT jsonb_build_object('revisor', u.nome, 'concluida_em', c.concluida_em)
      FROM migracao.revisao_concluida c
      JOIN central.usuario u ON u.id = c.revisor_id
      WHERE c.fazenda_id = f.id
    )
  )
  FROM central.fazenda f
  WHERE f.id = p_fazenda_id
    AND (SELECT migracao.e_equipe_maxima_da_fazenda(p_fazenda_id))
    AND (SELECT central.sessao_cumpre_o_segundo_fator())
    AND EXISTS (SELECT 1 FROM migracao.de_para d WHERE d.tabela_destino = 'fazenda' AND d.id_destino = f.id)
$$;

REVOKE ALL ON FUNCTION central.ler_revisao_da_importacao(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.ler_revisao_da_importacao(uuid) TO authenticated;
