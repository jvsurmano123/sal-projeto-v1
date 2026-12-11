CREATE OR REPLACE FUNCTION central.gravar_despesa(
  p_chave uuid, p_autor_id uuid, p_versao_esperada integer, p_conteudo jsonb, p_linha jsonb, p_partes jsonb
)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_linha central.despesa_do_consultor;
  v_mes date;
  v_dia_anterior date;
  v_dono uuid;
  v_situacao_anterior text;
  v_padrao numeric(12, 4);
  v_soma numeric(12, 2);
  v_relancar boolean := false;
BEGIN
  IF NOT central.abrir_comando_da_gestao(
    p_chave, p_autor_id, 'despesa_do_consultor', p_conteudo, coalesce((p_linha ->> 'id')::uuid, p_autor_id)
  ) THEN
    RETURN;
  END IF;
  v_linha := jsonb_populate_record(NULL::central.despesa_do_consultor,
    p_linha || jsonb_build_object(
      'criado_em', now(),
      'repassar', coalesce((p_linha ->> 'repassar')::boolean, true),
      'sem_comprovante', coalesce((p_linha ->> 'sem_comprovante')::boolean, false)));
  IF v_linha.consultor_id IS DISTINCT FROM p_autor_id THEN
    RAISE EXCEPTION 'central.despesa_do_consultor: só a própria pessoa grava a despesa' USING ERRCODE = 'check_violation';
  END IF;
  IF v_linha.dia IS NULL THEN
    RAISE EXCEPTION 'central.despesa_do_consultor: a despesa precisa do dia' USING ERRCODE = 'not_null_violation';
  END IF;
  IF v_linha.situacao NOT IN ('lancada', 'anulada', 'enviada') THEN
    RAISE EXCEPTION 'central.despesa_do_consultor: a situação % não é do consultor', v_linha.situacao
      USING ERRCODE = 'check_violation';
  END IF;
  IF v_linha.visita_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM central.visita v WHERE v.id = v_linha.visita_id AND v.consultor_id = p_autor_id
  ) THEN
    RAISE EXCEPTION 'central.despesa_do_consultor: a visita é de outro consultor' USING ERRCODE = 'foreign_key_violation';
  END IF;
  v_mes := date_trunc('month', v_linha.dia)::date;
  IF p_versao_esperada > 0 THEN
    SELECT dia, consultor_id, situacao INTO v_dia_anterior, v_dono, v_situacao_anterior
    FROM central.despesa_do_consultor WHERE id = v_linha.id;
    IF FOUND THEN
      IF v_dono <> p_autor_id THEN
        RAISE EXCEPTION 'central.despesa_do_consultor: só a própria pessoa grava a despesa' USING ERRCODE = 'check_violation';
      END IF;
      v_relancar := v_situacao_anterior = 'recusada' AND v_linha.situacao = 'enviada';
      IF v_situacao_anterior <> 'lancada' AND NOT v_relancar THEN
        RAISE EXCEPTION 'central.despesa_do_consultor: a despesa % já saiu da mão do consultor', v_linha.id
          USING ERRCODE = 'check_violation';
      END IF;
      IF v_relancar AND date_trunc('month', v_linha.dia) <> date_trunc('month', v_dia_anterior) THEN
        RAISE EXCEPTION 'central.despesa_do_consultor: a despesa % relançada continua no mês em que foi enviada', v_linha.id
          USING ERRCODE = 'check_violation';
      END IF;
      IF NOT v_relancar AND EXISTS (
        SELECT 1 FROM central.despesa_envio_do_mes e
        WHERE e.consultor_id = p_autor_id AND e.mes = date_trunc('month', v_dia_anterior)::date
      ) THEN
        RAISE EXCEPTION 'central.despesa_do_consultor: o mês da despesa % já foi enviado e está travado', v_linha.id
          USING ERRCODE = 'check_violation';
      END IF;
    END IF;
  END IF;
  IF v_linha.situacao = 'enviada' AND NOT v_relancar THEN
    RAISE EXCEPTION 'central.despesa_do_consultor: só a despesa recusada volta direto para o gestor'
      USING ERRCODE = 'check_violation';
  END IF;
  IF NOT v_relancar AND EXISTS (
    SELECT 1 FROM central.despesa_envio_do_mes e WHERE e.consultor_id = p_autor_id AND e.mes = v_mes
  ) THEN
    RAISE EXCEPTION 'central.despesa_do_consultor: o mês de % já foi enviado e está travado', v_mes
      USING ERRCODE = 'check_violation';
  END IF;
  IF v_linha.categoria = 'km' THEN
    SELECT valor INTO v_padrao FROM central.km_padrao_vigente LIMIT 1;
    IF v_padrao IS NULL THEN
      RAISE EXCEPTION 'central.despesa_do_consultor: sem km padrão vigente (D-978)' USING ERRCODE = 'check_violation';
    END IF;
    IF v_linha.km IS NULL OR v_linha.km <= 0 THEN
      RAISE EXCEPTION 'central.despesa_do_consultor: a despesa de km exige a quilometragem' USING ERRCODE = 'check_violation';
    END IF;
    v_linha.valor_por_km := coalesce(NULLIF((p_linha ->> 'valor_por_km')::numeric, 0), v_padrao);
    IF v_linha.valor_por_km <= 0 THEN
      RAISE EXCEPTION 'central.despesa_do_consultor: o valor por km precisa ser positivo' USING ERRCODE = 'check_violation';
    END IF;
    IF v_linha.valor_por_km <> v_padrao AND btrim(coalesce(v_linha.motivo_do_ajuste, '')) = '' THEN
      RAISE EXCEPTION 'central.despesa_do_consultor: o ajuste do km exige motivo' USING ERRCODE = 'check_violation';
    END IF;
    IF v_linha.valor_por_km = v_padrao THEN
      v_linha.motivo_do_ajuste := NULL;
    END IF;
    v_linha.valor := round(v_linha.km * v_linha.valor_por_km, 2);
  ELSE
    v_linha.km := NULL;
    v_linha.valor_por_km := NULL;
    v_linha.motivo_do_ajuste := NULL;
  END IF;
  IF v_linha.sem_comprovante AND btrim(coalesce(v_linha.motivo_sem_comprovante, '')) = '' THEN
    RAISE EXCEPTION 'central.despesa_do_consultor: sem comprovante exige motivo (D-976)' USING ERRCODE = 'check_violation';
  END IF;
  IF NOT v_linha.sem_comprovante THEN
    v_linha.motivo_sem_comprovante := NULL;
  END IF;
  IF v_linha.categoria <> 'km' AND v_linha.foto_ref IS NULL AND NOT v_linha.sem_comprovante THEN
    RAISE EXCEPTION 'central.despesa_do_consultor: anexe o recibo ou diga por que não há (D-976)'
      USING ERRCODE = 'check_violation';
  END IF;
  IF p_versao_esperada = 0 THEN
    INSERT INTO central.despesa_do_consultor SELECT v_linha.*;
  ELSE
    UPDATE central.despesa_do_consultor t SET versao = v_linha.versao,
      dia = v_linha.dia,
      categoria = v_linha.categoria,
      km = v_linha.km,
      valor = v_linha.valor,
      detalhe = v_linha.detalhe,
      foto_ref = v_linha.foto_ref,
      visita_id = v_linha.visita_id,
      situacao = v_linha.situacao,
      motivo = v_linha.motivo,
      repassar = v_linha.repassar,
      sem_comprovante = v_linha.sem_comprovante,
      motivo_sem_comprovante = v_linha.motivo_sem_comprovante,
      valor_por_km = v_linha.valor_por_km,
      motivo_do_ajuste = v_linha.motivo_do_ajuste,
      enviada_em = CASE WHEN v_relancar THEN now() ELSE t.enviada_em END,
      decidida_em = CASE WHEN v_relancar THEN NULL ELSE t.decidida_em END,
      decidida_por = CASE WHEN v_relancar THEN NULL ELSE t.decidida_por END
    WHERE t.id = v_linha.id AND t.versao = p_versao_esperada AND t.consultor_id = p_autor_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'central.despesa_do_consultor: o registro % mudou depois da leitura', v_linha.id
        USING ERRCODE = 'serialization_failure';
    END IF;
  END IF;
  IF p_partes IS NOT NULL THEN
    DELETE FROM central.despesa_parte WHERE despesa_id = v_linha.id;
    IF jsonb_array_length(p_partes) > 0 THEN
      INSERT INTO central.despesa_parte (id, despesa_id, cliente_id, valor, repassar)
      SELECT coalesce((parte ->> 'id')::uuid, gen_random_uuid()), v_linha.id,
        NULLIF(parte ->> 'clienteId', '')::uuid, (parte ->> 'valor')::numeric,
        coalesce((parte ->> 'repassar')::boolean, true)
      FROM jsonb_array_elements(p_partes) AS parte;
      SELECT sum(valor) INTO v_soma FROM central.despesa_parte WHERE despesa_id = v_linha.id;
      IF v_soma IS DISTINCT FROM v_linha.valor THEN
        RAISE EXCEPTION 'central.despesa_parte: as partes somam % e a despesa vale %', v_soma, v_linha.valor
          USING ERRCODE = 'check_violation';
      END IF;
    END IF;
    IF v_linha.repassar AND v_linha.visita_id IS NOT NULL AND v_linha.valor IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM central.despesa_parte WHERE despesa_id = v_linha.id) THEN
      INSERT INTO central.despesa_parte (id, despesa_id, cliente_id, valor, repassar)
      SELECT gen_random_uuid(), v_linha.id, f.cliente_id, v_linha.valor, true
      FROM central.visita v
      JOIN central.fazenda f ON f.id = v.fazenda_id
      WHERE v.id = v_linha.visita_id;
    END IF;
  END IF;
END
$$;

REVOKE ALL ON FUNCTION central.gravar_despesa(uuid, uuid, integer, jsonb, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.gravar_despesa(uuid, uuid, integer, jsonb, jsonb, jsonb) TO service_role;

CREATE FUNCTION central.ler_extrato_para_o_documento(p_cliente_id uuid, p_competencia date)
RETURNS TABLE (dia date, visita_id uuid, categoria text, valor numeric, foto_ref text)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT d.dia, d.visita_id, d.categoria, pt.valor, d.foto_ref
  FROM central.despesa_parte pt
  JOIN central.despesa_do_consultor d ON d.id = pt.despesa_id
  WHERE pt.cliente_id = p_cliente_id
    AND pt.repassar
    AND d.situacao = 'aprovada'
    AND d.dia >= date_trunc('month', p_competencia)::date
    AND d.dia < (date_trunc('month', p_competencia) + interval '1 month')::date
  ORDER BY d.dia, d.categoria
$$;

REVOKE ALL ON FUNCTION central.ler_extrato_para_o_documento(uuid, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.ler_extrato_para_o_documento(uuid, date) TO service_role;

CREATE FUNCTION central.clientes_do_extrato_da_despesa(p_despesa_id uuid)
RETURNS TABLE (cliente_id uuid, competencia date)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT DISTINCT pt.cliente_id, date_trunc('month', d.dia)::date
  FROM central.despesa_parte pt
  JOIN central.despesa_do_consultor d ON d.id = pt.despesa_id
  WHERE pt.despesa_id = p_despesa_id AND pt.repassar AND pt.cliente_id IS NOT NULL AND d.situacao = 'aprovada'
$$;

REVOKE ALL ON FUNCTION central.clientes_do_extrato_da_despesa(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.clientes_do_extrato_da_despesa(uuid) TO service_role;
