BEGIN;

\set adm    'b3000000-0000-0000-0000-0000000000a1'
\set pes1   'b3000000-0000-0000-0000-0000000000b1'
\set pes2   'b3000000-0000-0000-0000-0000000000b2'
\set pes3   'b3000000-0000-0000-0000-0000000000b3'
\set cli    'b3200000-0000-0000-0000-0000000000a1'
\set faz    'b3300000-0000-0000-0000-0000000000a1'
\set ret    'b3400000-0000-0000-0000-0000000000a1'
\set ses1   'b3500000-0000-0000-0000-0000000000a1'
\set ses2   'b3500000-0000-0000-0000-0000000000a2'
\set ses3   'b3500000-0000-0000-0000-0000000000a3'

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
CREATE FUNCTION pg_temp.como(p_uid text, p_nivel text DEFAULT 'aal2') RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'session_id', p_uid, 'role', 'authenticated', 'aal', p_nivel)::text, true);
$$;

INSERT INTO auth.users (id, email, email_confirmed_at)
VALUES (:'adm', 'admin@b3.teste', now()), (:'pes1', 'pessoa1@b3.teste', now()),
  (:'pes2', 'pessoa2@b3.teste', now()), (:'pes3', 'pessoa3@b3.teste', now());
INSERT INTO central.usuario (id, nome, tipo) VALUES (:'adm', 'Dono B3', 'fazenda');
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES (:'cli', 'Cliente B3', '48370521000191', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, uf, fuso) VALUES (:'faz', :'cli', 'Fazenda B3', 'MT', 'America/Cuiaba');
INSERT INTO central.retiro (id, fazenda_id, nome) VALUES (:'ret', :'faz', 'Sede');
INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil) VALUES (gen_random_uuid(), :'adm', :'faz', 'admin');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
VALUES (gen_random_uuid(), :'adm', :'faz', 'dono_cliente', 'cliente_socio');

SET ROLE service_role;
SELECT pg_temp.confere('D-986 · o nome de usuário é único',
  '23505', pg_temp.tenta(format(
    'INSERT INTO central.usuario (id, nome, tipo, nome_de_usuario) VALUES (%L, %L, %L, %L), (%L, %L, %L, %L)',
    :'pes1', 'Pessoa 1', 'fazenda', 'joao', :'pes2', 'Pessoa 2', 'fazenda', 'joao')));

SELECT pg_temp.confere('D-986 · o nome de usuário é gravado em minúsculas',
  '23514', pg_temp.tenta(format(
    'INSERT INTO central.usuario (id, nome, tipo, nome_de_usuario) VALUES (%L, %L, %L, %L)',
    :'pes2', 'Pessoa 2', 'fazenda', 'JOAO')));

SELECT pg_temp.confere('D-986 · o índice único compara o nome sem diferenciar maiúsculas',
  'true', (SELECT (indexdef LIKE '%lower(nome_de_usuario)%')::text FROM pg_indexes
    WHERE schemaname = 'central' AND indexname = 'usuario_nome_de_usuario_lower_uq'));

SELECT pg_temp.confere('B3 · cria a pessoa sem e-mail com código provisório',
  'ok', pg_temp.tenta(format(
    'SELECT central.criar_pessoa_sem_email(%L, %L, %L, %L, %L, %L, %L, %L::uuid[], %L, %L)',
    :'pes1', :'faz', :'adm', 'João da Silva', 'joao', 'joao@sem-email.central.invalid', 'vaqueiro', '{}', 'hash-certo', now() + interval '7 days')));

SELECT pg_temp.confere('B3 · cria a segunda pessoa na mesma rede', 'ok', pg_temp.tenta(format(
  'SELECT central.criar_pessoa_sem_email(%L, %L, %L, %L, %L, %L, %L, %L::uuid[], %L, %L)',
  :'pes3', :'faz', :'adm', 'Maria', 'maria', 'maria@sem-email.central.invalid', 'vaqueiro', '{}', 'hash-maria', now() + interval '7 days')));

SELECT pg_temp.confere('B3 · o capataz exige retiro',
  '22023', pg_temp.tenta(format(
    'SELECT central.criar_pessoa_sem_email(%L, %L, %L, %L, %L, %L, %L, %L::uuid[], %L, %L)',
    :'pes2', :'faz', :'adm', 'Pessoa 2', 'pessoa2', 'pessoa2@sem-email.central.invalid', 'capataz', '{}', 'hash-2', now() + interval '7 days')));

SELECT pg_temp.confere('B3 · nome inexistente conta na rede', 'desconhecido',
  (SELECT central.decidir_primeiro_acesso('naoexiste', 'hash-x', 'rede-3', now(), ARRAY[1, 5, 15, 60, 240])->>'situacao'));
SELECT pg_temp.confere('B3 · nome inexistente repetido na mesma rede espera', 'aguarde',
  (SELECT central.decidir_primeiro_acesso('naoexiste2', 'hash-x', 'rede-3', now() + interval '30 seconds', ARRAY[1, 5, 15, 60, 240])->>'situacao'));

SELECT central.decidir_primeiro_acesso('naoexiste3', 'hash-x', 'rede-3', now() + interval '25 hours', ARRAY[1, 5, 15, 60, 240]);
SELECT pg_temp.confere('B3 · erro depois de 24h volta à primeira espera', '1',
  (SELECT erros::text FROM central.espera_do_primeiro_acesso WHERE rede_hash = 'rede-3'));
SELECT pg_temp.confere('B3 · a espera depois de 24h é a primeira', '1',
  (SELECT round(extract(epoch FROM (espera_ate - (now() + interval '25 hours'))) / 60)::text
   FROM central.espera_do_primeiro_acesso WHERE rede_hash = 'rede-3'));

SELECT pg_temp.confere('B3 · código errado recusa e não invalida o código',
  'recusado', (SELECT central.decidir_primeiro_acesso('joao', 'hash-errado', 'rede-1', now() + interval '1 hour', ARRAY[1, 5, 15, 60, 240])->>'situacao'));
SELECT pg_temp.confere('B3 · a espera por usuário começa em um minuto', 'aguarde',
  (SELECT central.decidir_primeiro_acesso('joao', 'hash-certo', 'rede-1', now() + interval '1 hour 30 seconds', ARRAY[1, 5, 15, 60, 240])->>'situacao'));
SELECT pg_temp.confere('B3 · o erro fica contado no usuário', '1',
  (SELECT erros::text FROM central.codigo_provisorio WHERE usuario_id = :'pes1'));
SELECT pg_temp.confere('B3 · o erro também fica contado na rede', '1',
  (SELECT erros::text FROM central.espera_do_primeiro_acesso WHERE rede_hash = 'rede-1'));

SELECT central.decidir_primeiro_acesso('joao', 'hash-errado', 'rede-1', now() + interval '2 hours', ARRAY[1, 5, 15, 60, 240]);
SELECT pg_temp.confere('B3 · o segundo erro aumenta a espera para cinco minutos', '5',
  (SELECT round(extract(epoch FROM (espera_ate - (now() + interval '2 hours'))) / 60)::text
   FROM central.codigo_provisorio WHERE usuario_id = :'pes1'));
SELECT central.decidir_primeiro_acesso('joao', 'hash-errado', 'rede-1', now() + interval '3 hours', ARRAY[1, 5, 15, 60, 240]);
SELECT central.decidir_primeiro_acesso('joao', 'hash-errado', 'rede-1', now() + interval '4 hours', ARRAY[1, 5, 15, 60, 240]);
SELECT pg_temp.confere('B3 · o quinto erro avisa o dono',
  'true', (SELECT central.decidir_primeiro_acesso('joao', 'hash-errado', 'rede-1', now() + interval '5 hours', ARRAY[1, 5, 15, 60, 240])->>'avisar'));

SELECT pg_temp.confere('B3 · a espera por rede barra outra pessoa da mesma rede', 'aguarde',
  (SELECT central.decidir_primeiro_acesso('maria', 'hash-maria', 'rede-1', now() + interval '5 hours 5 minutes', ARRAY[1, 5, 15, 60, 240])->>'situacao'));

SELECT pg_temp.confere('B3 · código certo conclui o primeiro acesso',
  'ok', (SELECT central.decidir_primeiro_acesso('joao', 'hash-certo', 'rede-1', now() + interval '10 hours', ARRAY[1, 5, 15, 60, 240])->>'situacao'));
SELECT central.consumir_codigo_provisorio(:'pes1');
SELECT pg_temp.confere('B3 · o código consumido não serve de novo',
  'desconhecido', (SELECT central.decidir_primeiro_acesso('joao', 'hash-certo', 'rede-1', now() + interval '11 hours', ARRAY[1, 5, 15, 60, 240])->>'situacao'));

SELECT central.trocar_codigo_provisorio(:'pes1', 'hash-certo', now() + interval '7 days');
SELECT pg_temp.confere('B3 · código vencido é recusado',
  'vencido', (SELECT central.decidir_primeiro_acesso('joao', 'hash-certo', 'rede-2', now() + interval '30 days', ARRAY[1, 5, 15, 60, 240])->>'situacao'));

SELECT central.trocar_codigo_provisorio(:'pes3', 'hash-maria-novo', now() + interval '7 days');
SELECT pg_temp.confere('B3 · depois da nova senha provisória o código anterior deixa de valer', 'recusado',
  (SELECT central.decidir_primeiro_acesso('maria', 'hash-maria', 'rede-4', now() + interval '12 hours', ARRAY[1, 5, 15, 60, 240])->>'situacao'));
SELECT pg_temp.confere('B3 · o código novo da nova senha provisória vale', 'ok',
  (SELECT central.decidir_primeiro_acesso('maria', 'hash-maria-novo', 'rede-5', now() + interval '12 hours 10 minutes', ARRAY[1, 5, 15, 60, 240])->>'situacao'));

SELECT pg_temp.confere('D-1039 · o código do dono não vale 25 horas', '23514', pg_temp.tenta(format(
  'INSERT INTO central.codigo_provisorio (usuario_id, codigo_hash, expira_em) VALUES (%L, %L, %L)',
  :'adm', 'hash-dono', now() + interval '25 hours')));
SELECT pg_temp.confere('D-1039 · o código do dono vale 23 horas', 'ok', pg_temp.tenta(format(
  'INSERT INTO central.codigo_provisorio (usuario_id, codigo_hash, expira_em) VALUES (%L, %L, %L)',
  :'adm', 'hash-dono', now() + interval '23 hours')));
SELECT pg_temp.confere('D-1039 · a nova senha provisória do dono também não passa de 24 horas', '23514',
  pg_temp.tenta(format('SELECT central.trocar_codigo_provisorio(%L, %L, %L)', :'adm', 'hash-dono-2', now() + interval '7 days')));
SELECT pg_temp.confere('D-1039 · a troca recusada mantém o código do dono', 'hash-dono',
  (SELECT codigo_hash FROM central.codigo_provisorio WHERE usuario_id = :'adm'));
SELECT pg_temp.confere('D-1039 · o código do vaqueiro não vale oito dias', '23514',
  pg_temp.tenta(format('SELECT central.trocar_codigo_provisorio(%L, %L, %L)', :'pes1', 'hash-joao-8d', now() + interval '8 days')));
SELECT pg_temp.confere('D-1039 · o código do vaqueiro vale seis dias', 'ok',
  pg_temp.tenta(format('SELECT central.trocar_codigo_provisorio(%L, %L, %L)', :'pes1', 'hash-joao-6d', now() + interval '6 days')));

SELECT pg_temp.confere('D-1039 · o primeiro acesso consome o código e registra o aparelho', 'ok',
  pg_temp.tenta(format('SELECT central.registrar_primeiro_acesso(%L, %L, %L)',
    :'pes3', 'aparelho-b3-teste', 'Navegador B3 ' || repeat('x', 500))));
SELECT pg_temp.confere('D-1039 · depois do primeiro acesso o mesmo código é recusado', 'desconhecido',
  (SELECT central.decidir_primeiro_acesso('maria', 'hash-maria-novo', 'rede-6', now() + interval '12 hours 20 minutes', ARRAY[1, 5, 15, 60, 240])->>'situacao'));
SELECT pg_temp.confere('D-1039 · registrar de novo o primeiro acesso falha com no_data_found', 'P0002',
  pg_temp.tenta(format('SELECT central.registrar_primeiro_acesso(%L, %L, %L)', :'pes3', 'outro-aparelho', 'Outro')));

RESET ROLE;

SELECT pg_temp.confere('D-1039 · a auditoria guarda uma linha com usuário, aparelho e agente, sem o resumo do código',
  '1|' || :'pes3' || '|aparelho-b3-teste|Navegador B3 x|300|f|f|app',
  (SELECT format('%s|%s|%s|%s|%s|%s|%s|%s',
    count(*),
    max(autor_id::text),
    max(antes->>'aparelho_id'),
    max(left(antes->>'agente', 14)),
    max(length(antes->>'agente')),
    bool_or(antes ? 'codigo_hash'),
    bool_or(antes::text LIKE '%hash-maria%'),
    max(via))
   FROM central.auditoria
   WHERE tabela = 'codigo_provisorio' AND registro_id = :'pes3' AND operacao = 'delete'
     AND antes->>'evento' = 'primeiro_acesso'));

INSERT INTO auth.sessions (id, user_id) VALUES (:'ses1', :'pes1'), (:'ses2', :'pes1'), (:'ses3', :'pes3');
INSERT INTO auth.refresh_tokens (token, user_id, revoked, session_id) VALUES
  ('b3-renovacao-1', :'pes1', false, :'ses1'),
  ('b3-renovacao-2', :'pes1', false, :'ses2'),
  ('b3-renovacao-3', :'pes3', false, :'ses3');

SET ROLE service_role;
SELECT pg_temp.confere('B3 · o servidor encerra as sessões da pessoa na nova senha provisória', 'ok',
  pg_temp.tenta(format('SELECT central.encerrar_sessoes_do_usuario(%L)', :'pes1')));
RESET ROLE;

SELECT pg_temp.confere('B3 · somem as sessões e os tokens de renovação da pessoa; os da outra pessoa ficam', '0|0|1|1',
  (SELECT format('%s|%s|%s|%s',
    (SELECT count(*) FROM auth.sessions WHERE user_id = :'pes1'),
    (SELECT count(*) FROM auth.refresh_tokens WHERE user_id = :'pes1'),
    (SELECT count(*) FROM auth.sessions WHERE id = :'ses3' AND user_id = :'pes3'),
    (SELECT count(*) FROM auth.refresh_tokens WHERE user_id = :'pes3'))));

SET ROLE authenticated;
SELECT pg_temp.como(:'adm');
SELECT pg_temp.confere('B3 · o cliente não lê o código provisório', '42501',
  pg_temp.tenta('SELECT count(*) FROM central.codigo_provisorio'));
SELECT pg_temp.confere('B3 · o cliente não lê a espera por rede', '42501',
  pg_temp.tenta('SELECT count(*) FROM central.espera_do_primeiro_acesso'));
SELECT pg_temp.confere('B3 · o cliente não cria pessoa sem e-mail', '42501',
  pg_temp.tenta(format('SELECT central.criar_pessoa_sem_email(%L, %L, %L, %L, %L, %L, %L, %L::uuid[], %L, %L)',
    :'pes2', :'faz', :'adm', 'Pessoa 2', 'pessoa2', 'pessoa2@sem-email.central.invalid', 'vaqueiro', '{}', 'h', now() + interval '7 days')));
SELECT pg_temp.confere('D-1039 · o cliente não registra primeiro acesso', '42501',
  pg_temp.tenta(format('SELECT central.registrar_primeiro_acesso(%L, %L, %L)', :'pes1', 'aparelho', 'agente')));
SELECT pg_temp.confere('B3 · o cliente não encerra sessões de ninguém', '42501',
  pg_temp.tenta(format('SELECT central.encerrar_sessoes_do_usuario(%L)', :'pes3')));
RESET ROLE;

SELECT pg_temp.confere('B3 · a tentativa do cliente não encerrou a sessão da outra pessoa', '1',
  (SELECT count(*)::text FROM auth.sessions WHERE id = :'ses3' AND user_id = :'pes3'));

\ir replica_local/fim.sql
