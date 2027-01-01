BEGIN;

\set cons    'e0000000-0000-4000-8000-0000000000c1'
\set cons2   'e0000000-0000-4000-8000-0000000000c2'
\set admin   'e0000000-0000-4000-8000-0000000000a1'
\set cli_a   'e1000000-0000-4000-8000-0000000000a1'
\set faz_a   'e2000000-0000-4000-8000-0000000000a1'
\set ret_a   'e3000000-0000-4000-8000-0000000000a1'
\set pas_a   'e4000000-0000-4000-8000-0000000000a1'
\set coc_a   'e5000000-0000-4000-8000-0000000000a1'
\set ev_lote 'e6000000-0000-4000-8000-0000000000a1'
\set lote_a  'e7000000-0000-4000-8000-0000000000a1'
\set nucleo  'e8000000-0000-4000-8000-0000000000a1'
\set sal     'e8000000-0000-4000-8000-0000000000a2'
\set pas_b   'e4000000-0000-4000-8000-0000000000b1'
\set pas_c   'e4000000-0000-4000-8000-0000000000c1'
\set coc_b   'e5000000-0000-4000-8000-0000000000b1'
\set ev_b    'e6000000-0000-4000-8000-0000000000b1'
\set ev_c    'e6000000-0000-4000-8000-0000000000c1'
\set lote_b  'e7000000-0000-4000-8000-0000000000b1'
\set lote_c  'e7000000-0000-4000-8000-0000000000c1'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;
CREATE TEMP TABLE gravado (rotulo text PRIMARY KEY, corpo jsonb) ON COMMIT DROP;
GRANT ALL ON gravado TO service_role;
CREATE TEMP TABLE publicado (rotulo text PRIMARY KEY, corpo jsonb) ON COMMIT DROP;
GRANT ALL ON publicado TO service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;

CREATE FUNCTION pg_temp.como(p_uid text) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'session_id', p_uid, 'role', 'authenticated')::text, true);
$$;

CREATE FUNCTION pg_temp.tenta(p_sql text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE p_sql;
  RETURN 'ok';
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES
  (:'cons', 'cons@formula.teste', now()),
  (:'cons2', 'cons2@formula.teste', now()),
  (:'admin', 'admin@formula.teste', now());

INSERT INTO central.usuario (id, nome, tipo, ativo) VALUES
  (:'cons', 'Consultor Responsável', 'maxima', true),
  (:'cons2', 'Consultor Secundário', 'maxima', true),
  (:'admin', 'Admin da Fazenda', 'fazenda', true);

INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa)
  VALUES (:'cli_a', 'Agropecuária Boa Vista Ltda', '11222333000181', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso)
  VALUES (:'faz_a', :'cli_a', 'Fazenda Boa Vista', 'Cáceres', 'MT', 'America/Cuiaba');

INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem) VALUES
  ('e9000000-0000-4000-8000-0000000000c1', :'cons', :'faz_a', 'consultor_responsavel', 'atribuicao_cliente'),
  ('e9000000-0000-4000-8000-0000000000c2', :'cons2', :'faz_a', 'consultor_secundario', 'atribuicao_cliente');
INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil)
  VALUES ('e9000000-0000-4000-8000-0000000000a1', :'admin', :'faz_a', 'admin');

INSERT INTO central.retiro (id, fazenda_id, nome) VALUES (:'ret_a', :'faz_a', 'Único');
INSERT INTO central.pasto (id, fazenda_id, retiro_id, nome, area_oficial_ha)
  VALUES (:'pas_a', :'faz_a', :'ret_a', 'Pasto da Aroeira', 48.5);
INSERT INTO central.pasto (id, fazenda_id, retiro_id, nome, area_oficial_ha) VALUES
  (:'pas_b', :'faz_a', :'ret_a', 'Pasto do Ipê', 30),
  (:'pas_c', :'faz_a', :'ret_a', 'Pasto sem cocho', 12);
INSERT INTO central.cocho (id, fazenda_id, pasto_id, nome) VALUES
  (:'coc_a', :'faz_a', :'pas_a', 'Cocho geral'),
  (:'coc_b', :'faz_a', :'pas_b', 'Cocho do Ipê');
INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao,
  situacao, regra_versao) VALUES
  (:'ev_lote', :'faz_a', 'lote_criado', '2026-11-20', '2026-11-20 12:00:00+00', :'cons', 'migracao', '{}', 1, 'aceito', '1.0.0'),
  (:'ev_b', :'faz_a', 'lote_criado', '2026-11-20', '2026-11-20 12:01:00+00', :'cons', 'migracao', '{}', 1, 'aceito', '1.0.0'),
  (:'ev_c', :'faz_a', 'lote_criado', '2026-11-20', '2026-11-20 12:02:00+00', :'cons', 'migracao', '{}', 1, 'aceito', '1.0.0');
INSERT INTO central.lote (id, fazenda_id, codigo, nome, local_tipo, local_id, criado_por_evento_id) VALUES
  (:'lote_a', :'faz_a', 'L-0001', 'Garrotes', 'pasto', :'pas_a', :'ev_lote'),
  (:'lote_b', :'faz_a', 'L-0002', 'Novilhas', 'pasto', :'pas_b', :'ev_b'),
  (:'lote_c', :'faz_a', 'L-0003', 'Bezerros', 'pasto', :'pas_c', :'ev_c');
INSERT INTO central.insumo_fazenda (id, fazenda_id, nome, tipo) VALUES
  (:'nucleo', :'faz_a', 'Núcleo Recria 40', 'nucleo'),
  (:'sal', :'faz_a', 'Sal comum', 'ingrediente');

SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'cons');
SELECT pg_temp.confere('ENG-072 · a sessão do consultor não escreve direto na fórmula, no suplemento nem no ingrediente', '42501|42501|42501',
  pg_temp.tenta(format($s$INSERT INTO central.formula (id, fazenda_id, suplemento_id) VALUES (gen_random_uuid(), %L, gen_random_uuid())$s$, :'faz_a')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.suplemento (id, fazenda_id, nome, tipo, consumo_referencia_g) VALUES (gen_random_uuid(), %L, 'Direto', 'mineral', 80)$s$, :'faz_a')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.formula_ingrediente (id, fazenda_id, formula_versao_id, insumo_fazenda_id, inclusao) VALUES (gen_random_uuid(), %L, gen_random_uuid(), %L, 1)$s$, :'faz_a', :'nucleo')));

SET LOCAL ROLE service_role;


INSERT INTO gravado (rotulo, corpo) SELECT 'mineral', central.gravar_formula(:'faz_a', 'criar', :'cons',
  '{"nome": "Mineral 80", "tipo": "mineral", "consumoReferenciaGramas": 80}'::jsonb,
  format('[{"insumoFazendaId": "%s", "inclusao": 0.6}, {"insumoFazendaId": "%s", "inclusao": 0.4}]', :'nucleo', :'sal')::jsonb,
  ARRAY[:'lote_a']::uuid[], NULL, 1, 'manual');

SELECT pg_temp.confere('D-085 · o consultor cria o suplemento com a v1 da fórmula e os lotes escolhidos', '1|1|2|1',
  (SELECT corpo ->> 'versao' FROM gravado WHERE rotulo = 'mineral') || '|' ||
  (SELECT count(*)::text FROM central.formula_versao fv JOIN central.formula f ON f.id = fv.formula_id WHERE f.fazenda_id = :'faz_a') || '|' ||
  (SELECT count(*)::text FROM central.formula_ingrediente fi JOIN central.formula_versao fv ON fv.id = fi.formula_versao_id WHERE fv.fazenda_id = :'faz_a') || '|' ||
  (SELECT count(*)::text FROM central.lote_cocho lc WHERE lc.fazenda_id = :'faz_a' AND lc.ativo));

SELECT pg_temp.confere('D-821 · o lote recebe o cocho do próprio pasto, não o primeiro cocho da fazenda', 'Cocho geral',
  (SELECT c.nome FROM central.lote_cocho lc JOIN central.cocho c ON c.id = lc.cocho_id
    WHERE lc.lote_id = :'lote_a' AND lc.ativo));

SELECT pg_temp.confere('D-196 · a fazenda recebe o aviso de fórmula alterada na primeira versão', '1|1',
  (SELECT count(*)::text FROM central.aviso_do_usuario a WHERE a.fazenda_id = :'faz_a' AND a.origem = 'formula_alterada' AND a.origem_id IS NOT NULL) || '|' ||
  (SELECT count(*)::text FROM central.aviso_do_usuario a JOIN central.usuario_fazenda uf ON uf.usuario_id = a.usuario_id
    WHERE a.fazenda_id = :'faz_a' AND a.origem = 'formula_alterada' AND uf.perfil = 'admin'));

SELECT pg_temp.confere('D-084 · o lote cujo pasto não tem cocho é recusado com mensagem clara', '23514',
  pg_temp.tenta(format($s$SELECT central.gravar_formula(%L, 'lotes', %L, NULL, '[]'::jsonb, ARRAY[%L, %L]::uuid[], %L)$s$,
    :'faz_a', :'cons', :'lote_a', :'lote_c', (SELECT corpo ->> 'suplemento_id' FROM gravado WHERE rotulo = 'mineral'))));

INSERT INTO gravado (rotulo, corpo) SELECT 'proteinado', central.gravar_formula(:'faz_a', 'criar', :'cons',
  '{"nome": "Proteinado 300", "tipo": "proteinado", "consumoReferenciaGramas": 300}'::jsonb,
  format('[{"insumoFazendaId": "%s", "inclusao": 1}]', :'nucleo')::jsonb,
  ARRAY[:'lote_b']::uuid[], NULL, 1, 'manual');

SELECT pg_temp.confere('D-713 · D-821 · o par lote × cocho que já serve outro suplemento não é trocado em silêncio', '23505|Proteinado 300',
  pg_temp.tenta(format($s$SELECT central.gravar_formula(%L, 'lotes', %L, NULL, '[]'::jsonb, ARRAY[%L, %L]::uuid[], %L)$s$,
    :'faz_a', :'cons', :'lote_a', :'lote_b', (SELECT corpo ->> 'suplemento_id' FROM gravado WHERE rotulo = 'mineral'))) || '|' ||
  (SELECT s.nome FROM central.lote_cocho lc JOIN central.suplemento s ON s.id = lc.suplemento_id
    WHERE lc.lote_id = :'lote_b' AND lc.cocho_id = :'coc_b' AND lc.ativo));

INSERT INTO gravado (rotulo, corpo) SELECT 'mineral_sem_lotes', central.gravar_formula(:'faz_a', 'lotes', :'cons', NULL, '[]'::jsonb,
  '{}'::uuid[], (SELECT (corpo ->> 'suplemento_id')::uuid FROM gravado WHERE rotulo = 'mineral'));

SELECT pg_temp.confere('D-713 · o lote tirado da fórmula sai da instrução do cocho no pacote do campo', 'false|0|1',
  (SELECT lc.ativo::text FROM central.lote_cocho lc WHERE lc.lote_id = :'lote_a' AND lc.cocho_id = :'coc_a') || '|' ||
  (SELECT count(*)::text FROM jsonb_array_elements(central.pacote_do_campo(:'faz_a') -> 'cochosDosLotes') e
    WHERE e.value ->> 'loteId' = :'lote_a') || '|' ||
  (SELECT count(*)::text FROM jsonb_array_elements(central.pacote_do_campo(:'faz_a') -> 'cochosDosLotes') e
    WHERE e.value ->> 'loteId' = :'lote_b'));

SELECT pg_temp.confere('D-085 · quem não é consultor da fazenda não grava a fórmula', '42501',
  pg_temp.tenta(format($s$SELECT central.gravar_formula(%L, 'versao', %L, NULL,
    '[{"insumoFazendaId": "%s", "inclusao": 1}]'::jsonb, '{}'::uuid[], %L, 2, 'manual')$s$,
    :'faz_a', :'admin', :'nucleo', (SELECT corpo ->> 'suplemento_id' FROM gravado WHERE rotulo = 'mineral'))));

SELECT pg_temp.confere('D-085 · a versão fora de ordem é recusada', '40001',
  pg_temp.tenta(format($s$SELECT central.gravar_formula(%L, 'versao', %L, NULL,
    '[{"insumoFazendaId": "%s", "inclusao": 1}]'::jsonb, '{}'::uuid[], %L, 5, 'manual')$s$,
    :'faz_a', :'cons', :'nucleo', (SELECT corpo ->> 'suplemento_id' FROM gravado WHERE rotulo = 'mineral'))));

INSERT INTO gravado (rotulo, corpo) SELECT 'mineral_v2', central.gravar_formula(:'faz_a', 'versao', :'cons', NULL,
  format('[{"insumoFazendaId": "%s", "inclusao": 0.75}, {"insumoFazendaId": "%s", "inclusao": 0.25}]', :'nucleo', :'sal')::jsonb,
  '{}'::uuid[], (SELECT (corpo ->> 'suplemento_id')::uuid FROM gravado WHERE rotulo = 'mineral'), 2, 'ajuste_fechamento');

SELECT pg_temp.confere('D-085 · D-308 · a v2 do ajuste do fechamento entra e a v1 continua no histórico', '2|2|ajuste_fechamento',
  (SELECT corpo ->> 'versao' FROM gravado WHERE rotulo = 'mineral_v2') || '|' ||
  (SELECT count(*)::text FROM central.formula_versao fv JOIN central.formula f ON f.id = fv.formula_id
    WHERE f.suplemento_id = (SELECT (corpo ->> 'suplemento_id')::uuid FROM gravado WHERE rotulo = 'mineral')) || '|' ||
  (SELECT fv.motivo FROM central.formula_versao fv JOIN central.formula f ON f.id = fv.formula_id
    WHERE f.suplemento_id = (SELECT (corpo ->> 'suplemento_id')::uuid FROM gravado WHERE rotulo = 'mineral')
    ORDER BY fv.numero DESC LIMIT 1));

RESET ROLE;
INSERT INTO central.insumo_fazenda (id, fazenda_id, nome, tipo) VALUES
  ('d0850000-0000-0000-0000-0000000000f1', :'faz_a', 'Vacina', 'sanidade'),
  ('d0850000-0000-0000-0000-0000000000f2', :'faz_a', 'Semente', 'pastagem'),
  ('d0850000-0000-0000-0000-0000000000f3', :'faz_a', 'Dieta pronta', 'dieta');
SET LOCAL ROLE service_role;
CREATE FUNCTION pg_temp.versao_com(p_insumo text, p_versao int) RETURNS text LANGUAGE sql AS $f$
  SELECT pg_temp.tenta(format($s$SELECT central.gravar_formula(%L, 'versao', %L, NULL,
    '[{"insumoFazendaId": "%s", "inclusao": 1}]'::jsonb, '{}'::uuid[], %L, %s, 'manual')$s$,
    f.fazenda_id, v.autor_id, p_insumo, f.suplemento_id, p_versao))
  FROM gravado g JOIN central.formula f ON f.suplemento_id = (g.corpo ->> 'suplemento_id')::uuid
  JOIN central.formula_versao v ON v.formula_id = f.id AND v.numero = 1
  WHERE g.rotulo = 'mineral';
$f$;
SELECT pg_temp.confere('SAA-93 · sanidade e pastagem não entram em fórmula; dieta entra', '23514|23514|ok',
  pg_temp.versao_com('d0850000-0000-0000-0000-0000000000f1', 3) || '|' ||
  pg_temp.versao_com('d0850000-0000-0000-0000-0000000000f2', 3) || '|' ||
  pg_temp.versao_com('d0850000-0000-0000-0000-0000000000f3', 3));
RESET ROLE;
UPDATE central.insumo_fazenda SET tipo = 'sanidade' WHERE id = 'd0850000-0000-0000-0000-0000000000f3';
SET LOCAL ROLE service_role;
SELECT pg_temp.confere('SAA-93 · o insumo que a fórmula já usava continua aceito nela', 'ok',
  pg_temp.versao_com('d0850000-0000-0000-0000-0000000000f3', 4));

SELECT pg_temp.confere('D-307 · o mês só fica fechado depois de o fechamento ser publicado', 'false|false',
  (SELECT central.mes_esta_fechado(:'faz_a', DATE '2026-11-15'))::text || '|' ||
  (SELECT central.mes_esta_fechado(:'faz_a', DATE '2026-12-15'))::text);

INSERT INTO publicado (rotulo, corpo)
  SELECT 'novembro', central.publicar_fechamento(:'faz_a', 2026, 11, '{"mes": 11}'::jsonb, :'cons', 'Novembro fechado');

SELECT pg_temp.confere('D-086 · D-307 · o consultor responsável publica o fechamento de novembro', '1|2026-11-30|true|false',
  (SELECT corpo ->> 'versao' FROM publicado WHERE rotulo = 'novembro') || '|' ||
  (SELECT corpo ->> 'vigente_desde' FROM publicado WHERE rotulo = 'novembro') || '|' ||
  (SELECT central.mes_esta_fechado(:'faz_a', DATE '2026-11-15'))::text || '|' ||
  (SELECT central.mes_esta_fechado(:'faz_a', DATE '2026-12-15'))::text);

SELECT pg_temp.confere('D-307 · só o consultor responsável publica o fechamento', '42501|42501',
  pg_temp.tenta(format($s$SELECT central.publicar_fechamento(%L, 2026, 12, '{"mes": 12}'::jsonb, %L)$s$, :'faz_a', :'admin')) || '|' ||
  pg_temp.tenta(format($s$SELECT central.publicar_fechamento(%L, 2026, 12, '{"mes": 12}'::jsonb, %L)$s$, :'faz_a', :'cons2')));

INSERT INTO publicado (rotulo, corpo)
  SELECT 'dezembro', central.publicar_fechamento(:'faz_a', 2026, 12, '{"mes": 12}'::jsonb, :'cons');

SELECT pg_temp.confere('D-335 · o mês publicado antes continua fechado depois do fechamento seguinte', '2|true|true',
  (SELECT corpo ->> 'versao' FROM publicado WHERE rotulo = 'dezembro') || '|' ||
  (SELECT central.mes_esta_fechado(:'faz_a', DATE '2026-11-15'))::text || '|' ||
  (SELECT central.mes_esta_fechado(:'faz_a', DATE '2026-12-15'))::text);

SELECT pg_temp.confere('D-086 · o mês publicado é lido pelo conteúdo do documento', '12',
  (SELECT (v.entrada ->> 'mes') FROM central.documento d
    JOIN central.documento_versao v ON v.id = d.versao_publicada_id
    WHERE d.fazenda_id = :'faz_a' AND d.tipo = 'fechamento_consumo' AND d.ano = 2026));

\ir replica_local/fim.sql
