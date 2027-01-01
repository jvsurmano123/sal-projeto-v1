BEGIN;

\set vaq_a   'e0000000-0000-0000-0000-0000000004a1'
\set adm_b   'e0000000-0000-0000-0000-0000000004b1'
\set diretor 'e0000000-0000-0000-0000-0000000004c1'
\set sem     'e0000000-0000-0000-0000-0000000004d1'
\set cli_a   'e1000000-0000-0000-0000-0000000004a1'
\set cli_b   'e1000000-0000-0000-0000-0000000004b1'
\set faz_a   'e2000000-0000-0000-0000-0000000004a1'
\set faz_b   'e2000000-0000-0000-0000-0000000004b1'
\set ret_a   'e3000000-0000-0000-0000-0000000004a1'
\set pas_a   'e4000000-0000-0000-0000-0000000004a1'
\set evt_a   'e6000000-0000-0000-0000-0000000004a1'
\set evt_ap  'e6000000-0000-0000-0000-0000000004a2'
\set evt_bp  'e6000000-0000-0000-0000-0000000004b2'
\set lot_a   'e7000000-0000-0000-0000-0000000004a1'
\set raca_a  'e8000000-0000-0000-0000-0000000004a1'
\set raca_b  'e8000000-0000-0000-0000-0000000004b1'
\set v_racas '5a000001-0000-4000-8000-000000000020'
\set v_causa '5a000001-0000-4000-8000-000000000021'
\set nelore  '5a000010-0000-4000-8000-000000000001'
\set bezerro '5a000002-0000-4000-8000-000000000001'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;

CREATE FUNCTION pg_temp.como(p_uid text) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'session_id', p_uid, 'role', 'authenticated', 'aal', 'aal2')::text, true);
$$;

CREATE FUNCTION pg_temp.como_sem_segundo_fator(p_uid text) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'session_id', p_uid, 'role', 'authenticated', 'aal', 'aal1')::text, true);
$$;

CREATE FUNCTION pg_temp.tenta(p_sql text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE p_sql;
  RETURN 'ok';
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;

CREATE FUNCTION pg_temp.conta(p_tabela text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE v bigint;
BEGIN
  EXECUTE format('SELECT count(*) FROM central.%I', p_tabela) INTO v;
  RETURN v::text;
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES
  (:'vaq_a', 'vaq_a@rebanho.teste', now()),
  (:'adm_b', 'adm_b@rebanho.teste', now()),
  (:'diretor', 'diretor@rebanho.teste', now()),
  (:'sem', 'sem@rebanho.teste', now());

INSERT INTO central.usuario (id, nome, tipo, ativo) VALUES
  (:'vaq_a', 'Vaqueiro da Fazenda Boa Vista', 'fazenda', true),
  (:'adm_b', 'Admin da Fazenda Santa Rita', 'fazenda', true),
  (:'diretor', 'Diretora Técnica', 'maxima', true),
  (:'sem', 'Pessoa sem vínculo', 'fazenda', true);

INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli_a', 'Agropecuária Boa Vista Ltda', '11222333000181', 'juridica'),
  (:'cli_b', 'João da Silva', '12345678909', 'fisica');

INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso) VALUES
  (:'faz_a', :'cli_a', 'Fazenda Boa Vista', 'Cáceres', 'MT', 'America/Cuiaba'),
  (:'faz_b', :'cli_b', 'Fazenda Santa Rita', 'Rio Verde', 'GO', 'America/Sao_Paulo');

INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem) VALUES
  ('ed000000-0000-0000-0000-0000000004a1', :'vaq_a', :'faz_a', 'usuario_fazenda', 'usuario_fazenda'),
  ('ed000000-0000-0000-0000-0000000004b1', :'adm_b', :'faz_b', 'usuario_fazenda', 'usuario_fazenda');

INSERT INTO central.retiro (id, fazenda_id, nome) VALUES (:'ret_a', :'faz_a', 'Único');
INSERT INTO central.pasto (id, fazenda_id, retiro_id, nome, area_oficial_ha) VALUES
  (:'pas_a', :'faz_a', :'ret_a', 'Pasto 21', 48.5);

INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao, situacao, regra_versao) VALUES
  (:'evt_a', :'faz_a', 'lote_criado', '2026-11-28', '2026-11-28 10:15:00+00', :'vaq_a', 'central', '{"nome":"Vacas paridas"}', 1, 'aceito', '1'),
  (:'evt_ap', :'faz_a', 'transferencia', '2026-12-01', '2026-12-01 11:00:00+00', :'vaq_a', 'app_campo', '{"loteId":"x"}', 1, 'aguardando_aprovacao', '1'),
  (:'evt_bp', :'faz_b', 'venda', '2026-12-01', '2026-12-01 12:00:00+00', :'adm_b', 'app_campo', '{"loteId":"y"}', 1, 'aguardando_aprovacao', '1');
INSERT INTO central.lote (id, fazenda_id, codigo, nome, local_tipo, local_id, criado_por_evento_id) VALUES
  (:'lot_a', :'faz_a', 'L-0231', 'Vacas paridas', 'pasto', :'pas_a', :'evt_a');

INSERT INTO central.raca_fazenda (id, fazenda_id, codigo, nome) VALUES
  (:'raca_a', :'faz_a', 'nelore_mocho_da_casa', 'Nelore mocho da casa'),
  (:'raca_b', :'faz_b', 'tricross', 'Tricross');

SELECT pg_temp.confere('D-722 · raças e causas de morte têm versão 1 de padrão publicada',
  'causas_morte:1:publicada,racas:1:publicada',
  (SELECT string_agg(tipo || ':' || numero || ':' || estado, ',' ORDER BY tipo) FROM central.padrao_versao
   WHERE tipo IN ('racas', 'causas_morte')));

SELECT pg_temp.confere('D-334 · lista provisória com 28 causas de morte em 6 grupos', '28|6',
  (SELECT count(*) || '|' || count(DISTINCT grupo) FROM central.causa_morte WHERE padrao_versao_id = :'v_causa'));

SELECT pg_temp.confere('D-334 · só "outra", "outra doença" e "outra intoxicação" exigem descrição',
  'outra_doenca,intoxicacao_outra,outra',
  (SELECT string_agg(codigo, ',' ORDER BY ordem) FROM central.causa_morte WHERE exige_descricao));

SELECT pg_temp.confere('D-906 · lista provisória de 12 raças, com Nelore primeiro', '12|nelore',
  (SELECT count(*) || '|' || (array_agg(codigo ORDER BY ordem))[1] FROM central.raca WHERE padrao_versao_id = :'v_racas'));

SELECT pg_temp.confere('D-070 · idade de referência das categorias que mudam pela idade',
  'bezerro_mamando:0-8,bezerra_mamando:0-8,bezerro_desmamado:8-12,bezerra_desmamada:8-12,garrote:12-24,'
  'tourinho:12-24,novilha:12-24,boi_magro:24-36,novilha_erada:24-36,boi_terminacao:30-,touro:24-',
  (SELECT string_agg(codigo || ':' || idade_minima_meses || '-' || coalesce(idade_maxima_meses::text, ''), ',' ORDER BY ordem)
   FROM central.categoria_animal WHERE idade_minima_meses IS NOT NULL));

SELECT pg_temp.confere('D-061 · composição do lote tem categoria, sexo, era, era estimada, raça, cabeças e peso médio',
  'cabecas,categoria_id,era,era_estimada,peso_medio_kg,raca_id,sexo',
  (SELECT string_agg(column_name, ',' ORDER BY column_name) FROM information_schema.columns
   WHERE table_schema = 'central' AND table_name = 'lote_composicao'
     AND column_name IN ('categoria_id', 'sexo', 'era', 'era_estimada', 'raca_id', 'cabecas', 'peso_medio_kg')));

SELECT pg_temp.confere('ENG-075 · FKs de raça, raça da fazenda, causa de morte e composição têm índice', '',
  (SELECT coalesce(string_agg(c.conname, ',' ORDER BY c.conname), '') FROM pg_constraint c
   WHERE c.contype = 'f' AND c.connamespace = 'central'::regnamespace
     AND c.conrelid::regclass::text IN ('central.raca', 'central.raca_fazenda', 'central.causa_morte', 'central.lote_composicao')
     AND NOT EXISTS (
       SELECT 1 FROM pg_index i
       WHERE i.indrelid = c.conrelid
         AND (SELECT array_agg(k ORDER BY k) FROM unnest((string_to_array(i.indkey::text, ' ')::int2[])[1:cardinality(c.conkey)]) k)
           = (SELECT array_agg(k ORDER BY k) FROM unnest(c.conkey) k))));

SET LOCAL ROLE authenticated;

SELECT pg_temp.como(:'vaq_a');
SELECT pg_temp.confere('D-058 · vaqueiro da fazenda A lê as 12 raças do padrão e só a raça da própria fazenda', '12|nelore_mocho_da_casa',
  pg_temp.conta('raca') || '|' || (SELECT string_agg(codigo, ',') FROM central.raca_fazenda));
SELECT pg_temp.confere('D-334 · vaqueiro lê as 28 causas de morte do padrão', '28', pg_temp.conta('causa_morte'));
SELECT pg_temp.confere('D-055 · fila de aprovação da fazenda A mostra só o evento aguardando da A', :'evt_ap',
  (SELECT string_agg(id::text, ',') FROM central.fila_de_aprovacao));
SELECT pg_temp.confere('D-825 · fazenda só lê raça do padrão e raça da fazenda: insert|update|delete', '42501|42501|42501|42501|42501|42501',
  pg_temp.tenta(format($s$INSERT INTO central.raca_fazenda (id, fazenda_id, codigo, nome)
    VALUES ('ef000000-0000-0000-0000-0000000004a1', %L, 'girolando', 'Girolando')$s$, :'faz_a')) || '|' ||
  pg_temp.tenta(format('UPDATE central.raca_fazenda SET nome = %L WHERE id = %L', 'Outro', :'raca_a')) || '|' ||
  pg_temp.tenta(format('DELETE FROM central.raca_fazenda WHERE id = %L', :'raca_a')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.raca (id, padrao_versao_id, codigo, nome, ordem)
    VALUES ('ef000000-0000-0000-0000-0000000004a8', %L, 'girolando', 'Girolando', 13)$s$, :'v_racas')) || '|' ||
  pg_temp.tenta(format('UPDATE central.raca SET nome = %L WHERE id = %L', 'Nelore PO', :'nelore')) || '|' ||
  pg_temp.tenta(format('DELETE FROM central.raca WHERE id = %L', :'nelore')));
SELECT pg_temp.confere('D-825 · fazenda só lê causa de morte: insert|update|delete', '42501|42501|42501',
  pg_temp.tenta(format($s$INSERT INTO central.causa_morte (id, padrao_versao_id, codigo, nome, grupo, ordem)
    VALUES ('ef000000-0000-0000-0000-0000000004a2', %L, 'nova', 'Nova', 'outros', 99)$s$, :'v_causa')) || '|' ||
  pg_temp.tenta('UPDATE central.causa_morte SET nome = nome') || '|' ||
  pg_temp.tenta('DELETE FROM central.causa_morte'));
SELECT pg_temp.confere('D-055 · fila de aprovação é só leitura', '42501',
  pg_temp.tenta('DELETE FROM central.fila_de_aprovacao'));

SELECT pg_temp.como(:'adm_b');
SELECT pg_temp.confere('D-058 · admin da fazenda B não vê a raça da fazenda A', 'tricross',
  (SELECT string_agg(codigo, ',') FROM central.raca_fazenda));
SELECT pg_temp.confere('D-055 · fila de aprovação da fazenda B mostra só o evento aguardando da B', :'evt_bp',
  (SELECT string_agg(id::text, ',') FROM central.fila_de_aprovacao));

SELECT pg_temp.como(:'diretor');
SELECT pg_temp.confere('D-046 · equipe Máxima sem vínculo lê raças e causas do padrão, sem raça de fazenda', '12|28|0',
  pg_temp.conta('raca') || '|' || pg_temp.conta('causa_morte') || '|' || pg_temp.conta('raca_fazenda'));
SELECT pg_temp.confere('D-715 · equipe Máxima sem vínculo não lê a fila de aprovação', '0', pg_temp.conta('fila_de_aprovacao'));

SELECT pg_temp.como_sem_segundo_fator(:'diretor');
SELECT pg_temp.confere('D-740 · equipe Máxima sem o segundo fator não lê raça nem causa de morte', '0|0',
  pg_temp.conta('raca') || '|' || pg_temp.conta('causa_morte'));

SELECT pg_temp.como(:'sem');
SELECT pg_temp.confere('D-046 · usuário sem vínculo não lê raça, raça da fazenda, causa nem fila', '0|0|0|0',
  pg_temp.conta('raca') || '|' || pg_temp.conta('raca_fazenda') || '|' || pg_temp.conta('causa_morte') || '|' || pg_temp.conta('fila_de_aprovacao'));

RESET ROLE;
SET LOCAL ROLE anon;
SELECT pg_temp.confere('D-825 · anônimo não lê raça, raça da fazenda, causa nem fila', '42501|42501|42501|42501',
  pg_temp.conta('raca') || '|' || pg_temp.conta('raca_fazenda') || '|' || pg_temp.conta('causa_morte') || '|' || pg_temp.conta('fila_de_aprovacao'));

RESET ROLE;
SET LOCAL ROLE service_role;
SELECT pg_temp.confere('D-047 · raça do padrão publicada não muda', '23001',
  pg_temp.tenta(format('UPDATE central.raca SET nome = %L WHERE id = %L', 'Nelore PO', :'nelore')));
SELECT pg_temp.confere('D-047 · versão publicada de causas não ganha causa nova', '23001',
  pg_temp.tenta(format($s$INSERT INTO central.causa_morte (id, padrao_versao_id, codigo, nome, grupo, ordem)
    VALUES ('ef000000-0000-0000-0000-0000000004a3', %L, 'nova', 'Nova', 'outros', 99)$s$, :'v_causa')));
SELECT pg_temp.confere('D-906 · a Edge Function cadastra raça da fazenda, renomeia e desativa', 'ok|ok',
  pg_temp.tenta(format($s$INSERT INTO central.raca_fazenda (id, fazenda_id, codigo, nome)
    VALUES ('ef000000-0000-0000-0000-0000000004a6', %L, 'girolando', 'Girolando')$s$, :'faz_a')) || '|' ||
  pg_temp.tenta($s$UPDATE central.raca_fazenda SET nome = 'Girolando 3/4', ativo = false WHERE id = 'ef000000-0000-0000-0000-0000000004a6'$s$));
SELECT pg_temp.confere('D-906 · raça da fazenda não muda de fazenda nem de código', '42501|42501',
  pg_temp.tenta(format('UPDATE central.raca_fazenda SET fazenda_id = %L WHERE id = %L', :'faz_b', :'raca_a')) || '|' ||
  pg_temp.tenta(format('UPDATE central.raca_fazenda SET codigo = %L WHERE id = %L', 'outro', :'raca_a')));
SELECT pg_temp.confere('D-906 · código de raça repetido na mesma fazenda é recusado', '23505',
  pg_temp.tenta(format($s$INSERT INTO central.raca_fazenda (id, fazenda_id, codigo, nome)
    VALUES ('ef000000-0000-0000-0000-0000000004a7', %L, 'nelore_mocho_da_casa', 'Outro')$s$, :'faz_a')));
SELECT pg_temp.confere('D-061 · composição aceita raça da própria fazenda e recusa raça de outra fazenda', 'ok|23503',
  pg_temp.tenta(format($s$INSERT INTO central.lote_composicao (id, fazenda_id, lote_id, categoria_id, sexo, era, raca_fazenda_id, cabecas)
    VALUES ('ef000000-0000-0000-0000-0000000004b3', %L, %L, %L, 'femea', '2026-11-01', %L, 15)$s$,
    :'faz_a', :'lot_a', :'bezerro', :'raca_a')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.lote_composicao (id, fazenda_id, lote_id, categoria_id, sexo, era, raca_fazenda_id, cabecas)
    VALUES ('ef000000-0000-0000-0000-0000000004b4', %L, %L, %L, 'macho', '2026-11-01', %L, 12)$s$,
    :'faz_a', :'lot_a', :'bezerro', :'raca_b')));
SELECT pg_temp.confere('D-061 · linha da composição tem uma raça só: do padrão ou da fazenda', '23514',
  pg_temp.tenta(format($s$INSERT INTO central.lote_composicao (id, fazenda_id, lote_id, categoria_id, sexo, era, raca_id, raca_fazenda_id, cabecas)
    VALUES ('ef000000-0000-0000-0000-0000000004b5', %L, %L, %L, 'macho', '2026-10-01', %L, %L, 12)$s$,
    :'faz_a', :'lot_a', :'bezerro', :'nelore', :'raca_a')));
SELECT pg_temp.confere('D-061 · composição recusa raça que não existe e aceita raça do padrão', '23503|ok',
  pg_temp.tenta(format($s$INSERT INTO central.lote_composicao (id, fazenda_id, lote_id, categoria_id, sexo, era, raca_id, cabecas)
    VALUES ('ef000000-0000-0000-0000-0000000004b1', %L, %L, %L, 'macho', '2026-11-01', 'ca000000-0000-0000-0000-000000000001', 12)$s$,
    :'faz_a', :'lot_a', :'bezerro')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.lote_composicao (id, fazenda_id, lote_id, categoria_id, sexo, era, raca_id, cabecas)
    VALUES ('ef000000-0000-0000-0000-0000000004b2', %L, %L, %L, 'macho', '2026-11-01', %L, 12)$s$,
    :'faz_a', :'lot_a', :'bezerro', :'nelore')));
SELECT pg_temp.confere('D-055 · aprovar o evento só muda a situação', 'ok',
  pg_temp.tenta(format($s$UPDATE central.evento SET situacao = 'aceito' WHERE id = %L$s$, :'evt_ap')));
SELECT pg_temp.confere('D-055 · evento aprovado sai da fila', '0',
  (SELECT count(*)::text FROM central.fila_de_aprovacao WHERE fazenda_id = :'faz_a'));
SELECT pg_temp.confere('D-826 · a Edge Function não apaga raça, raça da fazenda nem causa de morte', '42501|42501|42501',
  pg_temp.tenta(format('DELETE FROM central.raca WHERE id = %L', :'nelore')) || '|' ||
  pg_temp.tenta(format('DELETE FROM central.raca_fazenda WHERE id = %L', :'raca_a')) || '|' ||
  pg_temp.tenta('DELETE FROM central.causa_morte'));

RESET ROLE;
SELECT pg_temp.confere('D-826 · trigger recusa DELETE de raça, raça da fazenda e causa até para o dono das tabelas', '23001|23001|23001',
  pg_temp.tenta(format('DELETE FROM central.raca WHERE id = %L', :'nelore')) || '|' ||
  pg_temp.tenta(format('DELETE FROM central.raca_fazenda WHERE id = %L', :'raca_a')) || '|' ||
  pg_temp.tenta('DELETE FROM central.causa_morte'));

\ir replica_local/fim.sql
