-- Teste de banco: perfis, convites, fazendas e equipe (0035). Réplica local, ROLLBACK no fim.

BEGIN;
\ir replica_local/fixtures.sql

\set novo1 'dddddddd-0000-0000-0000-000000000001'
\set novo2 'dddddddd-0000-0000-0000-000000000002'
\set novo3 'dddddddd-0000-0000-0000-000000000003'

-- ═══ profiles: o cliente não muda papel nem fazenda ══════════════════════════
SELECT pg_temp.como(:'c1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('vaqueiro não vira admin de outra fazenda', '42501',
  pg_temp.tenta(format('UPDATE profiles SET role = %L, farm_id = %L WHERE id = %L', 'admin', :'farm_b', :'c1')));
SELECT pg_temp.confere('vaqueiro não muda o próprio cargo',       '42501',
  pg_temp.tenta(format('UPDATE profiles SET role = %L WHERE id = %L', 'admin', :'c1')));
SELECT pg_temp.confere('vaqueiro não troca de fazenda',           '42501',
  pg_temp.tenta(format('UPDATE profiles SET farm_id = %L WHERE id = %L', :'farm_b', :'c1')));
SELECT pg_temp.confere('vaqueiro muda o próprio nome e tema',     'ok',
  pg_temp.tenta(format('UPDATE profiles SET full_name = %L, theme_preference = %L WHERE id = %L', 'Vaqueiro Novo', 'dark', :'c1')));
SELECT pg_temp.confere('cliente não insere perfil',               '42501',
  pg_temp.tenta(format('INSERT INTO profiles (id, role) VALUES (%L, %L)', :'n1', 'admin')));
RESET ROLE;
SELECT pg_temp.confere('nome mudou; cargo e fazenda não',         'Vaqueiro Novo|dark|cowboy|' || :'farm_a',
  (SELECT full_name || '|' || theme_preference || '|' || role || '|' || farm_id FROM profiles WHERE id = :'c1'));

SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('admin não muda cargo por UPDATE direto',  '42501',
  pg_temp.tenta(format('UPDATE profiles SET role = %L WHERE id = %L', 'admin', :'c1')));
SELECT set_config('t.renomeia_outro', pg_temp.tenta(format('UPDATE profiles SET full_name = %L WHERE id = %L', 'Hackeado', :'c1')), true);
RESET ROLE;
SELECT pg_temp.confere('admin não renomeia outro membro (sem policy)', 'Vaqueiro Novo', (SELECT full_name FROM profiles WHERE id = :'c1'));

-- ═══ Convites ════════════════════════════════════════════════════════════════
SELECT pg_temp.como(:'c1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('cv_vaqueiro', criar_convite('cowboy', 7));
SELECT pg_temp.guarda('cv_vaqueiro_ve', jsonb_build_object('n', (SELECT count(*) FROM convites)));
RESET ROLE;

SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('cv1', criar_convite('foreman', 7, ' N1@Teste '));
SELECT pg_temp.guarda('cv2', criar_convite());
SELECT pg_temp.guarda('cv3', criar_convite('cowboy', 1));
SELECT pg_temp.guarda('cv4', criar_convite('supplementer', 3));
SELECT pg_temp.guarda('cv_cargo', criar_convite('superadmin', 7));
SELECT pg_temp.guarda('cv_dias', criar_convite('cowboy', 0));
-- #21: e-mail obrigatório para chefia, admin só 1 dia, e-mail válido
SELECT pg_temp.guarda('cv_foreman_sem_email', criar_convite('foreman', 7));
SELECT pg_temp.guarda('cv_admin_sem_email', criar_convite('admin', 1));
SELECT pg_temp.guarda('cv_controller_sem_email', criar_convite('controller', 7));
SELECT pg_temp.guarda('cv_admin_30d', criar_convite('admin', 30, 'novo.admin@teste'));
SELECT pg_temp.guarda('cv_email_ruim', criar_convite('cowboy', 7, 'isso-nao-e-email'));
SELECT pg_temp.guarda('cv_admin_ok', criar_convite('admin', 1, 'Gerente@Teste'));
SELECT pg_temp.guarda('cv_vinculado', criar_convite('cowboy', 7, 'peao@teste'));
SELECT pg_temp.guarda('cv_chamada_antiga', criar_convite(p_role => 'supplementer', p_validade_dias => 2));
SELECT pg_temp.guarda('cv_admin_ve', jsonb_build_object('n', (SELECT count(*) FROM convites)));
SELECT pg_temp.guarda('cv_revoga', revogar_convite((SELECT id FROM convites WHERE token = pg_temp.r('cv2')->>'token')));
SELECT pg_temp.confere('admin não troca token/cargo do convite',  '42501',
  pg_temp.tenta(format('UPDATE convites SET role = %L WHERE token = %L', 'admin', pg_temp.r('cv3')->>'token')));
RESET ROLE;

SELECT pg_temp.como(:'b1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('cv_b_ve', jsonb_build_object('n', (SELECT count(*) FROM convites)));
SELECT pg_temp.guarda('cv_b_revoga', revogar_convite((SELECT id FROM convites WHERE token = pg_temp.r('cv3')->>'token')));
RESET ROLE;
-- revogar_convite de outra fazenda: o b1 não enxerga o id; passamos o id lido como postgres
SELECT set_config('t.cv3_id', (SELECT id::text FROM convites WHERE token = pg_temp.r('cv3')->>'token'), true);
SELECT pg_temp.como(:'b1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('cv_b_revoga', revogar_convite(current_setting('t.cv3_id')::uuid));
RESET ROLE;

-- convite vencido
UPDATE convites SET expira_em = now() - interval '1 minute' WHERE token = pg_temp.r('cv3')->>'token';

SELECT pg_temp.como(:'n1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('ac_ok', aceitar_convite(pg_temp.r('cv1')->>'token'));
RESET ROLE;
SELECT pg_temp.como(:'n2');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('ac_usado', aceitar_convite(pg_temp.r('cv1')->>'token'));
SELECT pg_temp.guarda('ac_revogado', aceitar_convite(pg_temp.r('cv2')->>'token'));
SELECT pg_temp.guarda('ac_vencido', aceitar_convite(pg_temp.r('cv3')->>'token'));
SELECT pg_temp.guarda('ac_inexistente', aceitar_convite('nao-existe'));
RESET ROLE;
SELECT pg_temp.como(:'c1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('ac_ja_tem', aceitar_convite(pg_temp.r('cv4')->>'token'));
RESET ROLE;

SELECT pg_temp.confere('vaqueiro não cria convite',               'PERMISSAO_NEGADA', pg_temp.r('cv_vaqueiro')->>'code');
SELECT pg_temp.confere('vaqueiro não vê convites',                '0', pg_temp.r('cv_vaqueiro_ve')->>'n');
SELECT pg_temp.confere('admin cria convite (token de 64 hex)',    'CONVITE_CRIADO|true',
  (pg_temp.r('cv1')->>'code') || '|' || ((pg_temp.r('cv1')->>'token') ~ '^[0-9a-f]{64}$')::text);
SELECT pg_temp.confere('convite padrão: cowboy, 7 dias',          'cowboy|7',
  (SELECT role || '|' || round(extract(epoch FROM expira_em - created_at) / 86400)::text FROM convites WHERE token = pg_temp.r('cv2')->>'token'));
SELECT pg_temp.confere('cargo inválido no convite',               'DADOS_INVALIDOS', pg_temp.r('cv_cargo')->>'code');
SELECT pg_temp.confere('validade inválida',                       'DADOS_INVALIDOS', pg_temp.r('cv_dias')->>'code');
SELECT pg_temp.confere('admin vê os convites da fazenda',         '7', pg_temp.r('cv_admin_ve')->>'n');
SELECT pg_temp.confere('admin de outra fazenda não vê',           '0', pg_temp.r('cv_b_ve')->>'n');
SELECT pg_temp.confere('admin de outra fazenda não revoga',       'NAO_ENCONTRADO|false',
  (pg_temp.r('cv_b_revoga')->>'code') || '|' || (SELECT (revogado_em IS NOT NULL)::text FROM convites WHERE id = current_setting('t.cv3_id')::uuid));
SELECT pg_temp.confere('admin revoga',                            'CONVITE_REVOGADO', pg_temp.r('cv_revoga')->>'code');
SELECT pg_temp.confere('aceitar convite válido',                  'CONVITE_ACEITO|foreman|' || :'farm_a',
  (pg_temp.r('ac_ok')->>'code') || '|' || (SELECT role || '|' || farm_id FROM profiles WHERE id = :'n1'));
SELECT pg_temp.confere('convite marcado como usado',              :'n1', (SELECT usado_por::text FROM convites WHERE token = pg_temp.r('cv1')->>'token'));
SELECT pg_temp.confere('convite já usado',                        'CONVITE_INVALIDO', pg_temp.r('ac_usado')->>'code');
SELECT pg_temp.confere('convite revogado',                        'CONVITE_INVALIDO', pg_temp.r('ac_revogado')->>'code');
SELECT pg_temp.confere('convite vencido',                         'CONVITE_INVALIDO', pg_temp.r('ac_vencido')->>'code');
SELECT pg_temp.confere('token inexistente',                       'CONVITE_INVALIDO', pg_temp.r('ac_inexistente')->>'code');
SELECT pg_temp.confere('quem já tem fazenda não aceita',          'JA_TEM_FAZENDA', pg_temp.r('ac_ja_tem')->>'code');
SELECT pg_temp.confere('n2 continua sem fazenda',                 'cowboy|null', (SELECT role || '|' || coalesce(farm_id::text, 'null') FROM profiles WHERE id = :'n2'));

-- ═══ handle_new_user ═════════════════════════════════════════════════════════
INSERT INTO auth.users (id, email, email_confirmed_at, raw_user_meta_data) VALUES
  (:'novo1', 'convidado@teste', now(), jsonb_build_object('full_name', 'Convidado', 'invite_token', pg_temp.r('cv4')->>'token')),
  (:'novo2', 'dono@teste', now(), jsonb_build_object('full_name', 'Dono', 'farm_name', 'Fazenda Nova')),
  (:'novo3', 'avulso@teste', now(), jsonb_build_object('full_name', 'Avulso'));
SELECT pg_temp.confere('cadastro com convite entra na fazenda',   'Convidado|supplementer|' || :'farm_a' || '|' || :'novo1',
  (SELECT full_name || '|' || role || '|' || farm_id FROM profiles WHERE id = :'novo1') || '|'
  || (SELECT usado_por::text FROM convites WHERE token = pg_temp.r('cv4')->>'token'));
SELECT pg_temp.confere('cadastro com farm_name cria fazenda (admin)', 'Dono|admin|Fazenda Nova|true',
  (SELECT p.full_name || '|' || p.role || '|' || f.name || '|' || (f.owner_id = p.id)::text FROM profiles p JOIN farms f ON f.id = p.farm_id WHERE p.id = :'novo2'));
SELECT pg_temp.confere('cadastro sem nada: cowboy sem fazenda',   'Avulso|cowboy|null',
  (SELECT full_name || '|' || role || '|' || coalesce(farm_id::text, 'null') FROM profiles WHERE id = :'novo3'));

-- ═══ criar_fazenda ═══════════════════════════════════════════════════════════
-- n2 tinha um vínculo velho de capataz (de uma fazenda antiga)
INSERT INTO retiro_capatazes (profile_id, retiro_id) VALUES (:'n2', :'rb');
SELECT pg_temp.como(:'n2');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('cf_vazio', criar_fazenda('   '));
SELECT pg_temp.guarda('cf_ok', criar_fazenda('Fazenda do N2'));
SELECT pg_temp.guarda('cf_de_novo', criar_fazenda('Outra'));
RESET ROLE;
SELECT pg_temp.confere('criar fazenda sem nome',                  'DADOS_INVALIDOS', pg_temp.r('cf_vazio')->>'code');
SELECT pg_temp.confere('criar fazenda: vira admin dela',          'FAZENDA_CRIADA|admin|true|0',
  (pg_temp.r('cf_ok')->>'code') || '|' || (SELECT role || '|' || (farm_id::text = pg_temp.r('cf_ok')->>'farm_id')::text FROM profiles WHERE id = :'n2')
  || '|' || (SELECT count(*)::text FROM retiro_capatazes WHERE profile_id = :'n2'));
SELECT pg_temp.confere('criar fazenda de novo',                   'JA_TEM_FAZENDA', pg_temp.r('cf_de_novo')->>'code');

-- ═══ atualizar_cargo_membro / remover_membro_equipe ══════════════════════════
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('cg_invalido', atualizar_cargo_membro(:'c1', 'superadmin')::jsonb);
SELECT pg_temp.guarda('cg_ok', atualizar_cargo_membro(:'c1', 'supplementer')::jsonb);
SELECT pg_temp.guarda('cg_outra_fazenda', atualizar_cargo_membro(:'b1', 'cowboy')::jsonb);
SELECT pg_temp.guarda('cg_ultimo_admin', atualizar_cargo_membro(:'a1', 'cowboy')::jsonb);
SELECT pg_temp.guarda('rm_f2', remover_membro_equipe(:'f2')::jsonb);
SELECT pg_temp.guarda('rm_eu', remover_membro_equipe(:'a1')::jsonb);
RESET ROLE;
SELECT pg_temp.como(:'f1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('cg_capataz', atualizar_cargo_membro(:'c1', 'admin')::jsonb);
RESET ROLE;
SELECT pg_temp.confere('cargo inválido é recusado',               'false|DADOS_INVALIDOS|supplementer',
  (pg_temp.r('cg_invalido')->>'success') || '|' || (pg_temp.r('cg_invalido')->>'code') || '|' || (SELECT role FROM profiles WHERE id = :'c1'));
SELECT pg_temp.confere('cargo válido é aplicado',                 'true', pg_temp.r('cg_ok')->>'success');
SELECT pg_temp.confere('cargo de membro de outra fazenda',        'false', pg_temp.r('cg_outra_fazenda')->>'success');
SELECT pg_temp.confere('último admin não se rebaixa',             'false|admin', (pg_temp.r('cg_ultimo_admin')->>'success') || '|' || (SELECT role FROM profiles WHERE id = :'a1'));
SELECT pg_temp.confere('capataz não muda cargo',                  'PERMISSAO_NEGADA', pg_temp.r('cg_capataz')->>'code');
SELECT pg_temp.confere('remover membro limpa retiro_capatazes',   'true|null|0',
  (pg_temp.r('rm_f2')->>'success') || '|' || coalesce((SELECT farm_id::text FROM profiles WHERE id = :'f2'), 'null') || '|'
  || (SELECT count(*)::text FROM retiro_capatazes WHERE profile_id = :'f2'));
SELECT pg_temp.confere('admin não se remove',                     'false', pg_temp.r('rm_eu')->>'success');

-- ═══ retiro_capatazes e notificações ═════════════════════════════════════════
SELECT pg_temp.como(:'b1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('admin de outra fazenda não vincula capataz em retiro alheio', '42501',
  pg_temp.tenta(format('INSERT INTO retiro_capatazes (profile_id, retiro_id) VALUES (%L, %L)', :'b1', :'r1')));
SELECT pg_temp.confere('admin de outra fazenda não apaga vínculo alheio', '0',
  (SELECT count(*)::text FROM (SELECT 1 FROM retiro_capatazes WHERE retiro_id = :'r1') x));
DELETE FROM retiro_capatazes WHERE retiro_id = :'r1';
RESET ROLE;
SELECT pg_temp.confere('... e o vínculo do f1 continua',          '1', (SELECT count(*)::text FROM retiro_capatazes WHERE profile_id = :'f1'));

SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('admin não vincula perfil de outra fazenda', '42501',
  pg_temp.tenta(format('INSERT INTO retiro_capatazes (profile_id, retiro_id) VALUES (%L, %L)', :'b1', :'r2')));
SELECT pg_temp.confere('admin vincula membro da fazenda',         'ok',
  pg_temp.tenta(format('INSERT INTO retiro_capatazes (profile_id, retiro_id) VALUES (%L, %L)', :'n1', :'r2')));
RESET ROLE;

-- Mudar o cargo para algo que não é capataz apaga os vínculos com retiros
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('cg_f1_foreman', atualizar_cargo_membro(:'f1', 'foreman')::jsonb);
RESET ROLE;
SELECT set_config('t.vinc_f1_foreman', (SELECT count(*)::text FROM retiro_capatazes WHERE profile_id = :'f1'), true);
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('cg_n1_controller', atualizar_cargo_membro(:'n1', 'controller')::jsonb);
RESET ROLE;
SELECT pg_temp.confere('cargo continua foreman: vínculo mantido', 'true|1', (pg_temp.r('cg_f1_foreman')->>'success') || '|' || current_setting('t.vinc_f1_foreman'));
SELECT pg_temp.confere('cargo deixa de ser foreman: vínculos apagados', 'true|controller|0',
  (pg_temp.r('cg_n1_controller')->>'success') || '|' || (SELECT role FROM profiles WHERE id = :'n1') || '|'
  || (SELECT count(*)::text FROM retiro_capatazes WHERE profile_id = :'n1'));


-- ═══ #21: convite vinculado ao e-mail ════════════════════════════════════════
\set u_peao   'dddddddd-0000-0000-0000-0000000000a1'
\set u_atac   'dddddddd-0000-0000-0000-0000000000a2'
\set u_dest   'dddddddd-0000-0000-0000-0000000000a3'
\set u_ger    'dddddddd-0000-0000-0000-0000000000a4'
\set u_legado 'dddddddd-0000-0000-0000-0000000000a5'

SELECT pg_temp.confere('criar_convite: foreman sem e-mail é recusado',    'DADOS_INVALIDOS|0',
  (pg_temp.r('cv_foreman_sem_email')->>'code') || '|' || (SELECT count(*)::text FROM convites WHERE role = 'foreman' AND email IS NULL));
SELECT pg_temp.confere('criar_convite: admin sem e-mail é recusado',      'DADOS_INVALIDOS', pg_temp.r('cv_admin_sem_email')->>'code');
SELECT pg_temp.confere('criar_convite: controller sem e-mail é recusado', 'DADOS_INVALIDOS', pg_temp.r('cv_controller_sem_email')->>'code');
SELECT pg_temp.confere('criar_convite: admin por 30 dias é recusado',     'DADOS_INVALIDOS', pg_temp.r('cv_admin_30d')->>'code');
SELECT pg_temp.confere('criar_convite: e-mail inválido é recusado',       'DADOS_INVALIDOS', pg_temp.r('cv_email_ruim')->>'code');
SELECT pg_temp.confere('criar_convite: admin com e-mail por 1 dia (e-mail normalizado)', 'CONVITE_CRIADO|gerente@teste|1',
  (pg_temp.r('cv_admin_ok')->>'code') || '|' || (pg_temp.r('cv_admin_ok')->>'email') || '|'
  || (SELECT round(extract(epoch FROM expira_em - created_at) / 86400)::text FROM convites WHERE token = pg_temp.r('cv_admin_ok')->>'token'));
SELECT pg_temp.confere('criar_convite: e-mail do foreman normalizado',    'n1@teste',
  (SELECT email FROM convites WHERE token = pg_temp.r('cv1')->>'token'));
SELECT pg_temp.confere('app antigo (sem e-mail) ainda cria convite de cowboy/supplementer', 'CONVITE_CRIADO|true',
  (pg_temp.r('cv_chamada_antiga')->>'code') || '|' || ((SELECT email FROM convites WHERE token = pg_temp.r('cv_chamada_antiga')->>'token') IS NULL)::text);
SELECT pg_temp.confere('aceitar_convite do foreman com e-mail certo (case-insensitive) funcionou', 'n1@teste',
  (SELECT aceito_email FROM convites WHERE token = pg_temp.r('cv1')->>'token'));

SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('cv_dest', criar_convite('cowboy', 7, 'dest@teste'));
RESET ROLE;

-- cadastro com o MESMO e-mail do convite (maiúsculas ignoradas): entra
INSERT INTO auth.users (id, email, email_confirmed_at, raw_user_meta_data) VALUES
  (:'u_peao', 'Peao@Teste', now(), jsonb_build_object('full_name', 'Peão', 'invite_token', pg_temp.r('cv_vinculado')->>'token'));
SELECT pg_temp.confere('cadastro com o e-mail do convite entra na fazenda', 'cowboy|' || :'farm_a' || '|peao@teste|' || :'u_peao',
  (SELECT role || '|' || farm_id FROM profiles WHERE id = :'u_peao') || '|'
  || (SELECT aceito_email || '|' || usado_por FROM convites WHERE token = pg_temp.r('cv_vinculado')->>'token'));
SELECT pg_temp.confere('aceite gera notificação para o admin',            '1|convite_aceito',
  (SELECT count(*)::text || '|' || min(tipo) FROM notificacoes WHERE usuario_id = :'a1' AND tipo = 'convite_aceito' AND metadados->>'email' = 'peao@teste'));
SELECT pg_temp.confere('notificação não vai para quem não é admin da fazenda', '0',
  (SELECT count(*)::text FROM notificacoes WHERE tipo = 'convite_aceito' AND usuario_id IN (:'c1', :'b1')));

-- cadastro com e-mail DIFERENTE: nasce sem fazenda e o convite segue válido
INSERT INTO auth.users (id, email, email_confirmed_at, raw_user_meta_data) VALUES
  (:'u_atac', 'atacante@teste', now(), jsonb_build_object('full_name', 'Atacante', 'invite_token', pg_temp.r('cv_dest')->>'token'));
SELECT pg_temp.confere('cadastro com e-mail diferente NÃO entra na fazenda', 'cowboy|null|null',
  (SELECT role || '|' || coalesce(farm_id::text, 'null') FROM profiles WHERE id = :'u_atac') || '|'
  || coalesce((SELECT usado_por::text FROM convites WHERE token = pg_temp.r('cv_dest')->>'token'), 'null'));
SELECT pg_temp.confere('... e o convite continua válido',                 'true',
  (SELECT (usado_em IS NULL AND revogado_em IS NULL AND expira_em > now())::text FROM convites WHERE token = pg_temp.r('cv_dest')->>'token'));

-- aceitar_convite com e-mail errado: CONVITE_EMAIL_DIVERGENTE e nada muda
SELECT pg_temp.como(:'u_atac');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('ac_atac', aceitar_convite(pg_temp.r('cv_dest')->>'token'));
SELECT pg_temp.guarda('ac_atac_admin', aceitar_convite(pg_temp.r('cv_admin_ok')->>'token'));
RESET ROLE;
SELECT pg_temp.confere('aceitar_convite com e-mail errado',               'CONVITE_EMAIL_DIVERGENTE|cowboy|null|null',
  (pg_temp.r('ac_atac')->>'code') || '|' || (SELECT role || '|' || coalesce(farm_id::text, 'null') FROM profiles WHERE id = :'u_atac') || '|'
  || coalesce((SELECT usado_por::text FROM convites WHERE token = pg_temp.r('cv_dest')->>'token'), 'null'));
SELECT pg_temp.confere('convite de admin com e-mail errado',              'CONVITE_EMAIL_DIVERGENTE|null',
  (pg_temp.r('ac_atac_admin')->>'code') || '|' || (SELECT coalesce(farm_id::text, 'null') FROM profiles WHERE id = :'u_atac'));
SELECT pg_temp.confere('a mensagem de divergência não revela o e-mail do convite', 'false',
  (pg_temp.r('ac_atac')->>'message' LIKE '%dest@teste%')::text);

-- o dono do e-mail aceita depois: funciona (convite não foi gasto pelo atacante)
INSERT INTO auth.users (id, email, email_confirmed_at, raw_user_meta_data) VALUES
  (:'u_dest', 'DEST@teste', now(), jsonb_build_object('full_name', 'Destinatário'));
SELECT pg_temp.como(:'u_dest');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('ac_dest', aceitar_convite(pg_temp.r('cv_dest')->>'token'));
RESET ROLE;
SELECT pg_temp.confere('o e-mail certo aceita: perfil, usado_por e e-mail gravados', 'CONVITE_ACEITO|cowboy|dest@teste|' || :'u_dest',
  (pg_temp.r('ac_dest')->>'code') || '|' || (SELECT role FROM profiles WHERE id = :'u_dest') || '|'
  || (SELECT aceito_email || '|' || usado_por FROM convites WHERE token = pg_temp.r('cv_dest')->>'token'));
SELECT pg_temp.confere('... e o admin foi notificado',                    '1',
  (SELECT count(*)::text FROM notificacoes WHERE usuario_id = :'a1' AND tipo = 'convite_aceito' AND metadados->>'email' = 'dest@teste'));

-- e-mail ainda NÃO confirmado: o cadastro não vincula, nem o aceite
INSERT INTO auth.users (id, email, email_confirmed_at, raw_user_meta_data) VALUES
  (:'u_ger', 'gerente@teste', NULL, jsonb_build_object('full_name', 'Gerente', 'invite_token', pg_temp.r('cv_admin_ok')->>'token'));
SELECT pg_temp.confere('e-mail não confirmado: cadastro não vira admin',  'cowboy|null',
  (SELECT role || '|' || coalesce(farm_id::text, 'null') FROM profiles WHERE id = :'u_ger'));
SELECT pg_temp.como(:'u_ger');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('ac_ger_nao_conf', aceitar_convite(pg_temp.r('cv_admin_ok')->>'token'));
RESET ROLE;
SELECT pg_temp.confere('e-mail não confirmado: aceitar_convite recusa',   'CONVITE_EMAIL_DIVERGENTE', pg_temp.r('ac_ger_nao_conf')->>'code');
UPDATE auth.users SET email_confirmed_at = now() WHERE id = :'u_ger';
SELECT pg_temp.como(:'u_ger');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('ac_ger', aceitar_convite(pg_temp.r('cv_admin_ok')->>'token'));
RESET ROLE;
SELECT pg_temp.confere('e-mail confirmado e igual: vira admin',           'CONVITE_ACEITO|admin|' || :'farm_a',
  (pg_temp.r('ac_ger')->>'code') || '|' || (SELECT role || '|' || farm_id FROM profiles WHERE id = :'u_ger'));

-- convite de chefia no formato antigo (sem e-mail) não vale mais, em nenhum caminho
INSERT INTO convites (farm_id, role, created_by, token, expira_em) VALUES
  (:'farm_a', 'admin', :'a1', 'legado-admin-sem-email', now() + interval '30 days');
INSERT INTO auth.users (id, email, email_confirmed_at, raw_user_meta_data) VALUES
  (:'u_legado', 'legado@teste', now(), jsonb_build_object('invite_token', 'legado-admin-sem-email'));
SELECT pg_temp.confere('convite antigo de admin sem e-mail: cadastro não entra', 'null',
  (SELECT coalesce(farm_id::text, 'null') FROM profiles WHERE id = :'u_legado'));
SELECT pg_temp.como(:'u_legado');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('ac_legado', aceitar_convite('legado-admin-sem-email'));
RESET ROLE;
SELECT pg_temp.confere('convite antigo de admin sem e-mail: aceitar recusa', 'CONVITE_INVALIDO', pg_temp.r('ac_legado')->>'code');
UPDATE convites SET revogado_em = now() WHERE token = 'legado-admin-sem-email';

-- limite de convites ativos por fazenda
INSERT INTO convites (farm_id, role, created_by, expira_em)
SELECT :'farm_a', 'cowboy', :'a1', now() + interval '1 day'
FROM generate_series(1, 20 - (SELECT count(*)::int FROM convites WHERE farm_id = :'farm_a' AND usado_em IS NULL AND revogado_em IS NULL AND expira_em > now()));
SELECT pg_temp.como(:'a1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('cv_limite', criar_convite('cowboy', 7));
RESET ROLE;
SELECT pg_temp.confere('limite de 20 convites ativos por fazenda',        'LIMITE_CONVITES', pg_temp.r('cv_limite')->>'code');
SELECT pg_temp.como(:'b1');
SET LOCAL ROLE authenticated;
SELECT pg_temp.guarda('cv_limite_b', criar_convite('cowboy', 7));
RESET ROLE;
SELECT pg_temp.confere('o limite é por fazenda: outra fazenda ainda cria', 'CONVITE_CRIADO', pg_temp.r('cv_limite_b')->>'code');

SELECT pg_temp.confere('policy "System insert notificacoes" removida', '0',
  (SELECT count(*)::text FROM pg_policies WHERE tablename = 'notificacoes' AND policyname = 'System insert notificacoes'));
SELECT pg_temp.confere('policies de profiles restantes',          'Members view same-farm profiles;Users update own profile;Users view own profile',
  (SELECT string_agg(policyname, ';' ORDER BY policyname) FROM pg_policies WHERE tablename = 'profiles'));
SELECT pg_temp.confere('anon não executa as RPCs de equipe',      'false',
  (has_function_privilege('anon', 'public.criar_fazenda(text)', 'EXECUTE')
   OR has_function_privilege('anon', 'public.aceitar_convite(text)', 'EXECUTE')
   OR has_function_privilege('anon', 'public.criar_convite(text,integer,text)', 'EXECUTE')
   OR has_function_privilege('anon', 'public.atualizar_cargo_membro(uuid,text)', 'EXECUTE')
   OR has_function_privilege('anon', 'public.remover_membro_equipe(uuid)', 'EXECUTE'))::text);

\ir replica_local/fim.sql
