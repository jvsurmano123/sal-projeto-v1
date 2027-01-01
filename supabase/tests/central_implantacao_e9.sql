BEGIN;

\set cons   'ae000000-0000-0000-0000-0000000000c1'
\set cons_o 'ae000000-0000-0000-0000-0000000000c2'
\set gest   'ae000000-0000-0000-0000-0000000000c3'
\set dire   'ae000000-0000-0000-0000-0000000000c4'
\set ger    'ae000000-0000-0000-0000-0000000000c5'
\set dono   'ae000000-0000-0000-0000-0000000000c6'
\set semail 'ae000000-0000-0000-0000-0000000000c7'
\set reg    'ae100000-0000-0000-0000-000000000001'
\set cli    'ae200000-0000-0000-0000-000000000001'
\set faz    'ae300000-0000-0000-0000-000000000001'
\set ret    'ae400000-0000-0000-0000-000000000001'
\set pas    'ae400000-0000-0000-0000-000000000002'
\set lote   'ae400000-0000-0000-0000-000000000003'
\set conv   'ae500000-0000-0000-0000-000000000001'
\set conv_o 'ae500000-0000-0000-0000-000000000002'
\set aber   'ae600000-0000-0000-0000-000000000001'
\set aber_2 'ae600000-0000-0000-0000-000000000002'
\set k1     'ae700000-0000-0000-0000-000000000001'
\set k2     'ae700000-0000-0000-0000-000000000002'
\set k3     'ae700000-0000-0000-0000-000000000003'
\set k4     'ae700000-0000-0000-0000-000000000004'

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
CREATE FUNCTION pg_temp.mensagem(p_sql text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE p_sql;
  RETURN 'ok';
EXCEPTION WHEN others THEN
  RETURN SQLSTATE || ':' || SQLERRM;
END $$;
CREATE FUNCTION pg_temp.como(p_uid text, p_nivel text DEFAULT 'aal2') RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'session_id', p_uid, 'role', 'authenticated', 'aal', p_nivel)::text, true);
$$;
CREATE FUNCTION pg_temp.convite_de_admin(p_id text, p_fazenda text) RETURNS text LANGUAGE sql AS $$
  SELECT jsonb_build_object('id', p_id, 'alvo', 'fazenda', 'fazenda_id', p_fazenda, 'perfil', 'admin',
    'retiros', '{}'::uuid[], 'email', 'dono@fazenda-e9.teste', 'nome', 'Dono da Fazenda',
    'expira_em', now() + interval '7 days')::text
$$;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'e9' || right(u, 4) || '@implantacao.teste', now()
FROM unnest(ARRAY[:'cons', :'cons_o', :'gest', :'dire', :'ger', :'dono', :'semail']) AS u;
INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'cons', 'Consultora E9', 'maxima', true), (:'cons_o', 'Consultor de outra carteira', 'maxima', true),
  (:'gest', 'Gestor da região', 'maxima', true), (:'dire', 'Diretoria', 'maxima', true),
  (:'ger', 'Gerente E9', 'fazenda', false);
INSERT INTO central.regiao (id, nome) VALUES (:'reg', 'Região E9');
INSERT INTO central.equipe_maxima (id, usuario_id, papel, regiao_id) VALUES
  (gen_random_uuid(), :'cons', 'consultor', :'reg'), (gen_random_uuid(), :'cons_o', 'consultor', :'reg'),
  (gen_random_uuid(), :'gest', 'gestor', :'reg'), (gen_random_uuid(), :'dire', 'diretoria', NULL);

SET ROLE service_role;
SELECT pg_temp.confere('T-120 · D-343 · o cliente novo é gravado com o fuso escolhido e os sócios (pela função de serviço)', 'ok', pg_temp.tenta(format(
  'SELECT central.guardar_cliente_novo(%L, %L, 0, %L, %L)', :'k1', :'cons', '{"tipo":"cadastrar"}',
  jsonb_build_object('id', :'cli', 'versao', 1, 'nome', 'Agro E9', 'tipo_pessoa', 'juridica',
    'documento', '27184930000162', 'consultor_id', :'cons', 'socios', jsonb_build_array('Ana Sócia', 'Beto Sócio'),
    'fazendas', jsonb_build_array(jsonb_build_object('fazendaId', :'faz', 'nome', 'Fazenda Acre',
      'fuso', 'America/Rio_Branco')))::text)));
RESET ROLE;
SELECT pg_temp.confere('T-120 · o consultor entra como responsável mesmo com a fazenda num fuso atrás de Cuiabá', '1',
  (SELECT count(*)::text FROM central.vinculo_fazenda WHERE fazenda_id = :'faz' AND usuario_id = :'cons'
     AND papel_vinculo = 'consultor_responsavel'));
SELECT pg_temp.confere('T-120 · a fazenda guarda o fuso escolhido, não o de Cuiabá', 'America/Rio_Branco',
  (SELECT fuso FROM central.fazenda WHERE id = :'faz'));
SELECT pg_temp.confere('T-120 · os sócios do cliente ficam gravados', 'Ana Sócia,Beto Sócio',
  (SELECT string_agg(nome, ',' ORDER BY nome) FROM central.socio_do_cliente WHERE cliente_id = :'cli'));
SELECT pg_temp.confere('D-343 · o gestor da região recebe o aviso do cliente novo; o consultor que cadastrou não', '1|0|info',
  concat_ws('|',
    (SELECT count(*) FROM central.aviso_do_usuario WHERE usuario_id = :'gest' AND origem = 'cliente_novo' AND origem_id = :'cli'),
    (SELECT count(*) FROM central.aviso_do_usuario WHERE usuario_id = :'cons' AND origem = 'cliente_novo'),
    (SELECT min(gravidade) FROM central.aviso_do_usuario WHERE origem = 'cliente_novo' AND origem_id = :'cli')));
SELECT pg_temp.confere('T-120 · fuso em branco é recusado', '23514', pg_temp.tenta(format(
  'SELECT central.guardar_cliente_novo(%L, %L, 0, %L, %L)', :'k2', :'cons', '{"tipo":"cadastrar"}',
  jsonb_build_object('id', gen_random_uuid(), 'versao', 1, 'nome', 'Sem fuso', 'tipo_pessoa', 'juridica',
    'documento', '39572018000144', 'consultor_id', :'cons',
    'fazendas', jsonb_build_array(jsonb_build_object('fazendaId', gen_random_uuid(), 'nome', 'Sem fuso', 'fuso', ' ')))::text)));

SELECT pg_temp.confere('D-965 · sem nada implantado faltam retiro, pasto, lote e dono', 'retiro,pasto,lote,dono',
  array_to_string(central.faltas_para_abrir_fazenda(:'faz'), ','));
SELECT pg_temp.confere('D-965 · abrir sem o mínimo é recusado no servidor, dizendo o que falta', '23514:central.abrir_fazenda: falta retiro,pasto,lote,dono',
  pg_temp.mensagem(format('SELECT central.abrir_fazenda(%L, %L, %L)', :'aber', :'faz', :'cons')));

SELECT pg_temp.confere('T-121 · o consultor de outra carteira não cria retiro', '42501', pg_temp.tenta(format(
  'SELECT central.guardar_item_da_implantacao(%L, %L, 0, %L, %L)', gen_random_uuid(), :'cons_o', '{"tipo":"criar_retiro"}',
  jsonb_build_object('id', gen_random_uuid(), 'fazenda_id', :'faz', 'versao', 1, 'nome', 'Invasor')::text)));
SELECT central.guardar_item_da_implantacao(:'k3', :'cons', 0, '{"tipo":"criar_retiro"}',
  jsonb_build_object('id', :'ret', 'fazenda_id', :'faz', 'versao', 1, 'nome', 'Sede'));
SELECT pg_temp.confere('D-965 · com o retiro, falta pasto, lote e dono', 'pasto,lote,dono',
  array_to_string(central.faltas_para_abrir_fazenda(:'faz'), ','));
INSERT INTO central.pasto (id, fazenda_id, retiro_id, nome) VALUES (:'pas', :'faz', :'ret', 'Seringal');
SELECT pg_temp.confere('D-965 · com o pasto, falta lote e dono', 'lote,dono',
  array_to_string(central.faltas_para_abrir_fazenda(:'faz'), ','));

SELECT pg_temp.confere('D-312 · o lote da implantação grava composição com era e raça', 'ok', pg_temp.tenta(format(
  'SELECT central.guardar_item_da_implantacao(%L, %L, 0, %L, %L)', :'k4', :'cons', '{"tipo":"criar_lote"}',
  jsonb_build_object('id', :'lote', 'fazenda_id', :'faz', 'versao', 1, 'nome', 'Recria 1', 'pasto_id', :'pas',
    'categoria_id', (SELECT id FROM central.categoria_animal WHERE NOT tecnica ORDER BY ordem LIMIT 1), 'cabecas', 130,
    'composicao', jsonb_build_array(
      jsonb_build_object('categoriaId', (SELECT id FROM central.categoria_animal WHERE NOT tecnica ORDER BY ordem LIMIT 1),
        'cabecas', 100, 'era', '2025-03-01', 'eraEstimada', false, 'racaId', (SELECT id FROM central.raca ORDER BY ordem LIMIT 1)),
      jsonb_build_object('categoriaId', (SELECT id FROM central.categoria_animal WHERE NOT tecnica ORDER BY ordem OFFSET 1 LIMIT 1),
        'cabecas', 30, 'era', NULL, 'eraEstimada', true, 'racaId', NULL)))::text)));
SELECT pg_temp.confere('D-312 · cada linha da composição guarda cabeças, era informada ou estimada e a raça', '100|2025-03-01|f|t;30|t|f',
  (SELECT string_agg(concat_ws('|', c.cabecas, CASE WHEN NOT c.era_estimada THEN c.era::text END, c.era_estimada,
      c.raca_id IS NOT NULL), ';' ORDER BY c.cabecas DESC)
   FROM central.lote_composicao c WHERE c.lote_id = :'lote'));
SELECT pg_temp.confere('T-120 · o dia do evento do lote usa o fuso da fazenda', 'lote_criado|t|130',
  (SELECT concat_ws('|', e.tipo, e.dia_fato = (now() AT TIME ZONE 'America/Rio_Branco')::date, e.payload ->> 'cabecas')
   FROM central.evento e JOIN central.lote l ON l.criado_por_evento_id = e.id WHERE l.id = :'lote'));
SELECT pg_temp.confere('D-312 · era no futuro é recusada', '23514', pg_temp.tenta(format(
  'SELECT central.guardar_item_da_implantacao(%L, %L, 0, %L, %L)', gen_random_uuid(), :'cons', '{"tipo":"criar_lote"}',
  jsonb_build_object('id', gen_random_uuid(), 'fazenda_id', :'faz', 'versao', 1, 'nome', 'Futuro', 'pasto_id', :'pas',
    'categoria_id', (SELECT id FROM central.categoria_animal WHERE NOT tecnica ORDER BY ordem LIMIT 1), 'cabecas', 5,
    'composicao', jsonb_build_array(jsonb_build_object(
      'categoriaId', (SELECT id FROM central.categoria_animal WHERE NOT tecnica ORDER BY ordem LIMIT 1),
      'cabecas', 5, 'era', (now() + interval '2 months')::date, 'eraEstimada', false, 'racaId', NULL)))::text)));
SELECT pg_temp.confere('D-965 · com o lote, falta só o dono', 'dono',
  array_to_string(central.faltas_para_abrir_fazenda(:'faz'), ','));
SELECT pg_temp.confere('D-965 · abrir sem o dono convidado é recusado', '23514:central.abrir_fazenda: falta dono',
  pg_temp.mensagem(format('SELECT central.abrir_fazenda(%L, %L, %L)', :'aber', :'faz', :'cons')));

INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil) VALUES (gen_random_uuid(), :'ger', :'faz', 'gerente');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
VALUES (gen_random_uuid(), :'ger', :'faz', 'usuario_fazenda', 'usuario_fazenda');

SET ROLE service_role;
SELECT pg_temp.confere('B4 · o gerente não convida o admin', '42501', pg_temp.tenta(format(
  'SELECT central.criar_convite(%L, %L, %L)', :'ger', pg_temp.convite_de_admin(:'conv_o', :'faz'), repeat('g', 64))));
SELECT pg_temp.confere('B4 · o consultor de outra carteira não convida o admin', '42501', pg_temp.tenta(format(
  'SELECT central.criar_convite(%L, %L, %L)', :'cons_o', pg_temp.convite_de_admin(:'conv_o', :'faz'), repeat('h', 64))));
SELECT pg_temp.confere('B4 · a diretoria pode convidar o admin', 'true',
  (SELECT central.pode_criar_admin_da_fazenda(:'dire', :'faz')::text));
SELECT pg_temp.confere('D-1003 · o consultor responsável convida o dono como admin', 'ok', pg_temp.tenta(format(
  'SELECT central.criar_convite(%L, %L, %L)', :'cons', pg_temp.convite_de_admin(:'conv', :'faz'), repeat('e', 64))));
RESET ROLE;
SELECT pg_temp.confere('D-965 · com o dono convidado, nada falta', '',
  array_to_string(central.faltas_para_abrir_fazenda(:'faz'), ','));

SET ROLE service_role;
SELECT pg_temp.confere('D-965 · o consultor de outra carteira não abre a fazenda', '42501', pg_temp.tenta(format(
  'SELECT central.abrir_fazenda(%L, %L, %L)', :'aber', :'faz', :'cons_o')));
SELECT pg_temp.confere('D-965 · o consultor responsável abre a fazenda com o mínimo completo', 'ok', pg_temp.tenta(format(
  'SELECT central.abrir_fazenda(%L, %L, %L)', :'aber', :'faz', :'cons')));
RESET ROLE;
SELECT pg_temp.confere('D-965 · a fazenda aberta registra data e autor', '1|t|t',
  (SELECT concat_ws('|', count(*), bool_and(aberta_por = :'cons'), bool_and(aberta_em IS NOT NULL))
   FROM central.abertura_da_fazenda WHERE fazenda_id = :'faz'));
SELECT pg_temp.confere('D-965 · abrir de novo devolve a mesma data e não cria outra abertura', 't|1',
  concat_ws('|',
    central.abrir_fazenda(:'aber_2', :'faz', :'cons') = (SELECT aberta_em FROM central.abertura_da_fazenda WHERE fazenda_id = :'faz'),
    (SELECT count(*) FROM central.abertura_da_fazenda WHERE fazenda_id = :'faz')));
SET ROLE service_role;
SELECT pg_temp.confere('D-965 · a abertura não volta atrás: nem a função de serviço altera', '42501', pg_temp.tenta(format(
  'UPDATE central.abertura_da_fazenda SET aberta_em = now() WHERE fazenda_id = %L', :'faz')));
RESET ROLE;
SELECT pg_temp.confere('D-965 · a abertura não é apagada', '23001', pg_temp.tenta(format(
  'DELETE FROM central.abertura_da_fazenda WHERE fazenda_id = %L', :'faz')));

SELECT pg_temp.confere('D-1003 · aceitar o convite de admin cria o vínculo do dono com o cliente', 'ok', pg_temp.tenta(format(
  'SELECT central.aceitar_convite(%L, %L, %L)', :'conv', :'dono', 'Dono da Fazenda')));
SELECT pg_temp.confere('D-1003 · o dono entra como admin e como dono do cliente (cliente_socio)', 'admin|dono_cliente:cliente_socio',
  concat_ws('|',
    (SELECT perfil FROM central.usuario_fazenda WHERE usuario_id = :'dono' AND fazenda_id = :'faz'),
    (SELECT papel_vinculo || ':' || origem FROM central.vinculo_fazenda
     WHERE usuario_id = :'dono' AND fazenda_id = :'faz' AND papel_vinculo = 'dono_cliente')));

SELECT pg_temp.confere('B4 · o gerente não cria o admin sem e-mail', '42501', pg_temp.tenta(format(
  'SELECT central.criar_pessoa_sem_email(%L, %L, %L, %L, %L, %L, %L, %L::uuid[], %L, %L)',
  :'semail', :'faz', :'ger', 'Sócio sem e-mail', 'socio.e9', 'socio.e9@sem-email.central.invalid', 'admin', '{}',
  'hash-e9', now() + interval '24 hours')));
SELECT pg_temp.confere('D-1003 · o consultor responsável cria o admin sem e-mail', 'ok', pg_temp.tenta(format(
  'SELECT central.criar_pessoa_sem_email(%L, %L, %L, %L, %L, %L, %L, %L::uuid[], %L, %L)',
  :'semail', :'faz', :'cons', 'Sócio sem e-mail', 'socio.e9', 'socio.e9@sem-email.central.invalid', 'admin', '{}',
  'hash-e9', now() + interval '24 hours')));
SELECT pg_temp.confere('D-1003 · o admin sem e-mail já entra como dono do cliente', 'admin|1',
  concat_ws('|',
    (SELECT perfil FROM central.usuario_fazenda WHERE usuario_id = :'semail'),
    (SELECT count(*) FROM central.vinculo_fazenda WHERE usuario_id = :'semail' AND papel_vinculo = 'dono_cliente')));

UPDATE central.usuario_fazenda SET perfil = 'gerente' WHERE usuario_id = :'semail' AND fazenda_id = :'faz';
SELECT pg_temp.confere('B4 · quem deixa de ser admin perde o vínculo de dono do cliente', '0',
  (SELECT count(*)::text FROM central.vinculo_fazenda WHERE usuario_id = :'semail' AND papel_vinculo = 'dono_cliente'));
UPDATE central.usuario_fazenda SET ativo = false WHERE usuario_id = :'dono' AND fazenda_id = :'faz';
SELECT pg_temp.confere('B4 · o admin desativado perde o vínculo de dono do cliente', '0',
  (SELECT count(*)::text FROM central.vinculo_fazenda WHERE usuario_id = :'dono' AND papel_vinculo = 'dono_cliente'));

SET ROLE authenticated;
SELECT pg_temp.como(:'cons');
SELECT pg_temp.confere('E9 · o consultor lê a abertura e os sócios do cliente', '1|2',
  concat_ws('|', (SELECT count(*) FROM central.abertura_da_fazenda), (SELECT count(*) FROM central.socio_do_cliente)));
SELECT pg_temp.confere('B4 · o consultor responsável lê o convite de admin que criou', '1',
  (SELECT count(*)::text FROM central.convite WHERE id = :'conv'));
SELECT pg_temp.como(:'cons', 'aal1');
SELECT pg_temp.confere('D-740 · sem segundo fator o consultor não lê a abertura nem os sócios', '0|0',
  concat_ws('|', (SELECT count(*) FROM central.abertura_da_fazenda), (SELECT count(*) FROM central.socio_do_cliente)));
SELECT pg_temp.como(:'ger');
SELECT pg_temp.confere('E9 · o gerente vê que a fazenda abriu, mas não lê os sócios do cliente', '1|0',
  concat_ws('|', (SELECT count(*) FROM central.abertura_da_fazenda), (SELECT count(*) FROM central.socio_do_cliente)));
SELECT pg_temp.como(:'cons');
SELECT pg_temp.confere('D-965 · ninguém grava a abertura direto na tabela', '42501', pg_temp.tenta(format(
  'INSERT INTO central.abertura_da_fazenda (id, fazenda_id, aberta_por) VALUES (gen_random_uuid(), %L, %L)', :'faz', :'cons')));
RESET ROLE;

\ir replica_local/fim.sql
