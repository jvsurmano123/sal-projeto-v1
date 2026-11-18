-- 0047: ajustar_quantidade_lote versionado e idempotente (issue #34, propostas 1, 2 e 4).
--
-- Problema: a RPC gravava um saldo ABSOLUTO calculado no aparelho, sem conferir se o lote
-- mudou desde a leitura e sem chave de idempotência. Um reenvio (resposta perdida) ou um
-- ajuste velho desfazia mortes/nascimentos/transferências de outro aparelho.
--
-- Agora:
--   * p_quantidade_base (opcional): a contagem que o usuário LEU. Se o lote não está mais
--     nela, devolve CONFLITO_QUANTIDADE (success=false) e NÃO grava nada.
--   * p_idempotency_key (opcional; o app manda o id do item da outbox): o mesmo ajuste
--     reenviado devolve IDEMPOTENT sem mexer no lote, mesmo que o lote tenha mudado depois.
--     Conflito e recusas NÃO registram a chave (o item pode ser corrigido e reenviado).
--   * Sem os dois parâmetros (app antigo) o comportamento é o de antes.
--
-- A função antiga (uuid, integer, text) é removida: manter as duas deixaria a chamada com 3
-- argumentos ambígua. Chamadas antigas (nomeadas ou posicionais) resolvem na nova pelos DEFAULTs.
-- Os registros de idempotência ficam em lot_ajustes_quantidade (só a função lê/escreve).
-- Idempotente: pode ser aplicada de novo. Nada foi aplicado em produção.

CREATE TABLE IF NOT EXISTS public.lot_ajustes_quantidade (
  idempotency_key     text PRIMARY KEY,
  lot_id              uuid NOT NULL REFERENCES public.lots(id) ON DELETE CASCADE,
  farm_id             uuid NOT NULL,
  quantidade_anterior integer NOT NULL,
  quantidade_nova     integer NOT NULL,
  motivo              text,
  created_by          uuid,
  created_at          timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS lot_ajustes_quantidade_lot_id_idx ON public.lot_ajustes_quantidade (lot_id);
ALTER TABLE public.lot_ajustes_quantidade ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.lot_ajustes_quantidade FROM PUBLIC, anon, authenticated;

DROP FUNCTION IF EXISTS public.ajustar_quantidade_lote(uuid, integer, text);

CREATE OR REPLACE FUNCTION public.ajustar_quantidade_lote(
  p_lot_id uuid,
  p_nova_quantidade integer,
  p_motivo text DEFAULT NULL,
  p_quantidade_base integer DEFAULT NULL,
  p_idempotency_key text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid   uuid := auth.uid();
  v_role  text;
  v_farm  uuid;
  v_lote  record;
  v_key   text := NULLIF(btrim(COALESCE(p_idempotency_key, '')), '');
  v_feito record;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_AUTENTICADO', 'message', 'Usuário não autenticado.');
  END IF;
  SELECT role, farm_id INTO v_role, v_farm FROM profiles WHERE id = v_uid;

  IF p_nova_quantidade IS NULL OR p_nova_quantidade < 0 THEN
    RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'A quantidade precisa ser zero ou mais.');
  END IF;
  IF p_quantidade_base IS NOT NULL AND p_quantidade_base < 0 THEN
    RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'A contagem de referência precisa ser zero ou mais.');
  END IF;

  -- A trava da linha serializa ajustes, mortes e transferências do mesmo lote.
  SELECT * INTO v_lote FROM lots WHERE id = p_lot_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_ENCONTRADO', 'message', 'Lote não encontrado.');
  END IF;
  IF v_farm IS NULL OR v_lote.farm_id IS DISTINCT FROM v_farm THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Você não tem permissão nesta fazenda.');
  END IF;
  IF NOT (
       v_role = 'admin'
    OR (v_role = 'foreman' AND EXISTS (
          SELECT 1 FROM pastures p JOIN retiro_capatazes rc ON rc.retiro_id = p.retiro_id
          WHERE p.id = v_lote.pasture_id AND rc.profile_id = v_uid))
  ) THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA',
      'message', 'Só administrador ou capataz do retiro pode ajustar a quantidade.');
  END IF;

  -- Reenvio do mesmo ajuste (resposta perdida): já aplicado, não toca no lote.
  IF v_key IS NOT NULL THEN
    SELECT * INTO v_feito FROM lot_ajustes_quantidade WHERE idempotency_key = v_key;
    IF FOUND THEN
      IF v_feito.lot_id IS DISTINCT FROM p_lot_id THEN
        RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS',
          'message', 'Esta chave de ajuste já foi usada em outro lote.');
      END IF;
      RETURN jsonb_build_object('success', true, 'code', 'IDEMPOTENT',
        'message', 'Este ajuste já tinha sido aplicado.',
        'quantidade_anterior', v_feito.quantidade_anterior,
        'quantidade_nova', v_feito.quantidade_nova,
        'quantidade_atual', COALESCE(v_lote.animal_count, 0));
    END IF;
  END IF;

  IF v_lote.arquivado_em IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'LOTE_ARQUIVADO',
      'message', 'Este lote está arquivado. Desarquive o lote antes de ajustar a quantidade.');
  END IF;

  -- O lote mudou desde a leitura (morte, nascimento, transferência, outro aparelho):
  -- nunca sobrescreve em silêncio.
  IF p_quantidade_base IS NOT NULL AND COALESCE(v_lote.animal_count, 0) <> p_quantidade_base THEN
    RETURN jsonb_build_object('success', false, 'code', 'CONFLITO_QUANTIDADE',
      'message', 'O lote mudou desde que você abriu o formulário; revise a contagem.',
      'quantidade_atual', COALESCE(v_lote.animal_count, 0),
      'quantidade_base', p_quantidade_base);
  END IF;

  UPDATE lots SET animal_count = p_nova_quantidade WHERE id = p_lot_id;

  IF v_key IS NOT NULL THEN
    INSERT INTO lot_ajustes_quantidade (idempotency_key, lot_id, farm_id, quantidade_anterior, quantidade_nova, motivo, created_by)
    VALUES (v_key, p_lot_id, v_lote.farm_id, COALESCE(v_lote.animal_count, 0), p_nova_quantidade, NULLIF(btrim(p_motivo), ''), v_uid);
  END IF;

  RETURN jsonb_build_object('success', true, 'code', 'QUANTIDADE_AJUSTADA',
    'message', format('Quantidade ajustada de %s para %s.', COALESCE(v_lote.animal_count, 0), p_nova_quantidade),
    'quantidade_anterior', COALESCE(v_lote.animal_count, 0),
    'quantidade_nova', p_nova_quantidade,
    'motivo', NULLIF(btrim(p_motivo), ''));
END;
$$;

REVOKE ALL ON FUNCTION public.ajustar_quantidade_lote(uuid, integer, text, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ajustar_quantidade_lote(uuid, integer, text, integer, text) TO authenticated, service_role;
