BEGIN;

\set casos `cat ../../packages/dominio/src/gestao/paridade/casosDaFilaDoPedido.json`

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;
CREATE FUNCTION pg_temp.id_do_caso(p_perfil text, p_excecao text) RETURNS uuid LANGUAGE sql AS $$
  SELECT ('a8b50000-0000-0000-0000-' || substr(md5(p_perfil || '|' || p_excecao), 1, 12))::uuid
$$;

SELECT set_config('paridade.casos', :'casos', true);
SELECT set_config('paridade.fazenda', 'a8b50000-0000-0000-0000-0000000000f1', true);

DO $$
DECLARE
  v_fazenda constant uuid := 'a8b50000-0000-0000-0000-0000000000f1';
  v_cliente constant uuid := 'a8b50000-0000-0000-0000-0000000000c1';
  v_solicitante constant uuid := 'a8b50000-0000-0000-0000-0000000000a0';
  v_casos jsonb := current_setting('paridade.casos')::jsonb -> 'casos';
  v_perfil text;
  v_excecao text;
  v_tipo text;
  v_usuario uuid;
BEGIN
  INSERT INTO auth.users (id, email, email_confirmed_at)
  VALUES (v_solicitante, 'paridade-solicitante@teste', now());
  INSERT INTO central.usuario (id, nome, email, tipo)
  VALUES (v_solicitante, 'Solicitante da paridade', 'paridade-solicitante@teste', 'fazenda');
  INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa)
  VALUES (v_cliente, 'Cliente da paridade', '48370521000191', 'juridica');
  INSERT INTO central.fazenda (id, cliente_id, nome, uf, fuso)
  VALUES (v_fazenda, v_cliente, 'Fazenda da paridade', 'MT', 'America/Cuiaba');

  FOR v_perfil, v_excecao IN
    SELECT DISTINCT caso ->> 'perfil', caso ->> 'excecao' FROM jsonb_array_elements(v_casos) AS caso
  LOOP
    v_usuario := pg_temp.id_do_caso(v_perfil, v_excecao);
    INSERT INTO auth.users (id, email, email_confirmed_at)
    VALUES (v_usuario, 'paridade-' || replace(v_usuario::text, '-', '') || '@teste', now());
    INSERT INTO central.usuario (id, nome, tipo)
    VALUES (
      v_usuario,
      v_perfil || ' ' || v_excecao,
      CASE
        WHEN v_perfil IN ('consultor_responsavel', 'consultor_secundario', 'gestor_regiao', 'diretoria',
          'diretoria_tecnica', 'suporte') THEN 'maxima'
        ELSE 'fazenda'
      END
    );

    IF v_perfil IN ('dono_admin', 'socio_admin') THEN
      INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
      VALUES (gen_random_uuid(), v_usuario, v_fazenda, 'dono_cliente', 'cliente_socio');
    END IF;
    IF v_perfil = 'socio_admin' THEN
      INSERT INTO central.socio_do_cliente (id, cliente_id, nome, usuario_id)
      VALUES (gen_random_uuid(), v_cliente, 'Sócia da paridade', v_usuario);
    END IF;

    IF v_perfil IN ('admin', 'gerente', 'capataz', 'vaqueiro', 'suplementador', 'leitura', 'dono_admin', 'socio_admin') THEN
      INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil, excecoes)
      VALUES (
        gen_random_uuid(), v_usuario, v_fazenda, regexp_replace(v_perfil, '^(dono|socio)_', ''),
        CASE
          WHEN v_excecao = 'nenhuma' THEN '[]'::jsonb
          ELSE jsonb_build_array(jsonb_build_object('permissao', 'aprovar', 'estado', v_excecao))
        END
      );
      INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
      VALUES (gen_random_uuid(), v_usuario, v_fazenda, 'usuario_fazenda', 'usuario_fazenda');
    ELSIF v_perfil = 'dono_cliente' THEN
      INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
      VALUES (gen_random_uuid(), v_usuario, v_fazenda, 'dono_cliente', 'atribuicao_cliente');
    ELSIF v_perfil <> 'sem_vinculo' THEN
      INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
      VALUES (gen_random_uuid(), v_usuario, v_fazenda, v_perfil, 'equipe_maxima');
    END IF;
  END LOOP;

  FOR v_tipo IN SELECT DISTINCT caso ->> 'tipo' FROM jsonb_array_elements(v_casos) AS caso LOOP
    PERFORM central.guardar_pedido_de_aprovacao(
      gen_random_uuid(), v_solicitante, 0, '{}'::jsonb,
      jsonb_build_object(
        'id', gen_random_uuid(), 'fazenda_id', v_fazenda, 'versao', 1, 'tipo', v_tipo,
        'titulo', 'Pedido de ' || v_tipo, 'detalhe', '', 'solicitante_id', v_solicitante,
        'solicitado_em', '2026-12-03T10:00:00Z', 'situacao', 'pendente'
      )
    );
  END LOOP;
END $$;

SET LOCAL ROLE authenticated;

DO $$
DECLARE
  v_casos jsonb := current_setting('paridade.casos')::jsonb -> 'casos';
  v_fazenda uuid := current_setting('paridade.fazenda')::uuid;
  v_caso jsonb;
  v_usuario uuid;
  v_quantos integer;
BEGIN
  FOR v_caso IN SELECT value FROM jsonb_array_elements(v_casos) LOOP
    v_usuario := pg_temp.id_do_caso(v_caso ->> 'perfil', v_caso ->> 'excecao');
    PERFORM set_config(
      'request.jwt.claims',
      json_build_object('sub', v_usuario, 'session_id', v_usuario, 'role', 'authenticated', 'aal', 'aal2')::text,
      true
    );
    SELECT count(*) INTO v_quantos
    FROM central.pedido_de_aprovacao
    WHERE fazenda_id = v_fazenda AND tipo = v_caso ->> 'tipo';
    PERFORM pg_temp.confere(
      'B5.2.1 ' || (v_caso ->> 'perfil') || ' ' || (v_caso ->> 'tipo') || ' ' || (v_caso ->> 'excecao') || ': lê',
      v_caso ->> 'le',
      (v_quantos > 0)::text
    );
  END LOOP;
END $$;

RESET ROLE;

SELECT pg_temp.confere(
  'B5.2.1 · a tabela tem as 135 linhas de perfil, tipo e exceção',
  '135',
  (jsonb_array_length(current_setting('paridade.casos')::jsonb -> 'casos'))::text
);

\ir replica_local/fim.sql
