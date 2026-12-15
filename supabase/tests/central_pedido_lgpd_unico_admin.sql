BEGIN;

\set dire  'e1100000-0000-0000-0000-0000000000d1'
\set cons  'e1100000-0000-0000-0000-0000000000c1'
\set unico 'e1100000-0000-0000-0000-0000000000a1'
\set adm_a 'e1100000-0000-0000-0000-0000000000a2'
\set adm_b 'e1100000-0000-0000-0000-0000000000a3'
\set vaq   'e1100000-0000-0000-0000-0000000000a4'
\set exadm 'e1100000-0000-0000-0000-0000000000a5'
\set vaq3  'e1100000-0000-0000-0000-0000000000a6'
\set dire2 'e1100000-0000-0000-0000-0000000000d2'
\set reg   'e1110000-0000-0000-0000-000000000001'
\set cli   'e1120000-0000-0000-0000-000000000001'
\set faz1  'e1130000-0000-0000-0000-000000000001'
\set faz2  'e1130000-0000-0000-0000-000000000002'
\set faz3  'e1130000-0000-0000-0000-000000000003'
\set p1    'e1140000-0000-0000-0000-000000000001'
\set p2    'e1140000-0000-0000-0000-000000000002'
\set p3    'e1140000-0000-0000-0000-000000000003'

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
CREATE FUNCTION pg_temp.chave_de_servico() RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
$$;
CREATE FUNCTION pg_temp.quem(p_pedido text, p_atendente text, p_nivel text) RETURNS text LANGUAGE sql AS $$
  SELECT coalesce(central.atendente_do_pedido_lgpd(p_pedido::uuid, p_atendente::uuid, p_nivel), 'nulo')
$$;
CREATE FUNCTION pg_temp.etapa(p_funcao text, p_pedido text, p_atendente text, p_nivel text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.tenta(format('SELECT central.%s(%L, %L, %L)', p_funcao, p_pedido, p_atendente, p_nivel))
$$;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'e11' || right(u, 2) || '@unico-admin.teste', now()
FROM unnest(ARRAY[:'dire', :'dire2', :'cons', :'unico', :'adm_a', :'adm_b', :'vaq', :'exadm', :'vaq3']) AS u;
INSERT INTO central.usuario (id, nome, email, tipo, dois_fatores_obrigatorio, ativo) VALUES
  (:'dire', 'Diretoria E16', 'e11d1@unico-admin.teste', 'maxima', true, true),
  (:'dire2', 'Diretoria afastada', 'e11d2@unico-admin.teste', 'maxima', true, true),
  (:'cons', 'Consultora E16', 'e11c1@unico-admin.teste', 'maxima', true, true),
  (:'unico', 'Dona Sozinha', 'e11a1@unico-admin.teste', 'fazenda', false, true),
  (:'adm_a', 'Admin Titular', 'e11a2@unico-admin.teste', 'fazenda', false, true),
  (:'adm_b', 'Dono Parceiro', 'e11a3@unico-admin.teste', 'fazenda', false, true),
  (:'vaq', 'Vaqueiro Vizinho', 'e11a4@unico-admin.teste', 'fazenda', false, true),
  (:'exadm', 'Ex-admin desativado', 'e11a5@unico-admin.teste', 'fazenda', false, false),
  (:'vaq3', 'Vaqueiro sem patrão', 'e11a6@unico-admin.teste', 'fazenda', false, true);
INSERT INTO central.regiao (id, nome) VALUES (:'reg', 'Região E16');
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES (:'cli', 'Cliente E16', '61850293000107', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, uf, fuso, regiao_id) VALUES
  (:'faz1', :'cli', 'Fazenda Sozinha', 'MT', 'America/Cuiaba', :'reg'),
  (:'faz2', :'cli', 'Fazenda Dupla', 'MT', 'America/Cuiaba', :'reg'),
  (:'faz3', :'cli', 'Fazenda Sem Admin', 'MT', 'America/Cuiaba', :'reg');
INSERT INTO central.equipe_maxima (id, usuario_id, papel, regiao_id, ativo) VALUES
  (gen_random_uuid(), :'dire', 'diretoria', NULL, true), (gen_random_uuid(), :'dire2', 'diretoria', NULL, false),
  (gen_random_uuid(), :'cons', 'consultor', :'reg', true);
INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil, retiros) VALUES
  (gen_random_uuid(), :'unico', :'faz1', 'admin', '{}'),
  (gen_random_uuid(), :'exadm', :'faz1', 'admin', '{}'),
  (gen_random_uuid(), :'vaq', :'faz1', 'vaqueiro', '{}'),
  (gen_random_uuid(), :'adm_a', :'faz2', 'admin', '{}'),
  (gen_random_uuid(), :'vaq3', :'faz3', 'vaqueiro', '{}'),
  (gen_random_uuid(), :'unico', :'faz3', 'vaqueiro', '{}');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
SELECT gen_random_uuid(), uf.usuario_id, uf.fazenda_id, 'usuario_fazenda', 'usuario_fazenda'
FROM central.usuario_fazenda uf WHERE uf.fazenda_id IN (:'faz1', :'faz2', :'faz3');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem) VALUES
  (gen_random_uuid(), :'adm_b', :'faz2', 'dono_cliente', 'cliente_socio'),
  (gen_random_uuid(), :'cons', :'faz1', 'consultor_responsavel', 'atribuicao_cliente'),
  (gen_random_uuid(), :'cons', :'faz2', 'consultor_responsavel', 'atribuicao_cliente'),
  (gen_random_uuid(), :'cons', :'faz3', 'consultor_responsavel', 'atribuicao_cliente');

INSERT INTO central.pedido_lgpd (id, fazenda_id, titular_id, pedido_por_id, tipo, pedido_em)
  VALUES (:'p1', :'faz1', :'unico', :'unico', 'exclusao', '2026-12-01T12:00:00Z'),
         (:'p2', :'faz2', :'adm_a', :'adm_a', 'exclusao', '2026-12-01T12:00:00Z'),
         (:'p3', :'faz3', :'vaq3', :'vaq3', 'exclusao', '2026-12-01T12:00:00Z');

SELECT pg_temp.confere('E16.1.1 · o consultor responsável é avisado do pedido do único admin', '1|warning|Pedido LGPD do único admin: Fazenda Sozinha',
  (SELECT count(*)::text FROM central.aviso_do_usuario WHERE usuario_id = :'cons' AND origem = 'pedido_lgpd_do_unico_admin' AND origem_id = :'p1')
  || '|' || (SELECT gravidade || '|' || titulo FROM central.aviso_do_usuario
    WHERE usuario_id = :'cons' AND origem_id = :'p1' AND origem = 'pedido_lgpd_do_unico_admin'));
SELECT pg_temp.confere('E16.1.1 · a diretoria ativa, que atende, também é avisada; a inativa e o titular não', '1|0|0',
  (SELECT count(*)::text FROM central.aviso_do_usuario WHERE usuario_id = :'dire' AND origem = 'pedido_lgpd_do_unico_admin' AND origem_id = :'p1')
  || '|' || (SELECT count(*)::text FROM central.aviso_do_usuario WHERE usuario_id = :'dire2' AND origem = 'pedido_lgpd_do_unico_admin')
  || '|' || (SELECT count(*)::text FROM central.aviso_do_usuario WHERE usuario_id = :'unico' AND origem = 'pedido_lgpd_do_unico_admin'));
SELECT pg_temp.confere('E16.1.1 · o aviso não leva o nome do titular e traz o prazo no dia da fazenda', 'false|true',
  (SELECT (titulo || texto LIKE '%Dona Sozinha%')::text || '|' || (texto LIKE '%16/12/2026%')::text
   FROM central.aviso_do_usuario WHERE usuario_id = :'cons' AND origem_id = :'p1' AND origem = 'pedido_lgpd_do_unico_admin'));
SELECT pg_temp.confere('E16.1.1 · sem aviso quando há outro admin (dono) ou quando o titular não é admin', '0|0',
  (SELECT count(*)::text FROM central.aviso_do_usuario WHERE origem = 'pedido_lgpd_do_unico_admin' AND origem_id = :'p2')
  || '|' || (SELECT count(*)::text FROM central.aviso_do_usuario WHERE origem = 'pedido_lgpd_do_unico_admin' AND origem_id = :'p3'));
SELECT pg_temp.confere('E16.1.1 · o tipo novo é aceito nas preferências de canal', 'true',
  central.canais_de_aviso_validos('{"pedido_lgpd_do_unico_admin": ["central", "email"]}'::jsonb)::text);

SET LOCAL ROLE service_role;
SELECT pg_temp.chave_de_servico();

SELECT pg_temp.confere('E16.1.1 · D-740 · pela chave de serviço, a diretoria sem aal2 é recusada (falha fechada)',
  'segundo_fator_pendente|segundo_fator_pendente|LG004|LG004',
  pg_temp.quem(:'p1', :'dire', 'aal1') || '|' || pg_temp.quem(:'p1', :'dire', NULL)
  || '|' || pg_temp.etapa('anonimizar_titular_na_sessao', :'p1', :'dire', 'aal1')
  || '|' || pg_temp.tenta(format('SELECT central.anonimizar_titular(%L, %L)', :'p1', :'dire')));
SELECT pg_temp.confere('E16.1.1 · a recusa por segundo fator não toca no titular', 'Dona Sozinha|true|aberto',
  (SELECT nome || '|' || ativo::text FROM central.usuario WHERE id = :'unico')
  || '|' || (SELECT situacao FROM central.pedido_lgpd WHERE id = :'p1'));
SELECT pg_temp.confere('E16.1.1 · com outro admin ativo (dono), a diretoria é recusada e o dono atende', 'nulo|LG002|admin_da_fazenda',
  pg_temp.quem(:'p2', :'dire', 'aal2')
  || '|' || pg_temp.etapa('anonimizar_titular_na_sessao', :'p2', :'dire', 'aal2')
  || '|' || pg_temp.quem(:'p2', :'adm_b', 'aal1'));
SELECT pg_temp.confere('E16.1.1 · a diretoria não atende quem não é admin, nem em fazenda sem admin', 'nulo|LG002',
  pg_temp.quem(:'p3', :'dire', 'aal2') || '|' || pg_temp.etapa('anonimizar_titular_na_sessao', :'p3', :'dire', 'aal2'));
SELECT pg_temp.confere('E16.1.1 · diretoria inativa, consultor e vaqueiro não atendem o único admin', 'nulo|nulo|nulo|LG002',
  pg_temp.quem(:'p1', :'dire2', 'aal2') || '|' || pg_temp.quem(:'p1', :'cons', 'aal2')
  || '|' || pg_temp.quem(:'p1', :'vaq', 'aal1')
  || '|' || pg_temp.etapa('anonimizar_titular_na_sessao', :'p1', :'cons', 'aal2'));

SELECT pg_temp.confere('E16.1.1 · o admin desativado não conta: a diretoria com aal2 atende o único admin', 'diretoria|ok|ok',
  pg_temp.quem(:'p1', :'dire', 'aal2')
  || '|' || pg_temp.etapa('anonimizar_titular_na_sessao', :'p1', :'dire', 'aal2')
  || '|' || pg_temp.etapa('concluir_pedido_lgpd_na_sessao', :'p1', :'dire', 'aal2'));
SELECT pg_temp.confere('E16.1.1 · repetir as duas etapas pela diretoria não muda nada nem audita de novo', 'ok|ok|0',
  pg_temp.etapa('anonimizar_titular_na_sessao', :'p1', :'dire', 'aal2')
  || '|' || pg_temp.etapa('concluir_pedido_lgpd_na_sessao', :'p1', :'dire', 'aal2')
  || '|' || (SELECT count(*)::text FROM central.auditoria
    WHERE tabela = 'usuario' AND registro_id = :'unico' AND operacao = 'update'));

RESET ROLE;

SELECT pg_temp.confere('E16.1.1 · D-1044 · o acesso à fazenda do pedido fechou e o cadastro segue, pois o titular é vaqueiro na Fazenda Sem Admin', 'Dona Sozinha|true|e11a1@unico-admin.teste|false|0',
  (SELECT nome || '|' || ativo::text || '|' || coalesce(email, 'nulo') FROM central.usuario WHERE id = :'unico')
  || '|' || (SELECT ativo::text FROM central.usuario_fazenda WHERE usuario_id = :'unico' AND fazenda_id = :'faz1')
  || '|' || (SELECT count(*)::text FROM central.vinculo_fazenda WHERE usuario_id = :'unico' AND fazenda_id = :'faz1'));
SELECT pg_temp.confere('E16.1.1 · a exclusão não mexe nas linhas de outra fazenda, nem nos vínculos da equipe Máxima', 'true|1|2|4',
  (SELECT ativo::text FROM central.usuario_fazenda WHERE usuario_id = :'unico' AND fazenda_id = :'faz3')
  || '|' || (SELECT count(*)::text FROM central.vinculo_fazenda WHERE usuario_id = :'unico' AND fazenda_id = :'faz3')
  || '|' || (SELECT count(*)::text FROM central.usuario_fazenda WHERE fazenda_id = :'faz3' AND ativo)
  || '|' || (SELECT count(*)::text FROM central.vinculo_fazenda WHERE fazenda_id = :'faz2'));
SELECT pg_temp.confere('E16.1.1 · a exclusão não toca em outra pessoa', 'Admin Titular|Dono Parceiro|Vaqueiro Vizinho|Consultora E16|true|aberto',
  (SELECT string_agg(nome, '|' ORDER BY id) FROM central.usuario WHERE id IN (:'adm_a', :'adm_b', :'vaq'))
  || '|' || (SELECT nome FROM central.usuario WHERE id = :'cons')
  || '|' || (SELECT ativo::text FROM central.usuario_fazenda WHERE usuario_id = :'vaq')
  || '|' || (SELECT situacao FROM central.pedido_lgpd WHERE id = :'p2'));
SELECT pg_temp.confere('E16.1.1 · o pedido fica atendido pela diretoria, com o resumo que diz o papel', 'atendido|true|true',
  (SELECT situacao || '|' || (atendido_por_id = :'dire')::text || '|' || (resumo LIKE '%diretoria da Máxima%')::text
   FROM central.pedido_lgpd WHERE id = :'p1'));
SELECT pg_temp.confere('E16.1.1 · ENG-180 · a auditoria registra a diretoria como quem atendeu', '1|diretoria',
  (SELECT count(*)::text FROM central.auditoria
   WHERE tabela = 'pedido_lgpd' AND registro_id = :'p1' AND operacao = 'update'
     AND autor_id = :'dire' AND depois ->> 'situacao' = 'atendido')
  || '|' || (SELECT e.papel FROM central.auditoria a JOIN central.equipe_maxima e ON e.usuario_id = a.autor_id
    WHERE a.tabela = 'pedido_lgpd' AND a.registro_id = :'p1' AND a.depois ->> 'situacao' = 'atendido' LIMIT 1));
SELECT pg_temp.confere('E16.1.1 · D-1044 · com vínculo ativo em outra fazenda, o cadastro do usuário não é alterado', '0',
  (SELECT count(*)::text FROM central.auditoria
   WHERE tabela = 'usuario' AND registro_id = :'unico' AND operacao = 'update' AND autor_id = :'dire'));

INSERT INTO auth.users (id, email, email_confirmed_at)
  VALUES ('e1100000-0000-0000-0000-0000000000a7', 'e11a7@unico-admin.teste', now());
INSERT INTO central.usuario (id, nome, email, tipo, dois_fatores_obrigatorio, ativo)
  VALUES ('e1100000-0000-0000-0000-0000000000a7', 'Dono Só Daqui', 'e11a7@unico-admin.teste', 'fazenda', false, true);
INSERT INTO central.fazenda (id, cliente_id, nome, uf, fuso, regiao_id)
  VALUES ('e1130000-0000-0000-0000-000000000004', :'cli', 'Fazenda Única', 'MT', 'America/Cuiaba', :'reg');
INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil, retiros)
  VALUES (gen_random_uuid(), 'e1100000-0000-0000-0000-0000000000a7', 'e1130000-0000-0000-0000-000000000004', 'admin', '{}');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
  VALUES (gen_random_uuid(), 'e1100000-0000-0000-0000-0000000000a7', 'e1130000-0000-0000-0000-000000000004', 'usuario_fazenda', 'usuario_fazenda')
  ON CONFLICT ON CONSTRAINT vinculo_fazenda_usuario_id_fazenda_id_papel_vinculo_uq DO NOTHING;
INSERT INTO central.pedido_lgpd (id, fazenda_id, titular_id, pedido_por_id, tipo, pedido_em)
  VALUES ('e1140000-0000-0000-0000-000000000004', 'e1130000-0000-0000-0000-000000000004',
    'e1100000-0000-0000-0000-0000000000a7', 'e1100000-0000-0000-0000-0000000000a7', 'exclusao', '2026-12-01T12:00:00Z');

SET LOCAL ROLE service_role;
SELECT pg_temp.chave_de_servico();
SELECT pg_temp.confere('E16.1.1 · sem outro vínculo, a diretoria com aal2 atende e repete sem efeito', 'diretoria|ok|ok|ok|ok',
  pg_temp.quem('e1140000-0000-0000-0000-000000000004', :'dire', 'aal2')
  || '|' || pg_temp.etapa('anonimizar_titular_na_sessao', 'e1140000-0000-0000-0000-000000000004', :'dire', 'aal2')
  || '|' || pg_temp.etapa('concluir_pedido_lgpd_na_sessao', 'e1140000-0000-0000-0000-000000000004', :'dire', 'aal2')
  || '|' || pg_temp.etapa('anonimizar_titular_na_sessao', 'e1140000-0000-0000-0000-000000000004', :'dire', 'aal2')
  || '|' || pg_temp.etapa('concluir_pedido_lgpd_na_sessao', 'e1140000-0000-0000-0000-000000000004', :'dire', 'aal2'));
RESET ROLE;

SELECT pg_temp.confere('E16.1.1 · sem outro vínculo, o único admin é anonimizado como antes', 'Pessoa anonimizada|false|nulo|true|true',
  (SELECT nome || '|' || ativo::text || '|' || coalesce(email, 'nulo') FROM central.usuario WHERE id = 'e1100000-0000-0000-0000-0000000000a7')
  || '|' || (SELECT cadastro_anonimizado::text || '|' || (resumo LIKE '%diretoria da Máxima%')::text
    FROM central.pedido_lgpd WHERE id = 'e1140000-0000-0000-0000-000000000004'));
SELECT pg_temp.confere('E16.1.1 · ENG-180 · a anonimização do usuário fica auditada uma vez, com a diretoria como autor', '1',
  (SELECT count(*)::text FROM central.auditoria
   WHERE tabela = 'usuario' AND registro_id = 'e1100000-0000-0000-0000-0000000000a7' AND operacao = 'update' AND autor_id = :'dire'));

\ir replica_local/fim.sql
