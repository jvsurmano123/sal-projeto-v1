BEGIN;

\set cons_a  'a8000000-0000-0000-0000-0000000000a1'
\set cap_a1  'a8000000-0000-0000-0000-0000000000a2'
\set ger_a   'a8000000-0000-0000-0000-0000000000a3'
\set cap_b   'a8000000-0000-0000-0000-0000000000b1'
\set cli_a   'a8100000-0000-0000-0000-0000000000a1'
\set faz_a   'a8200000-0000-0000-0000-0000000000a1'
\set faz_b   'a8200000-0000-0000-0000-0000000000b1'
\set ret_a   'a8300000-0000-0000-0000-0000000000a1'
\set ret_b   'a8300000-0000-0000-0000-0000000000b1'
\set pas_a   'a8400000-0000-0000-0000-0000000000a1'
\set sis_a   'a8500000-0000-0000-0000-0000000000a1'
\set sis_b   'a8500000-0000-0000-0000-0000000000b1'
\set cur_a   'a8600000-0000-0000-0000-0000000000a1'
\set coc_a1  'a8700000-0000-0000-0000-0000000000a1'
\set coc_a2  'a8700000-0000-0000-0000-0000000000a2'
\set plu_a   'a8800000-0000-0000-0000-0000000000a1'
\set ret_c   'a8300000-0000-0000-0000-0000000000c1'
\set plu_c   'a8800000-0000-0000-0000-0000000000a4'
\set plu_r   'a8800000-0000-0000-0000-0000000000a5'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;

CREATE FUNCTION pg_temp.como(p_uid text, p_aal text) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'session_id', p_uid, 'role', 'authenticated', 'aal', p_aal)::text, true);
$$;

CREATE FUNCTION pg_temp.tenta(p_sql text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE p_sql;
  RETURN 'ok';
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES
  (:'cons_a', 'cons_estrutura@teste.com', now()),
  (:'cap_a1', 'capataz_a1@teste.com', now()),
  (:'ger_a', 'gerente_a@teste.com', now()),
  (:'cap_b', 'capataz_b@teste.com', now());

INSERT INTO central.usuario (id, nome, tipo, ativo) VALUES
  (:'cons_a', 'Consultora Responsável', 'maxima', true),
  (:'cap_a1', 'Zé Luiz', 'fazenda', true),
  (:'ger_a', 'Gerente da Fazenda', 'fazenda', true),
  (:'cap_b', 'Capataz da Vizinha', 'fazenda', true);

INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli_a', 'Agropecuária Boa Vista Ltda', '11222333000181', 'juridica');

INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso) VALUES
  (:'faz_a', :'cli_a', 'Fazenda Boa Vista', 'Cáceres', 'MT', 'America/Cuiaba'),
  (:'faz_b', :'cli_a', 'Fazenda Vizinha', 'Cáceres', 'MT', 'America/Cuiaba');

INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem) VALUES
  ('a8c00000-0000-0000-0000-0000000000a1', :'cons_a', :'faz_a', 'consultor_responsavel', 'atribuicao_cliente'),
  ('a8c00000-0000-0000-0000-0000000000a2', :'ger_a', :'faz_a', 'usuario_fazenda', 'usuario_fazenda'),
  ('a8c00000-0000-0000-0000-0000000000b1', :'cap_b', :'faz_b', 'usuario_fazenda', 'usuario_fazenda');

INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil, retiros) VALUES
  ('a8d00000-0000-0000-0000-0000000000a1', :'cap_a1', :'faz_a', 'capataz', '{}'),
  ('a8d00000-0000-0000-0000-0000000000a2', :'ger_a', :'faz_a', 'gerente', '{}'),
  ('a8d00000-0000-0000-0000-0000000000b1', :'cap_b', :'faz_b', 'capataz', '{}');

INSERT INTO central.retiro (id, fazenda_id, nome) VALUES
  (:'ret_a', :'faz_a', 'Sede'),
  (:'ret_c', :'faz_a', 'Retiro 2'),
  (:'ret_b', :'faz_b', 'Sede');

INSERT INTO central.pasto (id, fazenda_id, retiro_id, nome, area_oficial_ha) VALUES
  (:'pas_a', :'faz_a', :'ret_a', 'Aroeira', 48.5);

SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'cons_a', 'aal2');
SELECT pg_temp.confere('D-825 · sessão de usuário não grava curral, cocho, pluviômetro nem sistema direto', '42501|42501|42501|42501',
  pg_temp.tenta(format('INSERT INTO central.curral (id, fazenda_id, retiro_id, nome) VALUES (%L, %L, %L, %L)',
    :'cur_a', :'faz_a', :'ret_a', 'Curral 1'))
  || '|' || pg_temp.tenta(format('INSERT INTO central.cocho (id, fazenda_id, pasto_id, nome) VALUES (%L, %L, %L, %L)',
    :'coc_a1', :'faz_a', :'pas_a', 'Cocho 1'))
  || '|' || pg_temp.tenta(format('INSERT INTO central.pluviometro (id, fazenda_id, retiro_id, nome) VALUES (%L, %L, %L, %L)',
    :'plu_a', :'faz_a', :'ret_a', 'Pluviômetro 1'))
  || '|' || pg_temp.tenta(format('INSERT INTO central.sistema_de_terminacao (id, fazenda_id, nome) VALUES (%L, %L, %L)',
    :'sis_a', :'faz_a', 'Confinamento')));
SELECT pg_temp.confere('D-825 · sessão de usuário não altera nem apaga a estrutura', '42501|42501',
  pg_temp.tenta('UPDATE central.retiro SET nome = ''Outro''') || '|' || pg_temp.tenta('DELETE FROM central.retiro'));

RESET ROLE;
SET LOCAL ROLE service_role;

SELECT central.guardar_sistema_de_terminacao(:'sis_a', :'faz_a', 'Confinamento', true, :'cons_a');
SELECT central.guardar_sistema_de_terminacao(:'sis_a', :'faz_a', 'Confinamento', true, :'cons_a');
SELECT pg_temp.confere('ENG-090 · criar sistema de terminação com a mesma chave duas vezes grava um só', '1',
  (SELECT count(*) FROM central.sistema_de_terminacao WHERE id = :'sis_a')::text);
SELECT pg_temp.confere('ENG-090 · a mesma chave com outro nome é recusada', '23505',
  pg_temp.tenta(format('SELECT central.guardar_sistema_de_terminacao(%L, %L, %L, true, %L)',
    :'sis_a', :'faz_a', 'Semiconfinamento', :'cons_a')));
SELECT pg_temp.confere('D-064 · sistema de terminação com nome repetido é recusado', '23P01',
  pg_temp.tenta(format('SELECT central.guardar_sistema_de_terminacao(%L, %L, %L, true, %L)',
    'a8500000-0000-0000-0000-0000000000a2', :'faz_a', ' CONFINAMENTO ', :'cons_a')));

SELECT pg_temp.confere('D-064 · curral criado no retiro e no sistema da fazenda', 'ok',
  pg_temp.tenta(format('SELECT central.guardar_curral(%L, %L, %L, %L, true, %L, %L)',
    :'cur_a', :'faz_a', :'ret_a', 'Curral 1', :'cons_a', :'sis_a')));
SELECT pg_temp.confere('D-064 · curral com nome repetido no retiro é recusado', '23P01',
  pg_temp.tenta(format('SELECT central.guardar_curral(%L, %L, %L, %L, true, %L, %L)',
    'a8600000-0000-0000-0000-0000000000a2', :'faz_a', :'ret_a', ' curral 1 ', :'cons_a', :'sis_a')));
SELECT pg_temp.confere('D-820 · curral em retiro de outra fazenda é recusado', '23503',
  pg_temp.tenta(format('SELECT central.guardar_curral(%L, %L, %L, %L, true, %L, %L)',
    'a8600000-0000-0000-0000-0000000000a3', :'faz_a', :'ret_b', 'Curral 2', :'cons_a', NULL)));
SELECT pg_temp.confere('D-064 · sistema de outra fazenda no curral é recusado', '23503',
  pg_temp.tenta(format('SELECT central.guardar_curral(%L, %L, %L, %L, true, %L, %L)',
    'a8600000-0000-0000-0000-0000000000a4', :'faz_a', :'ret_a', 'Curral 3', :'cons_a', :'sis_b')));
SELECT central.guardar_curral(:'cur_a', :'faz_a', :'ret_a', 'Curral do fundo', false, :'cons_a', :'sis_a');
SELECT pg_temp.confere('D-064 · curral é renomeado e troca de sistema', 'Curral do fundo|' || :'sis_a',
  (SELECT nome || '|' || sistema_de_terminacao_id FROM central.curral WHERE id = :'cur_a'));

SELECT pg_temp.confere('D-821 · cocho no pasto é criado', 'ok',
  pg_temp.tenta(format('SELECT central.guardar_cocho(%L, %L, %L, %L, true, true, %L)',
    :'coc_a1', :'faz_a', :'pas_a', 'Cocho do pasto', :'cons_a')));
SELECT central.guardar_cocho(:'coc_a2', :'faz_a', :'pas_a', 'Cocho do creep', true, true, :'cons_a');
SELECT pg_temp.confere('D-834 · cocho principal é único por pasto', 'false|true',
  (SELECT principal::text FROM central.cocho WHERE id = :'coc_a1')
  || '|' || (SELECT principal::text FROM central.cocho WHERE id = :'coc_a2'));
SELECT pg_temp.confere('D-821 · cocho em pasto de outra fazenda é recusado', '23503',
  pg_temp.tenta(format('SELECT central.guardar_cocho(%L, %L, %L, %L, false, true, %L)',
    'a8700000-0000-0000-0000-0000000000a4', :'faz_a', 'a8400000-0000-0000-0000-0000000000b1', 'Cocho solto', :'cons_a')));

SELECT pg_temp.confere('D-829 · pluviômetro criado no retiro', 'ok',
  pg_temp.tenta(format('SELECT central.guardar_pluviometro(%L, %L, %L, %L, true, %L)',
    :'plu_a', :'faz_a', :'ret_a', 'Pluviômetro da sede', :'cons_a')));
SELECT pg_temp.confere('D-829 · pluviômetro com nome repetido no retiro é recusado', '23P01',
  pg_temp.tenta(format('SELECT central.guardar_pluviometro(%L, %L, %L, %L, true, %L)',
    'a8800000-0000-0000-0000-0000000000a2', :'faz_a', :'ret_a', 'Pluviômetro da sede', :'cons_a')));
SELECT pg_temp.confere('D-829 · mesmo nome em outro retiro da mesma fazenda é aceito', 'ok',
  pg_temp.tenta(format('SELECT central.guardar_pluviometro(%L, %L, %L, %L, true, %L)',
    :'plu_c', :'faz_a', :'ret_c', 'Pluviômetro da sede', :'cons_a')));
SELECT central.guardar_pluviometro(:'plu_c', :'faz_a', :'ret_c', 'Pluviômetro do retiro 2', false, :'cons_a');
SELECT pg_temp.confere('D-826 · editar o pluviômetro troca o nome e mantém a linha', 'Pluviômetro do retiro 2|true|1',
  (SELECT nome FROM central.pluviometro WHERE id = :'plu_c')
  || '|' || (SELECT ativo::text FROM central.pluviometro WHERE id = :'plu_c')
  || '|' || (SELECT count(*)::text FROM central.pluviometro WHERE id = :'plu_c'));
SELECT central.inativar_pluviometro(:'plu_a', :'faz_a', :'cons_a');
SELECT pg_temp.confere('D-826 · inativar o pluviômetro não apaga a linha', 'false|1',
  (SELECT ativo::text FROM central.pluviometro WHERE id = :'plu_a')
  || '|' || (SELECT count(*)::text FROM central.pluviometro WHERE id = :'plu_a'));
SELECT pg_temp.confere('D-826/D-829 · recriar com o nome de um pluviômetro inativado é aceito', 'ok',
  pg_temp.tenta(format('SELECT central.guardar_pluviometro(%L, %L, %L, %L, true, %L)',
    :'plu_r', :'faz_a', :'ret_a', 'Pluviômetro da sede', :'cons_a')));
SELECT pg_temp.confere('D-826 · o pluviômetro inativado continua na tabela', 'false|2|2',
  (SELECT ativo::text FROM central.pluviometro WHERE id = :'plu_a')
  || '|' || (SELECT count(*)::text FROM central.pluviometro WHERE fazenda_id = :'faz_a' AND btrim(nome) = 'Pluviômetro da sede')
  || '|' || (SELECT count(*)::text FROM central.pluviometro WHERE id IN (:'plu_a', :'plu_r')));

SELECT central.definir_capatazes_do_retiro(:'ret_a', :'faz_a', ARRAY[:'cap_a1']::uuid[], :'cons_a');
SELECT pg_temp.confere('D-991 · capataz ativo da fazenda é atribuído ao retiro', '{a8300000-0000-0000-0000-0000000000a1}',
  (SELECT retiros::text FROM central.usuario_fazenda WHERE usuario_id = :'cap_a1' AND fazenda_id = :'faz_a'));
SELECT pg_temp.confere('D-991 · gerente não é escolhido como capataz', '23514',
  pg_temp.tenta(format('SELECT central.definir_capatazes_do_retiro(%L, %L, ARRAY[%L]::uuid[], %L)',
    :'ret_a', :'faz_a', :'ger_a', :'cons_a')));
SELECT pg_temp.confere('D-991 · capataz de outra fazenda não é escolhido', '23514',
  pg_temp.tenta(format('SELECT central.definir_capatazes_do_retiro(%L, %L, ARRAY[%L]::uuid[], %L)',
    :'ret_a', :'faz_a', :'cap_b', :'cons_a')));

SELECT pg_temp.confere('D-834 · o pacote do campo traz o cocho principal de cada pasto e o capataz do retiro', 'Cocho do creep|true|1',
  (SELECT c ->> 'nome' || '|' || (c ->> 'principal')
   FROM jsonb_array_elements(central.pacote_do_campo(:'faz_a') -> 'cochos') c
   WHERE c ->> 'id' = :'coc_a2')
  || '|' || (SELECT count(*) FROM jsonb_array_elements(central.pacote_do_campo(:'faz_a') -> 'capatazes') k
    WHERE k ->> 'usuarioId' = :'cap_a1'));
SELECT pg_temp.confere('D-064 · o pacote do campo traz currais e sistemas de terminação', '1|1',
  (SELECT count(*) FROM jsonb_array_elements(central.pacote_do_campo(:'faz_a') -> 'currais'))::text
  || '|' || (SELECT count(*) FROM jsonb_array_elements(central.pacote_do_campo(:'faz_a') -> 'sistemasDeTerminacao'))::text);

SELECT pg_temp.confere('D-991 · capataz não fica sem nenhum retiro', '23514|{a8300000-0000-0000-0000-0000000000a1}',
  pg_temp.tenta(format('SELECT central.definir_capatazes_do_retiro(%L, %L, ARRAY[]::uuid[], %L)',
    :'ret_a', :'faz_a', :'cons_a'))
  || '|' || (SELECT retiros::text FROM central.usuario_fazenda WHERE usuario_id = :'cap_a1' AND fazenda_id = :'faz_a'));

SELECT central.inativar_curral(:'cur_a', :'faz_a', :'cons_a');
SELECT pg_temp.confere('D-064 · inativar curral inativa só o curral', 'false',
  (SELECT ativo::text FROM central.curral WHERE id = :'cur_a'));
SELECT pg_temp.confere('D-826 · inativar não apaga', '1',
  (SELECT count(*) FROM central.curral WHERE id = :'cur_a')::text);

SELECT central.inativar_retiro(:'ret_a', :'faz_a', :'cons_a');
SELECT pg_temp.confere('D-820 · inativar retiro desativa pastos, cochos e pluviômetros', 'false|false|false|false',
  (SELECT ativo::text FROM central.retiro WHERE id = :'ret_a')
  || '|' || (SELECT ativo::text FROM central.pasto WHERE id = :'pas_a')
  || '|' || (SELECT ativo::text FROM central.cocho WHERE id = :'coc_a1')
  || '|' || (SELECT ativo::text FROM central.pluviometro WHERE id = :'plu_a'));

RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'cons_a', 'aal1');
SELECT pg_temp.confere('ENG-084 · equipe Máxima sem segundo fator não lê a estrutura', '0|0|0|0',
  (SELECT count(*) FROM central.curral)::text || '|' || (SELECT count(*) FROM central.sistema_de_terminacao)::text
  || '|' || (SELECT count(*) FROM central.cocho)::text || '|' || (SELECT count(*) FROM central.pluviometro)::text);
SELECT pg_temp.como(:'cons_a', 'aal2');
SELECT pg_temp.confere('D-715 · com segundo fator, o consultor lê a estrutura da fazenda dele', '1|1|2|3',
  (SELECT count(*) FROM central.curral)::text || '|' || (SELECT count(*) FROM central.sistema_de_terminacao)::text
  || '|' || (SELECT count(*) FROM central.cocho)::text || '|' || (SELECT count(*) FROM central.pluviometro)::text);

RESET ROLE;
SELECT pg_temp.confere('D-826 · DELETE é recusado até para o dono das tabelas', '23001|23001|23001',
  pg_temp.tenta('DELETE FROM central.curral') || '|' || pg_temp.tenta('DELETE FROM central.cocho')
  || '|' || pg_temp.tenta('DELETE FROM central.sistema_de_terminacao'));

\ir replica_local/fim.sql
