BEGIN;

\set adm    'a9000000-0000-0000-0000-0000000000a1'
\set ger    'a9000000-0000-0000-0000-0000000000a2'
\set vaq    'a9000000-0000-0000-0000-0000000000a3'
\set adm_b  'a9000000-0000-0000-0000-0000000000b1'
\set cons   'a9000000-0000-0000-0000-0000000000c1'
\set gest   'a9000000-0000-0000-0000-0000000000c2'
\set dire   'a9000000-0000-0000-0000-0000000000c3'
\set reg    'a9100000-0000-0000-0000-000000000001'
\set cli_a  'a9200000-0000-0000-0000-0000000000a1'
\set cli_b  'a9200000-0000-0000-0000-0000000000b1'
\set faz_a  'a9300000-0000-0000-0000-0000000000a1'
\set faz_b  'a9300000-0000-0000-0000-0000000000b1'
\set ret_b  'a9400000-0000-0000-0000-0000000000b1'
\set uf_vaq 'a9500000-0000-0000-0000-0000000000a3'
\set acao   'a9600000-0000-0000-0000-000000000001'
\set vis    'a9600000-0000-0000-0000-000000000002'
\set ped    'a9600000-0000-0000-0000-000000000003'
\set ped2   'a9600000-0000-0000-0000-000000000005'
\set ped3   'a9600000-0000-0000-0000-000000000006'
\set con    'a9600000-0000-0000-0000-000000000004'
\set k1     'a9700000-0000-0000-0000-000000000001'
\set k2     'a9700000-0000-0000-0000-000000000002'
\set k3     'a9700000-0000-0000-0000-000000000003'
\set k4     'a9700000-0000-0000-0000-000000000004'
\set k5     'a9700000-0000-0000-0000-000000000005'
\set cons_o 'a9000000-0000-0000-0000-0000000000c4'
\set reg_o  'a9100000-0000-0000-0000-000000000002'
\set com    'a9600000-0000-0000-0000-000000000007'
\set k6     'a9700000-0000-0000-0000-000000000006'
\set k7     'a9700000-0000-0000-0000-000000000007'
\set k8     'a9700000-0000-0000-0000-000000000008'
\set k9     'a9700000-0000-0000-0000-000000000009'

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
CREATE FUNCTION pg_temp.o_que_le() RETURNS text LANGUAGE sql AS $$
  SELECT concat_ws('|',
    (SELECT count(*) FROM central.visita), (SELECT count(*) FROM central.acao_do_plano),
    (SELECT count(*) FROM central.alerta_da_fazenda), (SELECT count(*) FROM central.pedido_de_aprovacao),
    (SELECT count(*) FROM central.contrato), (SELECT count(*) FROM central.contrato_valor))
$$;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'g' || right(u, 4) || '@gestao.teste', now()
FROM unnest(ARRAY[:'adm', :'ger', :'vaq', :'adm_b', :'cons', :'gest', :'dire']) AS u;

INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'adm', 'Dono A', 'fazenda', false), (:'ger', 'Gerente A', 'fazenda', false),
  (:'vaq', 'Vaqueiro A', 'fazenda', false), (:'adm_b', 'Dono B', 'fazenda', false),
  (:'cons', 'Consultor', 'maxima', true), (:'gest', 'Gestor', 'maxima', true), (:'dire', 'Diretoria', 'maxima', true);
INSERT INTO central.regiao (id, nome) VALUES (:'reg', 'Região da gestão');
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli_a', 'Cliente A', '48370521000191', 'juridica'), (:'cli_b', 'Cliente B', '27195834000192', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, uf, fuso, regiao_id) VALUES
  (:'faz_a', :'cli_a', 'Fazenda A', 'MT', 'America/Cuiaba', :'reg'),
  (:'faz_b', :'cli_b', 'Fazenda B', 'MT', 'America/Cuiaba', NULL);
INSERT INTO central.retiro (id, fazenda_id, nome) VALUES (:'ret_b', :'faz_b', 'Retiro de B');
INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil) VALUES
  (gen_random_uuid(), :'adm', :'faz_a', 'admin'), (gen_random_uuid(), :'ger', :'faz_a', 'gerente'),
  (:'uf_vaq', :'vaq', :'faz_a', 'vaqueiro'), (gen_random_uuid(), :'adm_b', :'faz_b', 'admin');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
SELECT gen_random_uuid(), uf.usuario_id, uf.fazenda_id, 'usuario_fazenda', 'usuario_fazenda'
FROM central.usuario_fazenda uf WHERE uf.fazenda_id IN (:'faz_a', :'faz_b');
INSERT INTO central.equipe_maxima (id, usuario_id, papel, regiao_id) VALUES
  (gen_random_uuid(), :'cons', 'consultor', :'reg'), (gen_random_uuid(), :'gest', 'gestor', :'reg'),
  (gen_random_uuid(), :'dire', 'diretoria', NULL);
INSERT INTO central.atribuicao_cliente (id, cliente_id, consultor_id, tipo, inicio) VALUES
  (gen_random_uuid(), :'cli_a', :'cons', 'responsavel', '2026-01-01');

CREATE FUNCTION pg_temp.linha_da_acao(p_versao int, p_situacao text, p_responsavel text, p_fazenda text) RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_object('id', 'a9600000-0000-0000-0000-000000000001', 'fazenda_id', p_fazenda, 'versao', p_versao,
    'titulo', 'Reformar cocho', 'detalhe', '', 'area', 'nutricao', 'prioridade', 'alta', 'origem', 'avulsa',
    'origem_id', NULL, 'prazo', '2026-11-01', 'responsavel_id', p_responsavel, 'situacao', p_situacao, 'motivo', NULL,
    'feita_por', CASE WHEN p_situacao = 'feita' THEN p_responsavel END,
    'feita_em', CASE WHEN p_situacao = 'feita' THEN '2026-12-01T10:00:00Z' END,
    'validada_por', NULL, 'validada_em', NULL, 'criada_por', 'a9000000-0000-0000-0000-0000000000c1')
$$;

SELECT pg_temp.confere('ação com responsável de fora da fazenda é recusada', '23503', pg_temp.tenta(format(
  'SELECT central.guardar_acao_do_plano(%L, %L, 0, %L, %L)', :'k5', :'cons', '{"tipo":"criar"}',
  pg_temp.linha_da_acao(1, 'aberta', :'adm_b', :'faz_a')::text)));
SELECT pg_temp.confere('ação nova é gravada', 'ok', pg_temp.tenta(format(
  'SELECT central.guardar_acao_do_plano(%L, %L, 0, %L, %L)', :'k1', :'cons', '{"tipo":"criar"}',
  pg_temp.linha_da_acao(1, 'aberta', :'vaq', :'faz_a')::text)));
SELECT pg_temp.confere('ENG-090 · repetir a chave não grava de novo', 'ok', pg_temp.tenta(format(
  'SELECT central.guardar_acao_do_plano(%L, %L, 0, %L, %L)', :'k1', :'cons', '{"tipo":"criar"}',
  pg_temp.linha_da_acao(1, 'aberta', :'vaq', :'faz_a')::text)));
SELECT pg_temp.confere('ENG-090 · a chave com outro conteúdo é recusada', '23505', pg_temp.tenta(format(
  'SELECT central.guardar_acao_do_plano(%L, %L, 0, %L, %L)', :'k1', :'cons', '{"tipo":"validar"}',
  pg_temp.linha_da_acao(1, 'aberta', :'vaq', :'faz_a')::text)));
SELECT pg_temp.confere('D-216 · a ação criada deixa auditoria com autor', '1|api',
  (SELECT count(*) || '|' || min(via) FROM central.auditoria WHERE registro_id = :'acao' AND autor_id = :'cons'));

CREATE FUNCTION pg_temp.linha_do_comentario(p_texto text) RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_object('id', 'a9600000-0000-0000-0000-000000000007',
    'acao_id', 'a9600000-0000-0000-0000-000000000001', 'versao', 1, 'texto', p_texto)
$$;
SELECT pg_temp.confere('D-184 · quem não vê a ação não comenta', '23503', pg_temp.tenta(format(
  'SELECT central.guardar_comentario_da_acao(%L, %L, 0, %L, %L)', :'k7', :'adm_b', '{"tipo":"criar"}',
  pg_temp.linha_do_comentario('De fora')::text)));
SELECT pg_temp.confere('D-184 · o consultor comenta a ação', 'ok', pg_temp.tenta(format(
  'SELECT central.guardar_comentario_da_acao(%L, %L, 0, %L, %L)', :'k6', :'cons', '{"tipo":"criar"}',
  pg_temp.linha_do_comentario('Combinado com o capataz.')::text)));
SELECT pg_temp.confere('D-184 · o comentário grava autor e hora', 'a9000000-0000-0000-0000-0000000000c1|true',
  (SELECT autor_id || '|' || (criado_em IS NOT NULL)::text FROM central.acao_comentario WHERE id = :'com'));
SELECT pg_temp.confere('D-184 · comentário não se edita', '23514', pg_temp.tenta(format(
  'SELECT central.guardar_comentario_da_acao(%L, %L, 1, %L, %L)', :'k7', :'cons', '{"tipo":"criar"}',
  pg_temp.linha_do_comentario('Outro')::text)));
SELECT pg_temp.confere('D-184 · comentário em branco é recusado', '23514', pg_temp.tenta(format(
  'SELECT central.guardar_comentario_da_acao(%L, %L, 0, %L, %L)', :'k7', :'cons', '{"tipo":"criar"}',
  jsonb_build_object('id', gen_random_uuid(), 'acao_id', :'acao', 'versao', 1, 'texto', '   ')::text)));

SELECT pg_temp.confere('versão velha é recusada', '40001', pg_temp.tenta(format(
  'SELECT central.guardar_acao_do_plano(%L, %L, 7, %L, %L)', :'k2', :'vaq', '{"tipo":"marcar_feita"}',
  pg_temp.linha_da_acao(8, 'feita', :'vaq', :'faz_a')::text)));
SELECT pg_temp.confere('marcar feita grava com a versão certa', 'ok', pg_temp.tenta(format(
  'SELECT central.guardar_acao_do_plano(%L, %L, 1, %L, %L)', :'k2', :'vaq', '{"tipo":"marcar_feita"}',
  pg_temp.linha_da_acao(2, 'feita', :'vaq', :'faz_a')::text)));

INSERT INTO central.alerta_da_fazenda (id, fazenda_id, versao, tipo, gravidade, titulo, detalhe, aberto_em, situacao)
VALUES (gen_random_uuid(), :'faz_a', 1, 'acao_vencida', 'atencao', 'Ação vencida', 'Alerta da gestão', now(), 'aberto');

SELECT central.guardar_visita(gen_random_uuid(), :'cons', 0, '{}', jsonb_build_object('id', :'vis', 'fazenda_id', :'faz_a',
  'versao', 1, 'consultor_id', :'cons', 'dia', '2026-12-04', 'hora', '07:30', 'objetivo', 'Mensal', 'situacao', 'agendada',
  'roteiro', '[]'::jsonb, 'relatorio', ''));
SELECT central.guardar_pedido_de_aprovacao(gen_random_uuid(), :'ger', 0, '{}', jsonb_build_object('id', :'ped',
  'fazenda_id', :'faz_a', 'versao', 1, 'tipo', 'abate', 'titulo', '40 bois', 'detalhe', '', 'solicitante_id', :'ger',
  'solicitado_em', '2026-12-02T10:00:00Z', 'situacao', 'pendente'));
SELECT pg_temp.confere('D-055 · o banco também recusa quem decide o próprio pedido', '23514', pg_temp.tenta(format(
  'UPDATE central.pedido_de_aprovacao SET situacao = %L, decidido_por = %L, decidido_em = now() WHERE id = %L',
  'aprovado', :'ger', :'ped')));

CREATE FUNCTION pg_temp.linha_do_contrato(p_id text, p_versao int, p_fazenda text, p_valor numeric) RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_object('id', p_id, 'cliente_id', 'a9200000-0000-0000-0000-0000000000a1', 'versao', p_versao,
    'inicio', '2026-01-15', 'fim', '2027-01-15', 'renovacao', 'manual', 'situacao', 'vigente', 'mensalidade', p_valor,
    'fazendas', jsonb_build_array(jsonb_build_object('fazendaId', p_fazenda, 'frequencia', 'mensal')))
$$;
SELECT pg_temp.confere('contrato com fazenda de outro cliente é recusado', '23503', pg_temp.tenta(format(
  'SELECT central.guardar_contrato(%L, %L, 0, %L, %L)', gen_random_uuid(), :'gest', '{}',
  pg_temp.linha_do_contrato(:'con', 1, :'faz_b', 9800)::text)));
SELECT pg_temp.confere('contrato novo é gravado pela diretoria, com a mensalidade (D-1038)', 'ok', pg_temp.tenta(format(
  'SELECT central.guardar_contrato(%L, %L, 0, %L, %L)', :'k3', :'dire', '{}',
  pg_temp.linha_do_contrato(:'con', 1, :'faz_a', 9800)::text)));
SELECT pg_temp.confere('D-622 · segundo contrato vigente do mesmo cliente é recusado', '23505', pg_temp.tenta(format(
  'SELECT central.guardar_contrato(%L, %L, 0, %L, %L)', gen_random_uuid(), :'gest', '{}',
  pg_temp.linha_do_contrato(gen_random_uuid()::text, 1, :'faz_a', NULL)::text)));
SELECT pg_temp.confere('mudar o contrato guarda o valor novo e mantém o velho', 'ok', pg_temp.tenta(format(
  'SELECT central.guardar_contrato(%L, %L, 1, %L, %L)', :'k4', :'dire', '{}',
  pg_temp.linha_do_contrato(:'con', 2, :'faz_a', 10500)::text)));
SELECT pg_temp.confere('D-625 · o valor nunca entra na auditoria, que todo consultor lê', '0',
  (SELECT count(*)::text FROM central.auditoria WHERE coalesce(depois, antes) ? 'mensalidade'));

SELECT pg_temp.confere('D-053 · retiro de outra fazenda é recusado na equipe', '23503', pg_temp.tenta(format(
  'SELECT central.guardar_usuario_fazenda(gen_random_uuid(), %L, 1, %L, %L)', :'adm', '{}',
  jsonb_build_object('id', :'uf_vaq', 'fazenda_id', :'faz_a', 'usuario_id', :'vaq', 'versao', 2, 'perfil', 'capataz',
    'retiros', jsonb_build_array(:'ret_b'), 'excecoes', '[]'::jsonb, 'ativo', true)::text)));

SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'cons');
SELECT pg_temp.confere('D-625 · consultor lê tudo da carteira menos o valor', '1|1|1|1|1|0', pg_temp.o_que_le());
SELECT pg_temp.confere('D-184 · consultor lê o comentário da ação', '1', (SELECT count(*)::text FROM central.acao_comentario));
SELECT pg_temp.como(:'cons', 'aal1');
SELECT pg_temp.confere('D-740 · consultor sem segundo fator não lê nada', '0|0|0|0|0|0', pg_temp.o_que_le());
SELECT pg_temp.confere('D-740 · nem o comentário da ação', '0', (SELECT count(*)::text FROM central.acao_comentario));
SELECT pg_temp.confere('D-740 · nem os nomes da equipe da fazenda', '0', (SELECT count(*)::text FROM central.pessoas_da_fazenda(:'faz_a')));
SELECT pg_temp.como(:'gest');
SELECT pg_temp.confere('D-1038 · gestor da região lê o contrato, mas nenhuma mensalidade', '1|1|1|1|1|0', pg_temp.o_que_le());
SELECT pg_temp.como(:'dire');
SELECT pg_temp.confere('D-625 · diretoria lê o contrato com o valor', '1|1|1|1|1|2', pg_temp.o_que_le());
SELECT pg_temp.como(:'adm');
SELECT pg_temp.confere('dono lê ações e pedidos, sem agenda, alerta nem contrato', '0|1|0|1|0|0', pg_temp.o_que_le());
SELECT pg_temp.confere('dono vê os nomes da equipe e do consultor', '4', (SELECT count(*)::text FROM central.pessoas_da_fazenda(:'faz_a')));
SELECT pg_temp.como(:'vaq');
SELECT pg_temp.confere('vaqueiro lê ações e não lê pedido dos outros', '0|1|0|0|0|0', pg_temp.o_que_le());
SELECT pg_temp.confere('D-184 · o responsável lê o comentário da sua ação', '1', (SELECT count(*)::text FROM central.acao_comentario));
SELECT pg_temp.como(:'adm_b');
SELECT pg_temp.confere('D-066 · dono de outra fazenda não lê nada', '0|0|0|0|0|0', pg_temp.o_que_le());
SELECT pg_temp.confere('D-184 · nem o comentário da ação', '0', (SELECT count(*)::text FROM central.acao_comentario));
SELECT pg_temp.confere('D-066 · nem os nomes', '0', (SELECT count(*)::text FROM central.pessoas_da_fazenda(:'faz_a')));
SELECT pg_temp.confere('D-825 · ninguém escreve direto na tabela', '42501', pg_temp.tenta('UPDATE central.acao_do_plano SET titulo = ''x'''));
SELECT pg_temp.confere('D-825 · nem chama a função de gravar', '42501', pg_temp.tenta(format(
  'SELECT central.guardar_visita(gen_random_uuid(), %L, 0, %L, %L)', :'adm_b', '{}', '{}')));
RESET ROLE;

SELECT central.guardar_usuario_fazenda(gen_random_uuid(), :'adm', 1, '{}',
  jsonb_build_object('id', :'uf_vaq', 'fazenda_id', :'faz_a', 'usuario_id', :'vaq', 'versao', 2, 'perfil', 'vaqueiro',
    'retiros', '[]'::jsonb, 'excecoes', '[]'::jsonb, 'ativo', false));
SELECT pg_temp.confere('D-053 · desativar a pessoa tira o vínculo na mesma hora', '0',
  (SELECT count(*)::text FROM central.vinculo_fazenda WHERE usuario_id = :'vaq'));
SELECT central.guardar_usuario_fazenda(gen_random_uuid(), :'adm', 2, '{}',
  jsonb_build_object('id', :'uf_vaq', 'fazenda_id', :'faz_a', 'usuario_id', :'vaq', 'versao', 3, 'perfil', 'vaqueiro',
    'retiros', '[]'::jsonb, 'excecoes', '[]'::jsonb, 'ativo', true));
SELECT pg_temp.confere('D-053 · reativar devolve o vínculo', '1',
  (SELECT count(*)::text FROM central.vinculo_fazenda WHERE usuario_id = :'vaq'));

SELECT central.guardar_usuario_fazenda(gen_random_uuid(), :'adm', 3, '{}',
  jsonb_build_object('id', :'uf_vaq', 'fazenda_id', :'faz_a', 'usuario_id', :'vaq', 'versao', 4, 'perfil', 'vaqueiro',
    'retiros', '[]'::jsonb,
    'excecoes', jsonb_build_array(jsonb_build_object('permissao', 'lancar_cocho', 'estado', 'desliga')),
    'ativo', true));
SELECT pg_temp.confere('D-716 · D-216 · a mudança de exceção fica guardada e entra na auditoria com antes, depois, autor e via api',
  'desliga|[]|1',
  (SELECT excecoes -> 0 ->> 'estado' FROM central.usuario_fazenda WHERE id = :'uf_vaq')
  || '|' || (SELECT (antes -> 'excecoes')::text FROM central.auditoria
    WHERE tabela = 'usuario_fazenda' AND registro_id = :'uf_vaq' AND operacao = 'update'
      AND depois -> 'excecoes' -> 0 ->> 'estado' = 'desliga' LIMIT 1)
  || '|' || (SELECT count(*) FROM central.auditoria
    WHERE tabela = 'usuario_fazenda' AND registro_id = :'uf_vaq' AND operacao = 'update'
      AND autor_id = :'adm' AND via = 'api' AND antes -> 'excecoes' = '[]'::jsonb
      AND depois -> 'excecoes' -> 0 ->> 'permissao' = 'lancar_cocho')::text);

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (:'cons_o', 'gc4@gestao.teste', now());
INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES (:'cons_o', 'Consultor de outra região', 'maxima', true);
INSERT INTO central.regiao (id, nome) VALUES (:'reg_o', 'Outra região');
INSERT INTO central.equipe_maxima (id, usuario_id, papel, regiao_id) VALUES (gen_random_uuid(), :'cons_o', 'consultor', :'reg_o');
SELECT pg_temp.confere('D-184 · consultor de outra região não comenta a ação', '23503', pg_temp.tenta(format(
  'SELECT central.guardar_comentario_da_acao(%L, %L, 0, %L, %L)', :'k8', :'cons_o', '{"tipo":"criar"}',
  jsonb_build_object('id', gen_random_uuid(), 'acao_id', :'acao', 'versao', 1, 'texto', 'De outra região')::text)));
SELECT pg_temp.confere('D-184 · o responsável com vínculo ativo comenta a ação', 'ok', pg_temp.tenta(format(
  'SELECT central.guardar_comentario_da_acao(%L, %L, 0, %L, %L)', :'k9', :'vaq', '{"tipo":"criar"}',
  jsonb_build_object('id', 'a9600000-0000-0000-0000-000000000008', 'acao_id', :'acao', 'versao', 1, 'texto', 'Feito')::text)));
SELECT pg_temp.confere('ENG-090 · reenvio do comentário com a mesma chave devolve sucesso', 'ok', pg_temp.tenta(format(
  'SELECT central.guardar_comentario_da_acao(%L, %L, 1, %L, %L)', :'k6', :'cons', '{"tipo":"criar"}',
  pg_temp.linha_do_comentario('Combinado com o capataz.')::text)));
CREATE FUNCTION pg_temp.equipe_que_le() RETURNS text LANGUAGE sql AS $$
  WITH do_teste(id) AS (VALUES ('a9000000-0000-0000-0000-0000000000c1'::uuid), ('a9000000-0000-0000-0000-0000000000c2'),
    ('a9000000-0000-0000-0000-0000000000c3'), ('a9000000-0000-0000-0000-0000000000c4'))
  SELECT concat_ws('|', (SELECT count(*) FROM central.equipe_maxima WHERE usuario_id IN (SELECT id FROM do_teste)),
    (SELECT count(*) FROM central.usuario WHERE id IN (SELECT id FROM do_teste)))
$$;
SET ROLE authenticated;
SELECT pg_temp.como(:'gest');
SELECT pg_temp.confere('D-050 · gestor lê a equipe e os nomes da própria região, não os de outra', '2|2', pg_temp.equipe_que_le());
SELECT pg_temp.como(:'dire');
SELECT pg_temp.confere('D-050 · diretoria lê a equipe de todas as regiões', '4|4', pg_temp.equipe_que_le());
SELECT pg_temp.como(:'cons');
SELECT pg_temp.confere('D-050 · consultor só lê a si mesmo', '1|1', pg_temp.equipe_que_le());
SELECT pg_temp.como(:'gest', 'aal1');
SELECT pg_temp.confere('D-740 · sem segundo fator o gestor não lê nomes da equipe', '0', split_part(pg_temp.equipe_que_le(), '|', 2));
SELECT pg_temp.confere('D-740 · sem segundo fator o gestor só lê a própria linha da equipe', '1', split_part(pg_temp.equipe_que_le(), '|', 1));
RESET ROLE;

SELECT central.guardar_pedido_de_aprovacao(gen_random_uuid(), :'vaq', 0, '{}',
  jsonb_build_object('id', :'ped2', 'fazenda_id', :'faz_a', 'versao', 1, 'tipo', 'abate', 'titulo', '10 novilhas',
    'detalhe', '', 'solicitante_id', :'vaq', 'solicitado_em', now(), 'situacao', 'pendente', 'motivo', NULL,
    'decidido_por', NULL, 'decidido_em', NULL));
SELECT central.guardar_pedido_de_aprovacao(gen_random_uuid(), :'adm', 0, '{}',
  jsonb_build_object('id', :'ped3', 'fazenda_id', :'faz_a', 'versao', 1, 'tipo', 'transferencia',
    'titulo', 'Transferência de 10 cabeças', 'detalhe', '', 'solicitante_id', :'adm', 'solicitado_em', now(),
    'situacao', 'pendente', 'motivo', NULL, 'decidido_por', NULL, 'decidido_em', NULL));
SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'ger');
SELECT pg_temp.confere('D-716 · gerente sem exceção lê a transferência de outro solicitante', '1',
  (SELECT count(*)::text FROM central.pedido_de_aprovacao WHERE id = :'ped3'));
SELECT pg_temp.confere('D-716 · gerente sem exceção lê o abate de outro solicitante', '1',
  (SELECT count(*)::text FROM central.pedido_de_aprovacao WHERE id = :'ped2'));
SELECT pg_temp.como(:'vaq');
SELECT pg_temp.confere('D-716 · vaqueiro sem exceção não lê a fila de outro solicitante', '0',
  (SELECT count(*)::text FROM central.pedido_de_aprovacao WHERE id = :'ped'));
SELECT pg_temp.confere('D-716 · vaqueiro sem exceção não lê a transferência', '0',
  (SELECT count(*)::text FROM central.pedido_de_aprovacao WHERE id = :'ped3'));
RESET ROLE;

UPDATE central.usuario_fazenda SET excecoes = '[{"permissao":"aprovar","estado":"desliga"}]'
  WHERE usuario_id = :'ger' AND fazenda_id = :'faz_a';
UPDATE central.usuario_fazenda SET excecoes = '[{"permissao":"aprovar","estado":"liga"}]'
  WHERE usuario_id = :'vaq' AND fazenda_id = :'faz_a';

SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'ger');
SELECT pg_temp.confere('D-716 · gerente com aprovar desligada não lê a fila de aprovação', '0',
  (SELECT count(*)::text FROM central.pedido_de_aprovacao WHERE id = :'ped2'));
SELECT pg_temp.confere('D-716 · gerente com aprovar desligada não lê a transferência', '0',
  (SELECT count(*)::text FROM central.pedido_de_aprovacao WHERE id = :'ped3'));
SELECT pg_temp.como(:'vaq');
SELECT pg_temp.confere('D-716 · vaqueiro com aprovar ligada passa a ler a fila de outro solicitante', '1',
  (SELECT count(*)::text FROM central.pedido_de_aprovacao WHERE id = :'ped'));
SELECT pg_temp.confere('D-716 · vaqueiro com aprovar ligada passa a ler a transferência', '1',
  (SELECT count(*)::text FROM central.pedido_de_aprovacao WHERE id = :'ped3'));
RESET ROLE;

\ir replica_local/fim.sql
