BEGIN;

\set adm        'e1200000-0000-0000-0000-0000000000a1'
\set cap        'e1200000-0000-0000-0000-0000000000a3'
\set lei        'e1200000-0000-0000-0000-0000000000a6'
\set dono       'e1200000-0000-0000-0000-0000000000a7'
\set cons       'e1200000-0000-0000-0000-0000000000a8'
\set fora       'e1200000-0000-0000-0000-0000000000a9'
\set sem        'e1200000-0000-0000-0000-0000000000d1'
\set reg        'e1210000-0000-0000-0000-0000000000a1'
\set cli        'e1220000-0000-0000-0000-0000000000a1'
\set faz        'e1230000-0000-0000-0000-0000000000a1'
\set faz_b      'e1230000-0000-0000-0000-0000000000b1'
\set faz_c      'e1230000-0000-0000-0000-0000000000c1'
\set ret        'e1240000-0000-0000-0000-0000000000a1'
\set ret_b      'e1240000-0000-0000-0000-0000000000b1'
\set nota_pub   'e1250000-0000-0000-0000-000000000001'
\set nota_pri   'e1250000-0000-0000-0000-000000000002'
\set nota_x     'e1250000-0000-0000-0000-000000000003'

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

CREATE FUNCTION pg_temp.notas_que_le(p_fazenda uuid) RETURNS text LANGUAGE sql AS $$
  SELECT coalesce(string_agg(n.visibilidade, ',' ORDER BY n.visibilidade), 'nenhuma')
  FROM central.nota_do_pbc n WHERE n.fazenda_id = p_fazenda
$$;

GRANT EXECUTE ON FUNCTION pg_temp.confere(text, text, text), pg_temp.tenta(text), pg_temp.como(text),
  pg_temp.notas_que_le(uuid) TO authenticated, service_role;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'u' || right(u, 4) || '@notas.teste', now()
FROM unnest(ARRAY[:'adm', :'cap', :'lei', :'dono', :'cons', :'fora', :'sem']) AS u;

INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'adm', 'Helena Admin', 'fazenda', false),
  (:'cap', 'Joaquim Capataz', 'fazenda', false),
  (:'lei', 'Cláudia Leitura', 'fazenda', false),
  (:'dono', 'Dono do Cliente', 'fazenda', false),
  (:'cons', 'Consultora Responsável', 'maxima', true),
  (:'fora', 'Consultor de outra carteira', 'maxima', true),
  (:'sem', 'Pessoa sem vínculo', 'fazenda', false);

INSERT INTO central.regiao (id, nome) VALUES (:'reg', 'Centro-Oeste');
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli', 'Agropecuária das Notas Ltda', '11222333000181', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso, regiao_id) VALUES
  (:'faz', :'cli', 'Fazenda das Notas', 'Cáceres', 'MT', 'America/Cuiaba', :'reg'),
  (:'faz_b', :'cli', 'Fazenda Vizinha', 'Cáceres', 'MT', 'America/Cuiaba', :'reg'),
  (:'faz_c', :'cli', 'Fazenda Nova', 'Cáceres', 'MT', 'America/Cuiaba', :'reg');

INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil)
SELECT gen_random_uuid(), u.id::uuid, :'faz'::uuid, u.perfil
FROM (VALUES (:'adm', 'admin'), (:'cap', 'capataz'), (:'lei', 'leitura')) AS u(id, perfil);

INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
SELECT gen_random_uuid(), u.id::uuid, :'faz'::uuid, u.papel, u.origem
FROM (VALUES (:'adm', 'usuario_fazenda', 'usuario_fazenda'), (:'cap', 'usuario_fazenda', 'usuario_fazenda'),
             (:'lei', 'usuario_fazenda', 'usuario_fazenda'),
             (:'dono', 'dono_cliente', 'cliente_socio'),
             (:'cons', 'consultor_responsavel', 'equipe_maxima')) AS u(id, papel, origem);

INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem) VALUES
  (gen_random_uuid(), :'cons', :'faz_b', 'consultor_responsavel', 'equipe_maxima'),
  (gen_random_uuid(), :'cons', :'faz_c', 'consultor_responsavel', 'equipe_maxima');

SET LOCAL ROLE service_role;

SELECT pg_temp.confere('D-165 · a consultora vinculada grava a nota pública do PBC', 'ok',
  pg_temp.tenta(format('SELECT central.registrar_nota_do_pbc(%L, %L, %L, %L, %L, %L)',
    :'nota_pub', :'faz', 'lotacao', 'A lotação voltou para a meta depois da vedação.', 'publica', :'cons')));
SELECT pg_temp.confere('D-165 · a consultora vinculada grava a nota privada do PBC', 'ok',
  pg_temp.tenta(format('SELECT central.registrar_nota_do_pbc(%L, %L, %L, %L, %L, %L)',
    :'nota_pri', :'faz', NULL, 'Gerente novo: acompanhar a mortalidade de perto.', 'privada', :'cons')));
SELECT pg_temp.confere('ENG-090 · repetir a mesma chave com o mesmo conteúdo não duplica a nota', 'ok|2',
  pg_temp.tenta(format('SELECT central.registrar_nota_do_pbc(%L, %L, %L, %L, %L, %L)',
    :'nota_pub', :'faz', 'lotacao', 'A lotação voltou para a meta depois da vedação.', 'publica', :'cons')) || '|' ||
  (SELECT count(*)::text FROM central.nota_do_pbc WHERE fazenda_id = :'faz'));
SELECT pg_temp.confere('ENG-090 · a mesma chave com outro texto é recusada', '23505',
  pg_temp.tenta(format('SELECT central.registrar_nota_do_pbc(%L, %L, %L, %L, %L, %L)',
    :'nota_pub', :'faz', 'lotacao', 'Outro texto.', 'publica', :'cons')));
SELECT pg_temp.confere('D-165 · o dono do cliente não escreve nota no PBC', '42501',
  pg_temp.tenta(format('SELECT central.registrar_nota_do_pbc(%L, %L, %L, %L, %L, %L)',
    :'nota_x', :'faz', NULL, 'Nota do dono.', 'publica', :'dono')));
SELECT pg_temp.confere('D-165 · o admin da fazenda não escreve nota no PBC', '42501',
  pg_temp.tenta(format('SELECT central.registrar_nota_do_pbc(%L, %L, %L, %L, %L, %L)',
    :'nota_x', :'faz', NULL, 'Nota do admin.', 'publica', :'adm')));
SELECT pg_temp.confere('D-715 · consultor da Máxima sem vínculo com a fazenda não escreve nota', '42501',
  pg_temp.tenta(format('SELECT central.registrar_nota_do_pbc(%L, %L, %L, %L, %L, %L)',
    :'nota_x', :'faz', NULL, 'Nota de fora.', 'publica', :'fora')));
SELECT pg_temp.confere('D-165 · nota sem texto é recusada', '23514',
  pg_temp.tenta(format('SELECT central.registrar_nota_do_pbc(%L, %L, %L, %L, %L, %L)',
    :'nota_x', :'faz', NULL, '   ', 'publica', :'cons')));
SELECT pg_temp.confere('D-165 · a nota é só pública ou privada', '23514',
  pg_temp.tenta(format('SELECT central.registrar_nota_do_pbc(%L, %L, %L, %L, %L, %L)',
    :'nota_x', :'faz', NULL, 'Nota interna.', 'interna', :'cons')));
RESET ROLE;

SELECT pg_temp.confere('D-216 · a nota gravada entra na auditoria com a autora', '2',
  (SELECT count(*)::text FROM central.auditoria a WHERE a.tabela = 'nota_do_pbc' AND a.autor_id = :'cons'));

SELECT pg_temp.confere('ENG-071 · a nota do PBC não se apaga', 'true',
  (pg_temp.tenta(format('DELETE FROM central.nota_do_pbc WHERE id = %L', :'nota_pub')) <> 'ok')::text);

INSERT INTO central.retiro (id, fazenda_id, nome) VALUES (:'ret', :'faz', 'Sede'), (:'ret_b', :'faz_b', 'Córrego');
INSERT INTO central.comando_da_gestao (id, autor_id, tabela, registro_id, conteudo, criado_em) VALUES
  (gen_random_uuid(), :'cons', 'retiro', :'ret', '{"tipo": "criar_retiro"}', '2026-03-10 15:00:00+00'),
  (gen_random_uuid(), :'cons', 'retiro', :'ret', '{"tipo": "criar_retiro"}', '2026-04-02 15:00:00+00'),
  (gen_random_uuid(), :'cons', 'retiro', :'ret_b', '{"tipo": "criar_retiro"}', '2026-01-05 15:00:00+00'),
  (gen_random_uuid(), :'cons', 'cliente', :'cli', '{"tipo": "cliente_novo"}', '2025-12-01 15:00:00+00');

SET LOCAL ROLE authenticated;

SELECT pg_temp.como(:'dono');
SELECT pg_temp.confere('D-162 · D-165 · o dono do cliente lê só a nota pública do PBC', 'publica',
  pg_temp.notas_que_le(:'faz'));
SELECT pg_temp.confere('D-168 · D-984 · o dono vê a data de implantação da fazenda na Central', '2026-03-10',
  central.implantacao_da_fazenda(:'faz')::text);

SELECT pg_temp.como(:'adm');
SELECT pg_temp.confere('D-162 · o admin da fazenda lê só a nota pública do PBC', 'publica',
  pg_temp.notas_que_le(:'faz'));

SELECT pg_temp.como(:'lei');
SELECT pg_temp.confere('D-162 · o só leitura lê só a nota pública do PBC', 'publica', pg_temp.notas_que_le(:'faz'));
SELECT pg_temp.confere('D-162 · o só leitura não consegue ler a nota privada pelo id', '0',
  (SELECT count(*)::text FROM central.nota_do_pbc WHERE id = :'nota_pri'));

SELECT pg_temp.como(:'cap');
SELECT pg_temp.confere('D-058 · o capataz sem o PBC não lê nenhuma nota', 'nenhuma', pg_temp.notas_que_le(:'faz'));
SELECT pg_temp.confere('D-058 · o capataz sem o PBC não vê a implantação', NULL,
  central.implantacao_da_fazenda(:'faz')::text);

SELECT pg_temp.como(:'cons');
SELECT pg_temp.confere('D-165 · a consultora da Máxima lê a nota pública e a privada', 'privada,publica',
  pg_temp.notas_que_le(:'faz'));
SELECT pg_temp.confere('D-165 · a nota guarda a autora e o indicador', 'Consultora Responsável|lotacao',
  (SELECT autor_nome || '|' || indicador FROM central.nota_do_pbc WHERE id = :'nota_pub'));
SELECT pg_temp.confere('D-168 · D-984 · a implantação é o primeiro comando de implantação da própria fazenda', '2026-03-10',
  central.implantacao_da_fazenda(:'faz')::text);
SELECT pg_temp.confere('D-168 · D-984 · cada fazenda tem a própria implantação', '2026-01-05',
  central.implantacao_da_fazenda(:'faz_b')::text);
SELECT pg_temp.confere('D-168 · fazenda sem implantação registrada não tem data', NULL,
  central.implantacao_da_fazenda(:'faz_c')::text);
SELECT pg_temp.confere('D-825 · a consultora não grava nota direto na tabela', '42501',
  pg_temp.tenta(format(
    'INSERT INTO central.nota_do_pbc (id, fazenda_id, texto, visibilidade, autor_id, autor_nome) VALUES (%L, %L, %L, %L, %L, %L)',
    :'nota_x', :'faz', 'Direto.', 'publica', :'cons', 'Consultora Responsável')));
SELECT pg_temp.confere('D-825 · a consultora não chama a função de escrita pela API', '42501',
  pg_temp.tenta(format('SELECT central.registrar_nota_do_pbc(%L, %L, %L, %L, %L, %L)',
    :'nota_x', :'faz', NULL, 'Pela API.', 'publica', :'cons')));

SELECT pg_temp.como(:'fora');
SELECT pg_temp.confere('D-715 · consultor da Máxima sem vínculo não lê as notas da fazenda', 'nenhuma',
  pg_temp.notas_que_le(:'faz'));

SELECT pg_temp.como(:'sem');
SELECT pg_temp.confere('D-715 · sem vínculo com a fazenda não lê nota nem implantação', 'nenhuma|',
  pg_temp.notas_que_le(:'faz') || '|' || coalesce(central.implantacao_da_fazenda(:'faz')::text, ''));

RESET ROLE;
SET LOCAL ROLE anon;

SELECT pg_temp.confere('D-058 · anônimo não lê nota nem chama a implantação', '42501|42501',
  pg_temp.tenta('SELECT count(*) FROM central.nota_do_pbc') || '|' ||
  pg_temp.tenta(format('SELECT central.implantacao_da_fazenda(%L)', :'faz')));

\ir replica_local/fim.sql
