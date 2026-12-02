BEGIN;

\set cons    'f0000000-0000-0000-0000-0000000000c9'
\set cli_a   'f1000000-0000-0000-0000-0000000000a9'
\set faz_a   'f2000000-0000-0000-0000-0000000000a9'
\set doc_cs  'f8000000-0000-0000-0000-0000000000a9'
\set ver_1   'f9000000-0000-0000-0000-0000000000a1'
\set ver_2   'f9000000-0000-0000-0000-0000000000a2'
\set ent_1   'fa000000-0000-0000-0000-0000000000a1'
\set hash    '0000000000000000000000000000000000000000000000000000000000000abc'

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

GRANT EXECUTE ON FUNCTION pg_temp.confere(text, text, text), pg_temp.tenta(text) TO authenticated, service_role;

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (:'cons', 'cons@registro-da-entrega.teste', now());
INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'cons', 'Consultora Responsável', 'maxima', true);
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli_a', 'Agropecuária Boa Vista Ltda', '11222333000181', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso) VALUES
  (:'faz_a', :'cli_a', 'Fazenda Boa Vista', 'Cáceres', 'MT', 'America/Cuiaba');
INSERT INTO central.documento (id, fazenda_id, tipo) VALUES (:'doc_cs', :'faz_a', 'carga_suporte');
INSERT INTO central.documento_versao (id, fazenda_id, documento_id, numero, estado, vigente_desde, publicado_por,
  publicado_em, regra_versao) VALUES
  (:'ver_1', :'faz_a', :'doc_cs', 1, 'publicada', '2026-12-01', :'cons', '2026-12-01 17:10:00+00', '1'),
  (:'ver_2', :'faz_a', :'doc_cs', 2, 'publicada', '2026-12-02', :'cons', '2026-12-02 12:00:00+00', '1');

\set registrar 'SELECT central.registrar_entrega(%L, %L, %L, %L, %L, 1200, %L, %L, %L)'

SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('D-825 · usuário logado não registra entrega direto pela função', '42501',
  pg_temp.tenta(format(:'registrar', :'ent_1', :'faz_a', :'ver_1', :'faz_a' || '/' || :'ent_1' || '.pdf', :'hash',
    :'cons', '2026-12-02 15:00:00+00', NULL)));
RESET ROLE;

SET LOCAL ROLE service_role;
SELECT pg_temp.confere('D-172 · a Edge Function registra a entrega pela função', 'ok',
  pg_temp.tenta(format(:'registrar', :'ent_1', :'faz_a', :'ver_1', :'faz_a' || '/' || :'ent_1' || '.pdf', :'hash',
    :'cons', '2026-12-02 15:00:00+00', 'Conferir a Mata 2.')));
SELECT pg_temp.confere('ENG-090 · repetir a mesma chave devolve a mesma entrega, sem outra linha',
  :'ver_1' || '|1|Conferir a Mata 2.',
  (central.registrar_entrega(:'ent_1', :'faz_a', :'ver_1', :'faz_a' || '/' || :'ent_1' || '.pdf', :'hash', 1200,
    :'cons', '2026-12-02 15:05:00+00', 'Outro comentário') ->> 'documento_versao_id')
  || '|' || (SELECT count(*)::text FROM central.entrega WHERE id = :'ent_1')
  || '|' || (SELECT comentario_consultor FROM central.entrega WHERE id = :'ent_1'));
SELECT pg_temp.confere('ENG-090 · a mesma chave para outra versão é recusada', '23505',
  pg_temp.tenta(format(:'registrar', :'ent_1', :'faz_a', :'ver_2', :'faz_a' || '/' || :'ent_1' || '.pdf', :'hash',
    :'cons', '2026-12-02 15:00:00+00', NULL)));
SELECT pg_temp.confere('D-216 · registro sem autor é recusado', '23514',
  pg_temp.tenta(format(:'registrar', 'fa000000-0000-0000-0000-0000000000a2', :'faz_a', :'ver_2',
    :'faz_a' || '/fa000000-0000-0000-0000-0000000000a2.pdf', :'hash', NULL, '2026-12-02 15:00:00+00', NULL)));
RESET ROLE;

SELECT pg_temp.confere('D-216 · a auditoria da entrega guarda o autor e a via api', :'cons' || '|api|insert',
  (SELECT autor_id || '|' || via || '|' || operacao FROM central.auditoria WHERE tabela = 'entrega' AND registro_id = :'ent_1'));

\ir replica_local/fim.sql
