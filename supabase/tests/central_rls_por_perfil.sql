BEGIN;

\set sup_a  'c0000000-0000-0000-0000-0000000000a1'
\set cons_a 'c0000000-0000-0000-0000-0000000000a2'
\set dono_a 'c0000000-0000-0000-0000-0000000000a3'
\set adm_b  'c0000000-0000-0000-0000-0000000000b1'
\set gestor 'c0000000-0000-0000-0000-0000000000c1'
\set sem    'c0000000-0000-0000-0000-0000000000d1'
\set cons_b 'c0000000-0000-0000-0000-0000000000b2'
\set sec_a  'c0000000-0000-0000-0000-0000000000a4'
\set dir    'c0000000-0000-0000-0000-0000000000e1'
\set dir_t  'c0000000-0000-0000-0000-0000000000e2'
\set ex     'c0000000-0000-0000-0000-0000000000f1'
\set futuro 'c0000000-0000-0000-0000-0000000000f2'
\set inativ 'c0000000-0000-0000-0000-0000000000f3'
\set reg_co 'c1100000-0000-0000-0000-0000000000a1'
\set reg_no 'c1100000-0000-0000-0000-0000000000b1'
\set cli_a  'c1000000-0000-0000-0000-0000000000a1'
\set cli_b  'c1000000-0000-0000-0000-0000000000b1'
\set faz_a  'c2000000-0000-0000-0000-0000000000a1'
\set faz_b  'c2000000-0000-0000-0000-0000000000b1'
\set ret_a  'c3000000-0000-0000-0000-0000000000a1'
\set ret_b  'c3000000-0000-0000-0000-0000000000b1'
\set pas_a  'c4000000-0000-0000-0000-0000000000a1'
\set pas_b  'c4000000-0000-0000-0000-0000000000b1'
\set coc_a1 'c5000000-0000-0000-0000-0000000000a1'
\set coc_a2 'c5000000-0000-0000-0000-0000000000a2'
\set coc_b  'c5000000-0000-0000-0000-0000000000b1'
\set evt_a  'c6000000-0000-0000-0000-0000000000a1'
\set evt_b  'c6000000-0000-0000-0000-0000000000b1'
\set lot_a  'c7000000-0000-0000-0000-0000000000a1'
\set lot_b  'c7000000-0000-0000-0000-0000000000b1'
\set doc_a  'c8000000-0000-0000-0000-0000000000a1'
\set doc_b  'c8000000-0000-0000-0000-0000000000b1'
\set ver_a  'c9000000-0000-0000-0000-0000000000a1'
\set ver_b  'c9000000-0000-0000-0000-0000000000b1'
\set cat    '5a000002-0000-4000-8000-000000000005'
\set supl_a 'cb000000-0000-0000-0000-0000000000a1'
\set supl_b 'cb000000-0000-0000-0000-0000000000b1'
\set ins_a  'cb200000-0000-0000-0000-0000000000a1'
\set ins_b  'cb200000-0000-0000-0000-0000000000b1'
\set for_a  'cb300000-0000-0000-0000-0000000000a1'
\set for_b  'cb300000-0000-0000-0000-0000000000b1'
\set fv_a   'cb400000-0000-0000-0000-0000000000a1'
\set fv_b   'cb400000-0000-0000-0000-0000000000b1'
\set braq   '5a000003-0000-4000-8000-000000000001'
\set ved_a  'c6000000-0000-0000-0000-0000000000a2'
\set ved_b  'c6000000-0000-0000-0000-0000000000b2'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;

CREATE FUNCTION pg_temp.como(p_uid text) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated', 'aal', 'aal2')::text, true);
$$;

CREATE FUNCTION pg_temp.como_sem_segundo_fator(p_uid text) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated', 'aal', 'aal1')::text, true);
$$;

CREATE FUNCTION pg_temp.como_sem_nivel_na_sessao(p_uid text) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
$$;

CREATE FUNCTION pg_temp.tenta(p_sql text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE p_sql;
  RETURN 'ok';
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;

CREATE FUNCTION pg_temp.coluna_da_fazenda(p_tabela text) RETURNS text LANGUAGE sql AS $$
  SELECT CASE p_tabela
    WHEN 'fazenda' THEN 'id'
    WHEN 'cliente' THEN '(SELECT f.id FROM central.fazenda f WHERE f.cliente_id = t.id LIMIT 1)'
    WHEN 'atribuicao_cliente' THEN '(SELECT f.id FROM central.fazenda f WHERE f.cliente_id = t.cliente_id LIMIT 1)'
    ELSE 'fazenda_id'
  END
$$;

CREATE FUNCTION pg_temp.ve(p_tabela text, p_faz_a uuid, p_faz_b uuid) RETURNS text LANGUAGE plpgsql AS $$
DECLARE v_a bigint; v_b bigint; v_coluna text := pg_temp.coluna_da_fazenda(p_tabela);
BEGIN
  EXECUTE format('SELECT count(*) FILTER (WHERE %1$s = $1), count(*) FILTER (WHERE %1$s = $2) FROM central.%2$I t',
                 v_coluna, p_tabela)
    INTO v_a, v_b USING p_faz_a, p_faz_b;
  RETURN (v_a > 0)::text || '|' || (v_b > 0)::text;
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;

CREATE TEMP TABLE tabela_de_fazenda (nome text PRIMARY KEY) ON COMMIT DROP;
GRANT SELECT ON tabela_de_fazenda TO anon, authenticated, service_role;
INSERT INTO tabela_de_fazenda VALUES
  ('cliente'), ('fazenda'), ('usuario_fazenda'), ('vinculo_fazenda'), ('retiro'), ('pasto'), ('cocho'),
  ('lote'), ('lote_composicao'), ('lote_cocho'), ('documento'), ('documento_versao'), ('pan_item'), ('evento'),
  ('atribuicao_cliente'), ('pasto_parametro'), ('periodo_vedacao'), ('suplemento'), ('embalagem'), ('insumo_fazenda'),
  ('formula'), ('formula_versao'), ('formula_ingrediente'), ('pan_rebanho_planejado'), ('pan_suplemento'),
  ('carga_suporte_recomendacao'), ('carga_suporte_resultado'), ('planejamento_alimentar_lote'),
  ('planejamento_alimentar_resultado'), ('entrega');

CREATE TEMP TABLE tabela_da_equipe (nome text PRIMARY KEY) ON COMMIT DROP;
GRANT SELECT ON tabela_da_equipe TO anon, authenticated, service_role;
INSERT INTO tabela_da_equipe VALUES ('usuario'), ('regiao'), ('equipe_maxima');

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES
  (:'sup_a', 'sup_a@central.teste', now()),
  (:'cons_a', 'cons_a@central.teste', now()),
  (:'dono_a', 'dono_a@central.teste', now()),
  (:'adm_b', 'adm_b@central.teste', now()),
  (:'gestor', 'gestor@central.teste', now()),
  (:'sem', 'sem@central.teste', now()),
  (:'cons_b', 'cons_b@central.teste', now()),
  (:'sec_a', 'sec_a@central.teste', now()),
  (:'dir', 'dir@central.teste', now()),
  (:'dir_t', 'dir_t@central.teste', now()),
  (:'ex', 'ex@central.teste', now()),
  (:'futuro', 'futuro@central.teste', now()),
  (:'inativ', 'inativ@central.teste', now());

INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'sup_a', 'Suplementador da Fazenda Boa Vista', 'fazenda', false),
  (:'cons_a', 'Consultora Responsável', 'maxima', true),
  (:'dono_a', 'Dono do Cliente A', 'fazenda', false),
  (:'adm_b', 'Gerente da Fazenda Santa Rita', 'fazenda', false),
  (:'gestor', 'Gestor da Região Centro-Oeste', 'maxima', true),
  (:'sem', 'Pessoa sem vínculo', 'fazenda', false),
  (:'cons_b', 'Consultor Responsável da Santa Rita', 'maxima', true),
  (:'sec_a', 'Consultora Secundária da Boa Vista', 'maxima', true),
  (:'dir', 'Diretoria da Máxima', 'maxima', true),
  (:'dir_t', 'Diretoria Técnica da Máxima', 'maxima', true),
  (:'ex', 'Consultor com atribuição encerrada', 'maxima', true),
  (:'futuro', 'Consultor com atribuição que ainda não começou', 'maxima', true),
  (:'inativ', 'Consultor desligado da equipe', 'maxima', true);

INSERT INTO central.regiao (id, nome) VALUES
  (:'reg_co', 'Centro-Oeste'),
  (:'reg_no', 'Norte');

INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli_a', 'Agropecuária Boa Vista Ltda', '11222333000181', 'juridica'),
  (:'cli_b', 'João da Silva', '12345678909', 'fisica');

INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso, regiao_id) VALUES
  (:'faz_a', :'cli_a', 'Fazenda Boa Vista', 'Cáceres', 'MT', 'America/Cuiaba', :'reg_co'),
  (:'faz_b', :'cli_b', 'Fazenda Santa Rita', 'Araguaína', 'TO', 'America/Araguaina', :'reg_no');

INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil) VALUES
  ('cd000000-0000-0000-0000-0000000000a1', :'sup_a', :'faz_a', 'suplementador'),
  ('cd000000-0000-0000-0000-0000000000a3', :'dono_a', :'faz_a', 'admin'),
  ('cd000000-0000-0000-0000-0000000000b1', :'adm_b', :'faz_b', 'admin');

INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem) VALUES
  ('ce000000-0000-0000-0000-0000000000a1', :'sup_a', :'faz_a', 'usuario_fazenda', 'usuario_fazenda'),
  ('ce000000-0000-0000-0000-0000000000a3', :'dono_a', :'faz_a', 'dono_cliente', 'cliente_socio'),
  ('ce000000-0000-0000-0000-0000000000b1', :'adm_b', :'faz_b', 'usuario_fazenda', 'usuario_fazenda');

INSERT INTO central.equipe_maxima (id, usuario_id, papel, regiao_id, ativo) VALUES
  ('cc000000-0000-0000-0000-0000000000a2', :'cons_a', 'consultor', :'reg_co', true),
  ('cc000000-0000-0000-0000-0000000000a4', :'sec_a', 'consultor', :'reg_co', true),
  ('cc000000-0000-0000-0000-0000000000b2', :'cons_b', 'consultor', :'reg_no', true),
  ('cc000000-0000-0000-0000-0000000000c1', :'gestor', 'gestor', :'reg_co', true),
  ('cc000000-0000-0000-0000-0000000000e1', :'dir', 'diretoria', NULL, true),
  ('cc000000-0000-0000-0000-0000000000e2', :'dir_t', 'diretoria_tecnica', NULL, true),
  ('cc000000-0000-0000-0000-0000000000f1', :'ex', 'consultor', :'reg_no', true),
  ('cc000000-0000-0000-0000-0000000000f2', :'futuro', 'consultor', :'reg_no', true),
  ('cc000000-0000-0000-0000-0000000000f3', :'inativ', 'consultor', :'reg_co', false);

INSERT INTO central.atribuicao_cliente (id, cliente_id, consultor_id, tipo, inicio, fim, temporaria) VALUES
  ('cd100000-0000-0000-0000-0000000000a2', :'cli_a', :'cons_a', 'responsavel', current_date - 400, NULL, false),
  ('cd100000-0000-0000-0000-0000000000a4', :'cli_a', :'sec_a', 'secundario', current_date - 60, NULL, false),
  ('cd100000-0000-0000-0000-0000000000b2', :'cli_b', :'cons_b', 'responsavel', current_date - 400, NULL, false),
  ('cd100000-0000-0000-0000-0000000000f1', :'cli_b', :'ex', 'responsavel', current_date - 800, current_date - 400, false),
  ('cd100000-0000-0000-0000-0000000000f2', :'cli_b', :'futuro', 'responsavel', current_date + 10, current_date + 40, true),
  ('cd100000-0000-0000-0000-0000000000f3', :'cli_a', :'inativ', 'secundario', current_date - 60, NULL, false);

INSERT INTO central.retiro (id, fazenda_id, nome) VALUES
  (:'ret_a', :'faz_a', 'Único'),
  (:'ret_b', :'faz_b', 'Retiro do Córrego');

INSERT INTO central.pasto (id, fazenda_id, retiro_id, nome, area_oficial_ha) VALUES
  (:'pas_a', :'faz_a', :'ret_a', 'Pasto da Aroeira', 48.5),
  (:'pas_b', :'faz_b', :'ret_b', 'Pasto do Buriti', 62.25);

INSERT INTO central.cocho (id, fazenda_id, pasto_id, nome) VALUES
  (:'coc_a1', :'faz_a', :'pas_a', 'C-01'),
  (:'coc_a2', :'faz_a', :'pas_a', 'C-02'),
  (:'coc_b', :'faz_b', :'pas_b', 'C-01');

INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao, situacao, regra_versao) VALUES
  (:'evt_a', :'faz_a', 'lote_criado', '2026-11-28', '2026-11-28 10:15:00+00', :'sup_a', 'app_campo', '{"nome":"Garrotes da Aroeira"}', 1, 'aceito', '1.0.0'),
  (:'evt_b', :'faz_b', 'lote_criado', '2026-11-28', '2026-11-28 11:40:00+00', :'adm_b', 'central', '{"nome":"Vacas do Buriti"}', 1, 'aceito', '1.0.0');

INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao, situacao, regra_versao) VALUES
  (:'ved_a', :'faz_a', 'vedacao', '2026-11-28', '2026-11-28 10:20:00+00', :'cons_a', 'central', '{"motivo":"vedacao"}', 1, 'aceito', '1.0.0'),
  (:'ved_b', :'faz_b', 'vedacao', '2026-11-28', '2026-11-28 11:45:00+00', :'adm_b', 'central', '{"motivo":"reforma"}', 1, 'aceito', '1.0.0');

INSERT INTO central.pasto_parametro (id, fazenda_id, pasto_id, forrageira_id, aee_fracao, autor_id) VALUES
  ('d4000000-0000-0000-0000-0000000000a1', :'faz_a', :'pas_a', :'braq', 0.9, :'cons_a'),
  ('d4000000-0000-0000-0000-0000000000b1', :'faz_b', :'pas_b', :'braq', 1, :'gestor');

INSERT INTO central.periodo_vedacao (id, fazenda_id, pasto_id, inicio, fim, motivo, evento_id) VALUES
  ('d5000000-0000-0000-0000-0000000000a1', :'faz_a', :'pas_a', '2026-12-01', '2027-03-31', 'vedacao', :'ved_a'),
  ('d5000000-0000-0000-0000-0000000000b1', :'faz_b', :'pas_b', '2026-12-01', '2027-05-31', 'reforma', :'ved_b');

INSERT INTO central.lote (id, fazenda_id, codigo, nome, local_tipo, local_id, criado_por_evento_id) VALUES
  (:'lot_a', :'faz_a', 'L-0001', 'Garrotes da Aroeira', 'pasto', :'pas_a', :'evt_a'),
  (:'lot_b', :'faz_b', 'L-0001', 'Vacas do Buriti', 'pasto', :'pas_b', :'evt_b');

INSERT INTO central.lote_composicao (id, fazenda_id, lote_id, categoria_id, sexo, era, cabecas, peso_medio_kg, peso_data) VALUES
  ('cf000000-0000-0000-0000-0000000000a1', :'faz_a', :'lot_a', :'cat', 'macho', '2025-09-01', 412, 318.400, '2026-11-20'),
  ('cf000000-0000-0000-0000-0000000000b1', :'faz_b', :'lot_b', :'cat', 'femea', '2021-10-01', 236, NULL, NULL);

INSERT INTO central.suplemento (id, fazenda_id, nome, tipo, consumo_referencia_g) VALUES
  (:'supl_a', :'faz_a', 'Sal mineral 80', 'mineral', 80),
  (:'supl_b', :'faz_b', 'Proteinado da seca 40', 'proteinado', 400);

INSERT INTO central.embalagem (id, fazenda_id, suplemento_id, nome, peso_kg) VALUES
  ('cb100000-0000-0000-0000-0000000000a1', :'faz_a', :'supl_a', 'Saco 25 kg', 25),
  ('cb100000-0000-0000-0000-0000000000b1', :'faz_b', :'supl_b', 'Saco 30 kg', 30);

INSERT INTO central.insumo_fazenda (id, fazenda_id, nome, tipo, custo_kg) VALUES
  (:'ins_a', :'faz_a', 'Núcleo mineral', 'nucleo', 4.2),
  (:'ins_b', :'faz_b', 'Núcleo proteico', 'nucleo', 5.1);

INSERT INTO central.formula (id, fazenda_id, suplemento_id) VALUES
  (:'for_a', :'faz_a', :'supl_a'),
  (:'for_b', :'faz_b', :'supl_b');

INSERT INTO central.formula_versao (id, fazenda_id, formula_id, numero, vigente_desde, motivo, autor_id) VALUES
  (:'fv_a', :'faz_a', :'for_a', 1, '2026-09-01', 'manual', :'cons_a'),
  (:'fv_b', :'faz_b', :'for_b', 1, '2026-09-01', 'manual', :'adm_b');

INSERT INTO central.formula_ingrediente (id, fazenda_id, formula_versao_id, insumo_fazenda_id, inclusao) VALUES
  ('cb500000-0000-0000-0000-0000000000a1', :'faz_a', :'fv_a', :'ins_a', 1),
  ('cb500000-0000-0000-0000-0000000000b1', :'faz_b', :'fv_b', :'ins_b', 1);

INSERT INTO central.lote_cocho (id, fazenda_id, lote_id, cocho_id, suplemento_id, categorias_atendidas) VALUES
  ('d0000000-0000-0000-0000-0000000000a1', :'faz_a', :'lot_a', :'coc_a1', :'supl_a', ARRAY[:'cat']::uuid[]),
  ('d0000000-0000-0000-0000-0000000000b1', :'faz_b', :'lot_b', :'coc_b', :'supl_b', ARRAY[:'cat']::uuid[]);

INSERT INTO central.documento (id, fazenda_id, tipo, ano) VALUES
  (:'doc_a', :'faz_a', 'pan', 2026),
  (:'doc_b', :'faz_b', 'pan', 2026);

INSERT INTO central.documento_versao (id, fazenda_id, documento_id, numero) VALUES
  (:'ver_a', :'faz_a', :'doc_a', 1),
  (:'ver_b', :'faz_b', :'doc_b', 1);

INSERT INTO central.pan_item (id, fazenda_id, documento_versao_id, categoria_id, mes, suplemento_id, g_cab_dia) VALUES
  ('d1000000-0000-0000-0000-0000000000a1', :'faz_a', :'ver_a', :'cat', 10, :'supl_a', 200),
  ('d1000000-0000-0000-0000-0000000000b1', :'faz_b', :'ver_b', :'cat', 10, :'supl_b', 120);

INSERT INTO central.pan_rebanho_planejado (id, fazenda_id, documento_versao_id, categoria_id, mes, cabecas) VALUES
  ('cb600000-0000-0000-0000-0000000000a1', :'faz_a', :'ver_a', :'cat', 10, 412),
  ('cb600000-0000-0000-0000-0000000000b1', :'faz_b', :'ver_b', :'cat', 10, 236);

INSERT INTO central.pan_suplemento (id, fazenda_id, documento_versao_id, suplemento_id, formula_versao_id, custo_kg, peso_saco_kg) VALUES
  ('cb700000-0000-0000-0000-0000000000a1', :'faz_a', :'ver_a', :'supl_a', :'fv_a', 4.2, 25),
  ('cb700000-0000-0000-0000-0000000000b1', :'faz_b', :'ver_b', :'supl_b', :'fv_b', 5.1, 30);

INSERT INTO central.documento (id, fazenda_id, tipo, ano) VALUES
  ('cb800000-0000-0000-0000-0000000000a1', :'faz_a', 'carga_suporte', 2026),
  ('cb800000-0000-0000-0000-0000000000b1', :'faz_b', 'carga_suporte', 2026),
  ('cb800000-0000-0000-0000-0000000000a2', :'faz_a', 'planejamento_alimentar', 2026),
  ('cb800000-0000-0000-0000-0000000000b2', :'faz_b', 'planejamento_alimentar', 2026);

INSERT INTO central.documento_versao (id, fazenda_id, documento_id, numero) VALUES
  ('cb900000-0000-0000-0000-0000000000a1', :'faz_a', 'cb800000-0000-0000-0000-0000000000a1', 1),
  ('cb900000-0000-0000-0000-0000000000b1', :'faz_b', 'cb800000-0000-0000-0000-0000000000b1', 1),
  ('cb900000-0000-0000-0000-0000000000a2', :'faz_a', 'cb800000-0000-0000-0000-0000000000a2', 1),
  ('cb900000-0000-0000-0000-0000000000b2', :'faz_b', 'cb800000-0000-0000-0000-0000000000b2', 1);

INSERT INTO central.carga_suporte_recomendacao (id, fazenda_id, documento_versao_id, pasto_id, texto) VALUES
  ('cba00000-0000-0000-0000-0000000000a1', :'faz_a', 'cb900000-0000-0000-0000-0000000000a1', NULL, 'Manter a lotação'),
  ('cba00000-0000-0000-0000-0000000000b1', :'faz_b', 'cb900000-0000-0000-0000-0000000000b1', :'pas_b', 'Aliviar o Buriti');

INSERT INTO central.carga_suporte_resultado (id, fazenda_id, documento_versao_id, pasto_id, epoca, dia_referencia, situacao,
  area_efetiva_ha, suporte_kg_pv_ha) VALUES
  ('cbb00000-0000-0000-0000-0000000000a1', :'faz_a', 'cb900000-0000-0000-0000-0000000000a1', :'pas_a', 'seca', '2026-10-01', 'vazio', 40, 300),
  ('cbb00000-0000-0000-0000-0000000000b1', :'faz_b', 'cb900000-0000-0000-0000-0000000000b1', :'pas_b', 'seca', '2026-10-01', 'vazio', 55, 280);

INSERT INTO central.planejamento_alimentar_lote (id, fazenda_id, documento_versao_id, lote_id) VALUES
  ('cbc00000-0000-0000-0000-0000000000a1', :'faz_a', 'cb900000-0000-0000-0000-0000000000a2', :'lot_a'),
  ('cbc00000-0000-0000-0000-0000000000b1', :'faz_b', 'cb900000-0000-0000-0000-0000000000b2', :'lot_b');

INSERT INTO central.planejamento_alimentar_resultado (id, fazenda_id, documento_versao_id, epoca, oferta_kg_ms, demanda_kg_ms,
  saldo_kg_ms, origem_peso) VALUES
  ('cbd00000-0000-0000-0000-0000000000a1', :'faz_a', 'cb900000-0000-0000-0000-0000000000a2', 'aguas', 1000, 800, 200, 'pesagem'),
  ('cbd00000-0000-0000-0000-0000000000b1', :'faz_b', 'cb900000-0000-0000-0000-0000000000b2', 'aguas', 900, 700, 200, 'estimado');

UPDATE central.documento_versao SET estado = 'publicada', vigente_desde = '2026-10-01', publicado_por = :'cons_a',
  publicado_em = '2026-09-28 14:00:00+00' WHERE id = :'ver_a';
UPDATE central.documento_versao SET estado = 'publicada', vigente_desde = '2026-10-01', publicado_por = :'gestor',
  publicado_em = '2026-09-29 14:00:00+00' WHERE id = :'ver_b';

UPDATE central.documento SET estado = 'publicado', versao_publicada_id = :'ver_a' WHERE id = :'doc_a';
UPDATE central.documento SET estado = 'publicado', versao_publicada_id = :'ver_b' WHERE id = :'doc_b';

INSERT INTO central.entrega (id, fazenda_id, documento_versao_id, arquivo_caminho, arquivo_sha256, arquivo_bytes, entregue_por) VALUES
  ('cbe00000-0000-0000-0000-0000000000a1', :'faz_a', :'ver_a', :'faz_a' || '/cbe00000-0000-0000-0000-0000000000a1.pdf',
   repeat('a', 64), 1024, :'cons_a'),
  ('cbe00000-0000-0000-0000-0000000000b1', :'faz_b', :'ver_b', :'faz_b' || '/cbe00000-0000-0000-0000-0000000000b1.pdf',
   repeat('b', 64), 2048, :'gestor');

SELECT pg_temp.confere('ENG-071 · o schema central tem as 110 tabelas da spec 0003, da gestão, do campo (revisão, aprovação e fotos, D-206, e aparelho da pessoa, D-987), da área do consultor, gestão e dono (convite, termo, satisfação, capacidade, despesa, aviso, leitura da entrega, padrão documental, progresso da trilha, configuração da fazenda e preferências do usuário), da nutrição do cliente (dieta planejada e giro de confinamento, D-122 e D-123), do medidor de serviços externos (D-996, D-1000), da estrutura da fazenda (curral e sistema de terminação, D-064), do km padrão (D-978), das despesas do consultor (parte, envio do mês, anexo e documento, D-976 a D-981), dos insumos versionados (T-604), do pedido do titular (D-738), dos fatos de aviso do motor de derivados (D-993), da entrega do aviso (D-194) do código provisório e da espera do primeiro acesso (B3), da vedação planejada (D-953), da saúde do cliente (D-643, D-1020) e do link, das aberturas e da nota rápida da entrega (D-949, D-964) e do comentário da ação (D-184), do PDF assinado do contrato (D-622) e do custo-hora do consultor (D-1030)', '110',
  (SELECT count(*)::text FROM pg_class c WHERE c.relnamespace = 'central'::regnamespace AND c.relkind = 'r'));

SELECT pg_temp.confere('ENG-071 · RLS ligado em todas as tabelas do central', '',
  (SELECT coalesce(string_agg(c.relname, ',' ORDER BY c.relname), '') FROM pg_class c
   WHERE c.relnamespace = 'central'::regnamespace AND c.relkind = 'r' AND NOT c.relrowsecurity));

SELECT pg_temp.confere('ENG-071 · toda tabela do central tem política de leitura', '',
  (SELECT coalesce(string_agg(c.relname, ',' ORDER BY c.relname), '') FROM pg_class c
   WHERE c.relnamespace = 'central'::regnamespace AND c.relkind = 'r'
     AND NOT EXISTS (SELECT 1 FROM pg_policies p WHERE p.schemaname = 'central' AND p.tablename = c.relname AND p.cmd = 'SELECT')));

SELECT pg_temp.confere('D-825 · nenhuma política de escrita no central', '0',
  (SELECT count(*)::text FROM pg_policies WHERE schemaname = 'central' AND cmd <> 'SELECT'));

SELECT pg_temp.confere('D-825 · anon e authenticated sem INSERT, UPDATE nem DELETE em nenhuma tabela', '',
  (SELECT coalesce(string_agg(c.relname || ':' || r.papel || ':' || p.privilegio, ',' ORDER BY 1), '')
   FROM pg_class c
   CROSS JOIN (VALUES ('anon'), ('authenticated')) r(papel)
   CROSS JOIN (VALUES ('INSERT'), ('UPDATE'), ('DELETE')) p(privilegio)
   WHERE c.relnamespace = 'central'::regnamespace AND c.relkind = 'r'
     AND (has_table_privilege(r.papel, c.oid, p.privilegio)
          OR (p.privilegio <> 'DELETE' AND has_any_column_privilege(r.papel, c.oid, p.privilegio)))));

SELECT pg_temp.confere('D-701 · nenhuma FK do central aponta para o schema antigo', '',
  (SELECT coalesce(string_agg(c.conname, ',' ORDER BY c.conname), '') FROM pg_constraint c
   WHERE c.contype = 'f' AND c.connamespace = 'central'::regnamespace
     AND (SELECT relnamespace FROM pg_class WHERE oid = c.confrelid) NOT IN ('central'::regnamespace, 'auth'::regnamespace)));

SELECT pg_temp.confere('ENG-075 · toda FK do central tem índice começando pelas suas colunas', '',
  (SELECT coalesce(string_agg(c.conname, ',' ORDER BY c.conname), '') FROM pg_constraint c
   WHERE c.contype = 'f' AND c.connamespace = 'central'::regnamespace
     AND NOT EXISTS (
       SELECT 1 FROM pg_index i
       WHERE i.indrelid = c.conrelid
         AND (SELECT array_agg(k ORDER BY k) FROM unnest((string_to_array(i.indkey::text, ' ')::int2[])[1:cardinality(c.conkey)]) k)
           = (SELECT array_agg(k ORDER BY k) FROM unnest(c.conkey) k))));

SELECT pg_temp.confere('ENG-075 · fazenda_id, coluna do RLS, tem índice em toda tabela', '',
  (SELECT coalesce(string_agg(a.attrelid::regclass::text, ',' ORDER BY 1), '') FROM pg_attribute a
   JOIN pg_class c ON c.oid = a.attrelid
   WHERE c.relnamespace = 'central'::regnamespace AND c.relkind = 'r' AND a.attname = 'fazenda_id' AND NOT a.attisdropped
     AND NOT EXISTS (SELECT 1 FROM pg_index i WHERE i.indrelid = a.attrelid AND i.indkey[0] = a.attnum)));

SELECT pg_temp.confere('ENG-075 · vinculo_fazenda tem índice começando por usuario_id para o RLS', 'true',
  EXISTS (SELECT 1 FROM pg_index i JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = i.indkey[0]
          WHERE i.indrelid = 'central.vinculo_fazenda'::regclass AND a.attname = 'usuario_id')::text);

SET LOCAL ROLE authenticated;

SELECT pg_temp.como(:'sup_a');
SELECT pg_temp.confere('D-715 · suplementador da fazenda A lê os cochos da A', :'coc_a1' || ',' || :'coc_a2',
  (SELECT string_agg(id::text, ',' ORDER BY id) FROM central.cocho));
SELECT pg_temp.confere('D-715 · suplementador da fazenda A não lê os cochos da B', '0',
  (SELECT count(*)::text FROM central.cocho WHERE fazenda_id = :'faz_b'));
SELECT pg_temp.confere('D-715 · suplementador da A, ' || t.nome || ': lê a A e não a B',
  CASE WHEN t.nome IN ('documento', 'documento_versao', 'pan_item', 'pan_rebanho_planejado', 'pan_suplemento')
    THEN 'false|false' ELSE 'true|false' END,
  pg_temp.ve(t.nome, :'faz_a', :'faz_b')) FROM tabela_de_fazenda t
  WHERE t.nome <> 'entrega' ORDER BY t.nome;
SELECT pg_temp.confere('D-058 · o suplementador não vê as entregas da A', 'false|false',
  pg_temp.ve('entrega', :'faz_a', :'faz_b'));
SELECT pg_temp.confere('D-715 · suplementador da A lê só o próprio usuario', :'sup_a',
  (SELECT string_agg(id::text, ',') FROM central.usuario));

SELECT pg_temp.como(:'cons_a');
SELECT pg_temp.confere('D-715 · consultor responsável da A, ' || t.nome || ': lê a A e não a B', 'true|false',
  pg_temp.ve(t.nome, :'faz_a', :'faz_b')) FROM tabela_de_fazenda t ORDER BY t.nome;

SELECT pg_temp.como(:'dono_a');
SELECT pg_temp.confere('D-715 · dono do cliente A, ' || t.nome || ': lê a A e não a B', 'true|false',
  pg_temp.ve(t.nome, :'faz_a', :'faz_b')) FROM tabela_de_fazenda t ORDER BY t.nome;

SELECT pg_temp.como(:'adm_b');
SELECT pg_temp.confere('D-715 · usuário da fazenda B, ' || t.nome || ': lê a B e não a A', 'false|true',
  pg_temp.ve(t.nome, :'faz_a', :'faz_b')) FROM tabela_de_fazenda t ORDER BY t.nome;

SELECT pg_temp.como(:'cons_b');
SELECT pg_temp.confere('D-715 · consultor responsável da B, ' || t.nome || ': lê a B e não a A', 'false|true',
  pg_temp.ve(t.nome, :'faz_a', :'faz_b')) FROM tabela_de_fazenda t ORDER BY t.nome;

SELECT pg_temp.como(:'sec_a');
SELECT pg_temp.confere('D-051 · consultor secundário da A, ' || t.nome || ': lê a A e não a B', 'true|false',
  pg_temp.ve(t.nome, :'faz_a', :'faz_b')) FROM tabela_de_fazenda t ORDER BY t.nome;

SELECT pg_temp.como(:'gestor');
SELECT pg_temp.confere('D-050 · gestor do Centro-Oeste, ' || t.nome || ': lê a A, da região, e não a B, do Norte', 'true|false',
  pg_temp.ve(t.nome, :'faz_a', :'faz_b')) FROM tabela_de_fazenda t ORDER BY t.nome;

SELECT pg_temp.como(:'dir');
SELECT pg_temp.confere('D-050 · diretoria, ' || t.nome || ': lê a A e a B', 'true|true',
  pg_temp.ve(t.nome, :'faz_a', :'faz_b')) FROM tabela_de_fazenda t ORDER BY t.nome;

SELECT pg_temp.como(:'dir_t');
SELECT pg_temp.confere('D-050 · diretoria técnica, ' || t.nome || ': lê a A e a B', 'true|true',
  pg_temp.ve(t.nome, :'faz_a', :'faz_b')) FROM tabela_de_fazenda t ORDER BY t.nome;

SELECT pg_temp.como(:'ex');
SELECT pg_temp.confere('D-715 · consultor com a atribuição encerrada, ' || t.nome || ': não lê nada', 'false|false',
  pg_temp.ve(t.nome, :'faz_a', :'faz_b')) FROM tabela_de_fazenda t ORDER BY t.nome;

SELECT pg_temp.como(:'futuro');
SELECT pg_temp.confere('D-342 · consultor com a troca temporária que ainda não começou, ' || t.nome || ': não lê nada', 'false|false',
  pg_temp.ve(t.nome, :'faz_a', :'faz_b')) FROM tabela_de_fazenda t ORDER BY t.nome;

SELECT pg_temp.como(:'inativ');
SELECT pg_temp.confere('D-715 · consultor desligado da equipe, ' || t.nome || ': não lê nada', 'false|false',
  pg_temp.ve(t.nome, :'faz_a', :'faz_b')) FROM tabela_de_fazenda t ORDER BY t.nome;

SELECT pg_temp.como(:'cons_a');
SELECT pg_temp.confere('D-715 · o consultor lê a própria linha da equipe e a região; não lê a equipe dos outros',
  'consultor|Centro-Oeste,Norte',
  (SELECT string_agg(papel, ',') FROM central.equipe_maxima) || '|' ||
  (SELECT string_agg(nome, ',' ORDER BY nome) FROM central.regiao));
SELECT pg_temp.confere('D-051 · o consultor da A vê as atribuições do cliente A e nenhuma do cliente B', '3|0',
  (SELECT count(*) FILTER (WHERE cliente_id = :'cli_a') || '|' || count(*) FILTER (WHERE cliente_id = :'cli_b')
   FROM central.atribuicao_cliente));

SELECT pg_temp.como_sem_segundo_fator(:'cons_a');
SELECT pg_temp.confere('D-740 · consultor responsável da A só com a senha (aal1), ' || t.nome || ': não lê nada', 'false|false',
  pg_temp.ve(t.nome, :'faz_a', :'faz_b')) FROM tabela_de_fazenda t ORDER BY t.nome;
SELECT pg_temp.confere('D-740 · consultor só com a senha (aal1) não lê o próprio usuario nem as regiões', '0|0',
  (SELECT count(*) FROM central.usuario)::text || '|' || (SELECT count(*) FROM central.regiao)::text);
SELECT pg_temp.confere('D-740 · consultor só com a senha (aal1) ainda lê o próprio papel na equipe, para o app pedir o código', 'consultor',
  (SELECT string_agg(papel, ',') FROM central.equipe_maxima));
SELECT pg_temp.confere('D-740 · consultor só com a senha (aal1) não lê os padrões Máxima nem as revisões da importação', '0|0|0|0',
  (SELECT count(*) FROM central.padrao_versao)::text || '|' || (SELECT count(*) FROM central.categoria_animal)::text || '|' ||
  (SELECT count(*) FROM migracao.revisao_categoria_lote)::text || '|' || (SELECT count(*) FROM migracao.suplemento_atual_lote)::text);
SELECT pg_temp.confere('D-740 · consultor só com a senha (aal1) continua sem escrever direto', '42501|42501',
  pg_temp.tenta(format($s$INSERT INTO central.pasto (id, fazenda_id, retiro_id, nome, area_oficial_ha)
    VALUES ('d2000000-0000-0000-0000-000000000020', %L, %L, 'Pasto Novo', 40)$s$, :'faz_a', :'ret_a')) || '|' ||
  pg_temp.tenta(format($s$UPDATE central.pasto SET nome = 'Outro' WHERE id = %L$s$, :'pas_a')));

SELECT pg_temp.como_sem_nivel_na_sessao(:'cons_a');
SELECT pg_temp.confere('D-740 · sessão sem o nível do segundo fator no JWT vale como aal1 para o consultor, ' || t.nome, 'false|false',
  pg_temp.ve(t.nome, :'faz_a', :'faz_b')) FROM tabela_de_fazenda t ORDER BY t.nome;

SELECT pg_temp.como_sem_segundo_fator(:'sec_a');
SELECT pg_temp.confere('D-740 · consultor secundário da A só com a senha (aal1), ' || t.nome || ': não lê nada', 'false|false',
  pg_temp.ve(t.nome, :'faz_a', :'faz_b')) FROM tabela_de_fazenda t ORDER BY t.nome;

SELECT pg_temp.como_sem_segundo_fator(:'gestor');
SELECT pg_temp.confere('D-740 · gestor da região só com a senha (aal1), ' || t.nome || ': não lê nada', 'false|false',
  pg_temp.ve(t.nome, :'faz_a', :'faz_b')) FROM tabela_de_fazenda t ORDER BY t.nome;

SELECT pg_temp.como_sem_segundo_fator(:'dir');
SELECT pg_temp.confere('D-740 · diretoria só com a senha (aal1), ' || t.nome || ': não lê nada', 'false|false',
  pg_temp.ve(t.nome, :'faz_a', :'faz_b')) FROM tabela_de_fazenda t ORDER BY t.nome;

SELECT pg_temp.como_sem_segundo_fator(:'dir_t');
SELECT pg_temp.confere('D-740 · diretoria técnica só com a senha (aal1), ' || t.nome || ': não lê nada', 'false|false',
  pg_temp.ve(t.nome, :'faz_a', :'faz_b')) FROM tabela_de_fazenda t ORDER BY t.nome;
SELECT pg_temp.confere('D-740 · diretoria técnica só com a senha (aal1) não lê os padrões Máxima', '0',
  (SELECT count(*) FROM central.padrao_versao)::text);

SELECT pg_temp.como_sem_segundo_fator(:'sup_a');
SELECT pg_temp.confere('D-740 · usuário da fazenda não usa segundo fator: suplementador da A, ' || t.nome || ': lê a A e não a B',
  CASE WHEN t.nome IN ('documento', 'documento_versao', 'pan_item', 'pan_rebanho_planejado', 'pan_suplemento')
    THEN 'false|false' ELSE 'true|false' END,
  pg_temp.ve(t.nome, :'faz_a', :'faz_b')) FROM tabela_de_fazenda t
  WHERE t.nome <> 'entrega' ORDER BY t.nome;

SELECT pg_temp.como_sem_segundo_fator(:'dono_a');
SELECT pg_temp.confere('D-740 · usuário da fazenda não usa segundo fator: dono do cliente A, ' || t.nome || ': lê a A e não a B', 'true|false',
  pg_temp.ve(t.nome, :'faz_a', :'faz_b')) FROM tabela_de_fazenda t ORDER BY t.nome;

SELECT pg_temp.como_sem_nivel_na_sessao(:'adm_b');
SELECT pg_temp.confere('D-740 · usuário da fazenda não usa segundo fator: gerente da B, ' || t.nome || ': lê a B e não a A', 'false|true',
  pg_temp.ve(t.nome, :'faz_a', :'faz_b')) FROM tabela_de_fazenda t ORDER BY t.nome;
SELECT pg_temp.confere('D-740 · usuário da fazenda não usa segundo fator: gerente da B lê o próprio usuario e os padrões', '1|true',
  (SELECT count(*) FROM central.usuario)::text || '|' || ((SELECT count(*) FROM central.padrao_versao) > 0)::text);

SELECT pg_temp.como_sem_segundo_fator(:'cons_a');
SELECT pg_temp.confere('D-740 · o usuário não consulta se outra pessoa precisa de segundo fator', '42501',
  pg_temp.tenta(format('SELECT central.exige_segundo_fator(%L)', :'sup_a')));

SELECT pg_temp.como(:'sem');
SELECT pg_temp.confere('D-715 · sem vínculo, ' || t.nome || ': não lê nada', 'false|false',
  pg_temp.ve(t.nome, :'faz_a', :'faz_b')) FROM tabela_de_fazenda t ORDER BY t.nome;
SELECT pg_temp.confere('D-050 · quem não é da equipe Máxima não lê região nem equipe', '0|0',
  (SELECT count(*) FROM central.regiao)::text || '|' || (SELECT count(*) FROM central.equipe_maxima)::text);

SELECT pg_temp.como(:'gestor');
SELECT pg_temp.confere('D-825 · o gestor lê sem editar: não insere nem altera pasto da região', '42501|42501',
  pg_temp.tenta(format($s$INSERT INTO central.pasto (id, fazenda_id, retiro_id, nome, area_oficial_ha)
    VALUES ('d2000000-0000-0000-0000-000000000010', %L, %L, 'Pasto Novo', 40)$s$, :'faz_a', :'ret_a')) || '|' ||
  pg_temp.tenta(format($s$UPDATE central.pasto SET nome = 'Outro' WHERE id = %L$s$, :'pas_a')));
SELECT pg_temp.confere('D-825 · ninguém se atribui um cliente nem muda a própria equipe direto: gestor', '42501|42501',
  pg_temp.tenta(format($s$INSERT INTO central.atribuicao_cliente (id, cliente_id, consultor_id, tipo, inicio)
    VALUES ('d2000000-0000-0000-0000-000000000011', %L, %L, 'responsavel', current_date)$s$, :'cli_b', :'gestor')) || '|' ||
  pg_temp.tenta(format($s$UPDATE central.equipe_maxima SET regiao_id = %L WHERE usuario_id = %L$s$, :'reg_no', :'gestor')));

SELECT pg_temp.como(:'sup_a');
SELECT pg_temp.confere('D-825 · ninguém insere direto em evento: suplementador da A', '42501',
  pg_temp.tenta(format($s$INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem,
    payload, payload_versao, situacao, regra_versao) VALUES ('d2000000-0000-0000-0000-000000000001', %L, 'chuva', '2026-11-29',
    now(), %L, 'app_campo', '{"mm":12}', 1, 'aceito', '1.0.0')$s$, :'faz_a', :'sup_a')));

SELECT pg_temp.como(:'gestor');
SELECT pg_temp.confere('D-825 · ninguém insere direto em evento: gestor da região', '42501',
  pg_temp.tenta(format($s$INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem,
    payload, payload_versao, situacao, regra_versao) VALUES ('d2000000-0000-0000-0000-000000000002', %L, 'chuva', '2026-11-29',
    now(), %L, 'central', '{"mm":12}', 1, 'aceito', '1.0.0')$s$, :'faz_a', :'gestor')));

SELECT pg_temp.como(:'dono_a');
SELECT pg_temp.confere('D-825 · usuário vinculado não escreve direto, ' || t.nome || ': insert|update|delete',
  '42501|42501|42501',
  pg_temp.tenta(format('INSERT INTO central.%I DEFAULT VALUES', t.nome)) || '|' ||
  pg_temp.tenta(format('UPDATE central.%I SET id = id', t.nome)) || '|' ||
  pg_temp.tenta(format('DELETE FROM central.%I', t.nome)))
FROM (SELECT nome FROM tabela_de_fazenda UNION ALL SELECT nome FROM tabela_da_equipe) t ORDER BY t.nome;

RESET ROLE;
SET LOCAL ROLE anon;
SELECT pg_temp.confere('D-825 · anônimo não lê nem escreve, ' || t.nome || ': select|insert', '42501|42501',
  pg_temp.tenta(format('SELECT 1 FROM central.%I', t.nome)) || '|' ||
  pg_temp.tenta(format('INSERT INTO central.%I DEFAULT VALUES', t.nome)))
FROM (SELECT nome FROM tabela_de_fazenda UNION ALL SELECT nome FROM tabela_da_equipe) t ORDER BY t.nome;
SELECT pg_temp.confere('D-825 · ninguém insere direto em evento: anônimo', '42501',
  pg_temp.tenta(format($s$INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem,
    payload, payload_versao, situacao, regra_versao) VALUES ('d2000000-0000-0000-0000-000000000003', %L, 'chuva', '2026-11-29',
    now(), %L, 'api', '{"mm":12}', 1, 'aceito', '1.0.0')$s$, :'faz_a', :'sup_a')));

RESET ROLE;
SET LOCAL ROLE service_role;
SELECT pg_temp.confere('ENG-090 · evento.id é a chave de idempotência: o mesmo id não grava duas vezes', '23505',
  pg_temp.tenta(format($s$INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem,
    payload, payload_versao, situacao, regra_versao) VALUES (%L, %L, 'lote_criado', '2026-11-28', now(), %L, 'app_campo',
    '{"nome":"Garrotes da Aroeira"}', 1, 'aceito', '1.0.0')$s$, :'evt_a', :'faz_a', :'sup_a')));
SELECT pg_temp.confere('D-825 · a Edge Function (service_role) grava evento novo', 'ok',
  pg_temp.tenta(format($s$INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem,
    payload, payload_versao, situacao, regra_versao) VALUES ('d2000000-0000-0000-0000-000000000004', %L, 'chuva', '2026-11-29',
    now(), %L, 'app_campo', '{"mm":12}', 1, 'aceito', '1.0.0')$s$, :'faz_a', :'sup_a')));
SELECT pg_temp.confere('D-740 · a Edge Function (service_role) consulta quem precisa de segundo fator: equipe Máxima sim, fazenda não, desligado da equipe sim',
  'true|true|false|false|true',
  central.exige_segundo_fator(:'cons_a')::text || '|' || central.exige_segundo_fator(:'dir_t')::text || '|' ||
  central.exige_segundo_fator(:'sup_a')::text || '|' || central.exige_segundo_fator(:'adm_b')::text || '|' ||
  central.exige_segundo_fator(:'inativ')::text);
SELECT pg_temp.confere('D-709 · service_role muda só a situação do evento', 'ok|42501',
  pg_temp.tenta(format($s$UPDATE central.evento SET situacao = 'anulado' WHERE id = %L$s$, :'evt_a')) || '|' ||
  pg_temp.tenta(format($s$UPDATE central.evento SET payload = '{"nome":"outro"}' WHERE id = %L$s$, :'evt_a')));
SELECT pg_temp.confere('D-826 · service_role não apaga dado de negócio, ' || t.nome, '42501',
  pg_temp.tenta(format('DELETE FROM central.%I', t.nome)))
FROM (SELECT nome FROM tabela_de_fazenda WHERE nome <> 'vinculo_fazenda' UNION ALL SELECT nome FROM tabela_da_equipe) t ORDER BY t.nome;

RESET ROLE;
SELECT pg_temp.confere('D-826 · trigger recusa DELETE até para o dono das tabelas, ' || t.nome, '23001',
  pg_temp.tenta(format('DELETE FROM central.%I', t.nome)))
FROM (SELECT nome FROM tabela_de_fazenda WHERE nome <> 'vinculo_fazenda' UNION ALL SELECT nome FROM tabela_da_equipe) t ORDER BY t.nome;
SELECT pg_temp.confere('D-709 · trigger recusa mudar o conteúdo do evento até para o dono das tabelas', '23001',
  pg_temp.tenta(format($s$UPDATE central.evento SET dia_fato = '2026-11-01' WHERE id = %L$s$, :'evt_a')));

SELECT pg_temp.confere('D-821 · cocho não aponta para pasto de outra fazenda', '23503',
  pg_temp.tenta(format($s$INSERT INTO central.cocho (id, fazenda_id, pasto_id, nome) VALUES
    ('d3000000-0000-0000-0000-000000000001', %L, %L, 'C-99')$s$, :'faz_a', :'pas_b')));
SELECT pg_temp.confere('D-821 · lote_cocho não liga lote da A a cocho da B', '23503',
  pg_temp.tenta(format($s$INSERT INTO central.lote_cocho (id, fazenda_id, lote_id, cocho_id, suplemento_id) VALUES
    ('d3000000-0000-0000-0000-000000000002', %L, %L, %L, %L)$s$, :'faz_a', :'lot_a', :'coc_b', :'supl_a')));
SELECT pg_temp.confere('D-822 · código do lote é único na fazenda', '23505',
  pg_temp.tenta(format($s$INSERT INTO central.lote (id, fazenda_id, codigo, nome, local_tipo, local_id, criado_por_evento_id)
    VALUES ('d3000000-0000-0000-0000-000000000003', %L, 'L-0001', 'Outro', 'pasto', %L, %L)$s$, :'faz_a', :'pas_a', :'evt_a')));
SELECT pg_temp.confere('D-730 · fazenda recusa fuso que não existe', '22023',
  pg_temp.tenta(format($s$INSERT INTO central.fazenda (id, cliente_id, nome, fuso) VALUES
    ('d3000000-0000-0000-0000-000000000004', %L, 'Fazenda Nova', 'America/Atlantida')$s$, :'cli_a')));
SELECT pg_temp.confere('D-724 · documento só aponta como publicada uma versão dele mesmo', '23503',
  pg_temp.tenta(format($s$UPDATE central.documento SET versao_publicada_id = %L WHERE id = %L$s$, :'ver_b', :'doc_a')));


CREATE FUNCTION pg_temp.vinculos_de(p_usuario uuid) RETURNS text LANGUAGE sql AS $$
  SELECT coalesce(string_agg(f.nome || ':' || v.papel_vinculo || ':' || v.origem, ',' ORDER BY f.nome, v.papel_vinculo), '-')
  FROM central.vinculo_fazenda v JOIN central.fazenda f ON f.id = v.fazenda_id
  WHERE v.usuario_id = p_usuario
$$;

SELECT pg_temp.confere('D-715 · os vínculos da equipe vêm da atribuição e da equipe, com a origem certa',
  'Fazenda Boa Vista:consultor_responsavel:atribuicao_cliente|Fazenda Boa Vista:consultor_secundario:atribuicao_cliente|'
  'Fazenda Santa Rita:consultor_responsavel:atribuicao_cliente|Fazenda Boa Vista:gestor_regiao:equipe_maxima|'
  'Fazenda Boa Vista:diretoria:equipe_maxima,Fazenda Santa Rita:diretoria:equipe_maxima|'
  'Fazenda Boa Vista:diretoria_tecnica:equipe_maxima,Fazenda Santa Rita:diretoria_tecnica:equipe_maxima|-|-|-',
  pg_temp.vinculos_de(:'cons_a') || '|' || pg_temp.vinculos_de(:'sec_a') || '|' || pg_temp.vinculos_de(:'cons_b') || '|' ||
  pg_temp.vinculos_de(:'gestor') || '|' || pg_temp.vinculos_de(:'dir') || '|' || pg_temp.vinculos_de(:'dir_t') || '|' ||
  pg_temp.vinculos_de(:'ex') || '|' || pg_temp.vinculos_de(:'futuro') || '|' || pg_temp.vinculos_de(:'inativ'));

SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'gestor');
SELECT pg_temp.confere('D-825 · usuário não roda o recálculo de vínculos', '42501',
  pg_temp.tenta('SELECT central.recalcular_vinculos_da_equipe_maxima()'));
RESET ROLE;

SET LOCAL ROLE service_role;
SELECT pg_temp.confere('D-715 · a Edge Function (service_role) encerra hoje a atribuição do consultor A e o vínculo some na hora', 'ok|-',
  pg_temp.tenta(format($s$UPDATE central.atribuicao_cliente SET fim = (now() AT TIME ZONE 'America/Cuiaba')::date
    WHERE id = 'cd100000-0000-0000-0000-0000000000a2'$s$)) || '|' || pg_temp.vinculos_de(:'cons_a'));
SELECT pg_temp.confere('D-342 · a Edge Function (service_role) atribui o cliente A ao consultor B e ele ganha o vínculo', 'ok',
  pg_temp.tenta(format($s$INSERT INTO central.atribuicao_cliente (id, cliente_id, consultor_id, tipo, inicio)
    VALUES ('cd100000-0000-0000-0000-0000000000b3', %L, %L, 'responsavel', current_date - 2)$s$, :'cli_a', :'cons_b')));
SELECT pg_temp.confere('D-342 · o consultor B passa a ler a A e a B',
  'Fazenda Boa Vista:consultor_responsavel:atribuicao_cliente,Fazenda Santa Rita:consultor_responsavel:atribuicao_cliente',
  pg_temp.vinculos_de(:'cons_b'));
RESET ROLE;

SELECT central.recalcular_vinculos_da_equipe_maxima(now() + interval '20 days');
SELECT pg_temp.confere('D-342 · a troca temporária vale no período: daqui a 20 dias o consultor substituto tem o vínculo',
  'Fazenda Santa Rita:consultor_responsavel:atribuicao_cliente', pg_temp.vinculos_de(:'futuro'));
SELECT central.recalcular_vinculos_da_equipe_maxima(now() + interval '50 days');
SELECT pg_temp.confere('D-342 · terminado o período da troca temporária, o vínculo some', '-', pg_temp.vinculos_de(:'futuro'));
SELECT central.recalcular_vinculos_da_equipe_maxima();

INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso, regiao_id) VALUES
  ('c2000000-0000-0000-0000-0000000000b2', :'cli_b', 'Fazenda Santa Rita II', 'Goiatins', 'TO', 'America/Araguaina', :'reg_co');
SELECT pg_temp.confere('D-344 · fazenda nova do cliente B entra no vínculo do consultor da B, do gestor da região e da diretoria',
  'consultor_responsavel,diretoria,diretoria_tecnica,gestor_regiao',
  (SELECT string_agg(papel_vinculo, ',' ORDER BY papel_vinculo) FROM central.vinculo_fazenda
   WHERE fazenda_id = 'c2000000-0000-0000-0000-0000000000b2' AND usuario_id IN (:'cons_b', :'gestor', :'dir', :'dir_t')));

UPDATE central.equipe_maxima SET regiao_id = :'reg_no' WHERE usuario_id = :'gestor';
SELECT pg_temp.confere('D-715 · o gestor muda para o Norte e os vínculos acompanham a região',
  'Fazenda Santa Rita:gestor_regiao:equipe_maxima', pg_temp.vinculos_de(:'gestor'));

UPDATE central.fazenda SET regiao_id = :'reg_no' WHERE id = :'faz_a';
SELECT pg_temp.confere('D-715 · a fazenda muda para o Norte e entra no vínculo do gestor do Norte',
  'Fazenda Boa Vista:gestor_regiao:equipe_maxima,Fazenda Santa Rita:gestor_regiao:equipe_maxima', pg_temp.vinculos_de(:'gestor'));

UPDATE central.usuario SET ativo = false WHERE id = :'dir';
UPDATE central.equipe_maxima SET ativo = false WHERE usuario_id = :'sec_a';
SELECT pg_temp.confere('D-715 · usuário inativado e membro desligado da equipe perdem os vínculos', '-|-',
  pg_temp.vinculos_de(:'dir') || '|' || pg_temp.vinculos_de(:'sec_a'));

SELECT pg_temp.confere('D-050 · gestor sem região e diretoria com região são recusados', '23514|23514',
  pg_temp.tenta(format($s$INSERT INTO central.equipe_maxima (id, usuario_id, papel) VALUES
    ('d3000000-0000-0000-0000-000000000010', %L, 'gestor')$s$, :'dir_t')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.equipe_maxima (id, usuario_id, papel, regiao_id) VALUES
    ('d3000000-0000-0000-0000-000000000011', %L, 'diretoria', %L)$s$, :'dir_t', :'reg_co')));
SELECT pg_temp.confere('D-342 · atribuição recusa fim antes do início e troca temporária sem fim', '23514|23514',
  pg_temp.tenta(format($s$INSERT INTO central.atribuicao_cliente (id, cliente_id, consultor_id, tipo, inicio, fim)
    VALUES ('d3000000-0000-0000-0000-000000000012', %L, %L, 'secundario', current_date, current_date)$s$, :'cli_a', :'cons_b')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.atribuicao_cliente (id, cliente_id, consultor_id, tipo, inicio, temporaria)
    VALUES ('d3000000-0000-0000-0000-000000000013', %L, %L, 'responsavel', current_date, true)$s$, :'cli_a', :'cons_b')));
CREATE FUNCTION pg_temp.recalculo_agendado() RETURNS text LANGUAGE plpgsql AS $$
DECLARE v_agendado boolean;
BEGIN
  IF to_regclass('cron.job') IS NULL THEN
    RETURN 'ok';
  END IF;
  EXECUTE $q$SELECT EXISTS (SELECT 1 FROM cron.job
    WHERE jobname = 'central_recalcula_vinculos_da_equipe_maxima' AND schedule = '5 * * * *')$q$ INTO v_agendado;
  RETURN CASE WHEN v_agendado THEN 'ok' ELSE 'pg_cron sem o recálculo agendado' END;
END $$;
SELECT pg_temp.confere('D-342 · com pg_cron no banco, o recálculo dos vínculos fica agendado de hora em hora', 'ok',
  pg_temp.recalculo_agendado());

\ir replica_local/fim.sql
