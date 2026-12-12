CREATE TABLE central.socio_do_cliente (
  id uuid NOT NULL,
  cliente_id uuid NOT NULL,
  nome text NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT socio_do_cliente_pk PRIMARY KEY (id),
  CONSTRAINT socio_do_cliente_cliente_id_fk FOREIGN KEY (cliente_id) REFERENCES central.cliente (id),
  CONSTRAINT socio_do_cliente_nome_ck CHECK (btrim(nome) <> '')
);

CREATE INDEX socio_do_cliente_cliente_id_ix ON central.socio_do_cliente (cliente_id);

CREATE TRIGGER socio_do_cliente_recusa_delete BEFORE DELETE ON central.socio_do_cliente
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER socio_do_cliente_audita AFTER INSERT OR UPDATE ON central.socio_do_cliente
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();

ALTER TABLE central.socio_do_cliente ENABLE ROW LEVEL SECURITY;

CREATE POLICY socio_do_cliente_le_pela_carteira ON central.socio_do_cliente
  FOR SELECT TO authenticated
  USING (cliente_id IN (
    SELECT f.cliente_id FROM central.fazenda f
    JOIN central.vinculo_fazenda vf ON vf.fazenda_id = f.id
    WHERE vf.usuario_id = (SELECT auth.uid()) AND vf.papel_vinculo <> 'usuario_fazenda'
  ));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.socio_do_cliente AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));

REVOKE ALL ON central.socio_do_cliente FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.socio_do_cliente TO authenticated;
GRANT SELECT, INSERT ON central.socio_do_cliente TO service_role;

CREATE TABLE central.abertura_da_fazenda (
  id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  aberta_em timestamptz NOT NULL DEFAULT now(),
  aberta_por uuid NOT NULL,
  CONSTRAINT abertura_da_fazenda_pk PRIMARY KEY (id),
  CONSTRAINT abertura_da_fazenda_fazenda_id_uq UNIQUE (fazenda_id),
  CONSTRAINT abertura_da_fazenda_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT abertura_da_fazenda_aberta_por_fk FOREIGN KEY (aberta_por) REFERENCES central.usuario (id)
);

CREATE INDEX abertura_da_fazenda_aberta_por_ix ON central.abertura_da_fazenda (aberta_por);

CREATE TRIGGER abertura_da_fazenda_recusa_delete BEFORE DELETE ON central.abertura_da_fazenda
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER abertura_da_fazenda_audita AFTER INSERT ON central.abertura_da_fazenda
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();

ALTER TABLE central.abertura_da_fazenda ENABLE ROW LEVEL SECURITY;

CREATE POLICY abertura_da_fazenda_le_por_vinculo ON central.abertura_da_fazenda
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.abertura_da_fazenda AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));

REVOKE ALL ON central.abertura_da_fazenda FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.abertura_da_fazenda TO authenticated;
GRANT SELECT, INSERT ON central.abertura_da_fazenda TO service_role;

ALTER TABLE central.aviso_do_usuario
  DROP CONSTRAINT aviso_do_usuario_origem_ck,
  ADD CONSTRAINT aviso_do_usuario_origem_ck CHECK (origem IN ('alerta', 'pedido_de_aprovacao', 'decisao_do_pedido', 'entrega',
    'lembrete_do_dia', 'nps', 'transferencia_a_receber', 'extrato_de_despesas', 'resposta_do_suporte',
    'acao_atribuida_ou_vencendo', 'padrao_publicado', 'codigo_provisorio', 'formula_alterada', 'cliente_novo'));

CREATE OR REPLACE FUNCTION central.canais_de_aviso_validos(p_canais jsonb)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT jsonb_typeof(p_canais) = 'object'
    AND NOT EXISTS (
      SELECT 1 FROM jsonb_each(p_canais) AS t(tipo, canais)
      WHERE t.tipo NOT IN ('alerta', 'pedido_de_aprovacao', 'decisao_do_pedido', 'entrega', 'lembrete_do_dia',
          'nps', 'transferencia_a_receber', 'extrato_de_despesas', 'resposta_do_suporte',
          'acao_atribuida_ou_vencendo', 'padrao_publicado', 'codigo_provisorio', 'cliente_novo')
        OR jsonb_typeof(t.canais) <> 'array'
        OR EXISTS (
          SELECT 1 FROM jsonb_array_elements(t.canais) AS c(canal)
          WHERE jsonb_typeof(c.canal) <> 'string' OR c.canal #>> '{}' NOT IN ('central', 'push', 'whatsapp', 'email')
        )
    )
$$;
REVOKE ALL ON FUNCTION central.canais_de_aviso_validos(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.canais_de_aviso_validos(jsonb) TO authenticated, service_role;

CREATE FUNCTION central.avisar_cliente_novo(p_cliente_id uuid, p_autor_id uuid, p_regiao_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_destinatarios uuid[];
  v_nome text;
  v_fazendas integer;
BEGIN
  SELECT c.nome, (SELECT count(*)::integer FROM central.fazenda f WHERE f.cliente_id = c.id)
  INTO v_nome, v_fazendas
  FROM central.cliente c WHERE c.id = p_cliente_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'central.avisar_cliente_novo: cliente não encontrado' USING ERRCODE = 'no_data_found';
  END IF;
  SELECT coalesce(array_agg(DISTINCT e.usuario_id), '{}') INTO v_destinatarios
  FROM central.equipe_maxima e
  WHERE e.ativo AND e.papel = 'gestor' AND p_regiao_id IS NOT NULL AND e.regiao_id = p_regiao_id
    AND e.usuario_id <> p_autor_id;
  IF cardinality(v_destinatarios) = 0 THEN
    SELECT coalesce(array_agg(DISTINCT e.usuario_id), '{}') INTO v_destinatarios
    FROM central.equipe_maxima e
    WHERE e.ativo AND e.papel = 'diretoria' AND e.usuario_id <> p_autor_id;
  END IF;
  PERFORM central.avisar_com_ocorrencia(
    v_destinatarios, NULL, 'cliente_novo', p_cliente_id, '', 'info',
    'Cliente novo: ' || v_nome,
    format('%s cadastrou o cliente com %s fazenda(s) e vai começar a implantação.',
      coalesce((SELECT u.nome FROM central.usuario u WHERE u.id = p_autor_id), 'O consultor'), v_fazendas),
    'cliente:' || p_cliente_id::text
  );
END
$$;
REVOKE ALL ON FUNCTION central.avisar_cliente_novo(uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.avisar_cliente_novo(uuid, uuid, uuid) TO service_role;

CREATE OR REPLACE FUNCTION central.guardar_cliente_novo(
  p_chave uuid, p_autor_id uuid, p_versao_esperada integer, p_conteudo jsonb, p_linha jsonb
)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_cliente_id uuid := (p_linha ->> 'id')::uuid;
  v_regiao uuid;
  v_hoje date;
BEGIN
  IF NOT central.abrir_comando_da_gestao(p_chave, p_autor_id, 'cliente', p_conteudo, v_cliente_id) THEN
    RETURN;
  END IF;
  IF p_versao_esperada <> 0 THEN
    RAISE EXCEPTION 'central.cliente: o cliente % já existe', v_cliente_id USING ERRCODE = 'serialization_failure';
  END IF;
  IF EXISTS (SELECT 1 FROM central.cliente c WHERE c.cpf_cnpj = p_linha ->> 'documento') THEN
    RAISE EXCEPTION 'central.cliente: documento_ja_cadastrado' USING ERRCODE = 'check_violation';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(coalesce(p_linha -> 'fazendas', '[]'::jsonb)) AS f(item)
    WHERE coalesce(btrim(f.item ->> 'fuso'), '') = ''
  ) THEN
    RAISE EXCEPTION 'central.cliente: o fuso da fazenda é obrigatório' USING ERRCODE = 'check_violation';
  END IF;
  SELECT CASE WHEN count(DISTINCT em.regiao_id) = 1 THEN min(em.regiao_id::text)::uuid END INTO v_regiao
  FROM central.equipe_maxima em
  WHERE em.usuario_id = p_autor_id AND em.ativo AND em.regiao_id IS NOT NULL;
  SELECT least(min((now() AT TIME ZONE (f.item ->> 'fuso'))::date), (now() AT TIME ZONE 'America/Cuiaba')::date)
  INTO v_hoje
  FROM jsonb_array_elements(p_linha -> 'fazendas') AS f(item);
  v_hoje := coalesce(v_hoje, (now() AT TIME ZONE 'America/Cuiaba')::date);

  INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa, provisorio)
  VALUES (v_cliente_id, p_linha ->> 'nome', p_linha ->> 'documento', p_linha ->> 'tipo_pessoa', true);
  INSERT INTO central.fazenda (id, cliente_id, nome, fuso, regiao_id)
  SELECT (f.item ->> 'fazendaId')::uuid, v_cliente_id, f.item ->> 'nome', f.item ->> 'fuso', v_regiao
  FROM jsonb_array_elements(p_linha -> 'fazendas') AS f(item);
  INSERT INTO central.socio_do_cliente (id, cliente_id, nome)
  SELECT gen_random_uuid(), v_cliente_id, btrim(s.nome)
  FROM jsonb_array_elements_text(coalesce(p_linha -> 'socios', '[]'::jsonb)) AS s(nome);
  INSERT INTO central.atribuicao_cliente (id, cliente_id, consultor_id, tipo, inicio)
  VALUES (gen_random_uuid(), v_cliente_id, p_autor_id, 'responsavel', v_hoje);

  PERFORM central.avisar_cliente_novo(v_cliente_id, p_autor_id, v_regiao);
END
$$;
REVOKE ALL ON FUNCTION central.guardar_cliente_novo(uuid, uuid, integer, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.guardar_cliente_novo(uuid, uuid, integer, jsonb, jsonb) TO service_role;

CREATE FUNCTION central.consultor_da_fazenda(p_autor_id uuid, p_fazenda_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM central.vinculo_fazenda vf
    WHERE vf.fazenda_id = p_fazenda_id AND vf.usuario_id = p_autor_id
      AND vf.papel_vinculo IN ('consultor_responsavel', 'consultor_secundario')
  )
$$;
REVOKE ALL ON FUNCTION central.consultor_da_fazenda(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.consultor_da_fazenda(uuid, uuid) TO service_role;

CREATE OR REPLACE FUNCTION central.criar_lote_da_implantacao(p_autor_id uuid, p_linha jsonb)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_fazenda uuid := (p_linha ->> 'fazenda_id')::uuid;
  v_lote uuid := (p_linha ->> 'id')::uuid;
  v_evento uuid := gen_random_uuid();
  v_hoje date;
  v_codigo integer;
  v_composicao jsonb;
  v_linha jsonb;
  v_categoria central.categoria_animal;
  v_era date;
  v_total integer := 0;
  v_estimada boolean;
BEGIN
  IF NOT central.consultor_da_fazenda(p_autor_id, v_fazenda) THEN
    RAISE EXCEPTION 'central.lote: sem permissão para implantar esta fazenda' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM central.pasto p WHERE p.id = (p_linha ->> 'pasto_id')::uuid AND p.fazenda_id = v_fazenda AND p.ativo
  ) THEN
    RAISE EXCEPTION 'central.lote: o pasto não é desta fazenda' USING ERRCODE = 'foreign_key_violation';
  END IF;
  IF EXISTS (
    SELECT 1 FROM central.lote l
    WHERE l.fazenda_id = v_fazenda AND l.situacao = 'ativo' AND lower(btrim(l.nome)) = lower(btrim(p_linha ->> 'nome'))
  ) THEN
    RAISE EXCEPTION 'central.lote: já existe lote ativo com este nome' USING ERRCODE = 'check_violation';
  END IF;
  v_composicao := CASE
    WHEN jsonb_typeof(p_linha -> 'composicao') = 'array' AND jsonb_array_length(p_linha -> 'composicao') > 0
      THEN p_linha -> 'composicao'
    ELSE jsonb_build_array(jsonb_build_object(
      'categoriaId', p_linha ->> 'categoria_id', 'cabecas', (p_linha ->> 'cabecas')::integer,
      'era', NULL, 'eraEstimada', true, 'racaId', NULL))
  END;
  SELECT (now() AT TIME ZONE f.fuso)::date INTO v_hoje FROM central.fazenda f WHERE f.id = v_fazenda;

  FOR v_linha IN SELECT c.item FROM jsonb_array_elements(v_composicao) AS c(item) LOOP
    SELECT * INTO v_categoria FROM central.categoria_animal c
    WHERE c.id = (v_linha ->> 'categoriaId')::uuid AND NOT c.tecnica;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'central.lote: categoria inválida' USING ERRCODE = 'foreign_key_violation';
    END IF;
    IF coalesce((v_linha ->> 'cabecas')::integer, 0) <= 0 THEN
      RAISE EXCEPTION 'central.lote: cabeças inválidas' USING ERRCODE = 'check_violation';
    END IF;
    IF v_linha ->> 'racaId' IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM central.raca r WHERE r.id = (v_linha ->> 'racaId')::uuid
    ) THEN
      RAISE EXCEPTION 'central.lote: raça inválida' USING ERRCODE = 'foreign_key_violation';
    END IF;
    IF v_linha ->> 'era' IS NOT NULL AND (v_linha ->> 'era')::date > v_hoje THEN
      RAISE EXCEPTION 'central.lote: a era não pode ser no futuro' USING ERRCODE = 'check_violation';
    END IF;
    v_total := v_total + (v_linha ->> 'cabecas')::integer;
  END LOOP;

  SELECT bool_or(c.item ->> 'era' IS NULL OR coalesce((c.item ->> 'eraEstimada')::boolean, true)) INTO v_estimada
  FROM jsonb_array_elements(v_composicao) AS c(item);
  INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao,
    situacao, regra_versao)
  VALUES (v_evento, v_fazenda, 'lote_criado', v_hoje, now(), p_autor_id, 'central',
    jsonb_build_object('loteId', v_lote, 'nome', p_linha ->> 'nome', 'pastoId', p_linha ->> 'pasto_id',
      'categoriaId', v_composicao -> 0 ->> 'categoriaId', 'cabecas', v_total,
      'eraEstimada', v_estimada, 'composicao', v_composicao),
    1, 'aceito', '1.0.0');
  SELECT coalesce(max(substring(l.codigo FROM 3)::integer), 0) + 1 INTO v_codigo FROM central.lote l WHERE l.fazenda_id = v_fazenda;
  INSERT INTO central.lote (id, fazenda_id, codigo, nome, local_tipo, local_id, situacao, criado_por_evento_id)
  VALUES (v_lote, v_fazenda, 'L-' || lpad(v_codigo::text, 4, '0'), p_linha ->> 'nome', 'pasto',
    (p_linha ->> 'pasto_id')::uuid, 'ativo', v_evento);

  FOR v_linha IN SELECT c.item FROM jsonb_array_elements(v_composicao) AS c(item) LOOP
    SELECT * INTO v_categoria FROM central.categoria_animal c WHERE c.id = (v_linha ->> 'categoriaId')::uuid;
    v_era := coalesce(
      date_trunc('month', (v_linha ->> 'era')::date)::date,
      date_trunc('month', v_hoje - make_interval(months => coalesce(v_categoria.idade_minima_meses, 0)))::date
    );
    INSERT INTO central.lote_composicao (id, fazenda_id, lote_id, categoria_id, sexo, era, era_estimada, raca_id, cabecas)
    VALUES (gen_random_uuid(), v_fazenda, v_lote, v_categoria.id, v_categoria.sexo, v_era,
      v_linha ->> 'era' IS NULL OR coalesce((v_linha ->> 'eraEstimada')::boolean, true),
      (v_linha ->> 'racaId')::uuid, (v_linha ->> 'cabecas')::integer);
  END LOOP;
END
$$;
REVOKE ALL ON FUNCTION central.criar_lote_da_implantacao(uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.criar_lote_da_implantacao(uuid, jsonb) TO service_role;

CREATE OR REPLACE FUNCTION central.guardar_item_da_implantacao(
  p_chave uuid, p_autor_id uuid, p_versao_esperada integer, p_conteudo jsonb, p_linha jsonb
)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_tipo text := p_conteudo ->> 'tipo';
  v_tabela text := CASE p_conteudo ->> 'tipo' WHEN 'criar_retiro' THEN 'retiro' ELSE 'lote' END;
BEGIN
  IF NOT central.consultor_da_fazenda(p_autor_id, (p_linha ->> 'fazenda_id')::uuid) THEN
    RAISE EXCEPTION 'central.implantacao: sem permissão para implantar esta fazenda' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NOT central.abrir_comando_da_gestao(p_chave, p_autor_id, v_tabela, p_conteudo, (p_linha ->> 'id')::uuid) THEN
    RETURN;
  END IF;
  IF p_versao_esperada <> 0 THEN
    RAISE EXCEPTION 'central.%: o registro já existe', v_tabela USING ERRCODE = 'serialization_failure';
  END IF;
  IF v_tipo = 'criar_retiro' THEN
    IF EXISTS (
      SELECT 1 FROM central.retiro r
      WHERE r.fazenda_id = (p_linha ->> 'fazenda_id')::uuid AND r.ativo
        AND lower(btrim(r.nome)) = lower(btrim(p_linha ->> 'nome'))
    ) THEN
      RAISE EXCEPTION 'central.retiro: já existe retiro com este nome' USING ERRCODE = 'check_violation';
    END IF;
    INSERT INTO central.retiro (id, fazenda_id, nome)
    VALUES ((p_linha ->> 'id')::uuid, (p_linha ->> 'fazenda_id')::uuid, p_linha ->> 'nome');
    RETURN;
  END IF;
  IF v_tipo = 'criar_lote' THEN
    PERFORM central.criar_lote_da_implantacao(p_autor_id, p_linha);
    RETURN;
  END IF;
  RAISE EXCEPTION 'central.implantacao: comando desconhecido' USING ERRCODE = 'check_violation';
END
$$;
REVOKE ALL ON FUNCTION central.guardar_item_da_implantacao(uuid, uuid, integer, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.guardar_item_da_implantacao(uuid, uuid, integer, jsonb, jsonb) TO service_role;

ALTER TABLE central.convite DROP CONSTRAINT convite_alvo_ck;
ALTER TABLE central.convite ADD CONSTRAINT convite_alvo_ck CHECK (
  CASE alvo
    WHEN 'fazenda' THEN fazenda_id IS NOT NULL AND regiao_id IS NULL AND papel_maxima IS NULL
      AND perfil IN ('gerente', 'capataz', 'vaqueiro', 'suplementador', 'leitura', 'admin')
      AND (perfil <> 'capataz' OR cardinality(retiros) > 0)
      AND (perfil <> 'admin' OR cardinality(retiros) = 0)
    WHEN 'maxima' THEN fazenda_id IS NULL AND perfil IS NULL AND cardinality(retiros) = 0
      AND (CASE
        WHEN papel_maxima IN ('consultor', 'gestor') THEN regiao_id IS NOT NULL
        WHEN papel_maxima IN ('diretoria', 'diretoria_tecnica', 'suporte') THEN regiao_id IS NULL
        ELSE false
      END)
    ELSE false
  END
);

CREATE FUNCTION central.pode_criar_admin_da_fazenda(p_autor_id uuid, p_fazenda_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
      SELECT 1 FROM central.usuario_fazenda uf
      WHERE uf.usuario_id = p_autor_id AND uf.fazenda_id = p_fazenda_id AND uf.ativo AND uf.perfil = 'admin'
    ) OR EXISTS (
      SELECT 1 FROM central.vinculo_fazenda vf
      WHERE vf.usuario_id = p_autor_id AND vf.fazenda_id = p_fazenda_id
        AND vf.papel_vinculo IN ('dono_cliente', 'consultor_responsavel')
    ) OR EXISTS (
      SELECT 1 FROM central.equipe_maxima e
      WHERE e.usuario_id = p_autor_id AND e.ativo AND e.papel = 'diretoria'
    )
$$;
REVOKE ALL ON FUNCTION central.pode_criar_admin_da_fazenda(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.pode_criar_admin_da_fazenda(uuid, uuid) TO service_role;

CREATE OR REPLACE FUNCTION central.pode_convidar(p_autor_id uuid, p_convite central.convite)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT CASE
    WHEN p_convite.alvo = 'fazenda' AND p_convite.perfil = 'admin' THEN
      central.pode_criar_admin_da_fazenda(p_autor_id, p_convite.fazenda_id)
    WHEN p_convite.alvo = 'fazenda' THEN EXISTS (
        SELECT 1 FROM central.usuario_fazenda uf
        WHERE uf.usuario_id = p_autor_id AND uf.fazenda_id = p_convite.fazenda_id AND uf.ativo AND uf.perfil = 'admin'
      ) OR EXISTS (
        SELECT 1 FROM central.vinculo_fazenda vf
        WHERE vf.usuario_id = p_autor_id AND vf.fazenda_id = p_convite.fazenda_id AND vf.papel_vinculo = 'dono_cliente'
      )
    WHEN p_convite.alvo = 'maxima' THEN EXISTS (
        SELECT 1 FROM central.equipe_maxima e
        WHERE e.usuario_id = p_autor_id AND e.ativo AND e.papel = 'diretoria'
      ) OR (p_convite.papel_maxima = 'consultor' AND EXISTS (
        SELECT 1 FROM central.equipe_maxima e
        WHERE e.usuario_id = p_autor_id AND e.ativo AND e.papel = 'gestor' AND e.regiao_id = p_convite.regiao_id
      ))
    ELSE false
  END
$$;
REVOKE ALL ON FUNCTION central.pode_convidar(uuid, central.convite) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.pode_convidar(uuid, central.convite) TO service_role;

CREATE POLICY convite_le_o_consultor_da_fazenda ON central.convite
  FOR SELECT TO authenticated
  USING (alvo = 'fazenda' AND fazenda_id IN (
    SELECT vf.fazenda_id FROM central.vinculo_fazenda vf
    WHERE vf.usuario_id = (SELECT auth.uid()) AND vf.papel_vinculo IN ('consultor_responsavel', 'consultor_secundario')
  ));

CREATE OR REPLACE FUNCTION central.aceitar_convite(p_convite_id uuid, p_usuario_id uuid, p_nome text)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_convite central.convite;
  v_existente uuid;
BEGIN
  SELECT * INTO v_convite FROM central.convite WHERE id = p_convite_id FOR UPDATE;
  IF NOT FOUND OR v_convite.situacao <> 'pendente' OR v_convite.expira_em <= clock_timestamp() THEN
    RAISE EXCEPTION 'central.convite: % não vale mais', p_convite_id USING ERRCODE = 'serialization_failure';
  END IF;
  SELECT u.id INTO v_existente FROM central.usuario u WHERE lower(u.email) = lower(v_convite.email);
  IF v_existente IS NOT NULL AND v_existente <> p_usuario_id THEN
    RAISE EXCEPTION 'central.convite: a conta do e-mail não é a que aceitou' USING ERRCODE = 'insufficient_privilege';
  END IF;
  PERFORM set_config('central.autor_id', coalesce(v_existente, p_usuario_id)::text, true);
  PERFORM set_config('central.via', 'api', true);
  IF v_existente IS NULL THEN
    INSERT INTO central.usuario (id, nome, email, tipo, dois_fatores_obrigatorio)
    VALUES (p_usuario_id, btrim(p_nome), v_convite.email,
      CASE v_convite.alvo WHEN 'maxima' THEN 'maxima' ELSE 'fazenda' END, v_convite.alvo = 'maxima');
  ELSIF v_convite.alvo = 'maxima' THEN
    UPDATE central.usuario SET dois_fatores_obrigatorio = true
    WHERE id = v_existente AND NOT dois_fatores_obrigatorio;
  END IF;
  IF v_convite.alvo = 'fazenda' THEN
    INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil, retiros)
    VALUES (gen_random_uuid(), coalesce(v_existente, p_usuario_id), v_convite.fazenda_id, v_convite.perfil, v_convite.retiros);
    INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
    VALUES (gen_random_uuid(), coalesce(v_existente, p_usuario_id), v_convite.fazenda_id, 'usuario_fazenda', 'usuario_fazenda');
    IF v_convite.perfil = 'admin' THEN
      INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
      VALUES (gen_random_uuid(), coalesce(v_existente, p_usuario_id), v_convite.fazenda_id, 'dono_cliente', 'cliente_socio')
      ON CONFLICT ON CONSTRAINT vinculo_fazenda_usuario_id_fazenda_id_papel_vinculo_uq DO NOTHING;
    END IF;
  ELSE
    INSERT INTO central.equipe_maxima (id, usuario_id, papel, regiao_id)
    VALUES (gen_random_uuid(), coalesce(v_existente, p_usuario_id), v_convite.papel_maxima,
      CASE WHEN v_convite.papel_maxima IN ('gestor', 'consultor') THEN v_convite.regiao_id END);
  END IF;
  UPDATE central.convite SET situacao = 'aceito', aceito_por = coalesce(v_existente, p_usuario_id),
    aceito_em = now(), versao = versao + 1
  WHERE id = p_convite_id;
END
$$;
REVOKE ALL ON FUNCTION central.aceitar_convite(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.aceitar_convite(uuid, uuid, text) TO service_role;

CREATE OR REPLACE FUNCTION central.criar_pessoa_sem_email(
  p_usuario_id uuid,
  p_fazenda_id uuid,
  p_usuario_autor_id uuid,
  p_nome text,
  p_nome_de_usuario text,
  p_email text,
  p_perfil text,
  p_retiros uuid[],
  p_codigo_hash text,
  p_expira_em timestamptz
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_nome_de_usuario text := lower(btrim(p_nome_de_usuario));
BEGIN
  IF p_perfil NOT IN ('gerente', 'capataz', 'vaqueiro', 'suplementador', 'leitura', 'admin') THEN
    RAISE EXCEPTION 'central.criar_pessoa_sem_email: perfil inválido (%)', p_perfil
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  IF p_perfil = 'admin' AND NOT central.pode_criar_admin_da_fazenda(p_usuario_autor_id, p_fazenda_id) THEN
    RAISE EXCEPTION 'central.criar_pessoa_sem_email: quem cria não pode criar o admin da fazenda'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF p_perfil = 'capataz' AND coalesce(cardinality(p_retiros), 0) = 0 THEN
    RAISE EXCEPTION 'central.criar_pessoa_sem_email: o capataz precisa de pelo menos um retiro'
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  IF p_perfil <> 'capataz' AND coalesce(cardinality(p_retiros), 0) > 0 THEN
    RAISE EXCEPTION 'central.criar_pessoa_sem_email: só o capataz recebe retiros'
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  IF EXISTS (
    SELECT 1 FROM unnest(p_retiros) AS r(retiro_id)
    WHERE NOT EXISTS (
      SELECT 1 FROM central.retiro ret
      WHERE ret.id = r.retiro_id AND ret.fazenda_id = p_fazenda_id AND ret.ativo
    )
  ) THEN
    RAISE EXCEPTION 'central.criar_pessoa_sem_email: retiro fora da fazenda'
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  IF v_nome_de_usuario !~ '^[a-z0-9][a-z0-9._-]{2,31}$' THEN
    RAISE EXCEPTION 'central.criar_pessoa_sem_email: nome de usuário inválido'
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  PERFORM set_config('central.autor_id', p_usuario_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);

  INSERT INTO central.usuario (id, nome, email, tipo, dois_fatores_obrigatorio, nome_de_usuario)
  VALUES (p_usuario_id, btrim(p_nome), p_email, 'fazenda', false, v_nome_de_usuario);

  INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil, retiros)
  VALUES (gen_random_uuid(), p_usuario_id, p_fazenda_id, p_perfil, coalesce(p_retiros, '{}'::uuid[]));

  INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
  VALUES (gen_random_uuid(), p_usuario_id, p_fazenda_id, 'usuario_fazenda', 'usuario_fazenda');

  IF p_perfil = 'admin' THEN
    INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
    VALUES (gen_random_uuid(), p_usuario_id, p_fazenda_id, 'dono_cliente', 'cliente_socio');
  END IF;

  INSERT INTO central.codigo_provisorio (usuario_id, codigo_hash, expira_em)
  VALUES (p_usuario_id, p_codigo_hash, p_expira_em);
END
$$;
REVOKE ALL ON FUNCTION central.criar_pessoa_sem_email(uuid, uuid, uuid, text, text, text, text, uuid[], text, timestamptz)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.criar_pessoa_sem_email(uuid, uuid, uuid, text, text, text, text, uuid[], text, timestamptz)
  TO service_role;

CREATE FUNCTION central.tirar_dono_ao_deixar_de_ser_admin() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT NEW.ativo OR NEW.perfil <> 'admin' THEN
    DELETE FROM central.vinculo_fazenda
    WHERE usuario_id = NEW.usuario_id AND fazenda_id = NEW.fazenda_id
      AND papel_vinculo = 'dono_cliente' AND origem = 'cliente_socio';
  END IF;
  RETURN NULL;
END
$$;
REVOKE ALL ON FUNCTION central.tirar_dono_ao_deixar_de_ser_admin() FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER usuario_fazenda_tira_o_dono AFTER UPDATE OF ativo, perfil ON central.usuario_fazenda
  FOR EACH ROW WHEN (OLD.perfil = 'admin' AND (NOT NEW.ativo OR NEW.perfil <> 'admin'))
  EXECUTE FUNCTION central.tirar_dono_ao_deixar_de_ser_admin();

CREATE FUNCTION central.fazenda_tem_dono_convidado(p_fazenda_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
      SELECT 1 FROM central.convite c
      WHERE c.alvo = 'fazenda' AND c.fazenda_id = p_fazenda_id AND c.perfil = 'admin'
        AND (c.situacao = 'aceito' OR (c.situacao = 'pendente' AND c.expira_em > now()))
    ) OR EXISTS (
      SELECT 1 FROM central.usuario_fazenda uf
      WHERE uf.fazenda_id = p_fazenda_id AND uf.perfil = 'admin' AND uf.ativo
    ) OR EXISTS (
      SELECT 1 FROM central.vinculo_fazenda vf
      WHERE vf.fazenda_id = p_fazenda_id AND vf.papel_vinculo = 'dono_cliente'
    )
$$;
REVOKE ALL ON FUNCTION central.fazenda_tem_dono_convidado(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.fazenda_tem_dono_convidado(uuid) TO service_role;

CREATE FUNCTION central.resumo_para_abrir_fazenda(p_fazenda_id uuid)
RETURNS TABLE (
  fazenda_id uuid,
  aberta_em timestamptz,
  aberta_por uuid,
  retiros integer,
  pastos integer,
  lotes integer,
  lotes_incompletos integer,
  dono_convidado boolean
)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT f.id, a.aberta_em, a.aberta_por,
    (SELECT count(*)::integer FROM central.retiro r WHERE r.fazenda_id = f.id AND r.ativo),
    (SELECT count(*)::integer FROM central.pasto p WHERE p.fazenda_id = f.id AND p.ativo),
    (SELECT count(*)::integer FROM central.lote l
      WHERE l.fazenda_id = f.id AND l.situacao = 'ativo'
        AND EXISTS (SELECT 1 FROM central.lote_composicao lc WHERE lc.lote_id = l.id AND lc.cabecas > 0)),
    (SELECT count(*)::integer FROM central.lote l
      WHERE l.fazenda_id = f.id AND l.situacao = 'ativo'
        AND NOT EXISTS (SELECT 1 FROM central.lote_composicao lc WHERE lc.lote_id = l.id AND lc.cabecas > 0)),
    central.fazenda_tem_dono_convidado(f.id)
  FROM central.fazenda f
  LEFT JOIN central.abertura_da_fazenda a ON a.fazenda_id = f.id
  WHERE f.id = p_fazenda_id
$$;
REVOKE ALL ON FUNCTION central.resumo_para_abrir_fazenda(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.resumo_para_abrir_fazenda(uuid) TO service_role;

CREATE FUNCTION central.faltas_para_abrir_fazenda(p_fazenda_id uuid)
RETURNS text[]
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT array_remove(ARRAY[
    CASE WHEN r.retiros = 0 THEN 'retiro' END,
    CASE WHEN r.pastos = 0 THEN 'pasto' END,
    CASE WHEN r.lotes = 0 THEN 'lote' END,
    CASE WHEN r.lotes_incompletos > 0 THEN 'lote_sem_cabecas' END,
    CASE WHEN NOT r.dono_convidado THEN 'dono' END
  ], NULL)
  FROM central.resumo_para_abrir_fazenda(p_fazenda_id) AS r
$$;
REVOKE ALL ON FUNCTION central.faltas_para_abrir_fazenda(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.faltas_para_abrir_fazenda(uuid) TO service_role;

CREATE FUNCTION central.abrir_fazenda(p_chave uuid, p_fazenda_id uuid, p_autor_id uuid)
RETURNS timestamptz
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_existente central.abertura_da_fazenda;
  v_faltas text[];
  v_aberta_em timestamptz := now();
BEGIN
  IF NOT EXISTS (SELECT 1 FROM central.fazenda f WHERE f.id = p_fazenda_id) THEN
    RAISE EXCEPTION 'central.abrir_fazenda: fazenda não encontrada' USING ERRCODE = 'no_data_found';
  END IF;
  IF NOT central.consultor_da_fazenda(p_autor_id, p_fazenda_id) THEN
    RAISE EXCEPTION 'central.abrir_fazenda: sem permissão para abrir esta fazenda' USING ERRCODE = 'insufficient_privilege';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('central.abertura_da_fazenda:' || p_fazenda_id::text, 0));
  SELECT * INTO v_existente FROM central.abertura_da_fazenda a WHERE a.fazenda_id = p_fazenda_id;
  IF FOUND THEN
    RETURN v_existente.aberta_em;
  END IF;
  v_faltas := central.faltas_para_abrir_fazenda(p_fazenda_id);
  IF cardinality(v_faltas) > 0 THEN
    RAISE EXCEPTION 'central.abrir_fazenda: falta %', array_to_string(v_faltas, ',') USING ERRCODE = 'check_violation';
  END IF;
  PERFORM set_config('central.autor_id', p_autor_id::text, true);
  PERFORM set_config('central.via', 'api', true);
  INSERT INTO central.abertura_da_fazenda (id, fazenda_id, aberta_em, aberta_por)
  VALUES (p_chave, p_fazenda_id, v_aberta_em, p_autor_id);
  RETURN v_aberta_em;
END
$$;
REVOKE ALL ON FUNCTION central.abrir_fazenda(uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.abrir_fazenda(uuid, uuid, uuid) TO service_role;
