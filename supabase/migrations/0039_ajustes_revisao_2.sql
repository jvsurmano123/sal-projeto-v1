-- =============================================================================
-- 0039 — Ajustes da revisão 2 (aplicar DEPOIS da 0038)
-- =============================================================================
--
-- As migrations 0032–0037 já estão em produção e não são editadas. Tudo o que a
-- segunda revisão pediu vem aqui. Funções redefinidas por inteiro foram copiadas
-- da versão final dos arquivos 0032/0034/0036 e só receberam as mudanças abaixo.
--
-- 1. Estoque (achado 4)
--    * Tabela estoque_movimentos (histórico: entrada, ajuste, batida, estorno),
--      leitura pela fazenda via RLS, escrita só pelas RPCs.
--    * registrar_entrada_estoque e ajustar_estoque (admin/controller).
--    * criar_batida e excluir_batida passam a registrar as baixas e os estornos.
-- 2. Transferências (achados 5, 6 e 7)
--    * responder_aprovacao_transferencia: quem aloca só escolhe pastos do retiro
--      da aprovação respondida; a alocação substitui só os destinos daquele
--      retiro (os dos outros retiros ficam).
--    * reverter_transferencia: lote "movido" só volta se tiver exatamente os
--      animais que foram movidos (senão LOTE_MOVIDO_ALTERADO).
--    * executar_transferencia: dois envios simultâneos do mesmo id devolvem
--      TRANSFERENCIA_JA_PROCESSADA (success:true); deadlock/serialização em
--      todas as RPCs redefinidas aqui devolvem CONFLITO_TENTE_NOVAMENTE.
--    * registrar_nascimento: mesma chave em paralelo devolve IDEMPOTENT.
-- 3. animal_count só muda por RPC (achado 8)
--    * Trigger lots_animal_count_so_por_rpc recusa (42501) UPDATE que MUDA
--      animal_count, a menos que app.ajuste_lotes = 'on'. Update com o mesmo
--      valor (app antigo) e INSERT continuam livres.
--    * Em vez de reescrever cada função só para chamar set_config, as RPCs que
--      mexem em animal_count recebem ALTER FUNCTION ... SET app.ajuste_lotes = 'on'
--      (o Postgres liga o valor ao entrar na função e restaura ao sair; o cliente
--      não tem como ligá-lo pela API). Ajuste manual por SQL: SET LOCAL
--      app.ajuste_lotes = 'on' dentro da transação.
-- 4. Segurança (achados A–D da ampliação)
--    * DROP de _migration_export_lots/_notificacoes/_transferencias_aprovacoes
--      (SECURITY DEFINER abertas para anon; o app não usa).
--    * criar_bloqueio_pasture / remover_bloqueio_pasture usam auth.uid() e exigem
--      pasto da fazenda do usuário; listar_mortes só devolve a fazenda do usuário.
--    * get_user_role / get_user_farm_id / get_farm_name só respondem sobre o
--      próprio usuário/fazenda (exceto service_role e SQL direto, sem JWT).
--      EXECUTE de anon continua (as policies TO public chamam essas funções).
--    * anon perde INSERT/UPDATE/DELETE/TRUNCATE em todas as tabelas do public.
--    * search_path fixo (public, pg_temp) em toda função do public que não tinha.
-- 5. excluir_retiro (achado E): só admin; recusa retiro com animais ou com
--    histórico, arquiva lotes ativos zerados e apaga o retiro.
--    O DELETE direto em retiros continua permitido até o front migrar para a RPC.
-- =============================================================================

SET search_path = public;

-- Resposta padrão para deadlock / falha de serialização
CREATE OR REPLACE FUNCTION public._resposta_conflito()
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
  SELECT jsonb_build_object('success', false, 'code', 'CONFLITO_TENTE_NOVAMENTE',
    'message', 'Outra operação mexeu nos mesmos registros ao mesmo tempo. Tente de novo.');
$$;
REVOKE ALL ON FUNCTION public._resposta_conflito() FROM PUBLIC, anon, authenticated;

-- =============================================================================
-- A. Funções de exportação antigas
-- =============================================================================
DROP FUNCTION IF EXISTS public._migration_export_lots();
DROP FUNCTION IF EXISTS public._migration_export_notificacoes();
DROP FUNCTION IF EXISTS public._migration_export_transferencias_aprovacoes();

-- =============================================================================
-- B. Funções auxiliares e RPCs antigas sem checagem de usuário
-- =============================================================================

-- true quando não há contexto de API (SQL direto, cron, migrations) ou é service_role
CREATE OR REPLACE FUNCTION public._contexto_privilegiado()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT NULLIF(current_setting('request.jwt.claims', true), '') IS NULL
      OR (current_setting('request.jwt.claims', true)::jsonb ->> 'role') = 'service_role';
$$;
REVOKE ALL ON FUNCTION public._contexto_privilegiado() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_user_farm_id(user_id uuid)
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  -- Só responde sobre o próprio usuário (policies sempre passam auth.uid())
  IF user_id IS DISTINCT FROM auth.uid() AND NOT public._contexto_privilegiado() THEN
    RETURN NULL;
  END IF;
  RETURN (SELECT farm_id FROM public.profiles WHERE id = user_id LIMIT 1);
END;
$$;

CREATE OR REPLACE FUNCTION public.get_user_role(user_id uuid)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF user_id IS DISTINCT FROM auth.uid() AND NOT public._contexto_privilegiado() THEN
    RETURN NULL;
  END IF;
  RETURN (SELECT role FROM public.profiles WHERE id = user_id LIMIT 1);
END;
$$;

CREATE OR REPLACE FUNCTION public.get_farm_name(p_farm_id uuid)
RETURNS TABLE(id uuid, name text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT f.id, f.name
  FROM public.farms f
  WHERE f.id = p_farm_id
    AND (p_farm_id = (SELECT pr.farm_id FROM public.profiles pr WHERE pr.id = auth.uid())
         OR public._contexto_privilegiado());
$$;

CREATE OR REPLACE FUNCTION public.listar_mortes(p_farm_id uuid)
RETURNS TABLE(id uuid, farm_id uuid, lot_id uuid, quantity integer, death_date date, cause character varying,
              cause_details character varying, notes text, registered_by uuid, registered_by_name character varying,
              created_at timestamp with time zone, synced_at timestamp with time zone, lot_name text,
              lot_pasture_id uuid, breed_id uuid, sex text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  RETURN QUERY
  SELECT
    m.id, m.farm_id, m.lot_id, m.quantity, m.death_date, m.cause, m.cause_details, m.notes,
    m.registered_by, m.registered_by_name, m.created_at, m.synced_at,
    l.name::text AS lot_name, l.pasture_id AS lot_pasture_id, m.breed_id, m.sex
  FROM mortes m
  LEFT JOIN lots l ON l.id = m.lot_id
  WHERE m.farm_id = p_farm_id
    -- só a fazenda de quem chama (outra fazenda ou sem sessão: lista vazia)
    AND (p_farm_id = (SELECT pr.farm_id FROM profiles pr WHERE pr.id = auth.uid())
         OR public._contexto_privilegiado())
  ORDER BY m.created_at DESC;
END;
$$;

CREATE OR REPLACE FUNCTION public.criar_bloqueio_pasture(p_pasture_id uuid, p_usuario_id uuid, p_usuario_nome character varying)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid      uuid := auth.uid();  -- p_usuario_id é ignorado
  v_farm     uuid;
  v_nome     text;
  v_bloqueio record;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_AUTENTICADO', 'message', 'Usuário não autenticado.');
  END IF;
  SELECT farm_id, full_name INTO v_farm, v_nome FROM profiles WHERE id = v_uid;

  IF NOT EXISTS (SELECT 1 FROM pastures WHERE id = p_pasture_id) THEN
    RETURN jsonb_build_object('success', false, 'code', 'PASTURE_INVALIDO', 'message', 'Pasture nao existe');
  END IF;
  IF v_farm IS NULL OR NOT EXISTS (
    SELECT 1 FROM pastures p JOIN retiros r ON r.id = p.retiro_id
    WHERE p.id = p_pasture_id AND r.farm_id = v_farm
  ) THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Este pasto não é da sua fazenda.');
  END IF;

  SELECT * INTO v_bloqueio FROM pasture_bloqueios
  WHERE pasture_id = p_pasture_id AND expira_em > now()
  FOR UPDATE;

  IF FOUND AND v_bloqueio.usuario_id <> v_uid THEN
    RETURN jsonb_build_object('success', false, 'code', 'PASTURE_BLOQUEADO',
      'message', format('Pasture bloqueado por %s ate %s', v_bloqueio.usuario_nome, to_char(v_bloqueio.expira_em, 'HH24:MI')));
  END IF;

  INSERT INTO pasture_bloqueios (pasture_id, usuario_id, usuario_nome, expira_em)
  VALUES (p_pasture_id, v_uid, left(COALESCE(NULLIF(btrim(p_usuario_nome), ''), v_nome, 'Usuário'), 100), now() + interval '5 minutes')
  ON CONFLICT (pasture_id) DO UPDATE SET
    usuario_id = EXCLUDED.usuario_id,
    usuario_nome = EXCLUDED.usuario_nome,
    bloqueado_em = now(),
    expira_em = EXCLUDED.expira_em;

  RETURN jsonb_build_object('success', true, 'code', 'BLOQUEIO_CRIADO', 'message', 'Bloqueio criado com sucesso',
    'expira_em', to_char(now() + interval '5 minutes', 'HH24:MI'));
EXCEPTION
  WHEN deadlock_detected OR serialization_failure OR unique_violation THEN
    RETURN public._resposta_conflito();
END;
$$;

CREATE OR REPLACE FUNCTION public.remover_bloqueio_pasture(p_pasture_id uuid, p_usuario_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();  -- p_usuario_id é ignorado
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_AUTENTICADO', 'message', 'Usuário não autenticado.');
  END IF;

  DELETE FROM pasture_bloqueios WHERE pasture_id = p_pasture_id AND usuario_id = v_uid;

  RETURN jsonb_build_object('success', true, 'code', 'BLOQUEIO_REMOVIDO', 'message', 'Bloqueio removido com sucesso');
END;
$$;

REVOKE ALL ON FUNCTION public.criar_bloqueio_pasture(uuid, uuid, character varying) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.remover_bloqueio_pasture(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.criar_bloqueio_pasture(uuid, uuid, character varying) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.remover_bloqueio_pasture(uuid, uuid) TO authenticated, service_role;

-- =============================================================================
-- 1. Estoque
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.estoque_movimentos (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  farm_id       uuid NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
  ingredient_id uuid NOT NULL REFERENCES public.supplement_ingredients(id) ON DELETE CASCADE,
  tipo          text NOT NULL CHECK (tipo IN ('entrada', 'ajuste', 'batida', 'estorno')),
  quantidade    numeric NOT NULL,  -- variação do saldo, com sinal (batida < 0)
  saldo_apos    numeric NOT NULL,
  observacao    text,
  batch_id      uuid REFERENCES public.supplement_batches(id) ON DELETE SET NULL,
  created_by    uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS estoque_movimentos_ingrediente_idx ON public.estoque_movimentos (ingredient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS estoque_movimentos_fazenda_idx ON public.estoque_movimentos (farm_id, created_at DESC);

ALTER TABLE public.estoque_movimentos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.estoque_movimentos FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.estoque_movimentos TO authenticated;
GRANT ALL ON public.estoque_movimentos TO service_role;

CREATE POLICY "Membros veem movimentos de estoque da fazenda" ON public.estoque_movimentos
  FOR SELECT TO authenticated
  USING (farm_id = get_user_farm_id(auth.uid()));

CREATE OR REPLACE FUNCTION public.registrar_entrada_estoque(p_ingredient_id uuid, p_quantidade numeric, p_observacao text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid  uuid := auth.uid();
  v_role text;
  v_farm uuid;
  v_ing  record;
  v_novo numeric;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_AUTENTICADO', 'message', 'Usuário não autenticado.');
  END IF;
  SELECT role, farm_id INTO v_role, v_farm FROM profiles WHERE id = v_uid;
  IF v_farm IS NULL OR v_role IS NULL OR v_role NOT IN ('admin', 'controller') THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Só administrador ou controlador lança entrada de estoque.');
  END IF;
  IF p_quantidade IS NULL OR p_quantidade <= 0 THEN
    RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'Informe uma quantidade maior que zero.');
  END IF;

  SELECT * INTO v_ing FROM supplement_ingredients WHERE id = p_ingredient_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_ENCONTRADO', 'message', 'Ingrediente não encontrado.');
  END IF;
  IF v_ing.farm_id IS DISTINCT FROM v_farm THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Este ingrediente não é da sua fazenda.');
  END IF;

  UPDATE supplement_ingredients
  SET current_stock = COALESCE(current_stock, 0) + p_quantidade, updated_at = now()
  WHERE id = p_ingredient_id
  RETURNING current_stock INTO v_novo;

  INSERT INTO estoque_movimentos (farm_id, ingredient_id, tipo, quantidade, saldo_apos, observacao, created_by)
  VALUES (v_farm, p_ingredient_id, 'entrada', p_quantidade, v_novo, NULLIF(btrim(p_observacao), ''), v_uid);

  RETURN jsonb_build_object('success', true, 'code', 'ESTOQUE_ATUALIZADO',
    'message', format('Entrada registrada: %s %s de %s.', p_quantidade, v_ing.unit, v_ing.name),
    'current_stock', v_novo);
EXCEPTION
  WHEN deadlock_detected OR serialization_failure THEN
    RETURN public._resposta_conflito();
END;
$$;

CREATE OR REPLACE FUNCTION public.ajustar_estoque(p_ingredient_id uuid, p_novo_saldo numeric, p_motivo text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid    uuid := auth.uid();
  v_role   text;
  v_farm   uuid;
  v_ing    record;
  v_motivo text := NULLIF(btrim(COALESCE(p_motivo, '')), '');
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_AUTENTICADO', 'message', 'Usuário não autenticado.');
  END IF;
  SELECT role, farm_id INTO v_role, v_farm FROM profiles WHERE id = v_uid;
  IF v_farm IS NULL OR v_role IS NULL OR v_role NOT IN ('admin', 'controller') THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Só administrador ou controlador ajusta o estoque.');
  END IF;
  IF p_novo_saldo IS NULL OR p_novo_saldo < 0 THEN
    RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'O saldo precisa ser zero ou mais.');
  END IF;
  IF v_motivo IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'Informe o motivo do ajuste.');
  END IF;

  SELECT * INTO v_ing FROM supplement_ingredients WHERE id = p_ingredient_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_ENCONTRADO', 'message', 'Ingrediente não encontrado.');
  END IF;
  IF v_ing.farm_id IS DISTINCT FROM v_farm THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Este ingrediente não é da sua fazenda.');
  END IF;

  UPDATE supplement_ingredients SET current_stock = p_novo_saldo, updated_at = now() WHERE id = p_ingredient_id;

  INSERT INTO estoque_movimentos (farm_id, ingredient_id, tipo, quantidade, saldo_apos, observacao, created_by)
  VALUES (v_farm, p_ingredient_id, 'ajuste', p_novo_saldo - COALESCE(v_ing.current_stock, 0), p_novo_saldo, v_motivo, v_uid);

  RETURN jsonb_build_object('success', true, 'code', 'ESTOQUE_ATUALIZADO',
    'message', format('Estoque de %s ajustado de %s para %s %s.', v_ing.name, COALESCE(v_ing.current_stock, 0), p_novo_saldo, v_ing.unit),
    'current_stock', p_novo_saldo);
EXCEPTION
  WHEN deadlock_detected OR serialization_failure THEN
    RETURN public._resposta_conflito();
END;
$$;

REVOKE ALL ON FUNCTION public.registrar_entrada_estoque(uuid, numeric, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.ajustar_estoque(uuid, numeric, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.registrar_entrada_estoque(uuid, numeric, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ajustar_estoque(uuid, numeric, text) TO authenticated, service_role;

-- criar_batida e excluir_batida (cópia da 0036 + movimentos + conflito)
CREATE OR REPLACE FUNCTION public.criar_batida(p_dados jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid       uuid := auth.uid();
  v_farm      uuid;
  v_key       text := NULLIF(btrim(COALESCE(p_dados->>'idempotency_key', '')), '');
  v_existente record;
  v_farm_req  uuid;
  v_criador   uuid;
  v_supl      uuid;
  v_batch_id  uuid;
  v_item      jsonb;
  v_ing       record;
  v_faltando  integer;
  v_itens     jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_AUTENTICADO', 'message', 'Usuário não autenticado.');
  END IF;
  SELECT farm_id INTO v_farm FROM profiles WHERE id = v_uid;

  -- Idempotência (reenvio da fila offline)
  IF v_key IS NOT NULL THEN
    SELECT id, farm_id INTO v_existente FROM supplement_batches WHERE idempotency_key = v_key LIMIT 1;
    IF FOUND THEN
      IF v_existente.farm_id IS DISTINCT FROM v_farm THEN
        RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Batida de outra fazenda.');
      END IF;
      RETURN jsonb_build_object('success', true, 'code', 'IDEMPOTENT', 'idempotent', true,
        'batch_id', v_existente.id, 'message', 'Batida já processada anteriormente.');
    END IF;
  END IF;

  -- Entrada básica
  BEGIN
    v_farm_req := (p_dados->>'farm_id')::uuid;
    v_criador  := COALESCE((p_dados->>'created_by')::uuid, v_uid);
    v_supl     := (p_dados->>'supplement_id')::uuid;
  EXCEPTION WHEN invalid_text_representation THEN
    RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'Identificador inválido nos dados da batida.');
  END;

  IF v_farm_req IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'FARM_ID_OBRIGATORIO', 'message', 'farm_id é obrigatório.');
  END IF;
  IF v_farm IS NULL OR v_farm_req <> v_farm OR v_criador <> v_uid THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'A batida precisa ser da sua fazenda e registrada no seu nome.');
  END IF;
  IF v_supl IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'SUPLEMENTO_OBRIGATORIO', 'message', 'Escolha o suplemento.');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM supplements WHERE id = v_supl AND farm_id = v_farm) THEN
    RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'Suplemento não encontrado nesta fazenda.');
  END IF;
  IF p_dados->'ingredients' IS NULL OR jsonb_typeof(p_dados->'ingredients') <> 'array'
     OR jsonb_array_length(p_dados->'ingredients') = 0 THEN
    RETURN jsonb_build_object('success', false, 'code', 'INGREDIENTES_OBRIGATORIOS', 'message', 'Informe ao menos 1 ingrediente.');
  END IF;

  -- Cada item: ingrediente válido e quantidade > 0
  FOR v_item IN SELECT value FROM jsonb_array_elements(p_dados->'ingredients')
  LOOP
    BEGIN
      IF (v_item->>'ingredient_id')::uuid IS NULL
         OR (v_item->>'quantity_used')::numeric IS NULL
         OR (v_item->>'quantity_used')::numeric <= 0 THEN
        RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS',
          'message', 'Cada ingrediente precisa de uma quantidade maior que zero.');
      END IF;
    EXCEPTION WHEN invalid_text_representation THEN
      RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'Ingrediente com valor inválido.');
    END;
  END LOOP;

  -- Itens agrupados por ingrediente (repetidos somam)
  SELECT jsonb_agg(jsonb_build_object('ingredient_id', ingredient_id, 'quantidade', quantidade, 'custo', custo))
  INTO v_itens
  FROM (
    SELECT (value->>'ingredient_id')::uuid AS ingredient_id,
           sum((value->>'quantity_used')::numeric) AS quantidade,
           (array_agg(COALESCE((value->>'unit_cost_at_time')::numeric, 0) ORDER BY ord))[1] AS custo
    FROM jsonb_array_elements(p_dados->'ingredients') WITH ORDINALITY AS e(value, ord)
    GROUP BY (value->>'ingredient_id')::uuid
  ) agrupado;

  -- Trava o estoque (ordem fixa evita deadlock) e confere fazenda e saldo
  PERFORM 1 FROM supplement_ingredients
  WHERE id IN (SELECT ingredient_id FROM jsonb_to_recordset(v_itens) AS i(ingredient_id uuid, quantidade numeric, custo numeric))
  ORDER BY id
  FOR UPDATE;

  SELECT count(*) INTO v_faltando
  FROM jsonb_to_recordset(v_itens) AS i(ingredient_id uuid, quantidade numeric, custo numeric)
  LEFT JOIN supplement_ingredients s ON s.id = i.ingredient_id AND s.farm_id = v_farm
  WHERE s.id IS NULL;
  IF v_faltando > 0 THEN
    RETURN jsonb_build_object('success', false, 'code', 'INGREDIENTE_NAO_ENCONTRADO', 'message', 'Ingrediente não encontrado nesta fazenda.');
  END IF;

  SELECT s.name, COALESCE(s.current_stock, 0) AS estoque, i.quantidade, s.unit
  INTO v_ing
  FROM jsonb_to_recordset(v_itens) AS i(ingredient_id uuid, quantidade numeric, custo numeric) JOIN supplement_ingredients s ON s.id = i.ingredient_id
  WHERE COALESCE(s.current_stock, 0) < i.quantidade
  ORDER BY s.name
  LIMIT 1;
  IF FOUND THEN
    RETURN jsonb_build_object('success', false, 'code', 'ESTOQUE_INSUFICIENTE',
      'message', format('Estoque insuficiente de %s: disponível %s, necessário %s.', v_ing.name, v_ing.estoque, v_ing.quantidade));
  END IF;

  INSERT INTO supplement_batches (
    farm_id, supplement_id, batch_name, batch_date, total_cost, bags_produced, bag_weight_kg,
    notes, created_by, idempotency_key
  ) VALUES (
    v_farm, v_supl,
    COALESCE(NULLIF(btrim(p_dados->>'batch_name'), ''), 'Batida ' || to_char(now(), 'DD/MM/YYYY')),
    COALESCE((p_dados->>'batch_date')::date, CURRENT_DATE),
    COALESCE((p_dados->>'total_cost')::numeric, 0),
    COALESCE((p_dados->>'bags_produced')::integer, 0),
    COALESCE((p_dados->>'bag_weight_kg')::numeric, 30),
    p_dados->>'notes',
    v_uid,
    v_key
  )
  RETURNING id INTO v_batch_id;

  INSERT INTO supplement_batch_ingredients (batch_id, ingredient_id, quantity_used, unit_cost_at_time)
  SELECT v_batch_id, i.ingredient_id, i.quantidade, i.custo FROM jsonb_to_recordset(v_itens) AS i(ingredient_id uuid, quantidade numeric, custo numeric);

  UPDATE supplement_ingredients s
  SET current_stock = COALESCE(s.current_stock, 0) - i.quantidade,
      updated_at = now()
  FROM jsonb_to_recordset(v_itens) AS i(ingredient_id uuid, quantidade numeric, custo numeric)
  WHERE s.id = i.ingredient_id;

  -- Histórico do estoque (uma linha por ingrediente)
  INSERT INTO estoque_movimentos (farm_id, ingredient_id, tipo, quantidade, saldo_apos, batch_id, created_by)
  SELECT v_farm, s.id, 'batida', -i.quantidade, s.current_stock, v_batch_id, v_uid
  FROM jsonb_to_recordset(v_itens) AS i(ingredient_id uuid, quantidade numeric, custo numeric)
  JOIN supplement_ingredients s ON s.id = i.ingredient_id;

  RETURN jsonb_build_object('success', true, 'code', 'BATIDA_CRIADA', 'batch_id', v_batch_id, 'message', 'Batida criada com sucesso.');
EXCEPTION
  WHEN unique_violation THEN
    SELECT id INTO v_batch_id FROM supplement_batches WHERE idempotency_key = v_key;
    IF FOUND THEN
      RETURN jsonb_build_object('success', true, 'code', 'IDEMPOTENT', 'idempotent', true,
        'batch_id', v_batch_id, 'message', 'Batida já processada anteriormente.');
    END IF;
    RETURN jsonb_build_object('success', false, 'code', SQLSTATE, 'message', format('Erro inesperado: %s', SQLERRM));
  WHEN deadlock_detected OR serialization_failure THEN
    RETURN public._resposta_conflito();
  WHEN check_violation THEN
    RETURN jsonb_build_object('success', false, 'code', 'ESTOQUE_INSUFICIENTE',
      'message', 'A batida deixaria um ingrediente com estoque negativo.');
  WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'code', SQLSTATE, 'message', format('Erro inesperado: %s', SQLERRM));
END;
$$;

CREATE OR REPLACE FUNCTION public.excluir_batida(p_batch_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid       uuid := auth.uid();
  v_role      text;
  v_farm      uuid;
  v_batch     record;
  v_devolvido jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_AUTENTICADO', 'message', 'Usuário não autenticado.');
  END IF;
  SELECT role, farm_id INTO v_role, v_farm FROM profiles WHERE id = v_uid;
  IF v_role IS DISTINCT FROM 'admin' THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Apenas administradores podem excluir batidas.');
  END IF;

  SELECT * INTO v_batch FROM supplement_batches WHERE id = p_batch_id FOR UPDATE;
  IF NOT FOUND OR v_batch.farm_id IS DISTINCT FROM v_farm THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_ENCONTRADO', 'message', 'Batida não encontrada.');
  END IF;

  PERFORM 1 FROM supplement_ingredients
  WHERE id IN (SELECT ingredient_id FROM supplement_batch_ingredients WHERE batch_id = p_batch_id)
  ORDER BY id
  FOR UPDATE;

  SELECT COALESCE(jsonb_agg(jsonb_build_object('ingredient_id', ingredient_id, 'quantidade', q)), '[]'::jsonb)
  INTO v_devolvido
  FROM (
    SELECT ingredient_id, sum(quantity_used) AS q
    FROM supplement_batch_ingredients
    WHERE batch_id = p_batch_id AND ingredient_id IS NOT NULL
    GROUP BY ingredient_id
  ) x;

  UPDATE supplement_ingredients s
  SET current_stock = COALESCE(s.current_stock, 0) + x.q,
      updated_at = now()
  FROM (
    SELECT ingredient_id, sum(quantity_used) AS q
    FROM supplement_batch_ingredients
    WHERE batch_id = p_batch_id AND ingredient_id IS NOT NULL
    GROUP BY ingredient_id
  ) x
  WHERE s.id = x.ingredient_id;

  INSERT INTO estoque_movimentos (farm_id, ingredient_id, tipo, quantidade, saldo_apos, observacao, created_by)
  SELECT v_farm, s.id, 'estorno', x.q, s.current_stock,
         'Estorno da batida ' || COALESCE(NULLIF(btrim(v_batch.batch_name), ''), v_batch.id::text), v_uid
  FROM (
    SELECT ingredient_id, sum(quantity_used) AS q
    FROM supplement_batch_ingredients
    WHERE batch_id = p_batch_id AND ingredient_id IS NOT NULL
    GROUP BY ingredient_id
  ) x
  JOIN supplement_ingredients s ON s.id = x.ingredient_id;

  DELETE FROM supplement_batches WHERE id = p_batch_id;  -- itens saem em cascata

  RETURN jsonb_build_object('success', true, 'code', 'BATIDA_EXCLUIDA',
    'message', 'Batida excluída e estoque devolvido.', 'devolvido', v_devolvido);
EXCEPTION
  WHEN deadlock_detected OR serialization_failure THEN
    RETURN public._resposta_conflito();
  WHEN check_violation THEN
    RETURN jsonb_build_object('success', false, 'code', 'ESTOQUE_NEGATIVO',
      'message', 'Um dos ingredientes desta batida está com estoque negativo. Corrija o estoque dele antes de excluir a batida.');
END;
$$;

-- =============================================================================
-- 2. Transferências e nascimentos (cópias da 0032/0034 com os ajustes)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.executar_transferencia(
  p_transferencia_id uuid,
  p_pasture_origem_id uuid,
  p_tipo text,
  p_quantidade_total integer,
  p_destinos jsonb,
  p_usuario_id uuid,
  p_usuario_nome text,
  p_farm_id uuid,
  p_retiro_origem_nome text DEFAULT NULL,
  p_pasture_origem_nome text DEFAULT NULL,
  p_retiro_destino_id uuid DEFAULT NULL,
  p_retiro_destino_nome text DEFAULT NULL,
  p_lote_origem_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid            uuid := auth.uid();
  v_role           text;
  v_farm           uuid;
  v_nome_usuario   text;
  v_t              record;
  v_origem_retiro  uuid;
  v_lote           record;
  v_destinos       jsonb;
  v_destino        jsonb;
  v_dest_id        uuid;
  v_dest_retiro    uuid;
  v_qtd            integer;
  v_soma           integer := 0;
  v_precisa_aprov  boolean := false;
  v_retiros_aprov  uuid[] := '{}';
  v_retiro         uuid;
  v_aprovador      uuid;
  v_res            jsonb;
  v_msg            text;
  v_code           text;
  v_dup            record;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_AUTENTICADO', 'message', 'Usuário não autenticado.');
  END IF;

  SELECT role, farm_id, full_name INTO v_role, v_farm, v_nome_usuario FROM profiles WHERE id = v_uid;

  IF v_farm IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Seu usuário não está vinculado a uma fazenda.');
  END IF;
  IF v_role IS NULL OR v_role = 'supplementer' THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Seu cargo não pode fazer transferências.');
  END IF;
  IF p_farm_id IS NOT NULL AND p_farm_id <> v_farm THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'A transferência é de outra fazenda.');
  END IF;
  IF p_transferencia_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'Identificador da transferência não informado.');
  END IF;

  -- Reenvio (fila offline): devolve o que já aconteceu, sem repetir
  SELECT * INTO v_t FROM transferencias WHERE id = p_transferencia_id FOR UPDATE;
  IF FOUND THEN
    IF v_t.farm_id IS DISTINCT FROM v_farm THEN
      RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'A transferência é de outra fazenda.');
    END IF;
    IF v_t.status = 'aguardando_aprovacao' THEN
      RETURN jsonb_build_object(
        'success', true, 'code', 'TRANSFERENCIA_AGUARDANDO_APROVACAO', 'ja_processada', true,
        'message', 'Esta transferência já foi enviada e aguarda aprovação.',
        'status', v_t.status, 'lote_origem_id', v_t.lote_origem_id);
    END IF;
    IF v_t.status <> 'pendente' THEN
      RETURN jsonb_build_object(
        'success', true, 'code', 'TRANSFERENCIA_JA_PROCESSADA', 'ja_processada', true,
        'message', format('Esta transferência já foi processada (status: %s).', v_t.status),
        'status', v_t.status, 'lote_origem_id', v_t.lote_origem_id);
    END IF;
  END IF;

  -- Validações de entrada
  IF p_tipo IS NULL OR p_tipo NOT IN ('total', 'parcial') THEN
    RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'Tipo de transferência inválido.');
  END IF;
  IF p_quantidade_total IS NULL OR p_quantidade_total <= 0 THEN
    RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'Informe uma quantidade maior que zero.');
  END IF;

  SELECT p.retiro_id INTO v_origem_retiro
  FROM pastures p JOIN retiros r ON r.id = p.retiro_id
  WHERE p.id = p_pasture_origem_id AND r.farm_id = v_farm;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_ENCONTRADO', 'message', 'Pasto de origem não encontrado nesta fazenda.');
  END IF;

  IF v_role = 'foreman' AND NOT EXISTS (
    SELECT 1 FROM retiro_capatazes WHERE profile_id = v_uid AND retiro_id = v_origem_retiro
  ) THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Você só pode transferir animais dos retiros em que é capataz.');
  END IF;

  -- Lote de origem, travado
  IF p_lote_origem_id IS NOT NULL THEN
    SELECT * INTO v_lote FROM lots
    WHERE id = p_lote_origem_id AND pasture_id = p_pasture_origem_id
      AND farm_id = v_farm AND arquivado_em IS NULL
    FOR UPDATE;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('success', false, 'code', 'LOTE_ORIGEM_INVALIDO',
        'message', 'O lote escolhido não está ativo no pasto de origem.');
    END IF;
  ELSE
    SELECT * INTO v_lote FROM lots
    WHERE pasture_id = p_pasture_origem_id AND arquivado_em IS NULL
    ORDER BY created_at DESC LIMIT 1
    FOR UPDATE;
  END IF;

  IF v_lote.id IS NULL OR COALESCE(v_lote.animal_count, 0) < p_quantidade_total THEN
    RETURN jsonb_build_object('success', false, 'code', 'QUANTIDADE_INSUFICIENTE',
      'message', format('Quantidade insuficiente no pasto de origem: há %s e a transferência pede %s.',
                        COALESCE(v_lote.animal_count, 0), p_quantidade_total),
      'lote_origem_id', v_lote.id);
  END IF;

  -- Destinos
  v_destinos := CASE WHEN p_destinos IS NULL OR jsonb_typeof(p_destinos) <> 'array' THEN '[]'::jsonb ELSE p_destinos END;

  FOR v_destino IN SELECT value FROM jsonb_array_elements(v_destinos)
  LOOP
    BEGIN
      v_dest_id := (v_destino->>'pasture_destino_id')::uuid;
      v_qtd := (v_destino->>'quantidade')::integer;
    EXCEPTION WHEN others THEN
      RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'Destino com dados inválidos.');
    END;

    IF v_dest_id IS NULL OR v_qtd IS NULL OR v_qtd <= 0 THEN
      RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'Cada destino precisa de pasto e quantidade maior que zero.');
    END IF;
    IF v_dest_id = p_pasture_origem_id THEN
      RETURN jsonb_build_object('success', false, 'code', 'DESTINO_IGUAL_ORIGEM', 'message', 'O pasto de destino não pode ser o mesmo de origem.');
    END IF;

    SELECT p.retiro_id INTO v_dest_retiro
    FROM pastures p JOIN retiros r ON r.id = p.retiro_id
    WHERE p.id = v_dest_id AND r.farm_id = v_farm;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('success', false, 'code', 'NAO_ENCONTRADO', 'message', 'Pasto de destino não encontrado nesta fazenda.');
    END IF;

    v_soma := v_soma + v_qtd;

    IF v_role NOT IN ('admin', 'controller')
       AND v_dest_retiro IS DISTINCT FROM v_origem_retiro
       AND NOT (v_role = 'foreman' AND EXISTS (SELECT 1 FROM retiro_capatazes WHERE profile_id = v_uid AND retiro_id = v_dest_retiro)) THEN
      v_precisa_aprov := true;
      IF NOT v_dest_retiro = ANY (v_retiros_aprov) THEN
        v_retiros_aprov := array_append(v_retiros_aprov, v_dest_retiro);
      END IF;
    END IF;
  END LOOP;

  IF jsonb_array_length(v_destinos) > 0 AND v_soma <> p_quantidade_total THEN
    RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS',
      'message', format('A soma dos destinos (%s) precisa ser igual à quantidade transferida (%s).', v_soma, p_quantidade_total));
  END IF;

  -- Sem destinos, só com retiro de destino: o capataz do destino escolhe os pastos
  IF jsonb_array_length(v_destinos) = 0 THEN
    IF p_retiro_destino_id IS NULL THEN
      RETURN jsonb_build_object('success', false, 'code', 'DESTINOS_NAO_FORNECIDOS',
        'message', 'Selecione os pastos de destino para concluir a transferência.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM retiros WHERE id = p_retiro_destino_id AND farm_id = v_farm) THEN
      RETURN jsonb_build_object('success', false, 'code', 'NAO_ENCONTRADO', 'message', 'Retiro de destino não encontrado nesta fazenda.');
    END IF;
    IF v_role IN ('admin', 'controller')
       OR p_retiro_destino_id = v_origem_retiro
       OR (v_role = 'foreman' AND EXISTS (SELECT 1 FROM retiro_capatazes WHERE profile_id = v_uid AND retiro_id = p_retiro_destino_id)) THEN
      RETURN jsonb_build_object('success', false, 'code', 'DESTINOS_NAO_FORNECIDOS',
        'message', 'Selecione os pastos de destino para concluir a transferência.');
    END IF;
    v_precisa_aprov := true;
    v_retiros_aprov := ARRAY[p_retiro_destino_id];
  END IF;

  -- Grava (ou atualiza o registro 'pendente' de um envio anterior)
  IF v_t.id IS NULL THEN
    INSERT INTO transferencias (
      id, pasture_origem_id, farm_id, tipo, quantidade_total, destinos,
      usuario_id, usuario_nome, status, created_at,
      retiro_destino_id, retiro_destino_nome, retiro_origem_nome, pasture_origem_nome,
      lote_origem_id, lote_origem_nome
    ) VALUES (
      p_transferencia_id, p_pasture_origem_id, v_farm, p_tipo, p_quantidade_total, v_destinos,
      v_uid, COALESCE(NULLIF(btrim(p_usuario_nome), ''), v_nome_usuario, 'Usuário'),
      CASE WHEN v_precisa_aprov THEN 'aguardando_aprovacao' ELSE 'pendente' END, now(),
      p_retiro_destino_id, p_retiro_destino_nome, p_retiro_origem_nome, p_pasture_origem_nome,
      v_lote.id, v_lote.name
    );
  ELSE
    UPDATE transferencias
    SET pasture_origem_id = p_pasture_origem_id, tipo = p_tipo, quantidade_total = p_quantidade_total,
        destinos = v_destinos,
        status = CASE WHEN v_precisa_aprov THEN 'aguardando_aprovacao' ELSE 'pendente' END,
        retiro_destino_id = p_retiro_destino_id, retiro_destino_nome = p_retiro_destino_nome,
        retiro_origem_nome = p_retiro_origem_nome, pasture_origem_nome = p_pasture_origem_nome,
        lote_origem_id = v_lote.id, lote_origem_nome = v_lote.name
    WHERE id = p_transferencia_id;
  END IF;

  -- Precisa de aprovação: cria pedidos e notifica
  IF v_precisa_aprov THEN
    FOREACH v_retiro IN ARRAY v_retiros_aprov
    LOOP
      -- Aprovadores: capatazes (role foreman) da mesma fazenda vinculados ao retiro
      IF EXISTS (
        SELECT 1 FROM retiro_capatazes rc JOIN profiles pr ON pr.id = rc.profile_id
        WHERE rc.retiro_id = v_retiro AND rc.profile_id <> v_uid AND pr.role = 'foreman' AND pr.farm_id = v_farm
      ) THEN
        FOR v_aprovador IN
          SELECT rc.profile_id FROM retiro_capatazes rc JOIN profiles pr ON pr.id = rc.profile_id
          WHERE rc.retiro_id = v_retiro AND rc.profile_id <> v_uid AND pr.role = 'foreman' AND pr.farm_id = v_farm
        LOOP
          INSERT INTO transferencias_aprovacoes (transferencia_id, retiro_destino_id, capataz_id, status)
          SELECT p_transferencia_id, v_retiro, v_aprovador, 'pendente'
          WHERE NOT EXISTS (
            SELECT 1 FROM transferencias_aprovacoes
            WHERE transferencia_id = p_transferencia_id AND retiro_destino_id = v_retiro AND capataz_id = v_aprovador);
        END LOOP;
      ELSE
        -- Retiro sem capataz válido: os admins da fazenda aprovam (senão ficaria parada para sempre)
        FOR v_aprovador IN
          SELECT id FROM profiles WHERE farm_id = v_farm AND role = 'admin' AND id <> v_uid
        LOOP
          INSERT INTO transferencias_aprovacoes (transferencia_id, retiro_destino_id, capataz_id, status)
          SELECT p_transferencia_id, v_retiro, v_aprovador, 'pendente'
          WHERE NOT EXISTS (
            SELECT 1 FROM transferencias_aprovacoes
            WHERE transferencia_id = p_transferencia_id AND retiro_destino_id = v_retiro AND capataz_id = v_aprovador);
        END LOOP;
      END IF;
    END LOOP;

    IF NOT EXISTS (SELECT 1 FROM transferencias_aprovacoes WHERE transferencia_id = p_transferencia_id) THEN
      RAISE EXCEPTION 'Não há ninguém para aprovar esta transferência no retiro de destino.'
        USING HINT = 'SEM_APROVADOR';
    END IF;

    INSERT INTO notificacoes (usuario_id, tipo, titulo, mensagem, metadados)
    SELECT DISTINCT capataz_id, 'transferencia_pendente', 'Nova transferência aguardando aprovação',
           format('%s pediu a entrada de %s animais (%s) no %s.',
                  COALESCE(NULLIF(btrim(p_usuario_nome), ''), v_nome_usuario, 'Um usuário'),
                  p_quantidade_total, v_lote.name, COALESCE(p_retiro_destino_nome, 'seu retiro')),
           jsonb_build_object('transferencia_id', p_transferencia_id)
    FROM transferencias_aprovacoes
    WHERE transferencia_id = p_transferencia_id AND status = 'pendente';

    RETURN jsonb_build_object(
      'success', true,
      'code', 'TRANSFERENCIA_AGUARDANDO_APROVACAO',
      'message', 'A transferência foi enviada para aprovação. Os animais só mudam de pasto depois de aprovada.',
      'status', 'aguardando_aprovacao',
      'lote_origem_id', v_lote.id
    );
  END IF;

  -- Execução imediata (tudo ou nada)
  BEGIN
    v_res := _aplicar_transferencia(p_transferencia_id);
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_msg = MESSAGE_TEXT, v_code = PG_EXCEPTION_HINT;
    RAISE EXCEPTION '%', v_msg USING HINT = COALESCE(NULLIF(v_code, ''), 'ERRO');
  END;

  RETURN v_res;
EXCEPTION
  WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_msg = MESSAGE_TEXT, v_code = PG_EXCEPTION_HINT;
    RETURN jsonb_build_object('success', false, 'code', COALESCE(NULLIF(v_code, ''), 'ERRO'), 'message', v_msg);
  WHEN unique_violation THEN
    -- Dois envios do mesmo id ao mesmo tempo: o outro já gravou
    SELECT status, lote_origem_id INTO v_dup FROM transferencias WHERE id = p_transferencia_id;
    IF FOUND THEN
      RETURN jsonb_build_object(
        'success', true,
        'code', CASE WHEN v_dup.status = 'aguardando_aprovacao' THEN 'TRANSFERENCIA_AGUARDANDO_APROVACAO' ELSE 'TRANSFERENCIA_JA_PROCESSADA' END,
        'ja_processada', true,
        'message', format('Esta transferência já foi processada (status: %s).', v_dup.status),
        'status', v_dup.status, 'lote_origem_id', v_dup.lote_origem_id);
    END IF;
    -- Outro pasto/lote mudou no meio (índice lots_um_ativo_por_pasto)
    RETURN public._resposta_conflito();
  WHEN deadlock_detected OR serialization_failure THEN
    RETURN public._resposta_conflito();
END;
$$;

CREATE OR REPLACE FUNCTION public.responder_aprovacao_transferencia(
  p_aprovacao_id uuid,
  p_status text,
  p_motivo text,
  p_respondido_por uuid,
  p_destinos_alocados jsonb DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid          uuid := auth.uid();
  v_role         text;
  v_farm         uuid;
  v_aprov        record;
  v_t            record;
  v_destino      jsonb;
  v_dest_id      uuid;
  v_qtd          integer;
  v_soma         integer := 0;
  v_pendentes    integer;
  v_rejeitadas   integer;
  v_aprovadas    integer;
  v_total        integer;
  v_res          jsonb;
  v_msg          text;
  v_code         text;
  v_outros       jsonb;
  v_qtd_outros   integer;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_AUTENTICADO', 'message', 'Usuário não autenticado.');
  END IF;
  SELECT role, farm_id INTO v_role, v_farm FROM profiles WHERE id = v_uid;

  IF p_status IS NULL OR p_status NOT IN ('aprovada', 'rejeitada') THEN
    RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'Resposta inválida: use aprovada ou rejeitada.');
  END IF;

  SELECT * INTO v_aprov FROM transferencias_aprovacoes WHERE id = p_aprovacao_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'code', 'APROVACAO_NAO_ENCONTRADA', 'message', 'Pedido de aprovação não encontrado.');
  END IF;

  SELECT * INTO v_t FROM transferencias WHERE id = v_aprov.transferencia_id FOR UPDATE;

  -- Quem pode responder: o aprovador indicado, um capataz do retiro de destino,
  -- ou admin/controller da mesma fazenda.
  -- (só conta como capataz quem tem role 'foreman' e é da fazenda da transferência)
  IF v_farm IS NULL OR v_farm IS DISTINCT FROM v_t.farm_id OR NOT (
       (v_aprov.capataz_id = v_uid AND v_role IN ('foreman', 'admin'))
    OR (v_role = 'foreman' AND EXISTS (
          SELECT 1 FROM retiro_capatazes WHERE profile_id = v_uid AND retiro_id = v_aprov.retiro_destino_id))
    OR v_role IN ('admin', 'controller')
  ) THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Você não pode responder a este pedido de aprovação.');
  END IF;

  IF v_aprov.status <> 'pendente' THEN
    RETURN jsonb_build_object('success', false, 'code', 'APROVACAO_JA_RESPONDIDA', 'message', 'Este pedido de aprovação já foi respondido.');
  END IF;

  IF v_t.status <> 'aguardando_aprovacao' THEN
    RETURN jsonb_build_object('success', true, 'code', 'TRANSFERENCIA_JA_PROCESSADA', 'ja_processada', true,
      'message', format('Esta transferência já foi processada (status: %s).', v_t.status),
      'status', v_t.status, 'lote_origem_id', v_t.lote_origem_id);
  END IF;

  -- Daqui em diante tudo fica num sub-bloco: se outra sessão ocupar o pasto de
  -- destino no meio (unique_violation em lots_um_ativo_por_pasto), nada desta
  -- resposta é gravado e a aprovação continua pendente.
  BEGIN

  -- Alocação feita por quem aprova (mesmo formato do executar_transferencia)
  IF p_status = 'aprovada' AND p_destinos_alocados IS NOT NULL
     AND jsonb_typeof(p_destinos_alocados) = 'array' AND jsonb_array_length(p_destinos_alocados) > 0 THEN
    FOR v_destino IN SELECT value FROM jsonb_array_elements(p_destinos_alocados)
    LOOP
      BEGIN
        v_dest_id := (v_destino->>'pasture_destino_id')::uuid;
        v_qtd := (v_destino->>'quantidade')::integer;
      EXCEPTION WHEN others THEN
        RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'Destino com dados inválidos.');
      END;
      IF v_dest_id IS NULL OR v_qtd IS NULL OR v_qtd <= 0 THEN
        RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'Cada destino precisa de pasto e quantidade maior que zero.');
      END IF;
      IF v_dest_id = v_t.pasture_origem_id THEN
        RETURN jsonb_build_object('success', false, 'code', 'DESTINO_IGUAL_ORIGEM', 'message', 'O pasto de destino não pode ser o mesmo de origem.');
      END IF;
      -- Só pastos do retiro desta aprovação
      IF NOT EXISTS (
        SELECT 1 FROM pastures p JOIN retiros r ON r.id = p.retiro_id
        WHERE p.id = v_dest_id AND r.farm_id = v_t.farm_id AND p.retiro_id = v_aprov.retiro_destino_id
      ) THEN
        RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS',
          'message', 'Escolha pastos do retiro desta aprovação.');
      END IF;
      v_soma := v_soma + v_qtd;
    END LOOP;

    -- Destinos já definidos em OUTROS retiros continuam; a alocação substitui só os deste retiro
    SELECT COALESCE(jsonb_agg(d.value ORDER BY d.ord), '[]'::jsonb),
           COALESCE(sum((d.value->>'quantidade')::integer), 0)
    INTO v_outros, v_qtd_outros
    FROM jsonb_array_elements(COALESCE(v_t.destinos, '[]'::jsonb)) WITH ORDINALITY AS d(value, ord)
    LEFT JOIN pastures p ON p.id = (d.value->>'pasture_destino_id')::uuid
    WHERE p.retiro_id IS DISTINCT FROM v_aprov.retiro_destino_id;

    IF v_soma <> v_t.quantidade_total - v_qtd_outros THEN
      RETURN jsonb_build_object('success', false, 'code', 'ALOCACAO_INVALIDA',
        'message', format('A soma da alocação (%s) deve ser igual ao que cabe a este retiro (%s).', v_soma, v_t.quantidade_total - v_qtd_outros));
    END IF;

    UPDATE transferencias SET destinos = v_outros || p_destinos_alocados WHERE id = v_t.id;
    v_t.destinos := v_outros || p_destinos_alocados;
  END IF;

  IF p_status = 'aprovada' AND (v_t.destinos IS NULL OR jsonb_array_length(v_t.destinos) = 0) THEN
    RETURN jsonb_build_object('success', false, 'code', 'DESTINOS_NAO_FORNECIDOS',
      'message', 'Escolha os pastos de destino para aprovar a transferência.');
  END IF;

  UPDATE transferencias_aprovacoes
  SET status = p_status, resposta_motivo = p_motivo, respondido_em = now(), respondido_por = v_uid
  WHERE id = p_aprovacao_id;

  SELECT count(*) FILTER (WHERE status = 'pendente'),
         count(*) FILTER (WHERE status = 'rejeitada'),
         count(*) FILTER (WHERE status = 'aprovada'),
         count(*)
  INTO v_pendentes, v_rejeitadas, v_aprovadas, v_total
  FROM transferencias_aprovacoes WHERE transferencia_id = v_t.id;

  -- Uma rejeição basta
  IF v_rejeitadas > 0 THEN
    UPDATE transferencias
    SET status = 'rejeitada',
        erro_mensagem = format('Transferência rejeitada por um capataz do destino. Motivo: %s', COALESCE(p_motivo, 'não informado'))
    WHERE id = v_t.id;

    UPDATE transferencias_aprovacoes
    SET status = 'rejeitada', resposta_motivo = 'Cancelada devido a rejeição anterior', respondido_em = now()
    WHERE transferencia_id = v_t.id AND status = 'pendente';

    INSERT INTO notificacoes (usuario_id, tipo, titulo, mensagem, metadados)
    VALUES (v_t.usuario_id, 'transferencia_rejeitada', 'Transferência rejeitada',
            format('Sua transferência foi rejeitada. Motivo: %s', COALESCE(p_motivo, 'não informado')),
            jsonb_build_object('transferencia_id', v_t.id));

    RETURN jsonb_build_object('success', true, 'code', 'TRANSFERENCIA_REJEITADA',
      'message', 'Resposta registrada. Transferência rejeitada e cancelada.',
      'status', 'rejeitada', 'lote_origem_id', v_t.lote_origem_id);
  END IF;

  IF v_pendentes = 0 AND v_aprovadas = v_total THEN
    BEGIN
      v_res := _aplicar_transferencia(v_t.id);
    EXCEPTION WHEN raise_exception THEN
      GET STACKED DIAGNOSTICS v_msg = MESSAGE_TEXT, v_code = PG_EXCEPTION_HINT;
      v_res := NULL;
    END;

    IF v_res IS NULL THEN
      -- Não deu para executar (ex.: o lote perdeu animais enquanto esperava)
      UPDATE transferencias SET status = 'falha', erro_mensagem = v_msg WHERE id = v_t.id;

      INSERT INTO notificacoes (usuario_id, tipo, titulo, mensagem, metadados)
      VALUES (v_t.usuario_id, 'transferencia_cancelada', 'Transferência não executada',
              format('Sua transferência foi aprovada, mas não pôde ser executada: %s', v_msg),
              jsonb_build_object('transferencia_id', v_t.id));

      RETURN jsonb_build_object('success', false, 'code', COALESCE(NULLIF(v_code, ''), 'ERRO'),
        'message', format('A transferência foi aprovada, mas não pôde ser executada: %s', v_msg),
        'status', 'falha', 'lote_origem_id', v_t.lote_origem_id);
    END IF;

    INSERT INTO notificacoes (usuario_id, tipo, titulo, mensagem, metadados)
    SELECT DISTINCT capataz_id, 'transferencia_aprovada', 'Transferência concluída',
           'A transferência foi executada com sucesso.', jsonb_build_object('transferencia_id', v_t.id)
    FROM transferencias_aprovacoes WHERE transferencia_id = v_t.id;

    INSERT INTO notificacoes (usuario_id, tipo, titulo, mensagem, metadados)
    VALUES (v_t.usuario_id, 'transferencia_aprovada', 'Transferência concluída',
            'Sua transferência foi aprovada e executada.', jsonb_build_object('transferencia_id', v_t.id));

    RETURN v_res || jsonb_build_object('message', 'Transferência aprovada e concluída.');
  END IF;

  RETURN jsonb_build_object('success', true, 'code', 'APROVACAO_REGISTRADA',
    'message', 'Resposta registrada. Aguardando as outras aprovações.',
    'status', 'aguardando_aprovacao', 'lote_origem_id', v_t.lote_origem_id);

  EXCEPTION WHEN unique_violation THEN
    RETURN jsonb_build_object('success', false, 'code', 'CONFLITO_TENTE_NOVAMENTE',
      'message', 'O pasto de destino mudou enquanto você aprovava. Tente de novo.',
      'status', 'aguardando_aprovacao', 'lote_origem_id', v_t.lote_origem_id);
  END;
EXCEPTION
  WHEN deadlock_detected OR serialization_failure THEN
    RETURN public._resposta_conflito();
END;
$$;

CREATE OR REPLACE FUNCTION public.reverter_transferencia(p_transferencia_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid       uuid := auth.uid();
  v_role      text;
  v_farm      uuid;
  v_t         record;
  v_elem      jsonb;
  v_acao      text;
  v_pid       uuid;
  v_qtd       integer;
  v_sum       integer;
  v_lote      record;
  v_origem    record;
  v_msg       text;
  v_code      text;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_AUTENTICADO', 'message', 'Usuário não autenticado.');
  END IF;
  SELECT role, farm_id INTO v_role, v_farm FROM profiles WHERE id = v_uid;

  IF v_role IS DISTINCT FROM 'admin' THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Apenas administradores podem desfazer transferências.');
  END IF;

  SELECT * INTO v_t FROM transferencias WHERE id = p_transferencia_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_ENCONTRADO', 'message', 'Transferência não encontrada.');
  END IF;
  IF v_t.farm_id IS DISTINCT FROM v_farm THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Transferência de outra fazenda.');
  END IF;
  IF v_t.reverted_at IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'JA_DESFEITA', 'message', 'Esta transferência já foi desfeita.');
  END IF;
  IF v_t.status <> 'concluida' THEN
    RETURN jsonb_build_object('success', false, 'code', 'STATUS', 'message', 'Só é possível desfazer transferências concluídas.');
  END IF;

  SELECT COALESCE(sum((e->>'quantidade')::integer), 0) INTO v_sum FROM jsonb_array_elements(v_t.destinos) e;
  IF v_sum <> v_t.quantidade_total THEN
    RETURN jsonb_build_object('success', false, 'code', 'DESTINOS_INCONSISTENTES',
      'message', 'A soma dos destinos não confere com a quantidade total; não é seguro desfazer automaticamente.');
  END IF;

  -- Tudo ou nada: qualquer erro abaixo desfaz o que já foi mexido
  BEGIN
    -- 1. Destinos
    FOR v_elem IN SELECT value FROM jsonb_array_elements(v_t.destinos)
    LOOP
      v_pid  := (v_elem->>'pasture_destino_id')::uuid;
      v_qtd  := (v_elem->>'quantidade')::integer;
      v_acao := COALESCE(v_elem->>'acao', 'legado');

      IF v_acao = 'legado' THEN
        -- Transferência antiga (sem acao gravada): tira do lote ativo do pasto
        SELECT * INTO v_lote FROM lots
        WHERE pasture_id = v_pid AND arquivado_em IS NULL
        ORDER BY created_at DESC LIMIT 1 FOR UPDATE;
      ELSE
        SELECT * INTO v_lote FROM lots WHERE id = (v_elem->>'lote_destino_id')::uuid FOR UPDATE;
      END IF;

      IF v_lote.id IS NULL OR v_lote.arquivado_em IS NOT NULL THEN
        RAISE EXCEPTION 'O lote que recebeu os animais não está mais ativo.' USING HINT = 'LOTE_DESTINO';
      END IF;

      IF v_acao = 'movido' THEN
        IF v_lote.pasture_id IS DISTINCT FROM v_pid THEN
          RAISE EXCEPTION 'O lote "%" não está mais no pasto de destino.', v_lote.name USING HINT = 'LOTE_DESTINO';
        END IF;
        -- Só devolve o lote inteiro se ele ainda tem exatamente os animais movidos
        IF COALESCE(v_lote.animal_count, 0) <> v_qtd THEN
          RAISE EXCEPTION 'O lote "%" tem hoje % animais, mas a transferência moveu %. Entraram ou saíram animais depois (nascimento, morte ou outra transferência); acerte isso antes de desfazer.',
            v_lote.name, COALESCE(v_lote.animal_count, 0), v_qtd USING HINT = 'LOTE_MOVIDO_ALTERADO';
        END IF;
        IF EXISTS (SELECT 1 FROM lots WHERE pasture_id = v_t.pasture_origem_id AND arquivado_em IS NULL AND id <> v_lote.id) THEN
          RAISE EXCEPTION 'O pasto de origem já tem outro lote ativo. Transfira ou arquive esse lote antes de desfazer.'
            USING HINT = 'PASTO_ORIGEM_OCUPADO';
        END IF;
        UPDATE lots
        SET pasture_id = v_t.pasture_origem_id,
            name = COALESCE(v_t.lote_origem_nome, name)
        WHERE id = v_lote.id;
      ELSE
        IF COALESCE(v_lote.animal_count, 0) < v_qtd THEN
          RAISE EXCEPTION 'Não há animais suficientes no lote "%" para desfazer (há %, precisa de %).',
            v_lote.name, COALESCE(v_lote.animal_count, 0), v_qtd USING HINT = 'QUANTIDADE_DESTINO';
        END IF;

        UPDATE lots SET animal_count = animal_count - v_qtd WHERE id = v_lote.id;

        -- Lote criado por esta transferência, que ficou vazio e não tem outro histórico: arquiva
        IF v_acao = 'criado' AND v_lote.animal_count - v_qtd = 0
           AND NOT EXISTS (SELECT 1 FROM distributions WHERE lot_id = v_lote.id)
           AND NOT EXISTS (SELECT 1 FROM mortes WHERE lot_id = v_lote.id)
           AND NOT EXISTS (SELECT 1 FROM births WHERE lot_id = v_lote.id)
           AND NOT EXISTS (
             SELECT 1 FROM transferencias o
             WHERE o.id <> v_t.id AND (
               o.lote_origem_id = v_lote.id
               OR EXISTS (SELECT 1 FROM jsonb_array_elements(o.destinos) d WHERE d->>'lote_destino_id' = v_lote.id::text)))
        THEN
          UPDATE lots
          SET arquivado_em = now(), arquivado_por = v_uid, animais_ao_arquivar = 0,
              motivo_arquivamento = 'Transferência desfeita'
          WHERE id = v_lote.id;
        END IF;
      END IF;
    END LOOP;

    -- 2. Origem (se o lote foi movido, ele já voltou acima)
    IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_t.destinos) d WHERE d->>'acao' = 'movido') THEN
      IF v_t.lote_origem_id IS NOT NULL THEN
        SELECT * INTO v_origem FROM lots WHERE id = v_t.lote_origem_id FOR UPDATE;
        IF v_origem.id IS NULL THEN
          RAISE EXCEPTION 'O lote de origem não existe mais.' USING HINT = 'LOTE_ORIGEM_INVALIDO';
        END IF;

        IF v_origem.arquivado_em IS NOT NULL THEN
          IF NOT v_t.lote_origem_arquivado THEN
            RAISE EXCEPTION 'O lote de origem "%" foi arquivado depois da transferência. Desarquive-o antes de desfazer.', v_origem.name
              USING HINT = 'LOTE_ARQUIVADO';
          END IF;
          IF v_origem.pasture_id IS DISTINCT FROM v_t.pasture_origem_id THEN
            RAISE EXCEPTION 'O lote de origem não está mais no pasto de origem.' USING HINT = 'LOTE_ORIGEM_INVALIDO';
          END IF;
          IF EXISTS (SELECT 1 FROM lots WHERE pasture_id = v_t.pasture_origem_id AND arquivado_em IS NULL AND id <> v_origem.id) THEN
            RAISE EXCEPTION 'O pasto de origem já tem outro lote ativo. Transfira ou arquive esse lote antes de desfazer.'
              USING HINT = 'PASTO_ORIGEM_OCUPADO';
          END IF;
          UPDATE lots
          SET arquivado_em = NULL, arquivado_por = NULL, motivo_arquivamento = NULL,
              animal_count = v_origem.animais_ao_arquivar + v_t.quantidade_total,
              animais_ao_arquivar = 0
          WHERE id = v_origem.id;
        ELSE
          UPDATE lots SET animal_count = COALESCE(animal_count, 0) + v_t.quantidade_total WHERE id = v_origem.id;
        END IF;
      ELSE
        -- Transferência antiga: devolve ao lote ativo do pasto, ou cria um
        SELECT * INTO v_origem FROM lots
        WHERE pasture_id = v_t.pasture_origem_id AND arquivado_em IS NULL
        ORDER BY created_at DESC LIMIT 1 FOR UPDATE;
        IF v_origem.id IS NULL THEN
          INSERT INTO lots (pasture_id, animal_count, farm_id, name)
          SELECT p.id, v_t.quantidade_total, r.farm_id, 'Lote'
          FROM pastures p JOIN retiros r ON r.id = p.retiro_id
          WHERE p.id = v_t.pasture_origem_id;
        ELSE
          UPDATE lots SET animal_count = COALESCE(animal_count, 0) + v_t.quantidade_total WHERE id = v_origem.id;
        END IF;
      END IF;
    END IF;

    UPDATE transferencias SET reverted_at = now() WHERE id = p_transferencia_id;
  EXCEPTION
    WHEN raise_exception THEN
      GET STACKED DIAGNOSTICS v_msg = MESSAGE_TEXT, v_code = PG_EXCEPTION_HINT;
      RETURN jsonb_build_object('success', false, 'code', COALESCE(NULLIF(v_code, ''), 'ERRO'), 'message', v_msg);
    WHEN unique_violation THEN
      RETURN jsonb_build_object('success', false, 'code', 'PASTO_ORIGEM_OCUPADO',
        'message', 'O pasto de origem já tem outro lote ativo. Transfira ou arquive esse lote antes de desfazer.');
    WHEN deadlock_detected OR serialization_failure THEN
      RETURN public._resposta_conflito();
  END;

  RETURN jsonb_build_object(
    'success', true,
    'code', 'TRANSFERENCIA_DESFEITA',
    'message', 'Transferência desfeita com sucesso.',
    'transferencia_id', p_transferencia_id,
    'lote_origem_id', v_t.lote_origem_id
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.registrar_nascimento(
  p_idempotency_key text,
  p_farm_id uuid,
  p_pasture_id uuid,
  p_birth_date date,
  p_details jsonb,
  p_notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid       uuid := auth.uid();
  v_role      text;
  v_farm      uuid;
  v_nome      text;
  v_pasto     record;
  v_existente record;
  v_total     integer;
  v_breeds    uuid[];
  v_sexos     text[];
  v_lote      record;
  v_lot_id    uuid;
  v_birth_id  uuid;
  v_item      jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_AUTENTICADO', 'message', 'Usuário não autenticado.');
  END IF;
  SELECT role, farm_id, full_name INTO v_role, v_farm, v_nome FROM profiles WHERE id = v_uid;

  IF NULLIF(btrim(COALESCE(p_idempotency_key, '')), '') IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'Chave de idempotência não informada.');
  END IF;

  -- Reenvio: devolve o registro já gravado
  SELECT id, lot_id, farm_id INTO v_existente FROM births WHERE idempotency_key = p_idempotency_key;
  IF FOUND THEN
    IF v_existente.farm_id IS DISTINCT FROM v_farm THEN
      RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Registro de outra fazenda.');
    END IF;
    RETURN jsonb_build_object('success', true, 'code', 'IDEMPOTENT',
      'message', 'Nascimento já registrado anteriormente.',
      'birth_id', v_existente.id, 'lot_id', v_existente.lot_id);
  END IF;

  IF v_farm IS NULL OR p_farm_id IS DISTINCT FROM v_farm THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Você não tem permissão nesta fazenda.');
  END IF;
  IF v_role IS NULL OR v_role NOT IN ('admin', 'foreman', 'cowboy', 'controller') THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Seu cargo não pode registrar nascimentos.');
  END IF;
  IF p_birth_date IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'Informe a data do nascimento.');
  END IF;

  SELECT p.id, p.name, p.retiro_id INTO v_pasto
  FROM pastures p JOIN retiros r ON r.id = p.retiro_id
  WHERE p.id = p_pasture_id AND r.farm_id = v_farm;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_ENCONTRADO', 'message', 'Pasto não encontrado nesta fazenda.');
  END IF;

  IF v_role = 'foreman' AND NOT EXISTS (
    SELECT 1 FROM retiro_capatazes WHERE profile_id = v_uid AND retiro_id = v_pasto.retiro_id
  ) THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Você só pode registrar nascimentos nos retiros em que é capataz.');
  END IF;

  -- Detalhes: [{breed_id, sex:'macho'|'femea', quantity}]
  IF p_details IS NULL OR jsonb_typeof(p_details) <> 'array' OR jsonb_array_length(p_details) = 0 THEN
    RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'Informe ao menos uma raça, sexo e quantidade.');
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_details)
  LOOP
    BEGIN
      IF (v_item->>'breed_id')::uuid IS NULL
         OR COALESCE(v_item->>'sex', '') NOT IN ('macho', 'femea')
         OR (v_item->>'quantity')::integer IS NULL
         OR (v_item->>'quantity')::integer <= 0 THEN
        RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS',
          'message', 'Cada item precisa de raça, sexo (macho ou femea) e quantidade maior que zero.');
      END IF;
    EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN
      RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'Detalhe do nascimento com valor inválido.');
    END;
    IF NOT EXISTS (SELECT 1 FROM breeds WHERE id = (v_item->>'breed_id')::uuid AND farm_id = v_farm) THEN
      RETURN jsonb_build_object('success', false, 'code', 'DADOS_INVALIDOS', 'message', 'Raça não encontrada nesta fazenda.');
    END IF;
  END LOOP;

  SELECT sum((value->>'quantity')::integer),
         array_agg(DISTINCT (value->>'breed_id')::uuid),
         array_agg(DISTINCT value->>'sex')
  INTO v_total, v_breeds, v_sexos
  FROM jsonb_array_elements(p_details);

  -- Lote ativo do pasto, travado
  SELECT * INTO v_lote FROM lots
  WHERE pasture_id = p_pasture_id AND arquivado_em IS NULL
  ORDER BY created_at DESC LIMIT 1
  FOR UPDATE;

  IF v_lote.id IS NOT NULL THEN
    UPDATE lots
    SET animal_count = COALESCE(animal_count, 0) + v_total,
        breed_ids = ARRAY(SELECT DISTINCT b FROM unnest(COALESCE(breed_ids, '{}'::uuid[]) || v_breeds) AS b ORDER BY b)
    WHERE id = v_lote.id;
    v_lot_id := v_lote.id;
  ELSE
    INSERT INTO lots (farm_id, name, pasture_id, animal_count, animal_category, animal_sex, breed_ids)
    VALUES (v_farm, 'Bezerros - ' || v_pasto.name, p_pasture_id, v_total, 'bezerro',
            CASE WHEN array_length(v_sexos, 1) = 1 THEN v_sexos[1] END,
            ARRAY(SELECT DISTINCT b FROM unnest(v_breeds) AS b ORDER BY b))
    RETURNING id INTO v_lot_id;
  END IF;

  INSERT INTO births (farm_id, lot_id, pasture_id, birth_date, quantity, notes,
                      registered_by, registered_by_name, synced_at, idempotency_key)
  VALUES (v_farm, v_lot_id, p_pasture_id, p_birth_date, v_total, NULLIF(btrim(p_notes), ''),
          v_uid, COALESCE(NULLIF(btrim(v_nome), ''), 'Usuário'), now(), p_idempotency_key)
  RETURNING id INTO v_birth_id;

  -- Itens repetidos (mesma raça e sexo) são somados
  INSERT INTO birth_details (birth_id, breed_id, sex, quantity)
  SELECT v_birth_id, (value->>'breed_id')::uuid, value->>'sex', sum((value->>'quantity')::integer)
  FROM jsonb_array_elements(p_details)
  GROUP BY (value->>'breed_id')::uuid, value->>'sex';

  RETURN jsonb_build_object('success', true, 'code', 'NASCIMENTO_REGISTRADO',
    'message', format('Nascimento registrado: %s %s.', v_total, CASE WHEN v_total = 1 THEN 'bezerro' ELSE 'bezerros' END),
    'birth_id', v_birth_id, 'lot_id', v_lot_id);
EXCEPTION
  WHEN unique_violation THEN
    -- Corrida entre dois envios com a mesma chave
    SELECT id, lot_id INTO v_existente FROM births WHERE idempotency_key = p_idempotency_key;
    IF FOUND THEN
      RETURN jsonb_build_object('success', true, 'code', 'IDEMPOTENT',
        'message', 'Nascimento já registrado anteriormente.',
        'birth_id', v_existente.id, 'lot_id', v_existente.lot_id);
    END IF;
    -- Outra violação (ex.: dois "Bezerros" no mesmo pasto ao mesmo tempo)
    RETURN public._resposta_conflito();
  WHEN deadlock_detected OR serialization_failure THEN
    RETURN public._resposta_conflito();
END;
$$;

-- =============================================================================
-- 5. excluir_retiro
-- =============================================================================
CREATE OR REPLACE FUNCTION public.excluir_retiro(p_retiro_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
SET app.ajuste_lotes = 'on'
AS $$
DECLARE
  v_uid         uuid := auth.uid();
  v_role        text;
  v_farm        uuid;
  v_retiro      record;
  v_com_animais text[];
  v_historico   text[] := '{}';
  v_nomes       text[];
  v_pastos      integer;
  v_arquivados  integer;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_AUTENTICADO', 'message', 'Usuário não autenticado.');
  END IF;
  SELECT role, farm_id INTO v_role, v_farm FROM profiles WHERE id = v_uid;
  IF v_role IS DISTINCT FROM 'admin' OR v_farm IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Apenas administradores podem excluir retiros.');
  END IF;

  SELECT * INTO v_retiro FROM retiros WHERE id = p_retiro_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'code', 'NAO_ENCONTRADO', 'message', 'Retiro não encontrado.');
  END IF;
  IF v_retiro.farm_id IS DISTINCT FROM v_farm THEN
    RETURN jsonb_build_object('success', false, 'code', 'PERMISSAO_NEGADA', 'message', 'Este retiro não é da sua fazenda.');
  END IF;

  PERFORM 1 FROM pastures WHERE retiro_id = p_retiro_id FOR UPDATE;
  PERFORM 1 FROM lots l JOIN pastures p ON p.id = l.pasture_id
  WHERE p.retiro_id = p_retiro_id AND l.arquivado_em IS NULL
  FOR UPDATE OF l;

  SELECT array_agg(DISTINCT p.name ORDER BY p.name) INTO v_com_animais
  FROM lots l JOIN pastures p ON p.id = l.pasture_id
  WHERE p.retiro_id = p_retiro_id AND l.arquivado_em IS NULL AND COALESCE(l.animal_count, 0) > 0;

  IF v_com_animais IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'RETIRO_COM_ANIMAIS',
      'message', 'Estes pastos do retiro ainda têm animais: ' || array_to_string(v_com_animais, ', ') || '. Transfira os animais antes de excluir.',
      'pastos_com_animais', to_jsonb(v_com_animais));
  END IF;

  -- Histórico que a exclusão apagaria em cascata ou que a FK não deixa apagar
  SELECT array_agg(DISTINCT p.name ORDER BY p.name) INTO v_nomes
  FROM pastures p
  WHERE p.retiro_id = p_retiro_id
    AND (EXISTS (SELECT 1 FROM transferencias t WHERE t.pasture_origem_id = p.id)
         OR EXISTS (SELECT 1 FROM births b WHERE b.pasture_id = p.id));
  IF v_nomes IS NOT NULL THEN
    v_historico := v_historico || ('transferências ou nascimentos nos pastos ' || array_to_string(v_nomes, ', '));
  END IF;
  IF EXISTS (SELECT 1 FROM transferencias WHERE retiro_destino_id = p_retiro_id)
     OR EXISTS (SELECT 1 FROM transferencias_aprovacoes WHERE retiro_destino_id = p_retiro_id) THEN
    v_historico := v_historico || 'transferências com destino neste retiro'::text;
  END IF;
  IF EXISTS (SELECT 1 FROM pasture_assessments a JOIN pastures p ON p.id = a.pasture_id WHERE p.retiro_id = p_retiro_id) THEN
    v_historico := v_historico || 'avaliações de pastagem'::text;
  END IF;
  IF EXISTS (SELECT 1 FROM confinement_data WHERE retiro_id = p_retiro_id) THEN
    v_historico := v_historico || 'dados de confinamento'::text;
  END IF;
  IF EXISTS (SELECT 1 FROM replacement_data WHERE retiro_id = p_retiro_id) THEN
    v_historico := v_historico || 'dados de reposição'::text;
  END IF;

  IF cardinality(v_historico) > 0 THEN
    RETURN jsonb_build_object('success', false, 'code', 'RETIRO_COM_HISTORICO',
      'message', 'Este retiro tem histórico e não pode ser excluído: ' || array_to_string(v_historico, '; ') || '.',
      'historico', to_jsonb(v_historico));
  END IF;

  SELECT count(*) INTO v_pastos FROM pastures WHERE retiro_id = p_retiro_id;

  UPDATE lots l
  SET arquivado_em = now(), arquivado_por = v_uid, animal_count = 0, animais_ao_arquivar = 0,
      motivo_arquivamento = 'Retiro excluído'
  FROM pastures p
  WHERE p.id = l.pasture_id AND p.retiro_id = p_retiro_id AND l.arquivado_em IS NULL;
  GET DIAGNOSTICS v_arquivados = ROW_COUNT;

  -- Pastos, cochos e vínculos de capatazes saem em cascata
  DELETE FROM retiros WHERE id = p_retiro_id;

  RETURN jsonb_build_object('success', true, 'code', 'RETIRO_EXCLUIDO',
    'message', format('Retiro "%s" excluído (%s %s).', v_retiro.name, v_pastos, CASE WHEN v_pastos = 1 THEN 'pasto' ELSE 'pastos' END),
    'pastos_excluidos', v_pastos, 'lotes_arquivados', v_arquivados);
EXCEPTION
  WHEN foreign_key_violation THEN
    RETURN jsonb_build_object('success', false, 'code', 'RETIRO_COM_HISTORICO',
      'message', 'Este retiro tem registros ligados a ele e não pode ser excluído.');
  WHEN deadlock_detected OR serialization_failure THEN
    RETURN public._resposta_conflito();
END;
$$;

REVOKE ALL ON FUNCTION public.excluir_retiro(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.excluir_retiro(uuid) TO authenticated, service_role;

-- =============================================================================
-- 3. animal_count só muda por RPC
-- =============================================================================
CREATE OR REPLACE FUNCTION public._proteger_animal_count()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF COALESCE(current_setting('app.ajuste_lotes', true), '') <> 'on' THEN
    RAISE EXCEPTION 'A quantidade de animais do lote só muda por transferência, morte, nascimento ou ajuste de quantidade.'
      USING ERRCODE = 'insufficient_privilege',
            HINT = 'Use as funções do app (ajustar_quantidade_lote, registrar_morte, registrar_nascimento, executar_transferencia).';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public._proteger_animal_count() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS lots_animal_count_so_por_rpc ON public.lots;
CREATE TRIGGER lots_animal_count_so_por_rpc
  BEFORE UPDATE OF animal_count ON public.lots
  FOR EACH ROW
  WHEN (OLD.animal_count IS DISTINCT FROM NEW.animal_count)
  EXECUTE FUNCTION public._proteger_animal_count();

-- Todas as funções que mudam lots.animal_count (procurado no catálogo de produção
-- por prosrc com "lots" e "animal_count", mais as da 0034):
ALTER FUNCTION public._aplicar_transferencia(uuid) SET app.ajuste_lotes = 'on';
ALTER FUNCTION public.executar_transferencia(uuid, uuid, text, integer, jsonb, uuid, text, uuid, text, text, uuid, text, uuid) SET app.ajuste_lotes = 'on';
ALTER FUNCTION public.responder_aprovacao_transferencia(uuid, text, text, uuid, jsonb) SET app.ajuste_lotes = 'on';
ALTER FUNCTION public.reverter_transferencia(uuid) SET app.ajuste_lotes = 'on';
ALTER FUNCTION public.registrar_nascimento(text, uuid, uuid, date, jsonb, text) SET app.ajuste_lotes = 'on';
ALTER FUNCTION public.reverter_nascimento(uuid) SET app.ajuste_lotes = 'on';
ALTER FUNCTION public.ajustar_quantidade_lote(uuid, integer, text) SET app.ajuste_lotes = 'on';
ALTER FUNCTION public.excluir_pastures(uuid[]) SET app.ajuste_lotes = 'on';
ALTER FUNCTION public.desarquivar_lote(uuid) SET app.ajuste_lotes = 'on';
ALTER FUNCTION public.excluir_lote(uuid, text, boolean) SET app.ajuste_lotes = 'on';
ALTER FUNCTION public.registrar_morte(uuid, uuid, integer, date, text, uuid, text, text, text, text) SET app.ajuste_lotes = 'on';
ALTER FUNCTION public.registrar_morte(uuid, uuid, integer, date, text, uuid, text, text, text, text, uuid, text) SET app.ajuste_lotes = 'on';
ALTER FUNCTION public.reverter_morte(uuid) SET app.ajuste_lotes = 'on';

-- =============================================================================
-- 4C. anon não escreve em nenhuma tabela (SELECT fica como está)
-- =============================================================================
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON ALL TABLES IN SCHEMA public FROM anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLES FROM anon;

-- =============================================================================
-- 4D. search_path fixo em toda função do public que ainda não tem
-- (em produção, depois da 0037: limpar_bloqueios_expirados,
--  update_pasture_assessments_updated_at, update_updated_at_column; as demais
--  da lista do catálogo foram redefinidas acima ou removidas)
-- =============================================================================
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT p.oid::regprocedure AS fn
    FROM pg_proc p
    WHERE p.pronamespace = 'public'::regnamespace
      AND p.prokind = 'f'
      AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = p.oid AND d.deptype = 'e')
      AND NOT EXISTS (SELECT 1 FROM unnest(COALESCE(p.proconfig, '{}')) c WHERE c LIKE 'search_path=%')
  LOOP
    EXECUTE format('ALTER FUNCTION %s SET search_path = public, pg_temp', r.fn);
    RAISE NOTICE 'search_path fixado em %', r.fn;
  END LOOP;
END $$;
