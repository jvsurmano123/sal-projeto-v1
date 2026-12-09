BEGIN;

\set dt 'b9000000-0000-0000-0000-0000000000f2'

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

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (:'dt', 'dt@insumos.teste', now());
INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio)
  VALUES (:'dt', 'Diretoria técnica', 'maxima', true);

SELECT pg_temp.confere('T-604 · a v1 publicada traz os três núcleos', '3|1|nucleo_creep,nucleo_mineral_120p,nucleo_proteico_seca',
  (SELECT count(*)::text FROM central.insumo_catalogo_vigente)
  || '|' || (SELECT central.padrao_vigente_numero('insumos'))::text
  || '|' || (SELECT string_agg(codigo, ',' ORDER BY codigo) FROM central.insumo_catalogo_vigente));
SELECT pg_temp.confere('T-604 · publica a v2 com um insumo novo e um da v1', 'ok',
  pg_temp.tenta(format('SELECT central.publicar_padrao_de_tabela_com_chave(%L, %L, %L, NULL)', 'insumos',
    '{"insumos":[{"codigo":"milho","nome":"Milho moído","tipo":"ingrediente","prazoEntregaDias":null},{"codigo":"nucleo_mineral_120p","nome":"Núcleo mineral 120 P","tipo":"nucleo","prazoEntregaDias":15}]}',
    :'dt')));
SELECT pg_temp.confere('T-604 · a v2 é a vigente, com dois itens', '2|2',
  (SELECT central.padrao_vigente_numero('insumos'))::text
  || '|' || (SELECT count(*)::text FROM central.insumo_catalogo_vigente));
SELECT pg_temp.confere('T-604 · a v1 continua guardada', '5',
  (SELECT count(*)::text FROM central.insumo_catalogo_item));
SELECT pg_temp.confere('T-604 · o insumo novo ganhou identidade no catálogo', '1',
  (SELECT count(*)::text FROM central.insumo_catalogo WHERE codigo = 'milho'));
SELECT pg_temp.confere('T-604 · código repetido é recusado', '23505',
  pg_temp.tenta(format('SELECT central.publicar_padrao_de_tabela_com_chave(%L, %L, %L, NULL)', 'insumos',
    '{"insumos":[{"codigo":"repetido","nome":"Um","tipo":"ingrediente","prazoEntregaDias":null},{"codigo":"repetido","nome":"Dois","tipo":"ingrediente","prazoEntregaDias":null}]}',
    :'dt')));
SELECT pg_temp.confere('T-604 · lista vazia é recusada', '23514',
  pg_temp.tenta(format('SELECT central.publicar_padrao_de_tabela_com_chave(%L, %L, %L, NULL)', 'insumos',
    '{"insumos":[]}', :'dt')));

CREATE TEMP TABLE versoes (id uuid) ON COMMIT DROP;
INSERT INTO versoes VALUES (central.publicar_padrao_de_tabela_com_chave('insumos',
  '{"insumos":[{"codigo":"nucleo_mineral_120p","nome":"Núcleo mineral 120 P","tipo":"nucleo","prazoEntregaDias":15}]}',
  :'dt', 'ins-1'));
INSERT INTO versoes VALUES (central.publicar_padrao_de_tabela_com_chave('insumos',
  '{"insumos":[{"codigo":"nucleo_mineral_120p","nome":"Núcleo mineral 120 P","tipo":"nucleo","prazoEntregaDias":15}]}',
  :'dt', 'ins-1'));
SELECT pg_temp.confere('C1 · a mesma chave devolve a mesma versão dos insumos', '2|1',
  (SELECT count(*)::text FROM versoes) || '|' || (SELECT count(DISTINCT id)::text FROM versoes));
SELECT pg_temp.confere('C1 · a mesma chave não cria outra versão dos insumos', '3',
  (SELECT count(*)::text FROM central.padrao_versao WHERE tipo = 'insumos' AND estado = 'publicada'));

\ir replica_local/fim.sql
