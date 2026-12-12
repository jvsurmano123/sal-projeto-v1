CREATE FUNCTION central.marcar_suspeita_do_lancamento(
  p_fazenda_id uuid, p_evento_id uuid, p_regra text, p_titulo text, p_descricao text, p_destaque text, p_sugestao text
)
RETURNS boolean
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_id uuid;
BEGIN
  IF p_regra NOT IN ('fora_da_faixa', 'salto_no_historico') THEN
    RAISE EXCEPTION 'regra_desconhecida: a regra de suspeita não existe' USING ERRCODE = 'check_violation';
  END IF;
  PERFORM central.confere_distribuicao_da_sugestao(p_fazenda_id, p_evento_id);
  PERFORM set_config('central.via', 'sistema', true);
  INSERT INTO central.sugestao_de_correcao (fazenda_id, regra, evento_id, titulo, descricao, destaque, sugestao)
  VALUES (p_fazenda_id, p_regra, p_evento_id, p_titulo, p_descricao, coalesce(p_destaque, ''), p_sugestao)
  ON CONFLICT (fazenda_id, regra, evento_id) WHERE situacao = 'aberta' DO NOTHING
  RETURNING id INTO v_id;
  RETURN v_id IS NOT NULL;
END
$$;
REVOKE ALL ON FUNCTION central.marcar_suspeita_do_lancamento(uuid, uuid, text, text, text, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.marcar_suspeita_do_lancamento(uuid, uuid, text, text, text, text, text) TO service_role;
