BEGIN;

\set dt      'c0000000-0000-0000-0000-0000000000d1'
\set gest    'c0000000-0000-0000-0000-0000000000b1'
\set gest_b  'c0000000-0000-0000-0000-0000000000b2'
\set cons    'c0000000-0000-0000-0000-0000000000c1'
\set cons_b  'c0000000-0000-0000-0000-0000000000c2'
\set dono    'c0000000-0000-0000-0000-0000000000a1'
\set adm     'c0000000-0000-0000-0000-0000000000a2'
\set ger     'c0000000-0000-0000-0000-0000000000a3'
\set cap     'c0000000-0000-0000-0000-0000000000a4'
\set lei     'c0000000-0000-0000-0000-0000000000a5'
\set reg     'c1000000-0000-0000-0000-0000000000a1'
\set reg_b   'c1000000-0000-0000-0000-0000000000a2'
\set cli     'c2000000-0000-0000-0000-0000000000a1'
\set cli_b   'c2000000-0000-0000-0000-0000000000b1'
\set faz     'c3000000-0000-0000-0000-0000000000a1'
\set km_1    'c4000000-0000-0000-0000-000000000001'
\set km_2    'c4000000-0000-0000-0000-000000000002'
\set km_3    'c4000000-0000-0000-0000-000000000003'
\set p_1     'c5000000-0000-0000-0000-000000000001'
\set p_2     'c5000000-0000-0000-0000-000000000002'
\set p_3     'c5000000-0000-0000-0000-000000000003'
\set s_1     'c6000000-0000-0000-0000-000000000001'
\set s_2     'c6000000-0000-0000-0000-000000000002'
\set s_3     'c6000000-0000-0000-0000-000000000003'
\set s_4     'c6000000-0000-0000-0000-000000000004'
\set x_1     'c7000000-0000-0000-0000-000000000001'
\set x_2     'c7000000-0000-0000-0000-000000000002'
\set x_3     'c7000000-0000-0000-0000-000000000003'
\set anx_1   'c8000000-0000-0000-0000-000000000001'
\set anx_2   'c8000000-0000-0000-0000-000000000002'
\set chamado 'c8000000-0000-0000-0000-0000000000ff'
\set doc     'c9000000-0000-0000-0000-000000000001'
\set ch_km1  'e0000000-0000-0000-0000-000000000001'
\set ch_km2  'e0000000-0000-0000-0000-000000000002'
\set ch_km3  'e0000000-0000-0000-0000-000000000003'
\set ch_km4  'e0000000-0000-0000-0000-000000000004'
\set ch_km5  'e0000000-0000-0000-0000-000000000005'
\set ch_p1   'e0000000-0000-0000-0000-000000000011'
\set ch_p2   'e0000000-0000-0000-0000-000000000012'
\set ch_p3   'e0000000-0000-0000-0000-000000000013'
\set ch_s1   'e0000000-0000-0000-0000-000000000021'
\set ch_s2   'e0000000-0000-0000-0000-000000000022'
\set ch_s3   'e0000000-0000-0000-0000-000000000023'
\set ch_s4   'e0000000-0000-0000-0000-000000000024'
\set ch_x1   'e0000000-0000-0000-0000-000000000031'
\set ch_x2   'e0000000-0000-0000-0000-000000000032'
\set ch_x3   'e0000000-0000-0000-0000-000000000033'
\set ch_env1 'e0000000-0000-0000-0000-000000000041'
\set ch_env2 'e0000000-0000-0000-0000-000000000042'
\set ch_dec1 'e0000000-0000-0000-0000-000000000043'
\set ch_dec2 'e0000000-0000-0000-0000-000000000044'
\set ch_dec3 'e0000000-0000-0000-0000-000000000045'
\set ch_dec4 'e0000000-0000-0000-0000-000000000046'
\set ch_dec5 'e0000000-0000-0000-0000-000000000047'
\set ch_dec7 'e0000000-0000-0000-0000-000000000049'
\set ch_dec8 'e0000000-0000-0000-0000-00000000004a'
\set ch_dec9 'e0000000-0000-0000-0000-00000000004b'
\set ch_env3 'e0000000-0000-0000-0000-00000000004c'
\set ch_rel1 'e0000000-0000-0000-0000-000000000051'
\set ch_rel2 'e0000000-0000-0000-0000-000000000052'
\set ch_rel3 'e0000000-0000-0000-0000-000000000053'
\set ch_dec10 'e0000000-0000-0000-0000-000000000054'
\set ch_vis  'e0000000-0000-0000-0000-000000000055'
\set vis     'ca000000-0000-0000-0000-000000000001'
\set v_1     'cb000000-0000-0000-0000-000000000001'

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
CREATE FUNCTION pg_temp.despesa(
  p_id text, p_consultor text, p_versao int, p_dia text, p_categoria text,
  p_valor numeric, p_km numeric, p_foto text, p_situacao text, p_extras jsonb DEFAULT '{}'::jsonb
) RETURNS jsonb
LANGUAGE sql AS $$
  SELECT jsonb_build_object(
    'id', p_id, 'consultor_id', p_consultor, 'versao', p_versao, 'dia', p_dia,
    'categoria', p_categoria, 'km', p_km, 'valor', p_valor, 'detalhe', 'Teste do E3',
    'foto_ref', p_foto, 'visita_id', NULL, 'situacao', p_situacao) || p_extras
$$;
CREATE FUNCTION pg_temp.gravar(p_chave text, p_autor text, p_versao int, p_linha jsonb, p_partes jsonb DEFAULT NULL)
RETURNS text
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM central.gravar_despesa_com_partes(p_chave::uuid, p_autor::uuid, p_versao,
    jsonb_build_object('chave', p_chave), p_linha, p_partes);
  RETURN 'ok';
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;
CREATE FUNCTION pg_temp.enviar(p_chave text, p_autor text, p_mes date) RETURNS text
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM central.enviar_despesas_do_mes(p_chave::uuid, p_autor::uuid, p_mes);
  RETURN 'ok';
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;
CREATE FUNCTION pg_temp.decidir(p_chave text, p_decisor text, p_despesa text, p_decisao text, p_motivo text)
RETURNS text
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM central.decidir_despesa(p_chave::uuid, p_decisor::uuid, p_despesa::uuid, p_decisao, p_motivo);
  RETURN 'ok';
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'e3' || right(u, 4) || '@despesa.teste', now()
FROM unnest(ARRAY[:'dt', :'gest', :'gest_b', :'cons', :'cons_b', :'dono', :'adm', :'ger', :'cap', :'lei']) AS u;

INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'dt', 'Diretoria técnica', 'maxima', true),
  (:'gest', 'Gestor da região', 'maxima', true),
  (:'gest_b', 'Gestor de outra região', 'maxima', true),
  (:'cons', 'Consultor', 'maxima', true),
  (:'cons_b', 'Consultor de outra região', 'maxima', true),
  (:'dono', 'Dono do cliente', 'fazenda', false),
  (:'adm', 'Admin da fazenda', 'fazenda', false),
  (:'ger', 'Gerente da fazenda', 'fazenda', false),
  (:'cap', 'Capataz da fazenda', 'fazenda', false),
  (:'lei', 'Leitura da fazenda', 'fazenda', false);

INSERT INTO central.regiao (id, nome) VALUES (:'reg', 'Região do consultor'), (:'reg_b', 'Região vizinha');

INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli', 'Agropecuária do Extrato Ltda', '17324907000194', 'juridica'),
  (:'cli_b', 'Pecuária do Rateio Ltda', '27195834000100', 'juridica');

INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso, regiao_id) VALUES
  (:'faz', :'cli', 'Fazenda do Extrato', 'Nova Xavantina', 'MT', 'America/Cuiaba', :'reg');

INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil) VALUES
  (gen_random_uuid(), :'adm', :'faz', 'admin'),
  (gen_random_uuid(), :'ger', :'faz', 'gerente'),
  (gen_random_uuid(), :'cap', :'faz', 'capataz'),
  (gen_random_uuid(), :'lei', :'faz', 'leitura');

INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
SELECT gen_random_uuid(), uf.usuario_id, uf.fazenda_id, 'usuario_fazenda', 'usuario_fazenda'
FROM central.usuario_fazenda uf WHERE uf.fazenda_id = :'faz';
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem) VALUES
  (gen_random_uuid(), :'dono', :'faz', 'dono_cliente', 'cliente_socio');

INSERT INTO central.equipe_maxima (id, usuario_id, papel, regiao_id) VALUES
  (gen_random_uuid(), :'cons', 'consultor', :'reg'),
  (gen_random_uuid(), :'cons_b', 'consultor', :'reg_b'),
  (gen_random_uuid(), :'gest', 'gestor', :'reg'),
  (gen_random_uuid(), :'gest_b', 'gestor', :'reg_b');

INSERT INTO central.atribuicao_cliente (id, cliente_id, consultor_id, tipo, inicio) VALUES
  (gen_random_uuid(), :'cli', :'cons', 'responsavel', '2026-01-01');

SELECT pg_temp.confere('D-978 · publica o km padrão v1', 'ok', pg_temp.tenta(format(
  'SELECT central.publicar_padrao_de_tabela_com_chave(%L, %L, %L, NULL)',
  'km_padrao', '{"km":[{"valor":1.2}]}', :'dt')));
SELECT pg_temp.confere('D-978 · o km padrão vigente é 1,20', '1.2000', (SELECT valor::text FROM central.km_padrao_vigente));
SELECT pg_temp.confere('D-978 · a despesa de 10 km é gravada', 'ok', pg_temp.gravar(:'ch_km1', :'cons', 0,
  pg_temp.despesa(:'km_1', :'cons', 1, '2026-11-10', 'km', NULL, 10, NULL, 'lancada')));
SELECT pg_temp.confere('D-978 · 10 km × 1,20 = 12,00 com o valor por km do retrato', '12.00|1.2000',
  (SELECT valor::text || '|' || valor_por_km::text FROM central.despesa_do_consultor WHERE id = :'km_1'));
SELECT pg_temp.confere('D-978 · publica o km padrão v2', 'ok', pg_temp.tenta(format(
  'SELECT central.publicar_padrao_de_tabela_com_chave(%L, %L, %L, NULL)',
  'km_padrao', '{"km":[{"valor":1.35}]}', :'dt')));
SELECT pg_temp.confere('D-978 · a despesa nova usa o km novo', 'ok', pg_temp.gravar(:'ch_km2', :'cons', 0,
  pg_temp.despesa(:'km_2', :'cons', 1, '2026-11-11', 'km', NULL, 10, NULL, 'lancada')));
SELECT pg_temp.confere('D-978 · 10 km × 1,35 = 13,50', '13.50|1.3500',
  (SELECT valor::text || '|' || valor_por_km::text FROM central.despesa_do_consultor WHERE id = :'km_2'));
SELECT pg_temp.confere('D-978 · a despesa antiga mantém o retrato de 1,20', '12.00|1.2000',
  (SELECT valor::text || '|' || valor_por_km::text FROM central.despesa_do_consultor WHERE id = :'km_1'));
SELECT pg_temp.confere('D-978 · ajustar o km sem motivo é recusado', '23514', pg_temp.gravar(:'ch_km3', :'cons', 0,
  pg_temp.despesa(:'km_3', :'cons', 1, '2026-11-12', 'km', NULL, 10, NULL, 'lancada',
    '{"valor_por_km": 1.8}'::jsonb)));
SELECT pg_temp.confere('D-978 · ajustar o km com motivo é aceito', 'ok', pg_temp.gravar(:'ch_km4', :'cons', 0,
  pg_temp.despesa(:'km_3', :'cons', 1, '2026-11-12', 'km', NULL, 10, NULL, 'lancada',
    '{"valor_por_km": 1.8, "motivo_do_ajuste": "Estrada de chão"}'::jsonb)));
SELECT pg_temp.confere('D-978 · o ajuste com motivo entra no valor', '18.00|1.8000|Estrada de chão',
  (SELECT valor::text || '|' || valor_por_km::text || '|' || motivo_do_ajuste
   FROM central.despesa_do_consultor WHERE id = :'km_3'));

SELECT pg_temp.confere('D-979 · a despesa rateada entre dois clientes é gravada', 'ok', pg_temp.gravar(:'ch_p1', :'cons', 0,
  pg_temp.despesa(:'p_1', :'cons', 1, '2026-10-05', 'alimentacao', 60, NULL, 'recibo.jpg', 'lancada'),
  '[{"id":null,"clienteId":"c2000000-0000-0000-0000-0000000000a1","valor":30,"repassar":true},
    {"id":null,"clienteId":"c2000000-0000-0000-0000-0000000000b1","valor":30,"repassar":true}]'::jsonb));
SELECT pg_temp.confere('D-979 · o rateio fecha com o valor da despesa', '2|60.00',
  (SELECT count(*)::text || '|' || sum(valor)::text FROM central.despesa_parte WHERE despesa_id = :'p_1'));
SELECT pg_temp.confere('D-979 · rateio que não fecha é recusado', '23514', pg_temp.gravar(:'ch_p2', :'cons', 0,
  pg_temp.despesa(:'p_2', :'cons', 1, '2026-10-06', 'alimentacao', 60, NULL, 'recibo.jpg', 'lancada'),
  '[{"id":null,"clienteId":"c2000000-0000-0000-0000-0000000000a1","valor":30,"repassar":true},
    {"id":null,"clienteId":"c2000000-0000-0000-0000-0000000000b1","valor":20,"repassar":true}]'::jsonb));
SELECT pg_temp.confere('D-979 · a despesa sem partes não existe depois da recusa', '0',
  (SELECT count(*)::text FROM central.despesa_do_consultor WHERE id = :'p_2'));
SELECT pg_temp.confere('D-979 · despesa de 60,00 sem partes é gravada', 'ok', pg_temp.gravar(:'ch_p3', :'cons', 0,
  pg_temp.despesa(:'p_3', :'cons', 1, '2026-10-07', 'alimentacao', 60, NULL, 'recibo.jpg', 'lancada')));
SET CONSTRAINTS ALL IMMEDIATE;
SELECT pg_temp.confere('D-979 · o gatilho recusa a parte que não fecha com o valor', '23514', pg_temp.tenta(format(
  'INSERT INTO central.despesa_parte (id, despesa_id, cliente_id, valor, repassar) VALUES (%L, %L, NULL, 10, false)',
  'c5000000-0000-0000-0000-000000000004', :'p_3')));
SET CONSTRAINTS ALL DEFERRED;
SELECT pg_temp.confere('D-979 · parte repassada exige cliente', '23514', pg_temp.tenta(format(
  'INSERT INTO central.despesa_parte (id, despesa_id, cliente_id, valor, repassar) VALUES (%L, %L, NULL, 60, true)',
  'c5000000-0000-0000-0000-000000000005', :'p_3')));

SELECT pg_temp.confere('D-976 · sem foto e sem "sem comprovante" é recusado', '23514', pg_temp.gravar(:'ch_s1', :'cons', 0,
  pg_temp.despesa(:'s_1', :'cons', 1, '2026-10-08', 'alimentacao', 20, NULL, NULL, 'lancada')));
SELECT pg_temp.confere('D-976 · "sem comprovante" sem motivo é recusado', '23514', pg_temp.gravar(:'ch_s2', :'cons', 0,
  pg_temp.despesa(:'s_2', :'cons', 1, '2026-10-09', 'alimentacao', 20, NULL, NULL, 'lancada',
    '{"sem_comprovante": true, "motivo_sem_comprovante": "  "}'::jsonb)));
SELECT pg_temp.confere('D-976 · "sem comprovante" com motivo é aceito', 'ok', pg_temp.gravar(:'ch_s3', :'cons', 0,
  pg_temp.despesa(:'s_3', :'cons', 1, '2026-10-10', 'alimentacao', 20, NULL, NULL, 'lancada',
    '{"sem_comprovante": true, "motivo_sem_comprovante": "Recibo perdido na chuva"}'::jsonb)));
SELECT pg_temp.confere('D-976 · a despesa guarda a marca e o motivo', 'true|Recibo perdido na chuva',
  (SELECT sem_comprovante::text || '|' || motivo_sem_comprovante
   FROM central.despesa_do_consultor WHERE id = :'s_3'));
SELECT pg_temp.confere('D-976 · com foto o recibo é aceito', 'ok', pg_temp.gravar(:'ch_s4', :'cons', 0,
  pg_temp.despesa(:'s_4', :'cons', 1, '2026-10-11', 'hospedagem', 20, NULL, 'recibo.jpg', 'lancada')));
SELECT pg_temp.confere('D-977 · a despesa nasce para repassar', 'true|false',
  (SELECT repassar::text || '|' || sem_comprovante::text FROM central.despesa_do_consultor WHERE id = :'s_4'));

SELECT pg_temp.confere('D-977 · o mês de novembro é enviado', 'ok', pg_temp.enviar(:'ch_env1', :'cons', '2026-11-01'));
SELECT pg_temp.confere('D-977 · as despesas de novembro ficam enviadas', '3',
  (SELECT count(*)::text FROM central.despesa_do_consultor WHERE consultor_id = :'cons' AND situacao = 'enviada'
   AND dia >= '2026-11-01' AND dia < '2026-12-01'));
SELECT pg_temp.confere('D-977 · reenviar o mesmo mês não muda nada', 'ok', pg_temp.enviar(:'ch_env2', :'cons', '2026-11-01'));
SELECT pg_temp.confere('D-977 · o mês enviado fica travado para despesa nova', '23514', pg_temp.gravar(:'ch_km5', :'cons', 0,
  pg_temp.despesa('c4000000-0000-0000-0000-000000000005', :'cons', 1, '2026-11-20', 'pedagio', 25, NULL, 'recibo.jpg', 'lancada')));
SELECT pg_temp.confere('D-977 · a despesa enviada não volta a ser editada', '23514', pg_temp.gravar(:'ch_km5', :'cons', 2,
  pg_temp.despesa(:'km_1', :'cons', 3, '2026-11-10', 'km', NULL, 10, NULL, 'lancada')));
SELECT pg_temp.confere('D-977 · a despesa enviada não muda de mês', '23514', pg_temp.gravar(:'ch_km5', :'cons', 2,
  pg_temp.despesa(:'km_1', :'cons', 3, '2026-12-10', 'km', NULL, 10, NULL, 'lancada')));
SELECT pg_temp.confere('D-636 · o gestor de outra região não aprova', '42501',
  pg_temp.decidir(:'ch_dec1', :'gest_b', :'km_1', 'aprovada', NULL));
SELECT pg_temp.confere('D-636 · o consultor não aprova a própria despesa', '42501',
  pg_temp.decidir(:'ch_dec2', :'cons', :'km_1', 'aprovada', NULL));
SELECT pg_temp.confere('D-636 · recusar sem motivo é recusado', '23514',
  pg_temp.decidir(:'ch_dec3', :'gest', :'km_2', 'recusada', '   '));
SELECT pg_temp.confere('D-636 · o gestor da região aprova item a item', 'ok',
  pg_temp.decidir(:'ch_dec4', :'gest', :'km_1', 'aprovada', NULL));
SELECT pg_temp.confere('D-636 · o gestor da região recusa com motivo', 'ok',
  pg_temp.decidir(:'ch_dec5', :'gest', :'km_2', 'recusada', 'Sem recibo legível'));
SELECT pg_temp.confere('D-636 · as duas despesas ficam decididas', 'aprovada|recusada|2',
  (SELECT string_agg(situacao, '|' ORDER BY id) || '|' || count(*) FILTER (WHERE decidida_por = :'gest')::text
   FROM central.despesa_do_consultor WHERE id IN (:'km_1', :'km_2')));
SELECT pg_temp.confere('D-636 · o consultor é avisado da recusa', '1',
  (SELECT count(*)::text FROM central.aviso_do_usuario
   WHERE usuario_id = :'cons' AND origem = 'decisao_do_pedido' AND ocorrencia = 'despesa_recusada'));

SELECT pg_temp.confere('D-980 · a despesa repassada de dezembro é gravada', 'ok', pg_temp.gravar(:'ch_x1', :'cons', 0,
  pg_temp.despesa(:'x_1', :'cons', 1, '2026-12-03', 'alimentacao', 60, NULL, 'recibo.jpg', 'lancada'),
  '[{"id":null,"clienteId":"c2000000-0000-0000-0000-0000000000a1","valor":60,"repassar":true}]'::jsonb));
SELECT pg_temp.confere('D-980 · a despesa que será recusada é gravada', 'ok', pg_temp.gravar(:'ch_x2', :'cons', 0,
  pg_temp.despesa(:'x_2', :'cons', 1, '2026-12-04', 'alimentacao', 40, NULL, 'recibo.jpg', 'lancada'),
  '[{"id":null,"clienteId":"c2000000-0000-0000-0000-0000000000a1","valor":40,"repassar":true}]'::jsonb));
SELECT pg_temp.confere('D-980 · a despesa absorvida é gravada', 'ok', pg_temp.gravar(:'ch_x3', :'cons', 0,
  pg_temp.despesa(:'x_3', :'cons', 1, '2026-12-05', 'hospedagem', 30, NULL, 'recibo.jpg', 'lancada'),
  '[{"id":null,"clienteId":"c2000000-0000-0000-0000-0000000000a1","valor":30,"repassar":false}]'::jsonb));
SELECT pg_temp.confere('D-980 · o mês de dezembro é enviado', 'ok', pg_temp.enviar(:'ch_env3', :'cons', '2026-12-01'));
SELECT pg_temp.confere('D-980 · o gestor aprova a repassada e a absorvida', 'ok|ok',
  pg_temp.decidir(:'ch_dec7', :'gest', :'x_1', 'aprovada', NULL) || '|' ||
  pg_temp.decidir(:'ch_dec8', :'gest', :'x_3', 'aprovada', NULL));
SELECT pg_temp.confere('D-980 · o gestor recusa a outra', 'ok',
  pg_temp.decidir(:'ch_dec9', :'gest', :'x_2', 'recusada', 'Serviço de outro cliente'));
SELECT pg_temp.confere('D-980 · o dono vê só a parte aprovada e repassada do mês', '1|60.00|alimentacao',
  (SELECT count(*)::text || '|' || min(valor)::text || '|' || min(categoria)::text
   FROM central.ler_extrato_do_cliente(:'dono', :'cli', '2026-12-01')));
SELECT pg_temp.confere('D-054 · o admin da fazenda vê o extrato', '1',
  (SELECT count(*)::text FROM central.ler_extrato_do_cliente(:'adm', :'cli', '2026-12-01')));
SELECT pg_temp.confere('D-054 · o gerente da fazenda vê o extrato', '1',
  (SELECT count(*)::text FROM central.ler_extrato_do_cliente(:'ger', :'cli', '2026-12-01')));
SELECT pg_temp.confere('D-054 · o capataz não vê o extrato', '42501', pg_temp.tenta(format(
  'SELECT * FROM central.ler_extrato_do_cliente(%L, %L, %L)', :'cap', :'cli', '2026-12-01')));
SELECT pg_temp.confere('D-054 · a leitura não vê o extrato', '42501', pg_temp.tenta(format(
  'SELECT * FROM central.ler_extrato_do_cliente(%L, %L, %L)', :'lei', :'cli', '2026-12-01')));
SELECT pg_temp.confere('D-980 · a recusada fica fora do reembolso e do extrato', 'recusada|1',
  (SELECT situacao || '|' || (SELECT count(*)::text FROM central.ler_extrato_do_cliente(:'dono', :'cli', '2026-12-01'))
   FROM central.despesa_do_consultor WHERE id = :'x_2'));
SELECT pg_temp.confere('D-981 · o repassado e o absorvido ficam separados', '60.00|30.00',
  (SELECT (sum(valor) FILTER (WHERE repassar))::text || '|' || (sum(valor) FILTER (WHERE NOT repassar))::text
   FROM central.despesa_parte WHERE despesa_id IN (:'x_1', :'x_3')));
SELECT pg_temp.confere('D-980 · o extrato do mês anterior não tem parte repassada', '0',
  (SELECT count(*)::text FROM central.ler_extrato_do_cliente(:'dono', :'cli', '2026-10-01')));

SELECT pg_temp.confere('E3 · a recusada não muda de mês ao ser relançada', '23514', pg_temp.gravar(:'ch_rel1', :'cons',
  (SELECT versao FROM central.despesa_do_consultor WHERE id = :'x_2'),
  pg_temp.despesa(:'x_2', :'cons', 4, '2026-11-20', 'alimentacao', 40, NULL, 'recibo.jpg', 'enviada'),
  '[{"id":null,"clienteId":"c2000000-0000-0000-0000-0000000000a1","valor":40,"repassar":true}]'::jsonb));
SELECT pg_temp.confere('E3 · a despesa lançada não vai direto para o gestor', '23514', pg_temp.gravar(:'ch_rel2', :'cons', 1,
  pg_temp.despesa(:'s_1', :'cons', 2, '2026-10-08', 'alimentacao', 20, NULL, 'recibo.jpg', 'enviada')));
SELECT pg_temp.confere('E3 · a recusada corrigida volta para o gestor mesmo com o mês travado', 'ok',
  pg_temp.gravar(:'ch_rel3', :'cons', (SELECT versao FROM central.despesa_do_consultor WHERE id = :'x_2'),
  pg_temp.despesa(:'x_2', :'cons', 4, '2026-12-04', 'alimentacao', 40, NULL, 'recibo-novo.jpg', 'enviada'),
  '[{"id":null,"clienteId":"c2000000-0000-0000-0000-0000000000a1","valor":40,"repassar":true}]'::jsonb));
SELECT pg_temp.confere('E3 · a relançada fica enviada, sem motivo nem decisão, com o recibo novo',
  'enviada|t|t|t|recibo-novo.jpg',
  (SELECT situacao || '|' || (motivo IS NULL)::text::char || '|' || (decidida_por IS NULL)::text::char || '|'
     || (enviada_em IS NOT NULL)::text::char || '|' || foto_ref
   FROM central.despesa_do_consultor WHERE id = :'x_2'));
SELECT pg_temp.confere('E3 · o gestor aprova a relançada', 'ok',
  pg_temp.decidir(:'ch_dec10', :'gest', :'x_2', 'aprovada', NULL));
SELECT pg_temp.confere('D-980 · o extrato do servidor tem as duas partes repassadas aprovadas', '2|100.00',
  (SELECT count(*)::text || '|' || sum(valor)::text FROM central.ler_extrato_para_o_documento(:'cli', '2026-12-01')));
SELECT pg_temp.confere('D-980 · a aprovação aponta o extrato do cliente e do mês', 'c2000000-0000-0000-0000-0000000000a1|2026-12-01',
  (SELECT cliente_id::text || '|' || competencia::text FROM central.clientes_do_extrato_da_despesa(:'x_2')));
SELECT pg_temp.confere('D-981 · a parte absorvida não aponta extrato', '0',
  (SELECT count(*)::text FROM central.clientes_do_extrato_da_despesa(:'x_3')));
INSERT INTO central.visita (id, fazenda_id, versao, consultor_id, dia, hora, objetivo, situacao, roteiro, relatorio)
VALUES (:'vis', :'faz', 1, :'cons', '2026-09-10', '08:00', 'Rotina', 'agendada', '[]', '');
SELECT pg_temp.confere('D-979 · despesa da visita sem rateio é gravada', 'ok', pg_temp.gravar(:'ch_vis', :'cons', 0,
  pg_temp.despesa(:'v_1', :'cons', 1, '2026-09-10', 'alimentacao', 35, NULL, 'recibo.jpg', 'lancada',
    jsonb_build_object('visita_id', :'vis')),
  '[]'::jsonb));
SELECT pg_temp.confere('D-979 · sem rateio, a despesa repassada vira uma parte do cliente da visita',
  'c2000000-0000-0000-0000-0000000000a1|35.00|true',
  (SELECT cliente_id::text || '|' || valor::text || '|' || repassar::text
   FROM central.despesa_parte WHERE despesa_id = :'v_1'));
SET ROLE authenticated;
SELECT pg_temp.como(:'dono');
SELECT pg_temp.confere('D-054 · a leitura do extrato para o documento é só do servidor', '42501|42501',
  pg_temp.tenta(format('SELECT * FROM central.ler_extrato_para_o_documento(%L, %L)', :'cli', '2026-12-01'))
  || '|' || pg_temp.tenta(format('SELECT * FROM central.clientes_do_extrato_da_despesa(%L)', :'x_2')));
RESET ROLE;

SELECT pg_temp.como(:'dono');
SELECT pg_temp.confere('D-054 · a checagem da pessoa bate com a do próprio usuário para o dono', 'true|true',
  central.ve_valores_em_reais(:'faz')::text || '|' || central.ve_valores_em_reais_da_pessoa(:'dono', :'faz')::text);
SELECT pg_temp.como(:'adm');
SELECT pg_temp.confere('D-054 · a checagem da pessoa bate com a do próprio usuário para o admin', 'true|true',
  central.ve_valores_em_reais(:'faz')::text || '|' || central.ve_valores_em_reais_da_pessoa(:'adm', :'faz')::text);
SELECT pg_temp.como(:'ger');
SELECT pg_temp.confere('D-054 · a checagem da pessoa bate com a do próprio usuário para o gerente', 'true|true',
  central.ve_valores_em_reais(:'faz')::text || '|' || central.ve_valores_em_reais_da_pessoa(:'ger', :'faz')::text);
SELECT pg_temp.como(:'cap');
SELECT pg_temp.confere('D-054 · a checagem da pessoa bate com a do próprio usuário para o capataz', 'false|false',
  central.ve_valores_em_reais(:'faz')::text || '|' || central.ve_valores_em_reais_da_pessoa(:'cap', :'faz')::text);
SELECT pg_temp.como(:'lei');
SELECT pg_temp.confere('D-054 · a checagem da pessoa bate com a do próprio usuário para a leitura', 'false|false',
  central.ve_valores_em_reais(:'faz')::text || '|' || central.ve_valores_em_reais_da_pessoa(:'lei', :'faz')::text);

INSERT INTO central.despesa_documento (id, tipo, competencia, cliente_id, caminho, sha256, bytes, gerado_por)
VALUES (:'doc', 'extrato', '2026-12-01', :'cli', 'extrato/' || :'doc' || '.pdf',
  repeat('a', 64), 2048, :'cons');
SELECT central.avisar_extrato_disponivel(:'cli', :'doc', '2026-12-01');
SELECT pg_temp.confere('D-980 · o dono é avisado do extrato disponível', '1',
  (SELECT count(*)::text FROM central.aviso_do_usuario
   WHERE usuario_id = :'dono' AND origem = 'extrato_de_despesas' AND origem_id = :'doc'));
SELECT pg_temp.confere('D-980 · quem não vê R$ não é avisado do extrato', '0|0',
  (SELECT count(*)::text FROM central.aviso_do_usuario WHERE usuario_id = :'cap' AND origem = 'extrato_de_despesas')
  || '|' ||
  (SELECT count(*)::text FROM central.aviso_do_usuario WHERE usuario_id = :'lei' AND origem = 'extrato_de_despesas'));

INSERT INTO central.anexo (id, dono_tipo, dono_id, caminho, bytes, enviado_por) VALUES
  (:'anx_1', 'despesa', :'x_1', 'despesa/' || :'x_1' || '/' || :'anx_1' || '.jpg', 1024, :'cons'),
  (:'anx_2', 'chamado', :'chamado', 'chamado/' || :'chamado' || '/' || :'anx_2' || '.jpg', 1024, :'cons');

SET ROLE authenticated;
SELECT pg_temp.como(:'cons');
SELECT pg_temp.confere('E15 · o consultor lê o anexo da própria despesa e o do próprio chamado', '2',
  (SELECT count(*)::text FROM central.anexo));
SELECT pg_temp.como(:'gest');
SELECT pg_temp.confere('E3 · o gestor lê o anexo da despesa da equipe e não o chamado', '1',
  (SELECT count(*)::text FROM central.anexo));
SELECT pg_temp.como(:'cons_b');
SELECT pg_temp.confere('E3 · o consultor de outra região não lê o anexo', '0',
  (SELECT count(*)::text FROM central.anexo));
SELECT pg_temp.como(:'cons', 'aal1');
SELECT pg_temp.confere('D-740 · sem segundo fator o consultor não lê o anexo', '0',
  (SELECT count(*)::text FROM central.anexo));
RESET ROLE;

\ir replica_local/fim.sql
