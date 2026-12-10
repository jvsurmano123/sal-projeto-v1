CREATE OR REPLACE FUNCTION central.publicar_padrao_documental(
  p_tipo text, p_numero integer, p_conteudo jsonb, p_vigente_desde date, p_autor_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_versao central.padrao_versao;
  v_rascunho_antes central.padrao_rascunho;
  v_rascunho_depois central.padrao_rascunho;
BEGIN
  IF p_tipo NOT IN ('fatores', 'modelos_sanitarios', 'metas', 'alertas', 'saude', 'roteiro_visita', 'recomendacoes',
      'pops', 'trilha') THEN
    RAISE EXCEPTION 'central.padrao_documento: % não é padrão documental (D-047)', p_tipo
      USING ERRCODE = 'check_violation';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext('central.padrao_versao:' || p_tipo));
  SELECT * INTO v_versao FROM central.padrao_versao
  WHERE tipo = p_tipo AND numero = p_numero AND estado = 'publicada';
  IF FOUND THEN
    RETURN v_versao.id;
  END IF;
  IF p_numero <> coalesce((SELECT max(n.numero) FROM central.padrao_versao n WHERE n.tipo = p_tipo), 0) + 1 THEN
    RAISE EXCEPTION 'central.padrao_versao: a versão % de % não é a próxima (D-047)', p_numero, p_tipo
      USING ERRCODE = 'serialization_failure';
  END IF;

  INSERT INTO central.padrao_versao (id, tipo, numero) VALUES (gen_random_uuid(), p_tipo, p_numero)
  RETURNING * INTO v_versao;
  INSERT INTO central.padrao_documento (id, padrao_versao_id, padrao_tipo, conteudo)
  VALUES (gen_random_uuid(), v_versao.id, p_tipo, p_conteudo);
  UPDATE central.padrao_versao
  SET estado = 'publicada', vigente_desde = p_vigente_desde, publicado_por = p_autor_id, publicado_em = now()
  WHERE id = v_versao.id
  RETURNING * INTO v_versao;
  INSERT INTO central.auditoria (tabela, registro_id, operacao, antes, depois, autor_id, via)
  VALUES ('padrao_versao', v_versao.id, 'insert', NULL,
    to_jsonb(v_versao) || jsonb_build_object('conteudo', p_conteudo), p_autor_id,
    CASE WHEN p_autor_id IS NULL THEN 'sistema' ELSE 'api' END);

  SELECT * INTO v_rascunho_antes FROM central.padrao_rascunho WHERE tipo = p_tipo;
  IF FOUND AND v_rascunho_antes.conteudo IS NOT NULL THEN
    UPDATE central.padrao_rascunho
    SET conteudo = NULL, baseado_na = NULL, editado_por = p_autor_id, editado_em = now()
    WHERE id = v_rascunho_antes.id
    RETURNING * INTO v_rascunho_depois;
    INSERT INTO central.auditoria (tabela, registro_id, operacao, antes, depois, autor_id, via)
    VALUES ('padrao_rascunho', v_rascunho_depois.id, 'update', to_jsonb(v_rascunho_antes), to_jsonb(v_rascunho_depois),
      p_autor_id, CASE WHEN p_autor_id IS NULL THEN 'sistema' ELSE 'api' END);
  END IF;
  RETURN v_versao.id;
END
$$;

SELECT central.publicar_padrao_documental(
  'saude',
  2,
  '{"tipo": "saude", "pesos": [{"id": "resultados", "rotulo": "Resultados (metas do núcleo e opcionais)", "percentual": 40, "restricao": ""}, {"id": "alertas", "rotulo": "Alertas abertos (pesados por gravidade)", "percentual": 25, "restricao": ""}, {"id": "rotina", "rotulo": "Rotina (lançamentos em dia, ações concluídas)", "percentual": 25, "restricao": ""}, {"id": "satisfacao", "rotulo": "Satisfação (NPS + notas rápidas)", "percentual": 10, "restricao": "só gestor e diretoria veem"}], "faixas": {"verde": 70, "amarelo": 40}, "parametros": {"alertaCritico": 20, "alertaDeAtencao": 8, "diasDeLancamentoEmDia": 2, "diasSemLancamentoZeramARotina": 15, "acaoVencida": 20}, "tempos": [{"rotulo": "PAN (plano anual de nutrição)", "horas": "4 h"}, {"rotulo": "Relatório de visita", "horas": "1,5 h"}, {"rotulo": "Planejamento alimentar", "horas": "3 h"}, {"rotulo": "Fechamento mensal", "horas": "2 h"}], "capacidades": [{"rotulo": "Consultor em tempo integral", "horas": "140 h/mês"}, {"rotulo": "Meio período", "horas": "70 h/mês"}, {"rotulo": "Em experiência", "horas": "100 h/mês"}]}'::jsonb,
  DATE '2026-12-10',
  NULL
);
