-- Funções de produção que a 0039 remove ou corrige (pg_get_functiondef em
-- 17/11/2026, só leitura). Só para testes locais. NÃO rodar em produção.

SET search_path = public;

CREATE OR REPLACE FUNCTION public._migration_export_lots()
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  result text;
BEGIN
  SELECT string_agg('INSERT INTO _migration.app_sal_lots (id, farm_id, name, pasture_id, supplement_id, animal_count, created_at) VALUES (' || 
    quote_literal(id) || ', ' || quote_literal(farm_id) || ', ' || COALESCE(quote_literal(name), 'NULL') || ', ' || 
    COALESCE(quote_literal(pasture_id), 'NULL') || ', ' || COALESCE(quote_literal(supplement_id), 'NULL') || ', ' || 
    COALESCE(animal_count::text, 'NULL') || ', ' || quote_literal(created_at) || ');', E'\n') INTO result
  FROM public.lots;
  RETURN result;
END;
$function$
;

CREATE OR REPLACE FUNCTION public._migration_export_notificacoes()
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  result text;
BEGIN
  SELECT string_agg('INSERT INTO _migration.app_sal_notificacoes (id, usuario_id, tipo, titulo, mensagem, metadados, lida, created_at) VALUES (' || 
    quote_literal(id) || ', ' || quote_literal(usuario_id) || ', ' || COALESCE(quote_literal(tipo), 'NULL') || ', ' || 
    COALESCE(quote_literal(titulo), 'NULL') || ', ' || COALESCE(quote_literal(mensagem), 'NULL') || ', ' || 
    CASE WHEN metadados IS NULL THEN 'NULL' ELSE quote_literal(metadados::text) || '::jsonb' END || ', ' || 
    CASE WHEN lida THEN 'TRUE' ELSE 'FALSE' END || ', ' || quote_literal(created_at) || ');', E'\n') INTO result
  FROM public.notificacoes;
  RETURN result;
END;
$function$
;

CREATE OR REPLACE FUNCTION public._migration_export_transferencias_aprovacoes()
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  result text;
BEGIN
  SELECT string_agg('INSERT INTO _migration.app_sal_transferencias_aprovacoes (id, transferencia_id, retiro_destino_id, capataz_id, status, resposta_motivo, respondido_em, respondido_por, created_at) VALUES (' || 
    quote_literal(id) || ', ' || quote_literal(transferencia_id) || ', ' || 
    COALESCE(quote_literal(retiro_destino_id), 'NULL') || ', ' || 
    COALESCE(quote_literal(capataz_id), 'NULL') || ', ' || 
    COALESCE(quote_literal(status), 'NULL') || ', ' || 
    COALESCE(quote_literal(resposta_motivo), 'NULL') || ', ' || 
    COALESCE(quote_literal(respondido_em::text), 'NULL') || '::timestamptz, ' || 
    COALESCE(quote_literal(respondido_por), 'NULL') || ', ' || 
    quote_literal(created_at) || ');', E'\n') INTO result
  FROM public.transferencias_aprovacoes;
  RETURN result;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.criar_bloqueio_pasture(p_pasture_id uuid, p_usuario_id uuid, p_usuario_nome character varying)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_bloqueio RECORD;
BEGIN
  -- Verificar se pasture existe
  IF NOT EXISTS (SELECT 1 FROM pastures WHERE id = p_pasture_id) THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'PASTURE_INVALIDO',
      'message', 'Pasture nao existe'
    );
  END IF;

  -- Verificar se ja existe bloqueio de outro usuario
  SELECT * INTO v_bloqueio FROM pasture_bloqueios
  WHERE pasture_id = p_pasture_id AND expira_em > NOW();

  IF v_bloqueio IS NOT NULL AND v_bloqueio.usuario_id != p_usuario_id THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'PASTURE_BLOQUEADO',
      'message', format('Pasture bloqueado por %s ate %s', v_bloqueio.usuario_nome, to_char(v_bloqueio.expira_em, 'HH24:MI'))
    );
  END IF;

  -- Criar ou atualizar bloqueio (5 minutos)
  INSERT INTO pasture_bloqueios (pasture_id, usuario_id, usuario_nome, expira_em)
  VALUES (p_pasture_id, p_usuario_id, p_usuario_nome, NOW() + INTERVAL '5 minutes')
  ON CONFLICT (pasture_id)
  DO UPDATE SET
    usuario_id = EXCLUDED.usuario_id,
    usuario_nome = EXCLUDED.usuario_nome,
    bloqueado_em = NOW(),
    expira_em = EXCLUDED.expira_em;

  RETURN jsonb_build_object(
    'success', true,
    'code', 'BLOQUEIO_CRIADO',
    'message', 'Bloqueio criado com sucesso',
    'expira_em', to_char(NOW() + INTERVAL '5 minutes', 'HH24:MI')
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.listar_mortes(p_farm_id uuid)
 RETURNS TABLE(id uuid, farm_id uuid, lot_id uuid, quantity integer, death_date date, cause character varying, cause_details character varying, notes text, registered_by uuid, registered_by_name character varying, created_at timestamp with time zone, synced_at timestamp with time zone, lot_name text, lot_pasture_id uuid, breed_id uuid, sex text)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    m.id,
    m.farm_id,
    m.lot_id,
    m.quantity,
    m.death_date,
    m.cause,
    m.cause_details,
    m.notes,
    m.registered_by,
    m.registered_by_name,
    m.created_at,
    m.synced_at,
    l.name::TEXT AS lot_name,
    l.pasture_id AS lot_pasture_id,
    m.breed_id,
    m.sex
  FROM mortes m
  LEFT JOIN lots l ON l.id = m.lot_id
  WHERE m.farm_id = p_farm_id
  ORDER BY m.created_at DESC;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.remover_bloqueio_pasture(p_pasture_id uuid, p_usuario_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  DELETE FROM pasture_bloqueios
  WHERE pasture_id = p_pasture_id AND usuario_id = p_usuario_id;

  RETURN jsonb_build_object(
    'success', true,
    'code', 'BLOQUEIO_REMOVIDO',
    'message', 'Bloqueio removido com sucesso'
  );
END;
$function$
;
