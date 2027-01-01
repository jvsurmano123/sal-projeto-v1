BEGIN;

\set ger    'e5200000-0000-0000-0000-0000000000a2'
\set vaq    'e5200000-0000-0000-0000-0000000000a4'
\set lei    'e5200000-0000-0000-0000-0000000000a6'
\set dt     'e5200000-0000-0000-0000-0000000000f2'
\set reg    'e5210000-0000-0000-0000-0000000000a1'
\set cli    'e5220000-0000-0000-0000-0000000000a1'
\set faz    'e5230000-0000-0000-0000-0000000000a1'
\set faz_x  'e5230000-0000-0000-0000-0000000000ff'
\set antigo 'e5240000-0000-0000-0000-0000000000a1'
\set ent_1  'e5250000-0000-0000-0000-0000000000a1'
\set ent_2  'e5250000-0000-0000-0000-0000000000a2'
\set saldo  'e5260000-0000-0000-0000-0000000000a1'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE TEMP TABLE criados (n serial, insumo_id uuid) ON COMMIT DROP;
GRANT ALL ON criados TO service_role;
GRANT ALL ON SEQUENCE criados_n_seq TO service_role;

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

CREATE FUNCTION pg_temp.recusa(p_sql text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE p_sql;
  RETURN 'ok';
EXCEPTION WHEN others THEN
  RETURN SQLSTATE || ':' || SQLERRM;
END $$;

CREATE FUNCTION pg_temp.como(p_uid text) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'session_id', p_uid, 'role', 'authenticated', 'aal', 'aal2')::text, true);
$$;

GRANT EXECUTE ON FUNCTION pg_temp.confere(text, text, text), pg_temp.tenta(text), pg_temp.recusa(text)
  TO authenticated, service_role;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'u' || right(u, 4) || '@estoque-escritorio.teste', now()
FROM unnest(ARRAY[:'ger', :'vaq', :'lei', :'dt']) AS u;

INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'ger', 'Marcos Gerente', 'fazenda', false),
  (:'vaq', 'Valdir Vaqueiro', 'fazenda', false),
  (:'lei', 'Cláudia Leitura', 'fazenda', false),
  (:'dt', 'Diretoria técnica', 'maxima', true);

INSERT INTO central.regiao (id, nome) VALUES (:'reg', 'Centro-Oeste');
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli', 'Agropecuária Serra Dourada Ltda', '48370521000100', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso, regiao_id) VALUES
  (:'faz', :'cli', 'Fazenda Serra Dourada', 'Nova Xavantina', 'MT', 'America/Cuiaba', :'reg');

INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil)
SELECT gen_random_uuid(), u.id::uuid, :'faz'::uuid, u.perfil
FROM (VALUES (:'ger', 'gerente'), (:'vaq', 'vaqueiro'), (:'lei', 'leitura')) AS u(id, perfil);

INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
SELECT gen_random_uuid(), u::uuid, :'faz'::uuid, 'usuario_fazenda', 'usuario_fazenda'
FROM unnest(ARRAY[:'ger', :'vaq', :'lei']) AS u;

INSERT INTO central.insumo_catalogo (id, codigo, nome, tipo)
  VALUES (:'antigo', 'ureia_antiga', 'Ureia pecuária', 'ingrediente');

SELECT central.publicar_padrao_de_tabela_com_chave('insumos',
  '{"insumos":[{"codigo":"nucleo_da_seca","nome":"Núcleo proteico da seca","tipo":"nucleo","prazoEntregaDias":15}]}',
  :'dt', NULL);

INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao, situacao, regra_versao) VALUES
  (:'ent_1', :'faz', 'estoque_entrada', '2026-11-20', '2026-11-20 10:00:00+00', :'ger', 'central', '{"quilos":100}', 1, 'aceito', '1.0.0'),
  (:'ent_2', :'faz', 'estoque_entrada', '2026-11-28', '2026-11-28 10:00:00+00', :'ger', 'central', '{"quilos":300}', 1, 'aceito', '1.0.0');

SET LOCAL ROLE service_role;

INSERT INTO criados (insumo_id)
  SELECT central.criar_insumo_da_fazenda_do_catalogo(:'faz', 'nucleo_da_seca', :'ger');
INSERT INTO criados (insumo_id)
  SELECT central.criar_insumo_da_fazenda_do_catalogo(:'faz', 'nucleo_da_seca', :'ger');

SELECT pg_temp.confere('D-963 · E14 · o novo insumo nasce do item do catálogo vigente e aponta para a identidade do catálogo',
  'Núcleo proteico da seca|nucleo|kg|15|true',
  (SELECT f.nome || '|' || f.tipo || '|' || f.unidade_uso || '|' || f.prazo_entrega_dias || '|' ||
     (f.insumo_catalogo_id = (SELECT k.id FROM central.insumo_catalogo k WHERE k.codigo = 'nucleo_da_seca'))::text
   FROM central.insumo_fazenda f JOIN criados c ON c.insumo_id = f.id WHERE c.n = 1));
SELECT pg_temp.confere('D-963 · chamar de novo devolve o mesmo insumo, sem criar outro', '2|1|1',
  (SELECT count(*)::text FROM criados) || '|' || (SELECT count(DISTINCT insumo_id)::text FROM criados) || '|' ||
  (SELECT count(*)::text FROM central.insumo_fazenda WHERE fazenda_id = :'faz'));
SELECT pg_temp.confere('D-216 · a criação do insumo fica na auditoria com o autor e a via', '1',
  (SELECT count(*)::text FROM central.auditoria a JOIN criados c ON c.insumo_id = a.registro_id
   WHERE c.n = 1 AND a.tabela = 'insumo_fazenda' AND a.operacao = 'insert' AND a.autor_id = :'ger' AND a.via = 'api'));

SELECT pg_temp.confere('D-963 · código fora do catálogo vigente (antigo ou inexistente) é recusado',
  'P0002:catalogo_sem_o_insumo|P0002:catalogo_sem_o_insumo',
  pg_temp.recusa(format('SELECT central.criar_insumo_da_fazenda_do_catalogo(%L, %L, %L)', :'faz', 'ureia_antiga', :'ger'))
  || '|' ||
  pg_temp.recusa(format('SELECT central.criar_insumo_da_fazenda_do_catalogo(%L, %L, %L)', :'faz', 'nao_existe', :'ger')));

INSERT INTO central.estoque_saldo (id, fazenda_id, insumo_fazenda_id, quilos, versao)
  SELECT :'saldo'::uuid, :'faz'::uuid, insumo_id, 400, 2 FROM criados WHERE n = 1;
INSERT INTO central.estoque_entrada_preco (id, fazenda_id, entrada_evento_id, insumo_fazenda_id, quilos)
  SELECT gen_random_uuid(), :'faz'::uuid, e.id, c.insumo_id, e.quilos
  FROM criados c, (VALUES (:'ent_1'::uuid, 100), (:'ent_2'::uuid, 300)) AS e(id, quilos)
  WHERE c.n = 1;

SELECT pg_temp.confere('D-324 · D-870 · o preço das duas entradas do campo é informado depois', 'ok|ok',
  pg_temp.tenta(format('SELECT central.completar_preco_da_entrada(%L, %L, 2.00, %L)', :'faz', :'ent_1', :'ger'))
  || '|' ||
  pg_temp.tenta(format('SELECT central.completar_preco_da_entrada(%L, %L, 3.00, %L)', :'faz', :'ent_2', :'ger')));
SELECT pg_temp.confere('D-870 · o preço fica com quem informou e quando', '2.0000,3.0000|2',
  (SELECT string_agg(preco_kg::text, ',' ORDER BY preco_kg) FROM central.estoque_entrada_preco WHERE fazenda_id = :'faz')
  || '|' ||
  (SELECT count(*)::text FROM central.estoque_entrada_preco
   WHERE fazenda_id = :'faz' AND preco_informado_por = :'ger' AND preco_informado_em IS NOT NULL));
SELECT pg_temp.confere('D-324 · custo médio ponderado: 100 kg a 2,00 + 300 kg a 3,00 = 1.100,00 / 400 kg = 2,75/kg',
  '400.000|1100.00|2.7500',
  (SELECT quilos_com_preco || '|' || valor_pago || '|' || round(valor_pago / quilos_com_preco, 4)
   FROM central.estoque_custo WHERE estoque_saldo_id = :'saldo'));
SELECT pg_temp.confere('D-216 · o preço e o custo ficam na auditoria com o autor', '2|2',
  (SELECT count(*)::text FROM central.auditoria a JOIN central.estoque_entrada_preco p ON p.id = a.registro_id
   WHERE a.tabela = 'estoque_entrada_preco' AND a.operacao = 'update' AND p.fazenda_id = :'faz'
     AND a.autor_id = :'ger' AND a.via = 'api')
  || '|' ||
  (SELECT count(*)::text FROM central.auditoria a JOIN central.estoque_custo c ON c.id = a.registro_id
   WHERE a.tabela = 'estoque_custo' AND c.estoque_saldo_id = :'saldo' AND a.autor_id = :'ger'));

SELECT pg_temp.confere('D-870 · informar o preço de novo, ou numa entrada de outra fazenda, é recusado',
  'P0002:entrada_sem_preco_pendente|P0002:entrada_sem_preco_pendente',
  pg_temp.recusa(format('SELECT central.completar_preco_da_entrada(%L, %L, 2.50, %L)', :'faz', :'ent_1', :'ger'))
  || '|' ||
  pg_temp.recusa(format('SELECT central.completar_preco_da_entrada(%L, %L, 2.50, %L)', :'faz_x', :'ent_2', :'ger')));
SELECT pg_temp.confere('D-324 · a recusa não mexe no custo', '400.000|1100.00',
  (SELECT quilos_com_preco || '|' || valor_pago FROM central.estoque_custo WHERE estoque_saldo_id = :'saldo'));

RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'ger');
SELECT pg_temp.confere('ENG-072 · authenticated não executa as RPCs de estoque, nem o gerente', '42501|42501',
  pg_temp.tenta(format('SELECT central.criar_insumo_da_fazenda_do_catalogo(%L, %L, %L)', :'faz', 'nucleo_da_seca', :'ger'))
  || '|' ||
  pg_temp.tenta(format('SELECT central.completar_preco_da_entrada(%L, %L, 2.50, %L)', :'faz', :'ent_1', :'ger')));
SELECT pg_temp.confere('D-054 · o gerente vê o custo médio pela API', '1|2.7500',
  (SELECT count(*)::text FROM central.estoque_custo WHERE fazenda_id = :'faz') || '|' ||
  (SELECT round(valor_pago / quilos_com_preco, 4)::text FROM central.estoque_custo WHERE fazenda_id = :'faz'));
SELECT pg_temp.como(:'vaq');
SELECT pg_temp.confere('D-054 · o vaqueiro lê o saldo, mas não o custo nem o preço', '1|0|0',
  (SELECT count(*)::text FROM central.estoque_saldo WHERE fazenda_id = :'faz') || '|' ||
  (SELECT count(*)::text FROM central.estoque_custo WHERE fazenda_id = :'faz') || '|' ||
  (SELECT count(*)::text FROM central.estoque_entrada_preco WHERE fazenda_id = :'faz'));
SELECT pg_temp.como(:'lei');
SELECT pg_temp.confere('D-054 · a leitura da fazenda lê o saldo, mas não o custo nem o preço', '1|0|0',
  (SELECT count(*)::text FROM central.estoque_saldo WHERE fazenda_id = :'faz') || '|' ||
  (SELECT count(*)::text FROM central.estoque_custo WHERE fazenda_id = :'faz') || '|' ||
  (SELECT count(*)::text FROM central.estoque_entrada_preco WHERE fazenda_id = :'faz'));
RESET ROLE;

SET LOCAL ROLE anon;
SELECT pg_temp.confere('ENG-071 · anônimo não executa as RPCs de estoque', '42501|42501',
  pg_temp.tenta(format('SELECT central.criar_insumo_da_fazenda_do_catalogo(%L, %L, %L)', :'faz', 'nucleo_da_seca', :'ger'))
  || '|' ||
  pg_temp.tenta(format('SELECT central.completar_preco_da_entrada(%L, %L, 2.50, %L)', :'faz', :'ent_1', :'ger')));
RESET ROLE;

\ir replica_local/fim.sql
