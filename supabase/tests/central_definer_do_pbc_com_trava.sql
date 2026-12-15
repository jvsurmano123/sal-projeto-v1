BEGIN;

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;

CREATE TEMP TABLE excecao_justificada (nome text PRIMARY KEY, motivo text NOT NULL) ON COMMIT DROP;
INSERT INTO excecao_justificada (nome, motivo) VALUES
  ('pan_do_pacote',
   'D-1009 · D-958: o PAN operacional que o campo usa para distribuir chega pelo pacote a quem tem vínculo; '
   'devolve só categoria, mês, suplemento e g/cab/dia, sem R$ (central_pbc_e_entregas_sobras_b6.sql)'),
  ('custo_das_horas_por_cliente',
   'D-1030 · D-1038: só a diretoria com segundo fator, que vê o PBC pela matriz; o gestor da região não recebe linhas; '
   'devolve o custo agregado das horas por cliente, sem o conteúdo da entrega nem do documento');

CREATE FUNCTION pg_temp.definers_que_leem_o_pbc() RETURNS TABLE (nome text, tem_trava boolean) LANGUAGE sql AS $$
  SELECT
    p.proname::text,
    p.prosrc ~ '\mcentral\.(ve_pbc_e_entregas|ve_valores_em_reais|gera_link_da_entrega|exigir_entrega_que_compartilho|conferir_link_que_vejo)\M'
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE p.prosecdef
    AND p.prokind = 'f'
    AND p.prorettype <> 'trigger'::regtype
    AND n.nspname NOT IN ('pg_catalog', 'information_schema')
    AND has_function_privilege('authenticated', p.oid, 'EXECUTE')
    AND p.prosrc ~ '\mcentral\.(entrega|entrega_leitura|documento|documento_versao|aprovacao_do_documento|pan_[a-z_]+|link_da_entrega|abertura_da_entrega|nota_do_pbc)\M'
$$;

CREATE TEMP TABLE definer_que_le_o_pbc ON COMMIT DROP AS SELECT * FROM pg_temp.definers_que_leem_o_pbc();

SELECT pg_temp.confere(
  'D-1009 · toda função SECURITY DEFINER que o app chama e lê PBC, documento ou entrega passa por uma função de leitura',
  '',
  coalesce((
    SELECT string_agg(d.nome, ', ' ORDER BY d.nome)
    FROM definer_que_le_o_pbc d
    WHERE NOT d.tem_trava
      AND d.nome NOT IN (SELECT e.nome FROM excecao_justificada e)
  ), '')
);

SELECT pg_temp.confere(
  'D-1009 · toda exceção da lista ainda existe, ainda lê o PBC sem trava e tem o motivo escrito',
  (SELECT string_agg(e.nome, ', ' ORDER BY e.nome) FROM excecao_justificada e),
  (SELECT string_agg(d.nome, ', ' ORDER BY d.nome)
   FROM definer_que_le_o_pbc d
   JOIN excecao_justificada e ON e.nome = d.nome
   WHERE NOT d.tem_trava AND btrim(e.motivo) <> '')
);

SELECT pg_temp.confere(
  'D-1009 · a varredura enxerga as funções do link, da nota rápida e da leitura da entrega, que têm trava',
  'eventos_para_avaliar, gerar_link_da_entrega, marcar_entrega_lida, renovar_link_da_entrega, responder_nota_rapida, revogar_link_da_entrega',
  (SELECT string_agg(d.nome, ', ' ORDER BY d.nome)
   FROM definer_que_le_o_pbc d
   WHERE d.tem_trava
     AND d.nome IN ('eventos_para_avaliar', 'gerar_link_da_entrega', 'marcar_entrega_lida',
       'renovar_link_da_entrega', 'responder_nota_rapida', 'revogar_link_da_entrega'))
);

CREATE FUNCTION central.b6_definer_sem_trava_de_teste(p_fazenda_id uuid) RETURNS bigint
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$ SELECT count(*) FROM central.documento d WHERE d.fazenda_id = p_fazenda_id $$;
GRANT EXECUTE ON FUNCTION central.b6_definer_sem_trava_de_teste(uuid) TO authenticated;

SELECT pg_temp.confere(
  'D-1009 · uma DEFINER nova que lê documento sem trava é apontada pela varredura',
  'b6_definer_sem_trava_de_teste',
  (SELECT string_agg(d.nome, ', ') FROM pg_temp.definers_que_leem_o_pbc() d
   WHERE NOT d.tem_trava AND d.nome NOT IN (SELECT e.nome FROM excecao_justificada e))
);

\ir replica_local/fim.sql
