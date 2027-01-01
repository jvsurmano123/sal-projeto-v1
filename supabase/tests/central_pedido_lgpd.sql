BEGIN;

\set dt 'ba000000-0000-0000-0000-000000000001'
\set admin 'ba000000-0000-0000-0000-000000000002'
\set vaq 'ba000000-0000-0000-0000-000000000003'
\set pessoa 'ba000000-0000-0000-0000-000000000004'
\set faz 'ba000000-0000-0000-0000-0000000000f1'
\set cli 'ba000000-0000-0000-0000-0000000000c1'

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

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES
  (:'dt', 'diretoria@pedido-lgpd.teste', now()),
  (:'admin', 'admin@pedido-lgpd.teste', now()),
  (:'vaq', 'vaqueiro@pedido-lgpd.teste', now()),
  (:'pessoa', 'pessoa@pedido-lgpd.teste', now());
INSERT INTO central.usuario (id, nome, email, tipo, dois_fatores_obrigatorio) VALUES
  (:'dt', 'Diretoria técnica', 'diretoria@pedido-lgpd.teste', 'maxima', true),
  (:'admin', 'Dona da fazenda', 'admin@pedido-lgpd.teste', 'fazenda', false),
  (:'vaq', 'Vaqueiro da fazenda', 'vaqueiro@pedido-lgpd.teste', 'fazenda', false),
  (:'pessoa', 'Pessoa da fazenda', 'pessoa@pedido-lgpd.teste', 'fazenda', false);
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa)
  VALUES (:'cli', 'Cliente de teste', '11122233000199', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, fuso) VALUES (:'faz', :'cli', 'Fazenda de teste', 'America/Cuiaba');
INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil)
  VALUES ('ba000000-0000-0000-0000-0000000000a1', :'admin', :'faz', 'admin'),
         ('ba000000-0000-0000-0000-0000000000a2', :'vaq', :'faz', 'vaqueiro');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
  VALUES ('ba000000-0000-0000-0000-0000000000b1', :'admin', :'faz', 'usuario_fazenda', 'usuario_fazenda'),
         ('ba000000-0000-0000-0000-0000000000b2', :'vaq', :'faz', 'usuario_fazenda', 'usuario_fazenda');
INSERT INTO central.convite (id, alvo, fazenda_id, perfil, email, nome, criado_por, expira_em)
  VALUES ('ba000000-0000-0000-0000-0000000000c9', 'fazenda', :'faz', 'vaqueiro',
          'vaqueiro@pedido-lgpd.teste', 'Vaqueiro da fazenda', :'admin', now() + interval '7 days');

SELECT pg_temp.confere('D-738 · o pedido da própria pessoa é aceito com prazo de 15 dias', 'ok',
  pg_temp.tenta(format(
    'INSERT INTO central.pedido_lgpd (id, fazenda_id, titular_id, pedido_por_id, tipo, prazo_em) VALUES (%L, %L, %L, %L, %L, now() + interval ''15 days'')',
    'ba000000-0000-0000-0000-0000000000e1', :'faz', :'vaq', :'vaq', 'copia')));
SELECT pg_temp.confere('D-738 · o pedido entrou com o prazo de 15 dias', '1|15',
  (SELECT count(*)::text FROM central.pedido_lgpd)
  || '|' || (SELECT round(extract(epoch FROM prazo_em - pedido_em) / 86400)::text FROM central.pedido_lgpd));

SELECT pg_temp.confere('D-738 · pedido gravado sem prazo recebe do banco o prazo de 15 dias', 'ok',
  pg_temp.tenta(format(
    'INSERT INTO central.pedido_lgpd (id, fazenda_id, titular_id, pedido_por_id, tipo) VALUES (%L, %L, %L, %L, %L)',
    'ba000000-0000-0000-0000-0000000000d5', :'faz', :'pessoa', :'pessoa', 'copia')));
SELECT pg_temp.confere('D-738 · o banco gravou exatamente pedido + 15 dias', 'true|15',
  (SELECT (prazo_em = pedido_em + interval '15 days')::text || '|' ||
          round(extract(epoch FROM prazo_em - pedido_em) / 86400)::text
   FROM central.pedido_lgpd WHERE id = 'ba000000-0000-0000-0000-0000000000d5'));

SELECT pg_temp.confere('D-738 · prazo diferente de 15 dias é recusado pela constraint', '23514',
  pg_temp.tenta(format(
    'INSERT INTO central.pedido_lgpd (id, fazenda_id, titular_id, pedido_por_id, tipo, prazo_em) VALUES (%L, %L, %L, %L, %L, now() + interval ''10 days'')',
    'ba000000-0000-0000-0000-0000000000d6', :'faz', :'admin', :'admin', 'copia')));

SELECT pg_temp.confere('D-738 · pedido com data informada recebe a data + 15 dias', 'ok',
  pg_temp.tenta(format(
    'INSERT INTO central.pedido_lgpd (id, fazenda_id, titular_id, pedido_por_id, tipo, pedido_em) VALUES (%L, %L, %L, %L, %L, %L)',
    'ba000000-0000-0000-0000-0000000000d7', :'faz', :'admin', :'admin', 'copia', '2026-01-01T00:00:00Z')));
SELECT pg_temp.confere('D-738 · o prazo do pedido com data informada é a data + 15 dias', 'true',
  (SELECT (prazo_em = '2026-01-16T00:00:00Z'::timestamptz)::text
   FROM central.pedido_lgpd WHERE id = 'ba000000-0000-0000-0000-0000000000d7'));

SELECT pg_temp.confere('D-738 · tipo desconhecido é recusado pelo banco', '23514',
  pg_temp.tenta(format(
    'INSERT INTO central.pedido_lgpd (id, fazenda_id, titular_id, pedido_por_id, tipo, prazo_em) VALUES (%L, %L, %L, %L, %L, now() + interval ''15 days'')',
    'ba000000-0000-0000-0000-0000000000e2', :'faz', :'vaq', :'vaq', 'inventado')));

SELECT pg_temp.confere('D-738 · prazo anterior ao pedido é recusado', '23514',
  pg_temp.tenta(format(
    'INSERT INTO central.pedido_lgpd (id, fazenda_id, titular_id, pedido_por_id, tipo, prazo_em) VALUES (%L, %L, %L, %L, %L, now() - interval ''1 day'')',
    'ba000000-0000-0000-0000-0000000000e3', :'faz', :'vaq', :'vaq', 'copia')));

SELECT pg_temp.confere('D-738 · dois pedidos abertos do mesmo tipo para a mesma pessoa são recusados', '23505',
  pg_temp.tenta(format(
    'INSERT INTO central.pedido_lgpd (id, fazenda_id, titular_id, pedido_por_id, tipo, prazo_em) VALUES (%L, %L, %L, %L, %L, now() + interval ''15 days'')',
    'ba000000-0000-0000-0000-0000000000e4', :'faz', :'vaq', :'vaq', 'copia')));

SELECT pg_temp.confere('D-739 · pedido atendido não tira o registro do banco (nada de DELETE)', '23001',
  pg_temp.tenta(format('DELETE FROM central.pedido_lgpd WHERE id = %L', 'ba000000-0000-0000-0000-0000000000e1')));

SELECT pg_temp.confere('D-739 · atender exige data de atendimento junto com a situação', '23514',
  pg_temp.tenta(format('UPDATE central.pedido_lgpd SET situacao = %L WHERE id = %L', 'atendido',
    'ba000000-0000-0000-0000-0000000000e1')));

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub', :'vaq', 'session_id', :'vaq', 'aal', 'aal1')::text, true);

SELECT pg_temp.confere('D-738 · o titular vê o próprio pedido', '1',
  (SELECT count(*)::text FROM central.pedido_lgpd WHERE titular_id = :'vaq'));

SELECT pg_temp.confere('D-738 · o vaqueiro não vê o pedido de outra pessoa da fazenda', '0',
  (SELECT count(*)::text FROM central.pedido_lgpd WHERE titular_id = :'admin'));

SELECT set_config('request.jwt.claims', json_build_object('sub', :'admin', 'session_id', :'admin', 'aal', 'aal1')::text, true);
SELECT pg_temp.confere('D-738 · o admin da fazenda vê o pedido de quem é da fazenda', '1',
  (SELECT count(*)::text FROM central.pedido_lgpd WHERE titular_id = :'vaq'));

SELECT set_config('request.jwt.claims', json_build_object('sub', :'dt', 'session_id', :'dt', 'aal', 'aal2')::text, true);
SELECT pg_temp.confere('D-738 · a diretoria sem vínculo com a fazenda não vê o pedido', '0',
  (SELECT count(*)::text FROM central.pedido_lgpd));

RESET ROLE;

SELECT pg_temp.confere('D-738 · a RPC recusa pedido de cópia (só exclusão anonimiza)', '23514',
  pg_temp.tenta(format('SELECT central.anonimizar_titular(%L, %L)',
    'ba000000-0000-0000-0000-0000000000e1', :'admin')));

INSERT INTO central.pedido_lgpd (id, fazenda_id, titular_id, pedido_por_id, tipo, prazo_em) VALUES
  ('ba000000-0000-0000-0000-0000000000e5', :'faz', :'dt', :'dt', 'exclusao', now() + interval '15 days'),
  ('ba000000-0000-0000-0000-0000000000e6', :'faz', :'vaq', :'vaq', 'exclusao', now() + interval '15 days');

SELECT pg_temp.confere('D-738 · titular da equipe Máxima é recusado na RPC com o código próprio', 'LG001',
  pg_temp.tenta(format('SELECT central.anonimizar_titular(%L, %L)',
    'ba000000-0000-0000-0000-0000000000e5', :'admin')));

INSERT INTO central.pedido_lgpd (id, fazenda_id, titular_id, pedido_por_id, tipo, prazo_em) VALUES
  ('ba000000-0000-0000-0000-0000000000e7', :'faz', :'admin', :'admin', 'exclusao', now() + interval '15 days');

SELECT pg_temp.confere('D-738 · o admin que é o próprio titular não atende pela RPC', 'LG002',
  pg_temp.tenta(format('SELECT central.anonimizar_titular(%L, %L)',
    'ba000000-0000-0000-0000-0000000000e7', :'admin')));

SELECT pg_temp.confere('D-738 · quem não é admin da fazenda não atende pela RPC', 'LG002',
  pg_temp.tenta(format('SELECT central.anonimizar_titular(%L, %L)',
    'ba000000-0000-0000-0000-0000000000e6', :'vaq')));

SELECT central.anonimizar_titular('ba000000-0000-0000-0000-0000000000e6', :'admin');
SELECT pg_temp.confere('D-738 · a etapa do banco anonimiza e deixa o pedido aberto com a marca', 'aberto|true',
  (SELECT situacao FROM central.pedido_lgpd WHERE id = 'ba000000-0000-0000-0000-0000000000e6')
  || '|' || (SELECT (banco_anonimizado_em IS NOT NULL)::text FROM central.pedido_lgpd
    WHERE id = 'ba000000-0000-0000-0000-0000000000e6'));

SELECT pg_temp.confere('D-738 · o titular ficou com o marcador, e-mail e telefone nulos e a conta inativa',
  'Pessoa anonimizada|false|nulo|nulo',
  (SELECT nome FROM central.usuario WHERE id = :'vaq')
  || '|' || (SELECT ativo::text FROM central.usuario WHERE id = :'vaq')
  || '|' || (SELECT coalesce(email, 'nulo') FROM central.usuario WHERE id = :'vaq')
  || '|' || (SELECT coalesce(telefone, 'nulo') FROM central.usuario WHERE id = :'vaq'));

SELECT pg_temp.confere('D-738 · o acesso à fazenda fecha na etapa do banco', 'false|0',
  (SELECT ativo::text FROM central.usuario_fazenda WHERE usuario_id = :'vaq' AND fazenda_id = :'faz')
  || '|' || (SELECT count(*)::text FROM central.vinculo_fazenda
    WHERE usuario_id = :'vaq' AND fazenda_id = :'faz'));

SELECT pg_temp.confere('D-738 · o convite do e-mail antigo fica anonimizado, sem apagar', '1|anonimizado+ba000000-0000-0000-0000-000000000003@invalido.local',
  (SELECT count(*)::text FROM central.convite WHERE id = 'ba000000-0000-0000-0000-0000000000c9')
  || '|' || (SELECT email FROM central.convite WHERE id = 'ba000000-0000-0000-0000-0000000000c9'));

SELECT pg_temp.confere('D-1007 · a auditoria guarda o antes do usuário', 'Vaqueiro da fazenda|vaqueiro@pedido-lgpd.teste|nulo',
  (SELECT (antes ->> 'nome') || '|' || (antes ->> 'email') || '|' || coalesce(antes ->> 'telefone', 'nulo')
   FROM central.auditoria WHERE tabela = 'usuario' AND registro_id = :'vaq' AND operacao = 'update' LIMIT 1));

SELECT pg_temp.confere('D-738 · a etapa do banco repetida não audita o usuário de novo', 'ok|1',
  pg_temp.tenta(format('SELECT central.anonimizar_titular(%L, %L)',
    'ba000000-0000-0000-0000-0000000000e6', :'admin'))
  || '|' || (SELECT count(*)::text FROM central.auditoria
    WHERE tabela = 'usuario' AND registro_id = :'vaq' AND operacao = 'update'));

SELECT pg_temp.confere('D-738 · concluir sem a etapa do banco é recusado', 'LG003',
  pg_temp.tenta(format('SELECT central.concluir_pedido_lgpd(%L, %L)',
    'ba000000-0000-0000-0000-0000000000e7', :'admin')));

SELECT pg_temp.confere('D-738 · concluir depois da etapa do banco fecha o pedido', 'ok',
  pg_temp.tenta(format('SELECT central.concluir_pedido_lgpd(%L, %L)',
    'ba000000-0000-0000-0000-0000000000e6', :'admin')));

SELECT pg_temp.confere('D-738 · o pedido fica atendido com quem atendeu', 'atendido|ba000000-0000-0000-0000-000000000002',
  (SELECT situacao FROM central.pedido_lgpd WHERE id = 'ba000000-0000-0000-0000-0000000000e6')
  || '|' || (SELECT atendido_por_id::text FROM central.pedido_lgpd WHERE id = 'ba000000-0000-0000-0000-0000000000e6'));

SELECT pg_temp.confere('D-738 · a auditoria tem a linha com quem atendeu e o resumo', '1|ba000000-0000-0000-0000-000000000002|atendido',
  (SELECT count(*)::text FROM central.auditoria
   WHERE tabela = 'pedido_lgpd' AND registro_id = 'ba000000-0000-0000-0000-0000000000e6'
     AND operacao = 'update' AND autor_id = :'admin'
     AND depois ->> 'situacao' = 'atendido' AND depois ->> 'resumo' LIKE '%anonimizados%')
  || '|' || (SELECT autor_id::text FROM central.auditoria
    WHERE tabela = 'pedido_lgpd' AND registro_id = 'ba000000-0000-0000-0000-0000000000e6'
      AND operacao = 'update' AND autor_id = :'admin' AND depois ->> 'situacao' = 'atendido' LIMIT 1)
  || '|' || (SELECT depois ->> 'situacao' FROM central.auditoria
    WHERE tabela = 'pedido_lgpd' AND registro_id = 'ba000000-0000-0000-0000-0000000000e6'
      AND operacao = 'update' AND autor_id = :'admin' AND depois ->> 'situacao' = 'atendido' LIMIT 1));

SELECT pg_temp.confere('D-738 · a etapa do banco depois de concluído não muda nada', 'ok|Pessoa anonimizada',
  pg_temp.tenta(format('SELECT central.anonimizar_titular(%L, %L)',
    'ba000000-0000-0000-0000-0000000000e6', :'admin'))
  || '|' || (SELECT nome FROM central.usuario WHERE id = :'vaq'));

\ir replica_local/fim.sql