BEGIN;

\set adm     'e0000000-0000-0000-0000-0000000000a1'
\set ger     'e0000000-0000-0000-0000-0000000000a2'
\set cap     'e0000000-0000-0000-0000-0000000000a3'
\set vaq     'e0000000-0000-0000-0000-0000000000a4'
\set sup     'e0000000-0000-0000-0000-0000000000a5'
\set lei     'e0000000-0000-0000-0000-0000000000a6'
\set dono    'e0000000-0000-0000-0000-0000000000a7'
\set cons    'e0000000-0000-0000-0000-0000000000a8'
\set adm_b   'e0000000-0000-0000-0000-0000000000b1'
\set sem     'e0000000-0000-0000-0000-0000000000d1'
\set reg     'e1100000-0000-0000-0000-0000000000a1'
\set cli_a   'e1000000-0000-0000-0000-0000000000a1'
\set cli_b   'e1000000-0000-0000-0000-0000000000b1'
\set faz_a   'e2000000-0000-0000-0000-0000000000a1'
\set faz_b   'e2000000-0000-0000-0000-0000000000b1'
\set cat_nuc 'e3000000-0000-0000-0000-000000000001'
\set emb_cat 'e3100000-0000-0000-0000-000000000001'
\set emb_faz 'e3100000-0000-0000-0000-000000000002'
\set nucleo  'e4000000-0000-0000-0000-0000000000a1'
\set milho   'e4000000-0000-0000-0000-0000000000a2'
\set ins_b   'e4000000-0000-0000-0000-0000000000b1'
\set supl    'e5000000-0000-0000-0000-0000000000a1'
\set supl_b  'e5000000-0000-0000-0000-0000000000b1'
\set form    'e6000000-0000-0000-0000-0000000000a1'
\set fv1     'e6100000-0000-0000-0000-0000000000a1'
\set fv3     'e6100000-0000-0000-0000-0000000000a3'
\set ent_1   'e7000000-0000-0000-0000-0000000000a1'
\set ent_2   'e7000000-0000-0000-0000-0000000000a2'
\set ent_b   'e7000000-0000-0000-0000-0000000000b1'
\set bat_1   'e7100000-0000-0000-0000-0000000000a1'
\set bat_2   'e7100000-0000-0000-0000-0000000000a2'
\set sal_nuc 'e8000000-0000-0000-0000-0000000000a1'
\set sal_sup 'e8000000-0000-0000-0000-0000000000a2'
\set sal_b   'e8000000-0000-0000-0000-0000000000b1'
\set cus_nuc 'e8100000-0000-0000-0000-0000000000a1'
\set cus_b   'e8100000-0000-0000-0000-0000000000b1'
\set pre_1   'e8200000-0000-0000-0000-0000000000a1'
\set pre_2   'e8200000-0000-0000-0000-0000000000a2'
\set pre_b   'e8200000-0000-0000-0000-0000000000b1'
\set cam_1   'e8300000-0000-0000-0000-0000000000a1'
\set cam_2   'e8300000-0000-0000-0000-0000000000a2'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;

CREATE FUNCTION pg_temp.tenta(p_sql text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE p_sql;
  RETURN 'ok';
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;

CREATE FUNCTION pg_temp.como(p_uid text) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'session_id', p_uid, 'role', 'authenticated', 'aal', 'aal2')::text, true);
$$;

CREATE FUNCTION pg_temp.contagem(p_tabela text, p_fazenda uuid) RETURNS text LANGUAGE plpgsql AS $$
DECLARE v_total bigint;
BEGIN
  EXECUTE format('SELECT count(*) FROM central.%I WHERE fazenda_id = %L', p_tabela, p_fazenda) INTO v_total;
  RETURN v_total::text;
END $$;

CREATE FUNCTION pg_temp.o_que_le(p_fazenda uuid) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.contagem('estoque_saldo', p_fazenda) || '|' || pg_temp.contagem('estoque_camada', p_fazenda) || '|' ||
         pg_temp.contagem('insumo_embalagem', p_fazenda) || '|' || pg_temp.contagem('estoque_custo', p_fazenda) || '|' ||
         pg_temp.contagem('estoque_entrada_preco', p_fazenda)
$$;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'u' || right(u, 4) || '@estoque.teste', now()
FROM unnest(ARRAY[:'adm', :'ger', :'cap', :'vaq', :'sup', :'lei', :'dono', :'cons', :'adm_b', :'sem']) AS u;

INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'adm', 'Helena Admin', 'fazenda', false),
  (:'ger', 'Marcos Gerente', 'fazenda', false),
  (:'cap', 'Joaquim Capataz', 'fazenda', false),
  (:'vaq', 'Valdir Vaqueiro', 'fazenda', false),
  (:'sup', 'Antônio Suplementador', 'fazenda', false),
  (:'lei', 'Cláudia Leitura', 'fazenda', false),
  (:'dono', 'Dono do Cliente A', 'fazenda', false),
  (:'cons', 'Consultor Responsável', 'maxima', true),
  (:'adm_b', 'Admin da Fazenda B', 'fazenda', false),
  (:'sem', 'Pessoa sem vínculo', 'fazenda', false);

INSERT INTO central.regiao (id, nome) VALUES (:'reg', 'Centro-Oeste');

INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli_a', 'Agropecuária Serra Dourada Ltda', '48370521000100', 'juridica'),
  (:'cli_b', 'Pecuária Santa Luzia Ltda', '27195834000100', 'juridica');

INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso, regiao_id) VALUES
  (:'faz_a', :'cli_a', 'Fazenda Serra Dourada', 'Nova Xavantina', 'MT', 'America/Cuiaba', :'reg'),
  (:'faz_b', :'cli_b', 'Fazenda Santa Luzia', 'Paraíso do Tocantins', 'TO', 'America/Araguaina', :'reg');

INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil)
SELECT gen_random_uuid(), u.id::uuid, u.fazenda::uuid, u.perfil
FROM (VALUES (:'adm', :'faz_a', 'admin'), (:'ger', :'faz_a', 'gerente'), (:'cap', :'faz_a', 'capataz'),
             (:'vaq', :'faz_a', 'vaqueiro'), (:'sup', :'faz_a', 'suplementador'), (:'lei', :'faz_a', 'leitura'),
             (:'adm_b', :'faz_b', 'admin')) AS u(id, fazenda, perfil);

INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
SELECT gen_random_uuid(), u.id::uuid, u.fazenda::uuid, u.papel, u.origem
FROM (VALUES (:'adm', :'faz_a', 'usuario_fazenda', 'usuario_fazenda'), (:'ger', :'faz_a', 'usuario_fazenda', 'usuario_fazenda'),
             (:'cap', :'faz_a', 'usuario_fazenda', 'usuario_fazenda'), (:'vaq', :'faz_a', 'usuario_fazenda', 'usuario_fazenda'),
             (:'sup', :'faz_a', 'usuario_fazenda', 'usuario_fazenda'), (:'lei', :'faz_a', 'usuario_fazenda', 'usuario_fazenda'),
             (:'dono', :'faz_a', 'dono_cliente', 'cliente_socio'),
             (:'adm_b', :'faz_b', 'usuario_fazenda', 'usuario_fazenda')) AS u(id, fazenda, papel, origem);

INSERT INTO central.equipe_maxima (id, usuario_id, papel, regiao_id) VALUES
  ('e9000000-0000-0000-0000-0000000000a8', :'cons', 'consultor', :'reg');
INSERT INTO central.atribuicao_cliente (id, cliente_id, consultor_id, tipo, inicio) VALUES
  ('e9100000-0000-0000-0000-0000000000a8', :'cli_a', :'cons', 'responsavel', current_date - 100);

INSERT INTO central.suplemento (id, fazenda_id, nome, tipo, consumo_referencia_g) VALUES
  (:'supl', :'faz_a', 'Proteinado da seca 40', 'proteinado', 400),
  (:'supl_b', :'faz_b', 'Sal mineral 80', 'mineral', 80);
INSERT INTO central.formula (id, fazenda_id, suplemento_id) VALUES (:'form', :'faz_a', :'supl');
INSERT INTO central.formula_versao (id, fazenda_id, formula_id, numero, vigente_desde, motivo, autor_id) VALUES
  (:'fv1', :'faz_a', :'form', 1, '2026-06-01', 'manual', :'cons'),
  (:'fv3', :'faz_a', :'form', 3, '2026-10-20', 'ajuste_fechamento', :'cons');

INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao, situacao, regra_versao) VALUES
  (:'ent_1', :'faz_a', 'estoque_entrada', '2026-11-10', '2026-11-10 10:00:00+00', :'ger', 'central', '{"quilos":2000}', 1, 'aceito', '1.0.0'),
  (:'ent_2', :'faz_a', 'estoque_entrada', '2026-11-28', '2026-11-28 10:00:00+00', :'sup', 'app_campo', '{"quilos":500}', 1, 'aceito', '1.0.0'),
  (:'ent_b', :'faz_b', 'estoque_entrada', '2026-11-12', '2026-11-12 10:00:00+00', :'adm_b', 'central', '{"quilos":1000}', 1, 'aceito', '1.0.0'),
  (:'bat_1', :'faz_a', 'batida', '2026-10-01', '2026-10-01 09:00:00+00', :'sup', 'app_campo', '{"sacos":40}', 1, 'aceito', '1.0.0'),
  (:'bat_2', :'faz_a', 'batida', '2026-11-20', '2026-11-20 09:00:00+00', :'sup', 'app_campo', '{"sacos":40}', 1, 'aceito', '1.0.0');

SET LOCAL ROLE service_role;

SELECT pg_temp.confere('D-067 · a Edge Function cadastra o núcleo Máxima no catálogo com prazo de entrega', 'ok',
  pg_temp.tenta(format($s$INSERT INTO central.insumo_catalogo (id, codigo, nome, tipo, prazo_entrega_dias)
    VALUES (%L, 'nucleo_proteico_seca', 'Núcleo proteico da seca', 'nucleo', 15)$s$, :'cat_nuc')));
SELECT pg_temp.confere('D-067 · código do catálogo é único e o tipo vem da lista (núcleo, ingrediente, pastagem, sanidade, dieta)', '23505|23514',
  pg_temp.tenta($s$INSERT INTO central.insumo_catalogo (id, codigo, nome, tipo)
    VALUES ('e3000000-0000-0000-0000-000000000002', 'nucleo_proteico_seca', 'Outro nome', 'nucleo')$s$) || '|' ||
  pg_temp.tenta($s$INSERT INTO central.insumo_catalogo (id, codigo, nome, tipo)
    VALUES ('e3000000-0000-0000-0000-000000000003', 'vacina_aftosa', 'Vacina', 'remedio')$s$));

SELECT pg_temp.confere('D-068 · o núcleo da fazenda aponta para o catálogo, com estoque de segurança e prazo', 'ok',
  pg_temp.tenta(format($s$INSERT INTO central.insumo_fazenda (id, fazenda_id, nome, tipo, insumo_catalogo_id, estoque_seguranca_kg, prazo_entrega_dias)
    VALUES (%L, %L, 'Núcleo proteico da seca', 'nucleo', %L, 600, 15)$s$, :'nucleo', :'faz_a', :'cat_nuc')));
SELECT pg_temp.confere('D-067 · insumo próprio da fazenda fica sem catálogo', 'ok',
  pg_temp.tenta(format($s$INSERT INTO central.insumo_fazenda (id, fazenda_id, nome, tipo, estoque_seguranca_kg)
    VALUES (%L, %L, 'Milho moído', 'ingrediente', 1500)$s$, :'milho', :'faz_a')));
SELECT pg_temp.confere('D-068 · dois insumos ativos do mesmo item do catálogo na fazenda são recusados', '23505',
  pg_temp.tenta(format($s$INSERT INTO central.insumo_fazenda (id, fazenda_id, nome, tipo, insumo_catalogo_id)
    VALUES ('e4000000-0000-0000-0000-0000000000a9', %L, 'Núcleo repetido', 'nucleo', %L)$s$, :'faz_a', :'cat_nuc')));
SELECT pg_temp.confere('D-067 · estoque de segurança negativo e prazo acima de um ano são recusados', '23514|23514',
  pg_temp.tenta(format($s$INSERT INTO central.insumo_fazenda (id, fazenda_id, nome, tipo, estoque_seguranca_kg)
    VALUES ('e4000000-0000-0000-0000-0000000000aa', %L, 'Sal comum', 'ingrediente', -1)$s$, :'faz_a')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.insumo_fazenda (id, fazenda_id, nome, tipo, prazo_entrega_dias)
    VALUES ('e4000000-0000-0000-0000-0000000000ab', %L, 'Ureia', 'ingrediente', 400)$s$, :'faz_a')));
INSERT INTO central.insumo_fazenda (id, fazenda_id, nome, tipo) VALUES (:'ins_b', :'faz_b', 'Núcleo mineral', 'nucleo');

SELECT pg_temp.confere('D-325 · embalagem do catálogo (big bag) e embalagem própria da fazenda (saco 50 kg) convertem para kg', 'ok|ok',
  pg_temp.tenta(format($s$INSERT INTO central.insumo_embalagem (id, insumo_catalogo_id, nome, quilos)
    VALUES (%L, %L, 'Big bag 1.000 kg', 1000)$s$, :'emb_cat', :'cat_nuc')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.insumo_embalagem (id, fazenda_id, insumo_fazenda_id, nome, quilos)
    VALUES (%L, %L, %L, 'Saco 50 kg', 50)$s$, :'emb_faz', :'faz_a', :'milho')));
SELECT pg_temp.confere('D-325 · embalagem é do catálogo ou da fazenda, nunca dos dois nem de nenhum; peso zero é recusado', '23514|23514|23514',
  pg_temp.tenta(format($s$INSERT INTO central.insumo_embalagem (id, insumo_catalogo_id, fazenda_id, insumo_fazenda_id, nome, quilos)
    VALUES ('e3100000-0000-0000-0000-000000000003', %L, %L, %L, 'Saco 25 kg', 25)$s$, :'cat_nuc', :'faz_a', :'milho')) || '|' ||
  pg_temp.tenta($s$INSERT INTO central.insumo_embalagem (id, nome, quilos)
    VALUES ('e3100000-0000-0000-0000-000000000004', 'Saco solto', 25)$s$) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.insumo_embalagem (id, fazenda_id, insumo_fazenda_id, nome, quilos)
    VALUES ('e3100000-0000-0000-0000-000000000005', %L, %L, 'Saco vazio', 0)$s$, :'faz_a', :'milho')));
SELECT pg_temp.confere('D-325 · duas embalagens ativas com o mesmo nome no mesmo insumo são recusadas', '23505',
  pg_temp.tenta(format($s$INSERT INTO central.insumo_embalagem (id, fazenda_id, insumo_fazenda_id, nome, quilos)
    VALUES ('e3100000-0000-0000-0000-000000000006', %L, %L, ' saco 50 KG ', 50)$s$, :'faz_a', :'milho')));

SELECT pg_temp.confere('D-111 · D-112 · saldo do insumo na fazenda, em kg, com versão para o conflito (D-713)', 'ok|ok',
  pg_temp.tenta(format($s$INSERT INTO central.estoque_saldo (id, fazenda_id, insumo_fazenda_id, quilos, versao)
    VALUES (%L, %L, %L, 2500, 2)$s$, :'sal_nuc', :'faz_a', :'nucleo')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.estoque_saldo (id, fazenda_id, insumo_fazenda_id, quilos, versao)
    VALUES (%L, %L, %L, 1000, 1)$s$, :'sal_b', :'faz_b', :'ins_b')));
SELECT pg_temp.confere('D-112 · um saldo só por insumo na fazenda', '23505',
  pg_temp.tenta(format($s$INSERT INTO central.estoque_saldo (id, fazenda_id, insumo_fazenda_id, quilos)
    VALUES ('e8000000-0000-0000-0000-0000000000a9', %L, %L, 10)$s$, :'faz_a', :'nucleo')));
SELECT pg_temp.confere('D-113 · produto pronto tem saldo em sacos; insumo em kg; item duplo, sem item ou quantidade negativa são recusados',
  'ok|23514|23514|23514|23514',
  pg_temp.tenta(format($s$INSERT INTO central.estoque_saldo (id, fazenda_id, suplemento_id, sacos, versao)
    VALUES (%L, %L, %L, 46, 2)$s$, :'sal_sup', :'faz_a', :'supl')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.estoque_saldo (id, fazenda_id, insumo_fazenda_id, suplemento_id, quilos)
    VALUES ('e8000000-0000-0000-0000-0000000000aa', %L, %L, %L, 10)$s$, :'faz_a', :'milho', :'supl')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.estoque_saldo (id, fazenda_id, quilos)
    VALUES ('e8000000-0000-0000-0000-0000000000ab', %L, 10)$s$, :'faz_a')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.estoque_saldo (id, fazenda_id, insumo_fazenda_id, sacos)
    VALUES ('e8000000-0000-0000-0000-0000000000ac', %L, %L, 3)$s$, :'faz_a', :'milho')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.estoque_saldo (id, fazenda_id, insumo_fazenda_id, quilos)
    VALUES ('e8000000-0000-0000-0000-0000000000ad', %L, %L, -0.5)$s$, :'faz_a', :'milho')));
SELECT pg_temp.confere('D-713 · o servidor sobe a versão do saldo a cada evento aceito', 'ok',
  pg_temp.tenta(format($s$UPDATE central.estoque_saldo SET quilos = 2450, versao = versao + 1 WHERE id = %L$s$, :'sal_nuc')));
SELECT pg_temp.confere('D-713 · gravar o saldo sem subir a versão, pulando versão ou voltando é recusado', '23001|23001|23001',
  pg_temp.tenta(format($s$UPDATE central.estoque_saldo SET quilos = 2400 WHERE id = %L$s$, :'sal_nuc')) || '|' ||
  pg_temp.tenta(format($s$UPDATE central.estoque_saldo SET versao = versao + 2 WHERE id = %L$s$, :'sal_nuc')) || '|' ||
  pg_temp.tenta(format($s$UPDATE central.estoque_saldo SET versao = 1 WHERE id = %L$s$, :'sal_nuc')));
SELECT pg_temp.confere('D-713 · o saldo do núcleo fica na versão 3 com 2.450 kg', '3:2450.000',
  (SELECT versao || ':' || quilos FROM central.estoque_saldo WHERE id = :'sal_nuc'));

SELECT pg_temp.confere('D-309 · D-823 · cada batida vira uma camada do produto pronto com a versão da fórmula usada', 'ok|ok',
  pg_temp.tenta(format($s$INSERT INTO central.estoque_camada (id, fazenda_id, suplemento_id, formula_versao_id, batida_evento_id,
      produzida_em, sacos_produzidos, sacos_restantes)
    VALUES (%L, %L, %L, %L, %L, '2026-10-01', 40, 6)$s$, :'cam_1', :'faz_a', :'supl', :'fv1', :'bat_1')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.estoque_camada (id, fazenda_id, suplemento_id, formula_versao_id, batida_evento_id,
      produzida_em, sacos_produzidos, sacos_restantes)
    VALUES (%L, %L, %L, %L, %L, '2026-11-20', 40, 40)$s$, :'cam_2', :'faz_a', :'supl', :'fv3', :'bat_2')));
SELECT pg_temp.confere('D-309 · camada sem batida, batida repetida e mais sacos restantes que produzidos são recusados', '23503|23505|23514',
  pg_temp.tenta(format($s$INSERT INTO central.estoque_camada (id, fazenda_id, suplemento_id, formula_versao_id, batida_evento_id,
      produzida_em, sacos_produzidos, sacos_restantes)
    VALUES ('e8300000-0000-0000-0000-0000000000a9', %L, %L, %L, 'e7100000-0000-0000-0000-0000000000ff', '2026-11-21', 10, 10)$s$,
    :'faz_a', :'supl', :'fv3')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.estoque_camada (id, fazenda_id, suplemento_id, formula_versao_id, batida_evento_id,
      produzida_em, sacos_produzidos, sacos_restantes)
    VALUES ('e8300000-0000-0000-0000-0000000000aa', %L, %L, %L, %L, '2026-11-20', 10, 10)$s$, :'faz_a', :'supl', :'fv3', :'bat_2')) || '|' ||
  pg_temp.tenta(format($s$UPDATE central.estoque_camada SET sacos_restantes = 41 WHERE id = %L$s$, :'cam_2')));
SELECT pg_temp.confere('D-309 · a distribuição consome a camada mais antiga primeiro (FIFO)', 'v1:6,v3:40',
  (SELECT string_agg('v' || fv.numero || ':' || c.sacos_restantes, ',' ORDER BY c.produzida_em, c.criado_em)
   FROM central.estoque_camada c JOIN central.formula_versao fv ON fv.id = c.formula_versao_id
   WHERE c.suplemento_id = :'supl' AND c.sacos_restantes > 0));

SELECT pg_temp.confere('D-324 · a Edge Function grava os kg com preço e o valor pago do saldo do insumo', 'ok|ok',
  pg_temp.tenta(format($s$INSERT INTO central.estoque_custo (id, fazenda_id, estoque_saldo_id, quilos_com_preco, valor_pago)
    VALUES (%L, %L, %L, 2000, 4900)$s$, :'cus_nuc', :'faz_a', :'sal_nuc')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.estoque_custo (id, fazenda_id, estoque_saldo_id, quilos_com_preco, valor_pago)
    VALUES (%L, %L, %L, 1000, 4200)$s$, :'cus_b', :'faz_b', :'sal_b')));
SELECT pg_temp.confere('D-324 · custo médio = valor pago ÷ kg com preço (R$ 4.900 ÷ 2.000 kg)', '2.4500',
  (SELECT round(valor_pago / quilos_com_preco, 4)::text FROM central.estoque_custo WHERE id = :'cus_nuc'));
SELECT pg_temp.confere('D-324 · valor pago sem kg com preço é recusado', '23514',
  pg_temp.tenta(format($s$UPDATE central.estoque_custo SET quilos_com_preco = 0 WHERE id = %L$s$, :'cus_nuc')));

SELECT pg_temp.confere('D-870 · entrada do campo fica com preço pendente; entrada da sede já vem com preço', 'ok|ok|ok',
  pg_temp.tenta(format($s$INSERT INTO central.estoque_entrada_preco (id, fazenda_id, entrada_evento_id, insumo_fazenda_id, quilos,
      preco_kg, preco_informado_por, preco_informado_em)
    VALUES (%L, %L, %L, %L, 2000, 2.45, %L, '2026-11-10 18:00:00+00')$s$, :'pre_1', :'faz_a', :'ent_1', :'nucleo', :'ger')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.estoque_entrada_preco (id, fazenda_id, entrada_evento_id, insumo_fazenda_id, quilos)
    VALUES (%L, %L, %L, %L, 500)$s$, :'pre_2', :'faz_a', :'ent_2', :'nucleo')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.estoque_entrada_preco (id, fazenda_id, entrada_evento_id, insumo_fazenda_id, quilos,
      preco_kg, preco_informado_por, preco_informado_em)
    VALUES (%L, %L, %L, %L, 1000, 4.2, %L, '2026-11-12 18:00:00+00')$s$, :'pre_b', :'faz_b', :'ent_b', :'ins_b', :'adm_b')));
SELECT pg_temp.confere('D-870 · preço sem quem informou, preço zero ou segunda entrada do mesmo evento são recusados', '23514|23514|23505',
  pg_temp.tenta(format($s$UPDATE central.estoque_entrada_preco SET preco_kg = 2.5 WHERE id = %L$s$, :'pre_2')) || '|' ||
  pg_temp.tenta(format($s$UPDATE central.estoque_entrada_preco SET preco_kg = 0, preco_informado_por = %L,
    preco_informado_em = now() WHERE id = %L$s$, :'ger', :'pre_2')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.estoque_entrada_preco (id, fazenda_id, entrada_evento_id, insumo_fazenda_id, quilos)
    VALUES ('e8200000-0000-0000-0000-0000000000a9', %L, %L, %L, 500)$s$, :'faz_a', :'ent_2', :'nucleo')));
SELECT pg_temp.confere('D-870 · o gerente completa o preço pendente', 'ok',
  pg_temp.tenta(format($s$UPDATE central.estoque_entrada_preco SET preco_kg = 2.5, preco_informado_por = %L,
    preco_informado_em = '2026-11-29 12:00:00+00' WHERE id = %L$s$, :'ger', :'pre_2')));
SELECT pg_temp.confere('D-870 · trocar o preço já completado ou os kg da entrada é recusado', '23001|23001',
  pg_temp.tenta(format($s$UPDATE central.estoque_entrada_preco SET preco_kg = 2.6 WHERE id = %L$s$, :'pre_2')) || '|' ||
  pg_temp.tenta(format($s$UPDATE central.estoque_entrada_preco SET quilos = 400 WHERE id = %L$s$, :'pre_1')));

SELECT pg_temp.confere('ENG-073 · ' || t || ': a Edge Function não tem DELETE', '42501',
  pg_temp.tenta(format('DELETE FROM central.%I', t)))
FROM unnest(ARRAY['insumo_catalogo', 'insumo_embalagem', 'estoque_saldo', 'estoque_camada', 'estoque_custo',
                  'estoque_entrada_preco']) AS t ORDER BY t;

RESET ROLE;

SELECT pg_temp.confere('ENG-073 · ' || t || ': DELETE é recusado pelo gatilho até para o dono do banco', '23001',
  pg_temp.tenta(format('DELETE FROM central.%I', t)))
FROM unnest(ARRAY['insumo_catalogo', 'insumo_embalagem', 'estoque_saldo', 'estoque_camada', 'estoque_custo',
                  'estoque_entrada_preco']) AS t ORDER BY t;

SELECT pg_temp.confere('D-216 · catálogo, embalagens, custos e preços das entradas ficam na auditoria', '1|2|2|4',
  (SELECT count(*) FROM central.auditoria WHERE tabela = 'insumo_catalogo')::text || '|' ||
  (SELECT count(*) FROM central.auditoria WHERE tabela = 'insumo_embalagem')::text || '|' ||
  (SELECT count(*) FROM central.auditoria WHERE tabela = 'estoque_custo')::text || '|' ||
  (SELECT count(*) FROM central.auditoria WHERE tabela = 'estoque_entrada_preco')::text);

SET LOCAL ROLE authenticated;

SELECT pg_temp.como(:'adm');
SELECT pg_temp.confere('D-054 · admin da fazenda lê saldo, camadas, embalagens, custo e preço da A, e nada da B', '2|2|1|1|2 · 0|0|0|0|0',
  pg_temp.o_que_le(:'faz_a') || ' · ' || pg_temp.o_que_le(:'faz_b'));
SELECT pg_temp.como(:'ger');
SELECT pg_temp.confere('D-054 · gerente também vê os valores em R$ da fazenda', '2|2|1|1|2 · 0|0|0|0|0',
  pg_temp.o_que_le(:'faz_a') || ' · ' || pg_temp.o_que_le(:'faz_b'));
SELECT pg_temp.confere('D-054 · gerente vê o custo médio e o preço pago', '2.4500|2.4500,2.5000',
  (SELECT round(valor_pago / quilos_com_preco, 4)::text FROM central.estoque_custo) || '|' ||
  (SELECT string_agg(preco_kg::text, ',' ORDER BY preco_kg) FROM central.estoque_entrada_preco));
SELECT pg_temp.como(:'dono');
SELECT pg_temp.confere('D-054 · dono do cliente vê os valores em R$', '2|2|1|1|2', pg_temp.o_que_le(:'faz_a'));
SELECT pg_temp.como(:'cons');
SELECT pg_temp.confere('D-054 · consultor responsável (aal2) vê os valores em R$ da fazenda atendida', '2|2|1|1|2 · 0|0|0|0|0',
  pg_temp.o_que_le(:'faz_a') || ' · ' || pg_temp.o_que_le(:'faz_b'));
SELECT pg_temp.como(:'cap');
SELECT pg_temp.confere('D-054 · capataz lê saldo, camadas e embalagens, mas não custo nem preço', '2|2|1|0|0',
  pg_temp.o_que_le(:'faz_a'));
SELECT pg_temp.como(:'vaq');
SELECT pg_temp.confere('D-054 · vaqueiro lê saldo, camadas e embalagens, mas não custo nem preço', '2|2|1|0|0',
  pg_temp.o_que_le(:'faz_a'));
SELECT pg_temp.como(:'sup');
SELECT pg_temp.confere('D-054 · suplementador lê saldo, camadas e embalagens, mas não custo nem preço', '2|2|1|0|0',
  pg_temp.o_que_le(:'faz_a'));
SELECT pg_temp.como(:'lei');
SELECT pg_temp.confere('D-054 · leitura lê saldo, camadas e embalagens, mas não custo nem preço', '2|2|1|0|0',
  pg_temp.o_que_le(:'faz_a'));
SELECT pg_temp.como(:'sup');
SELECT pg_temp.confere('D-054 · suplementador não vê o custo nem pela função de checagem', 'false|true',
  central.ve_valores_em_reais(:'faz_a')::text || '|' ||
  (SELECT count(*) = 0 FROM central.estoque_custo)::text);
SELECT pg_temp.como(:'sem');
SELECT pg_temp.confere('D-715 · quem não tem vínculo não lê o estoque de nenhuma fazenda', '0|0|0|0|0 · 0|0|0|0|0',
  pg_temp.o_que_le(:'faz_a') || ' · ' || pg_temp.o_que_le(:'faz_b'));
SELECT pg_temp.confere('D-715 · quem não tem vínculo nem é da equipe não lê o catálogo Máxima', '0',
  (SELECT count(*)::text FROM central.insumo_catalogo));
SELECT pg_temp.como(:'adm_b');
SELECT pg_temp.confere('D-067 · admin da B lê o catálogo Máxima e a embalagem dele, mas não as embalagens próprias da A', '1|1|0',
  (SELECT count(*)::text FROM central.insumo_catalogo) || '|' ||
  (SELECT count(*)::text FROM central.insumo_embalagem WHERE fazenda_id IS NULL) || '|' ||
  pg_temp.contagem('insumo_embalagem', :'faz_a'));
SELECT pg_temp.confere('D-054 · admin da B vê os valores em R$ da B e não os da A', '0|0 · 1|1',
  pg_temp.contagem('estoque_custo', :'faz_a') || '|' || pg_temp.contagem('estoque_entrada_preco', :'faz_a') || ' · ' ||
  pg_temp.contagem('estoque_custo', :'faz_b') || '|' || pg_temp.contagem('estoque_entrada_preco', :'faz_b'));

RESET ROLE;

CREATE FUNCTION pg_temp.o_que_le_dos_custos(p_fazenda text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.tenta('SELECT custo_kg FROM central.insumo_fazenda') || '|' ||
         pg_temp.tenta('SELECT custo_kg FROM central.pan_suplemento') || '|' ||
         pg_temp.tenta('SELECT id, nome, estoque_seguranca_kg FROM central.insumo_fazenda') || '|' ||
         ((SELECT count(*) FROM central.insumo_custo WHERE fazenda_id = p_fazenda::uuid) > 0)::text
$$;
GRANT EXECUTE ON FUNCTION pg_temp.o_que_le_dos_custos(text) TO authenticated;

SET LOCAL ROLE authenticated;

SELECT pg_temp.como(:'adm');
SELECT pg_temp.confere('D-054 · admin: custo do insumo e do PAN só pela visão de quem vê R$', '42501|42501|ok|true',
  pg_temp.o_que_le_dos_custos(:'faz_a'));
SELECT pg_temp.confere('D-054 · admin: a visão do custo do PAN segue a mesma regra', 'true',
  (SELECT bool_and(central.ve_valores_em_reais(fazenda_id)) IS NOT FALSE FROM central.pan_suplemento_custo)::text);

SELECT pg_temp.como(:'ger');
SELECT pg_temp.confere('D-054 · gerente: custo do insumo e do PAN só pela visão de quem vê R$', '42501|42501|ok|true',
  pg_temp.o_que_le_dos_custos(:'faz_a'));
SELECT pg_temp.confere('D-054 · gerente: a visão do custo do PAN segue a mesma regra', 'true',
  (SELECT bool_and(central.ve_valores_em_reais(fazenda_id)) IS NOT FALSE FROM central.pan_suplemento_custo)::text);

SELECT pg_temp.como(:'dono');
SELECT pg_temp.confere('D-054 · dono do cliente: custo do insumo e do PAN só pela visão de quem vê R$', '42501|42501|ok|true',
  pg_temp.o_que_le_dos_custos(:'faz_a'));
SELECT pg_temp.confere('D-054 · dono do cliente: a visão do custo do PAN segue a mesma regra', 'true',
  (SELECT bool_and(central.ve_valores_em_reais(fazenda_id)) IS NOT FALSE FROM central.pan_suplemento_custo)::text);

SELECT pg_temp.como(:'cons');
SELECT pg_temp.confere('D-054 · consultor responsável: custo do insumo e do PAN só pela visão de quem vê R$', '42501|42501|ok|true',
  pg_temp.o_que_le_dos_custos(:'faz_a'));
SELECT pg_temp.confere('D-054 · consultor responsável: a visão do custo do PAN segue a mesma regra', 'true',
  (SELECT bool_and(central.ve_valores_em_reais(fazenda_id)) IS NOT FALSE FROM central.pan_suplemento_custo)::text);

SELECT pg_temp.como(:'cap');
SELECT pg_temp.confere('D-054 · capataz: custo do insumo e do PAN só pela visão de quem vê R$', '42501|42501|ok|false',
  pg_temp.o_que_le_dos_custos(:'faz_a'));
SELECT pg_temp.confere('D-054 · capataz: a visão do custo do PAN segue a mesma regra', 'true',
  (SELECT bool_and(central.ve_valores_em_reais(fazenda_id)) IS NOT FALSE FROM central.pan_suplemento_custo)::text);

SELECT pg_temp.como(:'vaq');
SELECT pg_temp.confere('D-054 · vaqueiro: custo do insumo e do PAN só pela visão de quem vê R$', '42501|42501|ok|false',
  pg_temp.o_que_le_dos_custos(:'faz_a'));
SELECT pg_temp.confere('D-054 · vaqueiro: a visão do custo do PAN segue a mesma regra', 'true',
  (SELECT bool_and(central.ve_valores_em_reais(fazenda_id)) IS NOT FALSE FROM central.pan_suplemento_custo)::text);

SELECT pg_temp.como(:'sup');
SELECT pg_temp.confere('D-054 · suplementador: custo do insumo e do PAN só pela visão de quem vê R$', '42501|42501|ok|false',
  pg_temp.o_que_le_dos_custos(:'faz_a'));
SELECT pg_temp.confere('D-054 · suplementador: a visão do custo do PAN segue a mesma regra', 'true',
  (SELECT bool_and(central.ve_valores_em_reais(fazenda_id)) IS NOT FALSE FROM central.pan_suplemento_custo)::text);

SELECT pg_temp.como(:'lei');
SELECT pg_temp.confere('D-054 · leitura: custo do insumo e do PAN só pela visão de quem vê R$', '42501|42501|ok|false',
  pg_temp.o_que_le_dos_custos(:'faz_a'));
SELECT pg_temp.confere('D-054 · leitura: a visão do custo do PAN segue a mesma regra', 'true',
  (SELECT bool_and(central.ve_valores_em_reais(fazenda_id)) IS NOT FALSE FROM central.pan_suplemento_custo)::text);

SELECT pg_temp.como(:'adm_b');
SELECT pg_temp.confere('D-054 · admin de outra fazenda: custo do insumo e do PAN só pela visão de quem vê R$', '42501|42501|ok|false',
  pg_temp.o_que_le_dos_custos(:'faz_a'));
SELECT pg_temp.confere('D-054 · admin de outra fazenda: a visão do custo do PAN segue a mesma regra', 'true',
  (SELECT bool_and(central.ve_valores_em_reais(fazenda_id)) IS NOT FALSE FROM central.pan_suplemento_custo)::text);

RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub', :'cons', 'session_id', :'cons', 'role', 'authenticated', 'aal', 'aal1')::text, true);
SELECT pg_temp.confere('D-740 · consultor só com a senha (aal1) não lê estoque, custo, preço nem catálogo', '0|0|0|0|0 · 0',
  pg_temp.o_que_le(:'faz_a') || ' · ' || (SELECT count(*)::text FROM central.insumo_catalogo));

SELECT pg_temp.como(:'adm');
SELECT pg_temp.confere('ENG-072 · ' || t || ': o admin não escreve direto, só pela Edge Function', '42501|42501',
  pg_temp.tenta(format('INSERT INTO central.%I (id) VALUES (gen_random_uuid())', t)) || '|' ||
  pg_temp.tenta(format('UPDATE central.%I SET id = id', t)))
FROM unnest(ARRAY['insumo_catalogo', 'insumo_embalagem', 'estoque_saldo', 'estoque_camada', 'estoque_custo',
                  'estoque_entrada_preco']) AS t ORDER BY t;

RESET ROLE;
SET LOCAL ROLE anon;
SELECT pg_temp.confere('ENG-071 · ' || t || ': anônimo não lê', '42501',
  pg_temp.tenta(format('SELECT count(*) FROM central.%I', t)))
FROM unnest(ARRAY['insumo_catalogo', 'insumo_embalagem', 'estoque_saldo', 'estoque_camada', 'estoque_custo',
                  'estoque_entrada_preco']) AS t ORDER BY t;

RESET ROLE;
UPDATE central.usuario_fazenda SET excecoes = '[{"permissao":"ver_valores","estado":"desliga"}]'
  WHERE usuario_id = :'ger' AND fazenda_id = :'faz_a';
UPDATE central.usuario_fazenda SET excecoes = '[{"permissao":"ver_valores","estado":"liga"}]'
  WHERE usuario_id = :'cap' AND fazenda_id = :'faz_a';
SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'ger');
SELECT pg_temp.confere('D-716 · D-054 · gerente com ver_valores desligada perde a função e a RLS dos valores em R$', 'false|0',
  central.ve_valores_em_reais(:'faz_a')::text || '|' || pg_temp.contagem('estoque_custo', :'faz_a'));
SELECT pg_temp.como(:'cap');
SELECT pg_temp.confere('D-716 · D-054 · capataz com ver_valores ligada ganha a função e a RLS dos valores em R$', 'true|1',
  central.ve_valores_em_reais(:'faz_a')::text || '|' || pg_temp.contagem('estoque_custo', :'faz_a'));
RESET ROLE;

\ir replica_local/fim.sql
