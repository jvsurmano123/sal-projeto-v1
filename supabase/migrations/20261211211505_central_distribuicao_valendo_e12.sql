CREATE VIEW central.distribuicao_valendo WITH (security_invoker = true) AS
SELECT e.id, e.fazenda_id, e.tipo, e.dia_fato, e.registrado_em, e.sincronizado_em, e.autor_id, e.origem, e.aparelho_id,
  e.versoes_conhecidas,
  coalesce(
    (SELECT c.payload FROM central.evento c
     WHERE c.corrige_evento_id = e.id AND c.fazenda_id = e.fazenda_id AND c.tipo = 'correcao' AND c.situacao = 'aceito'
     ORDER BY c.registrado_em DESC, c.id DESC
     LIMIT 1),
    (SELECT a.payload_ajustado FROM central.evento_aprovacao a
     WHERE a.evento_id = e.id AND a.fazenda_id = e.fazenda_id AND a.decisao = 'ajustado'),
    (SELECT r.payload_ajustado FROM central.evento_revisao r
     WHERE r.evento_id = e.id AND r.fazenda_id = e.fazenda_id AND r.resolucao = 'ajustado'),
    e.payload
  ) AS payload,
  e.payload_versao, e.situacao, e.corrige_evento_id, e.anula_evento_id, e.regra_versao
FROM central.evento e
WHERE e.tipo = 'distribuicao';

REVOKE ALL ON central.distribuicao_valendo FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.distribuicao_valendo TO authenticated, service_role;

CREATE OR REPLACE FUNCTION central.consumo_de_suplementos_no_periodo(p_fazenda_id uuid, p_desde date)
RETURNS TABLE (suplemento_id uuid, sacos numeric)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT (e.payload ->> 'suplementoId')::uuid, sum((e.payload ->> 'sacos')::numeric)
  FROM central.distribuicao_valendo e
  WHERE e.fazenda_id = p_fazenda_id
    AND e.situacao = 'aceito'
    AND e.dia_fato >= p_desde
    AND e.payload ->> 'suplementoId' IS NOT NULL
  GROUP BY 1
$$;
REVOKE ALL ON FUNCTION central.consumo_de_suplementos_no_periodo(uuid, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.consumo_de_suplementos_no_periodo(uuid, date) TO service_role;

CREATE OR REPLACE FUNCTION central.pbc_da_fazenda(p_fazenda_id uuid) RETURNS jsonb
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
BEGIN
  IF NOT central.ve_pbc_e_entregas(p_fazenda_id) THEN
    RETURN NULL;
  END IF;
  RETURN (
    SELECT jsonb_build_object(
      'fazenda', jsonb_build_object(
        'nome', f.nome,
        'cliente_id', f.cliente_id,
        'cliente', (
          SELECT jsonb_build_object('nome', c.nome)
          FROM central.cliente c
          WHERE c.id = f.cliente_id
        )
      ),
      'consultora', coalesce((
        SELECT u.nome
        FROM central.atribuicao_cliente a
        JOIN central.usuario u ON u.id = a.consultor_id
        WHERE a.cliente_id = f.cliente_id AND a.fim IS NULL
        ORDER BY a.inicio DESC
        LIMIT 1
      ), 'Equipe Máxima'),
      'categorias', coalesce((
        SELECT jsonb_agg(jsonb_build_object('codigo', c.codigo, 'nome', c.nome) ORDER BY c.ordem, c.id)
        FROM central.categoria_animal_vigente c
      ), '[]'::jsonb),
      'versaoDoPan', (
        SELECT d.versao_publicada_id
        FROM central.documento d
        WHERE d.fazenda_id = f.id
          AND d.tipo = 'pan'
          AND d.ano = extract(year FROM (now() AT TIME ZONE f.fuso))::int
        ORDER BY d.criado_em DESC
        LIMIT 1
      ),
      'distribuicoes', coalesce((
        SELECT jsonb_agg(
          jsonb_build_object('tipo', e.tipo, 'dia_fato', e.dia_fato, 'payload', e.payload)
          ORDER BY e.dia_fato DESC
        )
        FROM central.distribuicao_valendo e
        WHERE e.fazenda_id = f.id
          AND e.situacao IN ('aceito', 'em_revisao')
          AND e.dia_fato >= ((now() AT TIME ZONE f.fuso)::date - 30)
      ), '[]'::jsonb),
      'rebanhoEventos', coalesce((
        SELECT jsonb_agg(
          jsonb_build_object('tipo', e.tipo, 'dia_fato', e.dia_fato, 'payload', e.payload)
          ORDER BY e.dia_fato DESC
        )
        FROM central.evento e
        WHERE e.fazenda_id = f.id
          AND e.tipo IN (
            'nascimento',
            'morte',
            'pesagem',
            'desmama',
            'mudanca_categoria',
            'transferencia',
            'compra',
            'venda',
            'abate'
          )
          AND e.situacao IN ('aceito', 'em_revisao')
          AND e.dia_fato >= ((now() AT TIME ZONE f.fuso)::date - 365)
      ), '[]'::jsonb),
      'acoes', coalesce((
        SELECT jsonb_agg(jsonb_build_object('prazo', a.prazo, 'situacao', a.situacao))
        FROM central.acao_do_plano a
        WHERE a.fazenda_id = f.id
      ), '[]'::jsonb),
      'alertas', coalesce((
        SELECT jsonb_agg(jsonb_build_object('gravidade', a.gravidade, 'situacao', a.situacao))
        FROM central.alerta_da_fazenda a
        WHERE a.fazenda_id = f.id
      ), '[]'::jsonb),
      'entregas', coalesce((
        SELECT jsonb_agg(
          jsonb_build_object(
            'entregue_em', ent.entregue_em,
            'documento_versao', CASE
              WHEN dv.id IS NULL THEN NULL
              ELSE jsonb_build_object(
                'numero', dv.numero,
                'documento', CASE
                  WHEN doc.id IS NULL THEN NULL
                  ELSE jsonb_build_object('tipo', doc.tipo, 'ano', doc.ano)
                END
              )
            END
          )
          ORDER BY ent.entregue_em DESC
        )
        FROM (
          SELECT *
          FROM central.entrega
          WHERE fazenda_id = f.id
          ORDER BY entregue_em DESC
          LIMIT 4
        ) ent
        LEFT JOIN central.documento_versao dv ON dv.id = ent.documento_versao_id
        LEFT JOIN central.documento doc ON doc.id = dv.documento_id
      ), '[]'::jsonb),
      'aparelhos', coalesce((
        SELECT jsonb_agg(jsonb_build_object('pendentes', a.pendentes))
        FROM central.aparelho a
        WHERE a.fazenda_id = f.id
      ), '[]'::jsonb),
      'reais', central.ve_valores_em_reais(f.id)
    )
    FROM central.fazenda f
    WHERE f.id = p_fazenda_id
  );
END
$$;

REVOKE ALL ON FUNCTION central.pbc_da_fazenda(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.pbc_da_fazenda(uuid) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';
