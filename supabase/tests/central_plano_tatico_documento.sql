BEGIN;

\set cons    'f0000000-0000-0000-0000-0000000000d1'
\set leitor  'f0000000-0000-0000-0000-0000000000d2'
\set cli_a   'f1000000-0000-0000-0000-0000000000d1'
\set faz_a   'f2000000-0000-0000-0000-0000000000d1'
\set garrote '5a000002-0000-4000-8000-000000000005'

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

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES
  (:'cons', 'cons@plano-tatico.teste', now()), (:'leitor', 'leitor@plano-tatico.teste', now());
INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'cons', 'Consultora Responsável', 'maxima', true), (:'leitor', 'Leitura da Fazenda', 'fazenda', false);
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli_a', 'Agropecuária Boa Vista Ltda', '11222333000181', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso) VALUES
  (:'faz_a', :'cli_a', 'Fazenda Boa Vista', 'Cáceres', 'MT', 'America/Cuiaba');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem) VALUES
  (gen_random_uuid(), :'cons', :'faz_a', 'consultor_responsavel', 'equipe_maxima'),
  (gen_random_uuid(), :'leitor', :'faz_a', 'usuario_fazenda', 'usuario_fazenda');
INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil, retiros, ativo) VALUES
  (gen_random_uuid(), :'leitor', :'faz_a', 'leitura', '{}', true);

SELECT format('{"periodo":"2027","capacidadeDoConfinamento":500,'
  '"sistemaDoConfinamento":"confinamento",'
  '"sistemas":[{"id":"confinamento","nome":"Confinamento","diasPadrao":100,"capacidade":500,"ativo":true}],'
  '"entradas":[{"id":"e1","categoriaId":"%s","sistemaId":"confinamento","data":"2027-01-05","cabecas":300,'
  '"dias":100,"situacao":"planejada","cabecasReais":null}],"meses":[]}', :'garrote') AS plano \gset

SELECT '{"periodo":"2027","capacidadeDoConfinamento":500,'
  '"sistemaDoConfinamento":"confinamento",'
  '"sistemas":[{"id":"confinamento","nome":"Confinamento","diasPadrao":100,"capacidade":500,"ativo":true}],'
  '"entradas":[{"id":"e1","categoriaId":"5a000002-0000-4000-8000-0000000000ff","sistemaId":"confinamento",'
  '"data":"2027-01-05","cabecas":300,"dias":100,"situacao":"planejada","cabecasReais":null}],"meses":[]}'
  AS categoria_invalida \gset

SELECT format('{"periodo":"2027","capacidadeDoConfinamento":500,'
  '"sistemaDoConfinamento":"confinamento",'
  '"sistemas":[{"id":"confinamento","nome":"Confinamento","diasPadrao":100,"capacidade":500,"ativo":true}],'
  '"entradas":[{"id":"e1","categoriaId":"%s","sistemaId":"confinamento","data":"2027-01-05","cabecas":501,'
  '"dias":100,"situacao":"planejada","cabecasReais":null}],"meses":[]}', :'garrote') AS acima_da_capacidade \gset

SELECT pg_temp.confere('D-358 · usuário logado não grava nem publica o Plano Tático pela função', '42501|42501',
  (SELECT CASE WHEN has_function_privilege('authenticated',
    'central.salvar_rascunho_do_plano_tatico(uuid,integer,jsonb,uuid,integer)', 'EXECUTE') THEN 'ok' ELSE '42501' END)
  || '|' ||
  (SELECT CASE WHEN has_function_privilege('authenticated',
    'central.publicar_plano_tatico(uuid,integer,jsonb,date,uuid,integer)', 'EXECUTE') THEN 'ok' ELSE '42501' END));

SET LOCAL ROLE service_role;

SELECT pg_temp.confere('D-357 · o primeiro rascunho do Plano Tático deixa o documento na revisão 1', '1',
  central.salvar_rascunho_do_plano_tatico(:'faz_a', 2027, :'plano', :'cons', NULL)::text);
SELECT pg_temp.confere('D-357 · o rascunho fica gravado e nomeia a categoria da entrada', 'rascunho|' || :'garrote',
  (SELECT v.estado || '|' || (v.entrada -> 'entradas' -> 0 ->> 'categoriaId') FROM central.documento_versao v
   JOIN central.documento d ON d.id = v.documento_id WHERE d.fazenda_id = :'faz_a' AND d.tipo = 'plano_tatico'));

SELECT pg_temp.confere('D-358 · categoria fora da lista Máxima é recusada no banco', '23514',
  pg_temp.tenta(format('SELECT central.salvar_rascunho_do_plano_tatico(%L, 2027, %L, %L, NULL)',
    :'faz_a', :'categoria_invalida', :'cons')));
SELECT pg_temp.confere('D-358 · entrada acima da capacidade é recusada no banco', '23514',
  pg_temp.tenta(format('SELECT central.salvar_rascunho_do_plano_tatico(%L, 2027, %L, %L, NULL)',
    :'faz_a', :'acima_da_capacidade', :'cons')));

SELECT central.publicar_plano_tatico(:'faz_a', 2027, :'plano', '2027-01-10', :'cons', NULL);
SELECT pg_temp.confere('D-357 · publicar gera a versão 1 e o documento fica publicado', 'publicada|publicado|1',
  (SELECT v.estado || '|' || d.estado || '|' || v.numero FROM central.documento_versao v
   JOIN central.documento d ON d.id = v.documento_id
   WHERE d.fazenda_id = :'faz_a' AND d.tipo = 'plano_tatico' AND v.numero = 1));

SELECT pg_temp.confere('D-357 · editar depois de publicar abre um rascunho e sobe a revisão', '3',
  central.salvar_rascunho_do_plano_tatico(:'faz_a', 2027, :'plano', :'cons', NULL)::text);
SELECT central.publicar_plano_tatico(:'faz_a', 2027, :'plano', '2027-01-11', :'cons', NULL);
SELECT pg_temp.confere('D-357 · publicar o rascunho gera a versão 2 e ela é a vigente do documento', '2|2',
  (SELECT max(v.numero)::text FROM central.documento_versao v JOIN central.documento d ON d.id = v.documento_id
   WHERE d.fazenda_id = :'faz_a' AND d.tipo = 'plano_tatico' AND v.estado = 'publicada') || '|' ||
  (SELECT v.numero::text FROM central.documento d JOIN central.documento_versao v ON v.id = d.versao_publicada_id
   WHERE d.fazenda_id = :'faz_a' AND d.tipo = 'plano_tatico'));

SELECT central.salvar_rascunho_do_plano_tatico(:'faz_a', 2027, :'plano', :'cons', NULL);
INSERT INTO central.confinamento_giro (id, fazenda_id, entrada, cabecas, peso_entrada_kg)
VALUES (gen_random_uuid(), :'faz_a', '2027-01-05', 296, 320);
SELECT pg_temp.confere('D-124 · o giro do lote na terminação é a fonte do realizado', '2027-01-05|296',
  (SELECT g.data || '|' || g.cabecas FROM central.giros_do_plano_tatico(:'faz_a', 2027) g LIMIT 1));

RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub', :'cons', 'session_id', :'cons', 'role', 'authenticated', 'aal', 'aal2')::text, true);
SELECT pg_temp.confere('D-357 · o consultor vinculado lê o rascunho do Plano Tático', 'rascunho',
  (SELECT v.estado FROM central.documento_versao v JOIN central.documento d ON d.id = v.documento_id
   WHERE d.fazenda_id = :'faz_a' AND d.tipo = 'plano_tatico' AND v.estado <> 'publicada'));

SELECT pg_temp.confere('D-124 · o consultor logado recebe os giros do lote, que a tela marca como realizado',
  '2027-01-05|296', (SELECT g.data || '|' || g.cabecas FROM central.giros_do_plano_tatico(:'faz_a', 2027) g LIMIT 1));

SELECT set_config('request.jwt.claims', json_build_object('sub', :'leitor', 'session_id', :'leitor', 'role', 'authenticated')::text, true);
SELECT pg_temp.confere('D-124 · o leitor da fazenda logado também recebe os giros do Plano Tático', '1',
  (SELECT count(*)::text FROM central.giros_do_plano_tatico(:'faz_a', 2027)));
SELECT pg_temp.confere('D-358 · a fazenda só vê: o leitor vinculado vê o rascunho', '1',
  (SELECT count(*)::text FROM central.documento_versao v JOIN central.documento d ON d.id = v.documento_id
   WHERE d.fazenda_id = :'faz_a' AND d.tipo = 'plano_tatico' AND v.estado <> 'publicada'));
SELECT pg_temp.confere('D-358 · o leitor da fazenda não escreve o Plano Tático', '42501',
  pg_temp.tenta(format('SELECT central.salvar_rascunho_do_plano_tatico(%L, 2027, %L, %L, NULL)',
    :'faz_a', :'plano', :'leitor')));
RESET ROLE;

\ir replica_local/fim.sql
