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
SELECT pg_temp.guarda('cv1', criar_convite('foreman', 7));
SELECT pg_temp.guarda('cv2', criar_convite());
SELECT pg_temp.guarda('cv3', criar_convite('cowboy', 1));
SELECT pg_temp.guarda('cv4', criar_convite('supplementer', 3));
SELECT pg_temp.guarda('cv_cargo', criar_convite('superadmin', 7));
SELECT pg_temp.guarda('cv_dias', criar_convite('cowboy', 0));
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
SELECT pg_temp.confere('admin vê os convites da fazenda',         '4', pg_temp.r('cv_admin_ve')->>'n');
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
INSERT INTO auth.users (id, raw_user_meta_data) VALUES
  (:'novo1', jsonb_build_object('full_name', 'Convidado', 'invite_token', pg_temp.r('cv4')->>'token')),
  (:'novo2', jsonb_build_object('full_name', 'Dono', 'farm_name', 'Fazenda Nova')),
  (:'novo3', jsonb_build_object('full_name', 'Avulso'));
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

SELECT pg_temp.confere('policy "System insert notificacoes" removida', '0',
  (SELECT count(*)::text FROM pg_policies WHERE tablename = 'notificacoes' AND policyname = 'System insert notificacoes'));
SELECT pg_temp.confere('policies de profiles restantes',          'Members view same-farm profiles;Users update own profile;Users view own profile',
  (SELECT string_agg(policyname, ';' ORDER BY policyname) FROM pg_policies WHERE tablename = 'profiles'));
SELECT pg_temp.confere('anon não executa as RPCs de equipe',      'false',
  (has_function_privilege('anon', 'public.criar_fazenda(text)', 'EXECUTE')
   OR has_function_privilege('anon', 'public.aceitar_convite(text)', 'EXECUTE')
   OR has_function_privilege('anon', 'public.criar_convite(text,integer)', 'EXECUTE')
   OR has_function_privilege('anon', 'public.atualizar_cargo_membro(uuid,text)', 'EXECUTE')
   OR has_function_privilege('anon', 'public.remover_membro_equipe(uuid)', 'EXECUTE'))::text);

\ir replica_local/fim.sql
