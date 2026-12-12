BEGIN;

\set cons   'af000000-0000-0000-0000-0000000000c1'
\set cons_s 'af000000-0000-0000-0000-0000000000c2'
\set reg    'af100000-0000-0000-0000-000000000001'
\set cli    'af200000-0000-0000-0000-000000000001'
\set faz    'af300000-0000-0000-0000-000000000001'
\set ins_a  'af400000-0000-0000-0000-000000000001'
\set ins_b  'af400000-0000-0000-0000-000000000002'
\set k1     'af700000-0000-0000-0000-000000000001'
\set k2     'af700000-0000-0000-0000-000000000002'
\set k3     'af700000-0000-0000-0000-000000000003'
\set k4     'af700000-0000-0000-0000-000000000004'
\set k5     'af700000-0000-0000-0000-000000000005'
\set k6     'af700000-0000-0000-0000-000000000006'
\set k7     'af700000-0000-0000-0000-000000000007'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;
CREATE FUNCTION pg_temp.mensagem(p_sql text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE p_sql;
  RETURN 'ok';
EXCEPTION WHEN others THEN
  RETURN SQLSTATE || ':' || SQLERRM;
END $$;
CREATE FUNCTION pg_temp.gravar(p_chave text, p_insumo text, p_quilos numeric, p_autor text) RETURNS text
LANGUAGE sql AS $$
  SELECT pg_temp.mensagem(format('SELECT central.gravar_saldo_inicial_da_implantacao(%L, %L, %L, %s, %L)',
    p_chave, 'af300000-0000-0000-0000-000000000001', p_insumo, p_quilos, p_autor))
$$;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'si' || right(u, 4) || '@implantacao.teste', now() FROM unnest(ARRAY[:'cons', :'cons_s']) AS u;
INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'cons', 'Consultora responsável', 'maxima', true), (:'cons_s', 'Consultor secundário', 'maxima', true);
INSERT INTO central.regiao (id, nome) VALUES (:'reg', 'Região do saldo inicial');
INSERT INTO central.equipe_maxima (id, usuario_id, papel, regiao_id) VALUES
  (gen_random_uuid(), :'cons', 'consultor', :'reg'), (gen_random_uuid(), :'cons_s', 'consultor', :'reg');
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES (:'cli', 'Cliente do saldo', '58192730000146', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, uf, fuso, regiao_id)
VALUES (:'faz', :'cli', 'Fazenda do saldo', 'MT', 'America/Cuiaba', :'reg');
INSERT INTO central.atribuicao_cliente (id, cliente_id, consultor_id, tipo, inicio) VALUES
  (gen_random_uuid(), :'cli', :'cons', 'responsavel', current_date - 1),
  (gen_random_uuid(), :'cli', :'cons_s', 'secundario', current_date - 1);
INSERT INTO central.insumo_fazenda (id, fazenda_id, nome, tipo) VALUES
  (:'ins_a', :'faz', 'Núcleo recria', 'nucleo'), (:'ins_b', :'faz', 'Milho', 'ingrediente');

SELECT pg_temp.confere('D-1032 · os dois consultores têm vínculo com a fazenda', 'consultor_responsavel,consultor_secundario',
  (SELECT string_agg(papel_vinculo, ',' ORDER BY papel_vinculo) FROM central.vinculo_fazenda
   WHERE fazenda_id = :'faz' AND usuario_id IN (:'cons', :'cons_s')));

SET ROLE service_role;
SELECT pg_temp.confere('D-1032 · o consultor secundário é recusado',
  '42501:central.saldo_inicial: sem permissão, só o consultor responsável grava o saldo inicial',
  pg_temp.gravar(:'k1', :'ins_a', 1250.5, :'cons_s'));
SELECT pg_temp.confere('D-1032 · o consultor responsável grava o saldo inicial antes da abertura', 'ok',
  pg_temp.gravar(:'k1', :'ins_a', 1250.5, :'cons'));
SELECT pg_temp.confere('ENG-090 · repetir a mesma chave e o mesmo saldo devolve o já gravado', 'ok',
  pg_temp.gravar(:'k1', :'ins_a', 1250.5, :'cons'));
SELECT pg_temp.confere('ENG-090 · a mesma chave com outro saldo é recusada', '23505',
  left(pg_temp.gravar(:'k1', :'ins_a', 99, :'cons'), 5));
SELECT pg_temp.confere('D-1032 · um saldo inicial por insumo, sem sobrescrever', '23514:central.saldo_inicial: saldo_inicial_ja_gravado',
  pg_temp.gravar(:'k2', :'ins_a', 10, :'cons'));
RESET ROLE;

SELECT pg_temp.confere('D-313 · o saldo do insumo fica com o valor contado', '1250.500',
  (SELECT quilos::text FROM central.estoque_saldo WHERE fazenda_id = :'faz' AND insumo_fazenda_id = :'ins_a'));
SELECT pg_temp.confere('D-1032 · grava um estoque_ajuste com o motivo fixo e o autor', '1|Saldo inicial da implantação|t|0',
  (SELECT concat_ws('|', count(*), min(e.payload ->> 'motivo'), bool_and(e.autor_id = :'cons'),
     min(e.payload ->> 'saldoNaContagem'))
   FROM central.evento e WHERE e.fazenda_id = :'faz' AND e.tipo = 'estoque_ajuste'));
SELECT pg_temp.confere('D-1032 · o autor fica na auditoria do saldo', '1|insert|1250.500',
  (SELECT concat_ws('|', count(*), min(a.operacao), min(a.depois ->> 'quilos')) FROM central.auditoria a
   WHERE a.tabela = 'estoque_saldo' AND a.autor_id = :'cons'));

INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao,
  situacao, regra_versao)
VALUES
  (:'k5', :'faz', 'lote_criado', current_date, now(), :'cons', 'central', '{}'::jsonb, 1, 'aceito', '1.0.0'),
  (:'k6', :'faz', 'estoque_ajuste', current_date, now(), :'cons', 'central',
    jsonb_build_object('insumoId', :'ins_b', 'quilosContados', 300, 'saldoNaContagem', 0, 'motivo', 'Contagem do depósito'),
    3, 'aceito', '2'),
  (:'k7', :'faz', 'estoque_ajuste', current_date, now(), :'cons', 'central',
    jsonb_build_object('insumoId', :'ins_a', 'quilosContados', 'trezentos', 'saldoNaContagem', 0,
      'motivo', 'Saldo inicial da implantação'),
    3, 'aceito', '2');
SET ROLE service_role;
SELECT pg_temp.confere('ENG-090 · a chave de outro evento da fazenda, sem insumo, é recusada e nada é gravado', '23505',
  left(pg_temp.gravar(:'k5', :'ins_b', 300, :'cons'), 5));
SELECT pg_temp.confere('ENG-090 · a chave de um ajuste com outro motivo é recusada, mesmo com o mesmo insumo e saldo', '23505',
  left(pg_temp.gravar(:'k6', :'ins_b', 300, :'cons'), 5));
SELECT pg_temp.confere('ENG-090 · a chave de um evento com quilos que não são número dá 23505, não 22P02', '23505',
  left(pg_temp.gravar(:'k7', :'ins_a', 300, :'cons'), 5));
RESET ROLE;
SELECT pg_temp.confere('ENG-090 · a chave recusada não muda o saldo já contado', '1250.500',
  (SELECT quilos::text FROM central.estoque_saldo WHERE fazenda_id = :'faz' AND insumo_fazenda_id = :'ins_a'));
SELECT pg_temp.confere('ENG-090 · as chaves recusadas não criam saldo nem saldo inicial do insumo', '0|0',
  concat_ws('|',
    (SELECT count(*) FROM central.estoque_saldo WHERE fazenda_id = :'faz' AND insumo_fazenda_id = :'ins_b'),
    (SELECT count(*) FROM central.evento WHERE fazenda_id = :'faz' AND tipo = 'estoque_ajuste'
       AND payload ->> 'insumoId' = :'ins_b' AND payload ->> 'motivo' = 'Saldo inicial da implantação')));

SET ROLE service_role;
SELECT pg_temp.confere('D-1033 · o consultor secundário não abre a fazenda', '42501',
  left(pg_temp.mensagem(format('SELECT central.abrir_fazenda(%L, %L, %L)', :'k4', :'faz', :'cons_s')), 5));
SELECT pg_temp.confere('D-1033 · o consultor responsável passa da permissão e para no mínimo da D-965', '23514',
  left(pg_temp.mensagem(format('SELECT central.abrir_fazenda(%L, %L, %L)', :'k4', :'faz', :'cons')), 5));
RESET ROLE;

INSERT INTO central.abertura_da_fazenda (id, fazenda_id, aberta_por) VALUES (:'k4', :'faz', :'cons');
SET ROLE service_role;
SELECT pg_temp.confere('D-1032 · depois da abertura o consultor responsável é recusado', '23514:central.saldo_inicial: fazenda_ja_aberta',
  pg_temp.gravar(:'k3', :'ins_b', 300, :'cons'));
RESET ROLE;
SELECT pg_temp.confere('D-1032 · o insumo recusado continua sem saldo', '0',
  (SELECT count(*)::text FROM central.estoque_saldo WHERE fazenda_id = :'faz' AND insumo_fazenda_id = :'ins_b'));

\ir replica_local/fim.sql
