-- =============================================================================
-- 20261127120000_plano_tatico — Plano tático: sistemas de terminação e entradas planejadas (issue #135)
-- =============================================================================
--
-- NÃO aplicada em produção. Só com autorização explícita do dono (como a 0040/0041).
-- Testada na réplica local: supabase/tests/replica_local/montar.sh
--   (teste: supabase/tests/plano_tatico.sql). Vocabulário em GLOSSARY.md.
-- Contrato das colunas: src/features/plano-tatico/types.ts.
--
-- O que faz:
--   1. Tabela sistemas_terminacao (por fazenda; nome único sem diferenciar maiúsculas).
--   2. Tabela entradas_planejadas (por fazenda; sistema obrigatório, retiro opcional).
--   3. Triggers: sistema e retiro da entrada são da mesma fazenda da entrada; a fazenda
--      não muda depois (nas duas tabelas); autor e criação não mudam; updated_at.
--   4. RLS: lê admin/controller/foreman da fazenda; grava só admin/controller; anon nada.
--   5. Semeadura dos 4 sistemas padrão em todas as fazendas e em toda fazenda nova.
--   6. pacote_de_campo leva sistemas_terminacao e entradas_planejadas (só para quem lê).
--   7. Categoria "boi": produção NÃO tem CHECK em lots.animal_category (consultado em
--      27/11/2026: os CHECKs de lots são só animal_count, animais_ao_arquivar,
--      animal_sex e arquivado_sem_animais). A lista de categorias vive só no app,
--      então não há nada a ampliar aqui.
--
-- Decisão sobre a chave estrangeira entradas_planejadas.sistema_id: NO ACTION (o padrão),
-- não RESTRICT. Para quem apaga um sistema com entradas o efeito é o mesmo (erro 23503),
-- mas NO ACTION confere no fim do comando; com RESTRICT, apagar a FAZENDA (que apaga em
-- cascata sistemas e entradas no mesmo comando) poderia falhar conforme a ordem da cascata.
--
-- Limites (os mesmos de src/features/plano-tatico/lib/limites.ts): dias 1–1000,
-- cabeças e capacidade 1–1.000.000, datas de 2000 a 2100.
--
-- Idempotente: pode ser reaplicada (IF NOT EXISTS, CREATE OR REPLACE, DROP ... IF EXISTS,
-- ON CONFLICT DO NOTHING).
-- =============================================================================

SET search_path = public;

-- ─── 1. Sistemas de terminação ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.sistemas_terminacao (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  farm_id     uuid        NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
  nome        text        NOT NULL,
  dias_padrao integer     NULL,
  capacidade  integer     NULL,
  ativo       boolean     NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sistemas_terminacao_nome_nao_vazio  CHECK (btrim(nome) <> ''),
  CONSTRAINT sistemas_terminacao_dias_positivo   CHECK (dias_padrao BETWEEN 1 AND 1000),
  CONSTRAINT sistemas_terminacao_capacidade_positiva CHECK (capacidade BETWEEN 1 AND 1000000)
);

COMMENT ON TABLE public.sistemas_terminacao IS
  'Sistemas de terminação da fazenda (Plano tático, issue #135). Nome único por fazenda sem diferenciar maiúsculas; desativar em vez de apagar quando já há entradas.';
COMMENT ON COLUMN public.sistemas_terminacao.dias_padrao IS 'Dias de terminação sugeridos ao lançar uma entrada (opcional).';
COMMENT ON COLUMN public.sistemas_terminacao.capacidade IS 'Máximo de cabeças ao mesmo tempo; passar dela é só alerta (opcional).';

-- Nome único por fazenda, sem diferenciar maiúsculas (também atende consultas por farm_id)
CREATE UNIQUE INDEX IF NOT EXISTS sistemas_terminacao_farm_nome_uidx
  ON public.sistemas_terminacao (farm_id, lower(nome));

-- ─── 2. Entradas planejadas ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.entradas_planejadas (
  id                uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  farm_id           uuid        NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
  -- NO ACTION (ver cabeçalho): apagar sistema com entradas → 23503
  sistema_id        uuid        NOT NULL REFERENCES public.sistemas_terminacao(id),
  retiro_id         uuid        NULL REFERENCES public.retiros(id) ON DELETE SET NULL,
  data_entrada      date        NOT NULL,
  cabecas           integer     NOT NULL,
  dias              integer     NOT NULL,
  categoria         text        NULL,
  sexo              text        NULL,
  peso_entrada_kg   numeric     NULL,
  gmd_kg            numeric     NULL,
  observacao        text        NULL,
  situacao          text        NOT NULL DEFAULT 'planejada',
  data_entrada_real date        NULL,
  cabecas_reais     integer     NULL,
  criado_por        uuid        NULL DEFAULT auth.uid(),
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT entradas_planejadas_cabecas_positivo   CHECK (cabecas BETWEEN 1 AND 1000000),
  CONSTRAINT entradas_planejadas_dias_positivo      CHECK (dias BETWEEN 1 AND 1000),
  CONSTRAINT entradas_planejadas_sexo_valido        CHECK (sexo IN ('macho', 'femea')),
  CONSTRAINT entradas_planejadas_peso_positivo      CHECK (peso_entrada_kg > 0),
  CONSTRAINT entradas_planejadas_gmd_positivo       CHECK (gmd_kg > 0),
  CONSTRAINT entradas_planejadas_situacao_valida    CHECK (situacao IN ('planejada', 'realizada', 'cancelada')),
  CONSTRAINT entradas_planejadas_cabecas_reais_positivo CHECK (cabecas_reais BETWEEN 1 AND 1000000),
  -- Datas plausíveis (um ano digitado errado sumiria do cronograma)
  CONSTRAINT entradas_planejadas_data_plausivel
    CHECK (data_entrada BETWEEN DATE '2000-01-01' AND DATE '2100-12-31'),
  CONSTRAINT entradas_planejadas_data_real_plausivel
    CHECK (data_entrada_real BETWEEN DATE '2000-01-01' AND DATE '2100-12-31'),
  -- Realizada guarda o planejado E o que aconteceu: data e cabeças reais obrigatórias
  CONSTRAINT entradas_planejadas_realizada_com_dados_reais
    CHECK (situacao <> 'realizada' OR (data_entrada_real IS NOT NULL AND cabecas_reais IS NOT NULL))
);

COMMENT ON TABLE public.entradas_planejadas IS
  'Entradas planejadas do Plano tático (issue #135). Saída para abate = data de entrada + dias (calculada no app). Não mexe no rebanho.';
COMMENT ON COLUMN public.entradas_planejadas.dias IS 'Dias de terminação desta entrada.';
COMMENT ON COLUMN public.entradas_planejadas.categoria IS 'Mesma lista de categorias do rebanho (lots.animal_category), mantida no app.';
COMMENT ON COLUMN public.entradas_planejadas.gmd_kg IS 'Ganho médio diário esperado, em kg/dia.';

-- (farm_id, data_entrada) também atende consultas só por farm_id (prefixo do índice)
CREATE INDEX IF NOT EXISTS entradas_planejadas_farm_data_idx ON public.entradas_planejadas (farm_id, data_entrada);
-- Para as chaves estrangeiras (apagar sistema / retiro sem varrer a tabela)
CREATE INDEX IF NOT EXISTS entradas_planejadas_sistema_idx ON public.entradas_planejadas (sistema_id);
CREATE INDEX IF NOT EXISTS entradas_planejadas_retiro_idx  ON public.entradas_planejadas (retiro_id) WHERE retiro_id IS NOT NULL;

-- ─── 3. Triggers de consistência e updated_at ───────────────────────────────
-- Sistemas: a fazenda não muda; created_at também não.
CREATE OR REPLACE FUNCTION public.sistemas_terminacao_consistencia()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.farm_id IS DISTINCT FROM OLD.farm_id THEN
    RAISE EXCEPTION 'A fazenda de um sistema de terminação não pode ser trocada.'
      USING ERRCODE = 'check_violation', HINT = 'FAZENDA_IMUTAVEL';
  END IF;
  NEW.created_at := OLD.created_at;
  RETURN NEW;
END;
$$;

-- Entradas: sistema e retiro da mesma fazenda; fazenda, autor e criação não mudam.
-- SECURITY DEFINER para enxergar o sistema/retiro mesmo fora da RLS de quem grava e
-- recusar com a mesma mensagem (sem revelar nada da outra fazenda). Sistema ou retiro
-- inexistente fica para a chave estrangeira (23503).
CREATE OR REPLACE FUNCTION public.entradas_planejadas_consistencia()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_farm uuid;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.farm_id IS DISTINCT FROM OLD.farm_id THEN
      RAISE EXCEPTION 'A fazenda de uma entrada planejada não pode ser trocada.'
        USING ERRCODE = 'check_violation', HINT = 'FAZENDA_IMUTAVEL';
    END IF;
    NEW.criado_por := OLD.criado_por;
    NEW.created_at := OLD.created_at;
  ELSE
    -- Autor é quem está logado (sem sessão, p.ex. service_role, vale o informado)
    NEW.criado_por := coalesce(auth.uid(), NEW.criado_por);
  END IF;

  SELECT s.farm_id INTO v_farm FROM sistemas_terminacao s WHERE s.id = NEW.sistema_id;
  IF FOUND AND v_farm IS DISTINCT FROM NEW.farm_id THEN
    RAISE EXCEPTION 'O sistema de terminação não é desta fazenda.'
      USING ERRCODE = 'check_violation', HINT = 'SISTEMA_DE_OUTRA_FAZENDA';
  END IF;

  IF NEW.retiro_id IS NOT NULL THEN
    SELECT r.farm_id INTO v_farm FROM retiros r WHERE r.id = NEW.retiro_id;
    IF FOUND AND v_farm IS DISTINCT FROM NEW.farm_id THEN
      RAISE EXCEPTION 'O retiro não é desta fazenda.'
        USING ERRCODE = 'check_violation', HINT = 'RETIRO_DE_OUTRA_FAZENDA';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- Funções de trigger: ninguém chama direto
REVOKE ALL ON FUNCTION public.sistemas_terminacao_consistencia() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.entradas_planejadas_consistencia() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS sistemas_terminacao_consistencia ON public.sistemas_terminacao;
CREATE TRIGGER sistemas_terminacao_consistencia
  BEFORE UPDATE ON public.sistemas_terminacao
  FOR EACH ROW EXECUTE FUNCTION public.sistemas_terminacao_consistencia();

DROP TRIGGER IF EXISTS sistemas_terminacao_updated_at ON public.sistemas_terminacao;
CREATE TRIGGER sistemas_terminacao_updated_at
  BEFORE UPDATE ON public.sistemas_terminacao
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS entradas_planejadas_consistencia ON public.entradas_planejadas;
CREATE TRIGGER entradas_planejadas_consistencia
  BEFORE INSERT OR UPDATE ON public.entradas_planejadas
  FOR EACH ROW EXECUTE FUNCTION public.entradas_planejadas_consistencia();

DROP TRIGGER IF EXISTS entradas_planejadas_updated_at ON public.entradas_planejadas;
CREATE TRIGGER entradas_planejadas_updated_at
  BEFORE UPDATE ON public.entradas_planejadas
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ─── 4. RLS e privilégios ────────────────────────────────────────────────────
-- Leitura: admin, controller e foreman da fazenda (o capataz vê o plano inteiro, não
-- só os retiros dele). Escrita: admin e controller. Mesmo padrão da 0042/0045.
ALTER TABLE public.sistemas_terminacao ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.entradas_planejadas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Plano tático: leitura de sistemas" ON public.sistemas_terminacao;
CREATE POLICY "Plano tático: leitura de sistemas" ON public.sistemas_terminacao
  AS PERMISSIVE FOR SELECT TO authenticated
  USING (farm_id = public.get_user_farm_id(auth.uid())
         AND public.get_user_role(auth.uid()) IN ('admin', 'controller', 'foreman'));

DROP POLICY IF EXISTS "Plano tático: inclui sistemas" ON public.sistemas_terminacao;
CREATE POLICY "Plano tático: inclui sistemas" ON public.sistemas_terminacao
  AS PERMISSIVE FOR INSERT TO authenticated
  WITH CHECK (farm_id = public.get_user_farm_id(auth.uid())
              AND public.get_user_role(auth.uid()) IN ('admin', 'controller'));

DROP POLICY IF EXISTS "Plano tático: altera sistemas" ON public.sistemas_terminacao;
CREATE POLICY "Plano tático: altera sistemas" ON public.sistemas_terminacao
  AS PERMISSIVE FOR UPDATE TO authenticated
  USING (farm_id = public.get_user_farm_id(auth.uid())
         AND public.get_user_role(auth.uid()) IN ('admin', 'controller'))
  WITH CHECK (farm_id = public.get_user_farm_id(auth.uid())
              AND public.get_user_role(auth.uid()) IN ('admin', 'controller'));

DROP POLICY IF EXISTS "Plano tático: apaga sistemas" ON public.sistemas_terminacao;
CREATE POLICY "Plano tático: apaga sistemas" ON public.sistemas_terminacao
  AS PERMISSIVE FOR DELETE TO authenticated
  USING (farm_id = public.get_user_farm_id(auth.uid())
         AND public.get_user_role(auth.uid()) IN ('admin', 'controller'));

DROP POLICY IF EXISTS "Plano tático: leitura de entradas" ON public.entradas_planejadas;
CREATE POLICY "Plano tático: leitura de entradas" ON public.entradas_planejadas
  AS PERMISSIVE FOR SELECT TO authenticated
  USING (farm_id = public.get_user_farm_id(auth.uid())
         AND public.get_user_role(auth.uid()) IN ('admin', 'controller', 'foreman'));

DROP POLICY IF EXISTS "Plano tático: inclui entradas" ON public.entradas_planejadas;
CREATE POLICY "Plano tático: inclui entradas" ON public.entradas_planejadas
  AS PERMISSIVE FOR INSERT TO authenticated
  WITH CHECK (farm_id = public.get_user_farm_id(auth.uid())
              AND public.get_user_role(auth.uid()) IN ('admin', 'controller'));

DROP POLICY IF EXISTS "Plano tático: altera entradas" ON public.entradas_planejadas;
CREATE POLICY "Plano tático: altera entradas" ON public.entradas_planejadas
  AS PERMISSIVE FOR UPDATE TO authenticated
  USING (farm_id = public.get_user_farm_id(auth.uid())
         AND public.get_user_role(auth.uid()) IN ('admin', 'controller'))
  WITH CHECK (farm_id = public.get_user_farm_id(auth.uid())
              AND public.get_user_role(auth.uid()) IN ('admin', 'controller'));

DROP POLICY IF EXISTS "Plano tático: apaga entradas" ON public.entradas_planejadas;
CREATE POLICY "Plano tático: apaga entradas" ON public.entradas_planejadas
  AS PERMISSIVE FOR DELETE TO authenticated
  USING (farm_id = public.get_user_farm_id(auth.uid())
         AND public.get_user_role(auth.uid()) IN ('admin', 'controller'));

-- Privilégios: anon nada; authenticated só o CRUD (a RLS filtra); service_role tudo.
-- (O Supabase dá ALL a anon/authenticated em tabela nova de public por privilégio padrão.)
REVOKE ALL ON TABLE public.sistemas_terminacao FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.entradas_planejadas FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.sistemas_terminacao TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.entradas_planejadas TO authenticated;
GRANT ALL ON TABLE public.sistemas_terminacao TO service_role;
GRANT ALL ON TABLE public.entradas_planejadas TO service_role;

-- ─── 5. Semeadura dos quatro sistemas padrão ────────────────────────────────
-- Sem dias padrão nem capacidade. Se a fazenda já tiver um com o mesmo nome (qualquer
-- caixa), não duplica.
CREATE OR REPLACE FUNCTION public.semear_sistemas_terminacao()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.sistemas_terminacao (farm_id, nome)
  SELECT NEW.id, s.nome
  FROM (VALUES ('Confinamento'), ('Semiconfinamento'), ('Sequestro'), ('Terminação a pasto')) AS s(nome)
  ON CONFLICT (farm_id, lower(nome)) DO NOTHING;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.semear_sistemas_terminacao() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS farms_semeia_sistemas_terminacao ON public.farms;
CREATE TRIGGER farms_semeia_sistemas_terminacao
  AFTER INSERT ON public.farms
  FOR EACH ROW EXECUTE FUNCTION public.semear_sistemas_terminacao();

-- Fazendas que já existem
INSERT INTO public.sistemas_terminacao (farm_id, nome)
SELECT f.id, s.nome
FROM public.farms f
CROSS JOIN (VALUES ('Confinamento'), ('Semiconfinamento'), ('Sequestro'), ('Terminação a pasto')) AS s(nome)
ON CONFLICT (farm_id, lower(nome)) DO NOTHING;

-- ─── 6. pacote_de_campo ──────────────────────────────────────────────────────
-- Partiu da definição ATUAL de produção (consultada em 27/11/2026 com
-- pg_get_functiondef; idêntica ao corpo da 0041). Só ACRESCENTA duas chaves, ambas
-- sempre array (nunca null), com as linhas inteiras da fazenda:
--   * sistemas_terminacao   (ativos e inativos)
--   * entradas_planejadas   (todas as situações, sem janela de datas)
-- Mesma visibilidade da RLS: admin/controller/foreman recebem; os demais papéis, '[]'.
-- `versao` continua 1 (no app as duas chaves são opcionais, como as da 0041).
CREATE OR REPLACE FUNCTION public.pacote_de_campo(p_farm_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid        uuid := auth.uid();
  v_perfil     record;
  v_capataz    boolean;
  v_adm        boolean;
  v_le_plano   boolean;
  v_retiros    uuid[];
  v_dist_desde timestamptz := now() - interval '60 days';
  v_mort_desde date        := (now() - interval '365 days')::date;
  v_nasc_desde date        := (now() - interval '365 days')::date;
  v_tran_desde timestamptz := now() - interval '90 days';
  v_bat_desde  date        := (now() - interval '365 days')::date;
  v_mov_desde  timestamptz := now() - interval '90 days';
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Usuário não autenticado.' USING HINT = 'NAO_AUTENTICADO';
  END IF;

  SELECT id, role, farm_id, full_name INTO v_perfil FROM profiles WHERE id = v_uid;
  IF v_perfil.farm_id IS NULL OR p_farm_id IS NULL OR v_perfil.farm_id <> p_farm_id THEN
    RAISE EXCEPTION 'Você não tem permissão nesta fazenda.' USING HINT = 'PERMISSAO_NEGADA';
  END IF;

  -- Mesmo critério das policies: role nulo conta como "não é capataz"
  v_capataz := v_perfil.role IS NOT DISTINCT FROM 'foreman';
  v_adm     := v_perfil.role IN ('admin', 'controller');
  -- Plano tático: mesmo critério da policy de SELECT; role nulo não lê
  v_le_plano := coalesce(v_perfil.role IN ('admin', 'controller', 'foreman'), false);

  -- Retiros vinculados ao usuário (nesta fazenda)
  SELECT coalesce(array_agg(rc.retiro_id ORDER BY rc.retiro_id), '{}')
  INTO v_retiros
  FROM retiro_capatazes rc
  JOIN retiros r ON r.id = rc.retiro_id AND r.farm_id = p_farm_id
  WHERE rc.profile_id = v_uid;

  RETURN jsonb_build_object(
    'versao',    1,
    'gerado_em', now(),
    'farm_id',   p_farm_id,
    'user_id',   v_uid,
    'perfil', jsonb_build_object(
      'id',         v_perfil.id,
      'role',       v_perfil.role,
      'farm_id',    v_perfil.farm_id,
      'full_name',  v_perfil.full_name,
      'retiro_ids', to_jsonb(v_retiros)
    ),
    'janelas', jsonb_build_object(
      'distribuicoes_desde',  v_dist_desde,
      'mortes_desde',         v_mort_desde,
      'nascimentos_desde',    v_nasc_desde,
      'transferencias_desde', v_tran_desde,
      'batidas_desde',            v_bat_desde,
      'estoque_movimentos_desde', v_mov_desde
    ),

    'farms', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM farms t WHERE t.id = p_farm_id
    ),

    -- Inclui os arquivados
    'lots', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM lots t
      WHERE t.farm_id = p_farm_id
        AND (NOT v_capataz OR EXISTS (
          SELECT 1 FROM pastures p JOIN retiro_capatazes rc ON rc.retiro_id = p.retiro_id
          WHERE p.id = t.pasture_id AND rc.profile_id = v_uid))
    ),

    'pastures', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM pastures t
      JOIN retiros r ON r.id = t.retiro_id AND r.farm_id = p_farm_id
      WHERE NOT v_capataz OR EXISTS (
        SELECT 1 FROM retiro_capatazes rc WHERE rc.retiro_id = t.retiro_id AND rc.profile_id = v_uid)
    ),

    'retiros', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM retiros t WHERE t.farm_id = p_farm_id
    ),

    'supplements', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM supplements t WHERE t.farm_id = p_farm_id
    ),

    'breeds', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM breeds t WHERE t.farm_id = p_farm_id
    ),

    'profiles', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM (SELECT pr.id, pr.farm_id, pr.role, pr.full_name, pr.created_at
            FROM profiles pr WHERE pr.farm_id = p_farm_id) t
    ),

    'retiro_capatazes', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM retiro_capatazes t
      WHERE t.profile_id = v_uid
         OR EXISTS (SELECT 1 FROM retiros r WHERE r.id = t.retiro_id AND r.farm_id = p_farm_id)
    ),

    -- Segue o pasto atual do lote (como a policy); últimos 60 dias
    'distribuicoes', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM distributions t
      WHERE t.delivery_date >= v_dist_desde
        AND EXISTS (
          SELECT 1 FROM lots l LEFT JOIN pastures p ON p.id = l.pasture_id
          WHERE l.id = t.lot_id AND l.farm_id = p_farm_id
            AND (NOT v_capataz OR EXISTS (
              SELECT 1 FROM retiro_capatazes rc WHERE rc.retiro_id = p.retiro_id AND rc.profile_id = v_uid)))
    ),

    'mortes', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM mortes t WHERE t.farm_id = p_farm_id AND t.death_date >= v_mort_desde
    ),

    -- Cada nascimento leva as birth_details dele
    'nascimentos', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*) || jsonb_build_object('details', (
               SELECT coalesce(jsonb_agg(to_jsonb(d.*)), '[]'::jsonb)
               FROM birth_details d WHERE d.birth_id = t.id))), '[]'::jsonb)
      FROM births t WHERE t.farm_id = p_farm_id AND t.birth_date >= v_nasc_desde
    ),

    -- transferencias_select_policy; últimos 90 dias
    'transferencias', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM transferencias t
      WHERE t.farm_id = p_farm_id
        AND t.created_at >= v_tran_desde
        AND (
          v_adm
          OR t.usuario_id = v_uid
          OR EXISTS (SELECT 1 FROM pastures p JOIN retiro_capatazes rc ON rc.retiro_id = p.retiro_id
                     WHERE p.id = t.pasture_origem_id AND rc.profile_id = v_uid)
          OR EXISTS (SELECT 1 FROM jsonb_array_elements(t.destinos) d(value)
                     JOIN pastures p ON p.id = (d.value ->> 'pasture_destino_id')::uuid
                     JOIN retiro_capatazes rc ON rc.retiro_id = p.retiro_id
                     WHERE rc.profile_id = v_uid)
          OR EXISTS (SELECT 1 FROM retiro_capatazes rc
                     WHERE rc.retiro_id = t.retiro_destino_id AND rc.profile_id = v_uid)
        )
    ),

    -- Mesma função que o app chamava online (já filtra fazenda e capataz por auth.uid())
    'pastos_disponiveis', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM public.listar_pastures_disponiveis(p_farm_id) t
    ),

    'pasture_assessments', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM pasture_assessments t WHERE t.farm_id = p_farm_id
    ),

    'confinement_data', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM confinement_data t WHERE t.farm_id = p_farm_id
    ),

    'replacement_data', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM replacement_data t WHERE t.farm_id = p_farm_id
    ),

    -- ─── Fabricação e estoque (0041) ───────────────────────────────────────
    -- Insumos: completo
    'supplement_ingredients', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM supplement_ingredients t WHERE t.farm_id = p_farm_id
    ),

    -- Fórmulas dos suplementos da fazenda: completo
    'supplement_formulas', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM supplement_formulas t
      WHERE t.supplement_id IN (SELECT s.id FROM supplements s WHERE s.farm_id = p_farm_id)
    ),

    -- Batidas dos últimos 365 dias (batch_date)
    'supplement_batches', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM supplement_batches t
      WHERE t.farm_id = p_farm_id AND t.batch_date >= v_bat_desde
    ),

    -- Insumos usados só pelas batidas que entraram no pacote
    'supplement_batch_ingredients', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM supplement_batch_ingredients t
      JOIN supplement_batches b ON b.id = t.batch_id
      WHERE b.farm_id = p_farm_id AND b.batch_date >= v_bat_desde
    ),

    -- Movimentos de estoque dos últimos 90 dias (created_at)
    'estoque_movimentos', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM estoque_movimentos t
      WHERE t.farm_id = p_farm_id AND t.created_at >= v_mov_desde
    ),

    -- ─── Plano tático ───────────────────────────────────────────────
    -- Sistemas da fazenda (ativos e inativos); '[]' para quem não lê o plano
    'sistemas_terminacao', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM sistemas_terminacao t WHERE v_le_plano AND t.farm_id = p_farm_id
    ),

    -- Entradas da fazenda, todas as situações e datas; '[]' para quem não lê o plano
    'entradas_planejadas', (
      SELECT coalesce(jsonb_agg(to_jsonb(t.*)), '[]'::jsonb)
      FROM entradas_planejadas t WHERE v_le_plano AND t.farm_id = p_farm_id
    )
  );
END;
$$;

COMMENT ON FUNCTION public.pacote_de_campo(uuid) IS
  'Pacote de campo (versao 1, com fabricação e estoque desde a 0041 e Plano tático desde a 20261127120000_plano_tatico): todos os dados que o app grava no banco local para trabalhar dias sem sinal. Mesma visibilidade das policies de SELECT.';

REVOKE ALL ON FUNCTION public.pacote_de_campo(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pacote_de_campo(uuid) TO authenticated;
