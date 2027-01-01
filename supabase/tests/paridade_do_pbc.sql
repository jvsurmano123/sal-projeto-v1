BEGIN;

\set casos `cat ../../packages/dominio/src/autorizacao/paridade/casosDoPbc.json`

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;
CREATE FUNCTION pg_temp.id_do_caso(p_papel text, p_excecao text, p_vinculo text) RETURNS uuid LANGUAGE sql AS $$
  SELECT ('a6b10000-0000-0000-0000-' || substr(md5(p_papel || '|' || p_excecao || '|' || p_vinculo), 1, 12))::uuid
$$;

SELECT set_config('pbc.casos', :'casos', true);

DO $$
DECLARE
  v_fazenda constant uuid := 'a6b10000-0000-0000-0000-0000000000f1';
  v_cliente constant uuid := 'a6b10000-0000-0000-0000-0000000000c1';
  v_documento constant uuid := 'a6b10000-0000-0000-0000-0000000000d1';
  v_casos jsonb := current_setting('pbc.casos')::jsonb -> 'casos';
  v_papel text;
  v_excecao text;
  v_vinculo text;
  v_usuario uuid;
BEGIN
  INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa)
  VALUES (v_cliente, 'Cliente do PBC', '48370521000191', 'juridica');
  INSERT INTO central.fazenda (id, cliente_id, nome, uf, fuso)
  VALUES (v_fazenda, v_cliente, 'Fazenda do PBC', 'MT', 'America/Cuiaba');
  INSERT INTO central.documento (id, fazenda_id, tipo, ano, estado)
  VALUES (v_documento, v_fazenda, 'pan', 2026, 'rascunho');

  FOR v_papel, v_excecao, v_vinculo IN
    SELECT DISTINCT caso ->> 'papel', caso ->> 'excecao', caso ->> 'vinculo'
    FROM jsonb_array_elements(v_casos) AS caso
  LOOP
    v_usuario := pg_temp.id_do_caso(v_papel, v_excecao, v_vinculo);
    INSERT INTO auth.users (id, email, email_confirmed_at)
    VALUES (v_usuario, 'pbc-' || replace(v_usuario::text, '-', '') || '@teste', now());
    INSERT INTO central.usuario (id, nome, tipo)
    VALUES (
      v_usuario,
      v_papel || ' ' || v_excecao || ' ' || v_vinculo,
      CASE
        WHEN v_papel IN ('consultor_responsavel', 'consultor_secundario', 'gestor_regiao', 'diretoria',
          'diretoria_tecnica', 'suporte') THEN 'maxima'
        ELSE 'fazenda'
      END
    );

    IF v_papel IN ('socio_admin', 'socio_gerente') THEN
      INSERT INTO central.socio_do_cliente (id, cliente_id, nome, usuario_id)
      VALUES (gen_random_uuid(), v_cliente, 'Sócio ' || v_papel || ' ' || v_excecao || ' ' || v_vinculo, v_usuario);
    END IF;

    IF v_papel IN ('dono_admin', 'dono_capataz', 'socio_admin') THEN
      INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
      VALUES (gen_random_uuid(), v_usuario, v_fazenda, 'dono_cliente', 'atribuicao_cliente');
    END IF;

    IF v_papel IN ('admin', 'gerente', 'capataz', 'vaqueiro', 'suplementador', 'leitura', 'dono_admin', 'dono_capataz',
      'socio_admin', 'socio_gerente') THEN
      INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil, ativo, excecoes)
      VALUES (
        gen_random_uuid(), v_usuario, v_fazenda, regexp_replace(v_papel, '^(dono|socio)_', ''), v_vinculo = 'ativo',
        CASE
          WHEN v_excecao = 'nenhuma' THEN '[]'::jsonb
          ELSE jsonb_build_array(jsonb_build_object('permissao', 'ver_pbc', 'estado', v_excecao))
        END
      );
      INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
      VALUES (gen_random_uuid(), v_usuario, v_fazenda, 'usuario_fazenda', 'usuario_fazenda')
      ON CONFLICT (usuario_id, fazenda_id, papel_vinculo) DO NOTHING;
    ELSIF v_papel = 'dono_cliente' THEN
      INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
      VALUES (gen_random_uuid(), v_usuario, v_fazenda, 'dono_cliente', 'atribuicao_cliente');
    ELSIF v_papel <> 'suporte' AND v_papel <> 'sem_vinculo' THEN
      INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
      VALUES (gen_random_uuid(), v_usuario, v_fazenda, v_papel, 'equipe_maxima');
    END IF;
  END LOOP;
END $$;

SET LOCAL ROLE authenticated;

DO $$
DECLARE
  v_casos jsonb := current_setting('pbc.casos')::jsonb -> 'casos';
  v_fazenda uuid := 'a6b10000-0000-0000-0000-0000000000f1';
  v_caso jsonb;
  v_usuario uuid;
  v_funcao boolean;
  v_documentos integer;
  v_rotulo text;
BEGIN
  FOR v_caso IN SELECT value FROM jsonb_array_elements(v_casos) LOOP
    v_usuario := pg_temp.id_do_caso(v_caso ->> 'papel', v_caso ->> 'excecao', v_caso ->> 'vinculo');
    PERFORM set_config(
      'request.jwt.claims',
      json_build_object('sub', v_usuario, 'session_id', v_usuario, 'role', 'authenticated', 'aal', v_caso ->> 'aal')::text,
      true
    );
    v_funcao := central.ve_pbc_e_entregas(v_fazenda);
    SELECT count(*) INTO v_documentos FROM central.documento WHERE fazenda_id = v_fazenda;
    v_rotulo := 'B6.1.1 ' || (v_caso ->> 'papel') || ' ' || (v_caso ->> 'excecao') || ' ' ||
      (v_caso ->> 'vinculo') || ' ' || (v_caso ->> 'aal');

    PERFORM pg_temp.confere(v_rotulo || ': vê', v_caso ->> 've', (v_documentos > 0)::text);
    PERFORM pg_temp.confere(v_rotulo || ': a função da matriz bate com a leitura', v_caso ->> 've', v_funcao::text);
  END LOOP;
END $$;

RESET ROLE;

SELECT pg_temp.confere(
  'B6.1.1 · a tabela tem as 74 linhas de papel, exceção, vínculo e segundo fator',
  '74',
  (jsonb_array_length(current_setting('pbc.casos')::jsonb -> 'casos'))::text
);

\ir replica_local/fim.sql
