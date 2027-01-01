BEGIN;

\set cons    'd1200000-0000-0000-0000-0000000000a1'
\set adm     'd1200000-0000-0000-0000-0000000000a2'
\set ger     'd1200000-0000-0000-0000-0000000000a3'
\set cap     'd1200000-0000-0000-0000-0000000000a4'
\set dono    'd1200000-0000-0000-0000-0000000000a5'
\set adm_b   'd1200000-0000-0000-0000-0000000000b1'
\set cli_a   'd1210000-0000-0000-0000-0000000000a1'
\set faz_a   'd1220000-0000-0000-0000-0000000000a1'
\set faz_b   'd1220000-0000-0000-0000-0000000000b1'
\set supl    'd1230000-0000-0000-0000-0000000000a1'
\set form    'd1240000-0000-0000-0000-0000000000a1'
\set fv1     'd1250000-0000-0000-0000-0000000000a1'
\set bat_1   'd1260000-0000-0000-0000-0000000000a1'
\set cam_1   'd1270000-0000-0000-0000-0000000000a1'
\set saldo   'd1280000-0000-0000-0000-0000000000a1'
\set dist_1  'd1290000-0000-0000-0000-0000000000a1'
\set dist_2  'd1290000-0000-0000-0000-0000000000a2'
\set dist_3  'd1290000-0000-0000-0000-0000000000a3'
\set dist_4  'd1290000-0000-0000-0000-0000000000a4'
\set dist_5  'd1290000-0000-0000-0000-0000000000a5'
\set cocho_1 'd12a0000-0000-0000-0000-0000000000a1'
\set cocho_3 'd12a0000-0000-0000-0000-0000000000a3'
\set cocho_4 'd12a0000-0000-0000-0000-0000000000a4'
\set cocho_5 'd12a0000-0000-0000-0000-0000000000a5'
\set cocho_6 'd12a0000-0000-0000-0000-0000000000a6'
\set dist_6  'd1290000-0000-0000-0000-0000000000a6'
\set corr_6  'd12c0000-0000-0000-0000-0000000000a6'
\set lote    'd12b0000-0000-0000-0000-0000000000a1'
\set corr_1  'd12c0000-0000-0000-0000-0000000000a1'
\set anul_1  'd12c0000-0000-0000-0000-0000000000a2'
\set nada    'd12c0000-0000-0000-0000-0000000000ff'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE TEMP TABLE passo (nome text PRIMARY KEY, valor text) ON COMMIT DROP;
GRANT ALL ON passo TO anon, authenticated, service_role;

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

CREATE FUNCTION pg_temp.valor(p_sql text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE
  v text;
BEGIN
  EXECUTE p_sql INTO v;
  RETURN v;
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES
  (:'cons', 'cons_sugestao@teste.com', now()),
  (:'adm', 'adm_sugestao@teste.com', now()),
  (:'ger', 'ger_sugestao@teste.com', now()),
  (:'cap', 'cap_sugestao@teste.com', now()),
  (:'dono', 'dono_sugestao@teste.com', now()),
  (:'adm_b', 'admb_sugestao@teste.com', now());

INSERT INTO central.usuario (id, nome, tipo, ativo) VALUES
  (:'cons', 'Consultora da Fazenda', 'maxima', true),
  (:'adm', 'Admin da Fazenda', 'fazenda', true),
  (:'ger', 'Gerente da Fazenda', 'fazenda', true),
  (:'cap', 'Capataz da Fazenda', 'fazenda', true),
  (:'dono', 'Dono do Cliente', 'fazenda', true),
  (:'adm_b', 'Admin de Outra Fazenda', 'fazenda', true);

INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli_a', 'Agropecuária Boa Vista Ltda', '11222333000181', 'juridica');

INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso) VALUES
  (:'faz_a', :'cli_a', 'Fazenda Boa Vista', 'Cáceres', 'MT', 'America/Cuiaba'),
  (:'faz_b', :'cli_a', 'Fazenda Vizinha', 'Cáceres', 'MT', 'America/Cuiaba');

INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil)
SELECT gen_random_uuid(), u.id::uuid, u.fazenda::uuid, u.perfil
FROM (VALUES (:'adm', :'faz_a', 'admin'), (:'ger', :'faz_a', 'gerente'), (:'cap', :'faz_a', 'capataz'),
             (:'adm_b', :'faz_b', 'admin')) AS u(id, fazenda, perfil);

INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
SELECT gen_random_uuid(), u.id::uuid, u.fazenda::uuid, u.papel, u.origem
FROM (VALUES (:'cons', :'faz_a', 'consultor_responsavel', 'atribuicao_cliente'),
             (:'adm', :'faz_a', 'usuario_fazenda', 'usuario_fazenda'),
             (:'ger', :'faz_a', 'usuario_fazenda', 'usuario_fazenda'),
             (:'cap', :'faz_a', 'usuario_fazenda', 'usuario_fazenda'),
             (:'dono', :'faz_a', 'dono_cliente', 'cliente_socio'),
             (:'adm_b', :'faz_b', 'usuario_fazenda', 'usuario_fazenda')) AS u(id, fazenda, papel, origem);

INSERT INTO central.suplemento (id, fazenda_id, nome, tipo, consumo_referencia_g) VALUES
  (:'supl', :'faz_a', 'Proteinado da seca 40', 'proteinado', 400);
INSERT INTO central.formula (id, fazenda_id, suplemento_id) VALUES (:'form', :'faz_a', :'supl');
INSERT INTO central.formula_versao (id, fazenda_id, formula_id, numero, vigente_desde, motivo, autor_id) VALUES
  (:'fv1', :'faz_a', :'form', 1, '2026-06-01', 'manual', :'cons');

INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao,
  situacao, regra_versao) VALUES
  (:'bat_1', :'faz_a', 'batida', '2026-10-01', '2026-10-01 09:00:00+00', :'cap', 'app_campo', '{"sacos":60}', 1, 'aceito', '1.0.0');
INSERT INTO central.estoque_camada (id, fazenda_id, suplemento_id, formula_versao_id, batida_evento_id, produzida_em,
  sacos_produzidos, sacos_restantes) VALUES
  (:'cam_1', :'faz_a', :'supl', :'fv1', :'bat_1', '2026-10-01', 60, 30);
INSERT INTO central.estoque_saldo (id, fazenda_id, suplemento_id, sacos, versao) VALUES
  (:'saldo', :'faz_a', :'supl', 30, 1);

INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao,
  situacao, regra_versao) VALUES
  (:'dist_1', :'faz_a', 'distribuicao', '2026-12-09', now(), :'cap', 'app_campo',
   jsonb_build_object('cochoId', :'cocho_1', 'loteId', :'lote', 'suplementoId', :'supl', 'sacos', 10, 'instrucaoSacos', 2),
   3, 'aceito', '1.0.0');
INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao,
  situacao, regra_versao) VALUES
  (:'dist_2', :'faz_a', 'distribuicao', '2026-12-09', now(), :'cap', 'app_campo',
   jsonb_build_object('cochoId', :'cocho_1', 'loteId', :'lote', 'suplementoId', :'supl', 'sacos', 10, 'instrucaoSacos', 2),
   3, 'aceito', '1.0.0');
INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao,
  situacao, regra_versao) VALUES
  (:'dist_3', :'faz_a', 'distribuicao', '2026-12-09', now(), :'cap', 'app_campo',
   jsonb_build_object('cochoId', :'cocho_3', 'loteId', :'lote', 'suplementoId', :'supl', 'sacos', 5, 'instrucaoSacos', 2),
   3, 'aguardando_aprovacao', '1.0.0');
INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao,
  situacao, regra_versao) VALUES
  (:'dist_4', :'faz_a', 'distribuicao', '2026-12-09', now(), :'cap', 'app_campo',
   jsonb_build_object('cochoId', :'cocho_4', 'loteId', :'lote', 'suplementoId', :'supl', 'sacos', 7, 'instrucaoSacos', 2),
   3, 'em_revisao', '1.0.0');
INSERT INTO central.evento_revisao (fazenda_id, evento_id, motivo) VALUES (:'faz_a', :'dist_4', 'conflito_versao');
INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao,
  situacao, regra_versao) VALUES
  (:'dist_5', :'faz_a', 'distribuicao', '2026-12-08', now(), :'cap', 'app_campo',
   jsonb_build_object('cochoId', :'cocho_5', 'loteId', :'lote', 'suplementoId', :'supl', 'sacos', 3, 'instrucaoSacos', 2),
   3, 'aceito', '1.0.0');

INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao,
  situacao, regra_versao) VALUES
  (:'dist_6', :'faz_a', 'distribuicao', '2026-12-07', now(), :'cap', 'app_campo',
   jsonb_build_object('cochoId', :'cocho_6', 'loteId', :'lote', 'suplementoId', :'supl', 'sacos', 10, 'instrucaoSacos', 2),
   3, 'aceito', '1.0.0');

SELECT pg_temp.confere('T-264 · a regra de distribuição repetida só marca o segundo lançamento do mesmo cocho e dia', 'aberta',
  (SELECT string_agg(situacao, ',') FROM central.sugestao_de_correcao WHERE fazenda_id = :'faz_a' AND regra = 'distribuicao_repetida'
     AND evento_id = :'dist_2'));

SET LOCAL ROLE service_role;

SELECT pg_temp.confere('D-653 · a regra fora da faixa marca a distribuição uma vez só, sem duplicar a marca aberta', 'true|false',
  pg_temp.valor(format($s$SELECT central.marcar_suspeita_do_lancamento(%L, %L, 'fora_da_faixa', 'Fora da faixa · cocho', '10 sacos para instrução de 2', '10 sacos', 'Conferir os sacos')::text$s$,
    :'faz_a', :'dist_1')) || '|' ||
  pg_temp.valor(format($s$SELECT central.marcar_suspeita_do_lancamento(%L, %L, 'fora_da_faixa', 'Fora da faixa · cocho', '10 sacos para instrução de 2', '10 sacos', 'Conferir os sacos')::text$s$,
    :'faz_a', :'dist_1')));
SELECT pg_temp.confere('D-653 · regra desconhecida e lançamento que não é distribuição aceita são recusados', '23514|23514',
  pg_temp.tenta(format($s$SELECT central.marcar_suspeita_do_lancamento(%L, %L, 'ia', 't', 'd', '', 's')$s$, :'faz_a', :'dist_1')) || '|' ||
  pg_temp.tenta(format($s$SELECT central.marcar_suspeita_do_lancamento(%L, %L, 'salto_no_historico', 't', 'd', '', 's')$s$, :'faz_a', :'dist_3')));
SELECT pg_temp.confere('D-653 · a regra salto no histórico também marca', 'true',
  pg_temp.valor(format($s$SELECT central.marcar_suspeita_do_lancamento(%L, %L, 'salto_no_historico', 'Salto · cocho', '10 sacos para mediana de 3', '10 sacos', 'Conferir os sacos')::text$s$,
    :'faz_a', :'dist_1')));

SELECT pg_temp.confere('D-1029 · o admin da fazenda não transforma a marca em sugestão', '42501',
  pg_temp.tenta(format($s$SELECT central.enviar_sugestao_do_consultor(p_fazenda_id => %L, p_sugestao_id => (SELECT id FROM central.sugestao_de_correcao WHERE evento_id = %L AND regra = 'fora_da_faixa'), p_evento_id => NULL, p_sacos => 4, p_motivo => NULL, p_autor_id => %L)$s$,
    :'faz_a', :'dist_1', :'adm')));
SELECT pg_temp.confere('D-337 · a sugestão do consultor exige o valor corrigido', '23514',
  pg_temp.tenta(format($s$SELECT central.enviar_sugestao_do_consultor(p_fazenda_id => %L, p_sugestao_id => (SELECT id FROM central.sugestao_de_correcao WHERE evento_id = %L AND regra = 'fora_da_faixa'), p_evento_id => NULL, p_sacos => NULL, p_motivo => NULL, p_autor_id => %L)$s$,
    :'faz_a', :'dist_1', :'cons')));
INSERT INTO passo VALUES ('p1', pg_temp.valor(format($s$SELECT (central.enviar_sugestao_do_consultor(p_fazenda_id => %L, p_sugestao_id => (SELECT id FROM central.sugestao_de_correcao WHERE evento_id = %L AND regra = 'fora_da_faixa'), p_evento_id => NULL, p_sacos => 4, p_motivo => NULL, p_autor_id => %L)) ->> 'situacao'$s$,
    :'faz_a', :'dist_1', :'cons')));
SELECT pg_temp.confere('D-337 · o consultor transforma a marca em sugestão com 4 sacos', 'sugerida|4|' || :'cons',
  (SELECT valor FROM passo WHERE nome = 'p1') || '|' ||
  (SELECT sacos_sugeridos || '|' || sugerido_por FROM central.sugestao_de_correcao WHERE evento_id = :'dist_1' AND regra = 'fora_da_faixa'));
INSERT INTO passo VALUES ('p2', pg_temp.tenta(format($s$SELECT central.descartar_marca_do_consultor(%L, (SELECT id FROM central.sugestao_de_correcao WHERE evento_id = %L AND regra = 'salto_no_historico'), ' ', %L)$s$,
    :'faz_a', :'dist_1', :'cons')));
INSERT INTO passo VALUES ('p3', pg_temp.valor(format($s$SELECT (central.descartar_marca_do_consultor(%L, (SELECT id FROM central.sugestao_de_correcao WHERE evento_id = %L AND regra = 'salto_no_historico'), 'conferi com o capataz', %L)) ->> 'situacao'$s$,
    :'faz_a', :'dist_1', :'cons')));
SELECT pg_temp.confere('D-1029 · descartar a marca exige motivo e grava quem descartou', '23514|descartada|' || :'cons',
  (SELECT valor FROM passo WHERE nome = 'p2') || '|' ||
  (SELECT valor FROM passo WHERE nome = 'p3') || '|' ||
  (SELECT decidido_por::text FROM central.sugestao_de_correcao WHERE evento_id = :'dist_1' AND regra = 'salto_no_historico'));

SELECT pg_temp.confere('D-337 · D-1029 · consultor, capataz, dono e admin de outra fazenda não aceitam a sugestão', '42501|42501|42501|42501',
  (SELECT string_agg(pg_temp.tenta(format($s$SELECT central.decidir_sugestao_pela_fazenda(%L, (SELECT id FROM central.sugestao_de_correcao WHERE evento_id = %L AND regra = 'fora_da_faixa'), 'aceita', NULL, %L, %L, '{}'::jsonb, ARRAY[]::text[], 0, now())$s$,
    :'faz_a', :'dist_1', quem, :'nada')), '|' ORDER BY ordem)
   FROM (VALUES (1, :'cons'), (2, :'cap'), (3, :'dono'), (4, :'adm_b')) AS q(ordem, quem)));
SELECT pg_temp.confere('D-951 · recusar sem motivo é recusado', '23514',
  pg_temp.tenta(format($s$SELECT central.decidir_sugestao_pela_fazenda(%L, (SELECT id FROM central.sugestao_de_correcao WHERE evento_id = %L AND regra = 'fora_da_faixa'), 'recusada', '  ', %L, %L, '{}'::jsonb, ARRAY[]::text[], 0, now())$s$,
    :'faz_a', :'dist_1', :'ger', :'nada')));
INSERT INTO passo VALUES ('p4', pg_temp.valor(format($s$SELECT (central.decidir_sugestao_pela_fazenda(%L, (SELECT id FROM central.sugestao_de_correcao WHERE evento_id = %L AND regra = 'fora_da_faixa'), 'aceita', NULL, %L, %L, '{}'::jsonb, ARRAY[]::text[], 999999, now())) ->> 'situacao'$s$,
    :'faz_a', :'dist_1', :'ger', :'corr_1')));
SELECT pg_temp.confere('D-713 · aceitar com a sequência velha pede para refazer, sem gravar nada', 'refazer|sugerida',
  (SELECT valor FROM passo WHERE nome = 'p4') || '|' ||
  (SELECT situacao FROM central.sugestao_de_correcao WHERE evento_id = :'dist_1' AND regra = 'fora_da_faixa'));

SELECT pg_temp.confere('D-951 · o gerente aceita e a correção entra na hora', 'aceita',
  pg_temp.valor(format($s$SELECT (central.decidir_sugestao_pela_fazenda(%L, (SELECT id FROM central.sugestao_de_correcao WHERE evento_id = %L AND regra = 'fora_da_faixa'), 'aceita', NULL, %L, %L,
      jsonb_build_object('suplementos', jsonb_build_array(jsonb_build_object('id', %L, 'sacos', 36)),
        'camadas', jsonb_build_array(jsonb_build_object('id', %L, 'sacosRestantes', 36))),
      ARRAY['suplemento:' || %L], (SELECT coalesce(max(a.sequencia), 0) FROM central.evento_agregado a WHERE a.fazenda_id = %L), now())) ->> 'situacao'$s$,
    :'faz_a', :'dist_1', :'ger', :'corr_1', :'supl', :'cam_1', :'supl', :'faz_a')));
SELECT pg_temp.confere('D-951 · a correção vai para o livro como evento de correção do original, com o valor sugerido', 'correcao|aceito|' || :'dist_1' || '|4|central',
  (SELECT tipo || '|' || situacao || '|' || corrige_evento_id || '|' || (payload ->> 'sacos') || '|' || origem
   FROM central.evento WHERE id = :'corr_1'));
SELECT pg_temp.confere('D-951 · o original fica intacto no histórico', 'aceito|10',
  (SELECT situacao || '|' || (payload ->> 'sacos') FROM central.evento WHERE id = :'dist_1'));
SELECT pg_temp.confere('D-951 · o saldo de produto pronto é refeito (6 sacos voltam ao saldo e à camada)', '36|36|2',
  (SELECT s.sacos || '|' || c.sacos_restantes || '|' || s.versao FROM central.estoque_saldo s, central.estoque_camada c
   WHERE s.id = :'saldo' AND c.id = :'cam_1'));
SELECT pg_temp.confere('D-951 · a sugestão guarda quem aceitou e a correção criada', 'aceita|' || :'ger' || '|' || :'corr_1',
  (SELECT situacao || '|' || decidido_por || '|' || correcao_evento_id FROM central.sugestao_de_correcao
   WHERE evento_id = :'dist_1' AND regra = 'fora_da_faixa'));
SELECT pg_temp.confere('D-951 · a sugestão decidida não é decidida de novo', '23514',
  pg_temp.tenta(format($s$SELECT central.decidir_sugestao_pela_fazenda(%L, (SELECT id FROM central.sugestao_de_correcao WHERE evento_id = %L AND regra = 'fora_da_faixa'), 'recusada', 'mudei de ideia', %L, %L, '{}'::jsonb, ARRAY[]::text[], 0, now())$s$,
    :'faz_a', :'dist_1', :'adm', :'nada')));

INSERT INTO passo VALUES ('p5', pg_temp.valor(format($s$SELECT (central.enviar_sugestao_do_consultor(p_fazenda_id => %L, p_sugestao_id => (SELECT id FROM central.sugestao_de_correcao WHERE evento_id = %L AND regra = 'distribuicao_repetida'), p_evento_id => NULL, p_sacos => NULL, p_motivo => NULL, p_autor_id => %L)) ->> 'situacao'$s$,
    :'faz_a', :'dist_2', :'cons')));
SELECT pg_temp.confere('D-1029 · a distribuição repetida vira sugestão de anular, sem valor', 'sugerida|',
  (SELECT valor FROM passo WHERE nome = 'p5') || '|' ||
  coalesce((SELECT sacos_sugeridos::text FROM central.sugestao_de_correcao WHERE evento_id = :'dist_2' AND regra = 'distribuicao_repetida'), ''));
INSERT INTO passo VALUES ('p6', pg_temp.valor(format($s$SELECT (central.decidir_sugestao_pela_fazenda(%L, (SELECT id FROM central.sugestao_de_correcao WHERE evento_id = %L AND regra = 'distribuicao_repetida'), 'aceita', NULL, %L, %L,
      jsonb_build_object('suplementos', jsonb_build_array(jsonb_build_object('id', %L, 'sacos', 46)),
        'camadas', jsonb_build_array(jsonb_build_object('id', %L, 'sacosRestantes', 46))),
      ARRAY[]::text[], (SELECT coalesce(max(a.sequencia), 0) FROM central.evento_agregado a WHERE a.fazenda_id = %L), now())) ->> 'situacao'$s$,
    :'faz_a', :'dist_2', :'adm', :'anul_1', :'supl', :'cam_1', :'faz_a')));
SELECT pg_temp.confere('D-1029 · o admin aceita e o repetido é anulado, devolvendo os 10 sacos', 'aceita|anulacao|' || :'dist_2' || '|anulado|46|46',
  (SELECT valor FROM passo WHERE nome = 'p6') || '|' ||
  (SELECT tipo || '|' || anula_evento_id FROM central.evento WHERE id = :'anul_1') || '|' ||
  (SELECT situacao FROM central.evento WHERE id = :'dist_2') || '|' ||
  (SELECT s.sacos || '|' || c.sacos_restantes FROM central.estoque_saldo s, central.estoque_camada c
   WHERE s.id = :'saldo' AND c.id = :'cam_1'));

SELECT central.marcar_suspeita_do_lancamento(:'faz_a', :'dist_6', 'fora_da_faixa', 'Fora da faixa', '10 sacos', '10 sacos', 'Conferir');
SELECT central.marcar_suspeita_do_lancamento(:'faz_a', :'dist_6', 'salto_no_historico', 'Salto', '10 sacos', '10 sacos', 'Conferir');
SELECT central.enviar_sugestao_do_consultor(p_fazenda_id => :'faz_a',
  p_sugestao_id => (SELECT id FROM central.sugestao_de_correcao WHERE evento_id = :'dist_6' AND regra = 'fora_da_faixa'),
  p_sacos => 4, p_autor_id => :'cons');
INSERT INTO passo VALUES ('p7', pg_temp.valor(format($s$SELECT (central.decidir_sugestao_pela_fazenda(%L, (SELECT id FROM central.sugestao_de_correcao WHERE evento_id = %L AND regra = 'fora_da_faixa'), 'aceita', NULL, %L, %L,
      jsonb_build_object('suplementos', jsonb_build_array(jsonb_build_object('id', %L, 'sacos', 52)),
        'camadas', jsonb_build_array(jsonb_build_object('id', %L, 'sacosRestantes', 52))),
      ARRAY[]::text[], (SELECT coalesce(max(a.sequencia), 0) FROM central.evento_agregado a WHERE a.fazenda_id = %L), now())) ->> 'situacao'$s$,
    :'faz_a', :'dist_6', :'ger', :'corr_6', :'supl', :'cam_1', :'faz_a')));
INSERT INTO passo VALUES ('p8', pg_temp.tenta(format($s$SELECT central.enviar_sugestao_do_consultor(p_fazenda_id => %L, p_sugestao_id => (SELECT id FROM central.sugestao_de_correcao WHERE evento_id = %L AND regra = 'salto_no_historico'), p_sacos => 5, p_autor_id => %L)$s$,
    :'faz_a', :'dist_6', :'cons')));
SELECT pg_temp.confere('D-951 · aceitar uma correção fecha as outras marcas do mesmo lançamento, sem segunda correção', 'aceita|descartada|Lançamento já corrigido por outra sugestão aceita|23514|1',
  (SELECT valor FROM passo WHERE nome = 'p7') || '|' ||
  (SELECT situacao || '|' || motivo FROM central.sugestao_de_correcao WHERE evento_id = :'dist_6' AND regra = 'salto_no_historico') || '|' ||
  (SELECT valor FROM passo WHERE nome = 'p8') || '|' ||
  (SELECT count(*)::text FROM central.evento WHERE corrige_evento_id = :'dist_6'));

INSERT INTO central.sugestao_de_correcao (fazenda_id, regra, evento_id, titulo, descricao, sugestao, situacao, decidido_por, decidido_em)
VALUES (:'faz_a', 'distribuicao_repetida', :'dist_5', 'Fluxo antigo', 'Aceita pelo consultor no fluxo antigo', 'Apagar', 'aceita', :'cons', now());

SELECT pg_temp.confere('D-337 · marcar à mão exige valor e motivo, e só em distribuição aceita', '23514|23514|23514',
  pg_temp.tenta(format($s$SELECT central.enviar_sugestao_do_consultor(p_fazenda_id => %L, p_sugestao_id => NULL, p_evento_id => %L, p_sacos => NULL, p_motivo => 'parece muito', p_autor_id => %L)$s$, :'faz_a', :'dist_5', :'cons')) || '|' ||
  pg_temp.tenta(format($s$SELECT central.enviar_sugestao_do_consultor(p_fazenda_id => %L, p_sugestao_id => NULL, p_evento_id => %L, p_sacos => 2, p_motivo => '', p_autor_id => %L)$s$, :'faz_a', :'dist_5', :'cons')) || '|' ||
  pg_temp.tenta(format($s$SELECT central.enviar_sugestao_do_consultor(p_fazenda_id => %L, p_sugestao_id => NULL, p_evento_id => %L, p_sacos => 2, p_motivo => 'parece muito', p_autor_id => %L)$s$, :'faz_a', :'dist_3', :'cons')));
INSERT INTO passo VALUES ('p9', pg_temp.valor(format($s$SELECT (central.enviar_sugestao_do_consultor(p_fazenda_id => %L, p_sugestao_id => NULL, p_evento_id => %L, p_sacos => 2, p_motivo => 'o lote tem 40 cabeças', p_autor_id => %L)) ->> 'situacao'$s$,
    :'faz_a', :'dist_5', :'cons')));
SELECT pg_temp.confere('D-337 · o consultor marca à mão e a sugestão já nasce sugerida', 'sugerida|marcada_pelo_consultor|2|o lote tem 40 cabeças',
  (SELECT valor FROM passo WHERE nome = 'p9') || '|' ||
  (SELECT regra || '|' || sacos_sugeridos || '|' || descricao FROM central.sugestao_de_correcao WHERE evento_id = :'dist_5' AND regra = 'marcada_pelo_consultor'));
SELECT pg_temp.confere('D-337 · não há duas sugestões aguardando a fazenda para o mesmo lançamento', '23505',
  pg_temp.tenta(format($s$SELECT central.enviar_sugestao_do_consultor(p_fazenda_id => %L, p_sugestao_id => NULL, p_evento_id => %L, p_sacos => 1, p_motivo => 'de novo', p_autor_id => %L)$s$, :'faz_a', :'dist_5', :'cons')));

RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'ger', 'aal1');
SELECT pg_temp.confere('D-1029 · o gerente lê só as sugestões enviadas e decididas da fazenda, não as marcas nem o fluxo antigo', 'aceita,aceita,aceita,sugerida',
  (SELECT string_agg(situacao, ',' ORDER BY situacao) FROM central.sugestao_de_correcao));
SELECT pg_temp.como(:'cap', 'aal1');
SELECT pg_temp.confere('D-1029 · o capataz não lê as sugestões', '0',
  (SELECT count(*)::text FROM central.sugestao_de_correcao));
SELECT pg_temp.como(:'cons', 'aal2');
SELECT pg_temp.confere('T-264 · a equipe Máxima lê marcas, sugestões e descartes', '7',
  (SELECT count(*)::text FROM central.sugestao_de_correcao));
SELECT pg_temp.confere('D-825 · sessão de usuário não decide nem sugere direto', '42501|42501|42501',
  pg_temp.tenta(format($s$SELECT central.decidir_sugestao_pela_fazenda(%L, %L, 'aceita', NULL, %L, %L, '{}'::jsonb, ARRAY[]::text[], 0, now())$s$,
    :'faz_a', :'nada', :'cons', :'nada')) || '|' ||
  pg_temp.tenta(format($s$SELECT central.enviar_sugestao_do_consultor(p_fazenda_id => %L, p_sugestao_id => NULL, p_evento_id => %L, p_sacos => 1, p_motivo => 'x', p_autor_id => %L)$s$, :'faz_a', :'dist_5', :'cons')) || '|' ||
  pg_temp.tenta(format($s$SELECT central.ajustar_lancamento_do_campo(%L, %L, %L, 'x', '{}'::jsonb, 'd12c0000-0000-0000-0000-0000000000fe'::uuid, ARRAY[]::text[], '{}'::jsonb, 0, now())$s$,
    :'dist_3', :'faz_a', :'cons')));

RESET ROLE;
SET LOCAL ROLE service_role;
INSERT INTO passo VALUES ('p10', pg_temp.valor(format($s$SELECT (central.decidir_sugestao_pela_fazenda(%L, (SELECT id FROM central.sugestao_de_correcao WHERE evento_id = %L AND regra = 'marcada_pelo_consultor'), 'recusada', 'o lote recebeu reforço', %L, %L, '{}'::jsonb, ARRAY[]::text[], 0, now())) ->> 'situacao'$s$,
    :'faz_a', :'dist_5', :'adm', :'nada')));
SELECT pg_temp.confere('D-951 · a recusa com motivo volta ao consultor como aviso', 'recusada|decisao_do_pedido|sugestao_recusada|1',
  (SELECT valor FROM passo WHERE nome = 'p10') || '|' ||
  (SELECT a.origem || '|' || a.assunto || '|' || count(*) OVER () FROM central.aviso_do_usuario a
   WHERE a.usuario_id = :'cons' AND a.origem_id = (SELECT id FROM central.sugestao_de_correcao WHERE evento_id = :'dist_5' AND regra = 'marcada_pelo_consultor')));
SELECT pg_temp.confere('D-951 · o aviso leva o motivo da fazenda', 'true',
  (SELECT (texto LIKE '%o lote recebeu reforço%')::text FROM central.aviso_do_usuario
   WHERE usuario_id = :'cons' AND origem_id = (SELECT id FROM central.sugestao_de_correcao WHERE evento_id = :'dist_5' AND regra = 'marcada_pelo_consultor')));

INSERT INTO passo VALUES ('p11', pg_temp.tenta(format($s$SELECT central.ajustar_lancamento_do_campo(%L, %L, %L, ' ', %L::jsonb, 'd12c0000-0000-0000-0000-0000000000fe'::uuid, ARRAY[]::text[], '{}'::jsonb,
      (SELECT coalesce(max(a.sequencia), 0) FROM central.evento_agregado a WHERE a.fazenda_id = %L), now())$s$,
    :'dist_3', :'faz_a', :'adm', '{"sacos":3}', :'faz_a')));
SELECT pg_temp.confere('D-206 · ajustar sem motivo é recusado e o lançamento continua aguardando', '23514|aguardando_aprovacao',
  (SELECT valor FROM passo WHERE nome = 'p11') || '|' ||
  (SELECT situacao FROM central.evento WHERE id = :'dist_3'));
SELECT pg_temp.confere('D-206 · quem não tem vínculo com a fazenda não ajusta', '42501',
  pg_temp.tenta(format($s$SELECT central.ajustar_lancamento_do_campo(%L, %L, %L, 'contei de novo', %L::jsonb, 'd12c0000-0000-0000-0000-0000000000fe'::uuid, ARRAY[]::text[], '{}'::jsonb, 0, now())$s$,
    :'dist_3', :'faz_a', :'adm_b', '{"sacos":3}')));
INSERT INTO passo VALUES ('p12', pg_temp.valor(format($s$SELECT (central.ajustar_lancamento_do_campo(%L, %L, %L, 'contei de novo', %L::jsonb, 'd12c0000-0000-0000-0000-0000000000b3'::uuid, ARRAY[]::text[], '{}'::jsonb,
      (SELECT coalesce(max(a.sequencia), 0) FROM central.evento_agregado a WHERE a.fazenda_id = %L), now())) ->> 'situacao'$s$,
    :'dist_3', :'faz_a', :'adm', '{"sacos":3}', :'faz_a')));
SELECT pg_temp.confere('D-206 · ajustar a aprovação grava o valor ajustado com autor e motivo, e o lançamento passa a valer', 'aceito|ajustado|' || :'adm' || '|contei de novo|3|5|aceito',
  (SELECT valor FROM passo WHERE nome = 'p12') || '|' ||
  (SELECT decisao || '|' || decidido_por || '|' || motivo || '|' || (payload_ajustado ->> 'sacos')
   FROM central.evento_aprovacao WHERE evento_id = :'dist_3') || '|' ||
  (SELECT (payload ->> 'sacos') || '|' || situacao FROM central.evento WHERE id = :'dist_3'));
INSERT INTO passo VALUES ('p13', pg_temp.valor(format($s$SELECT (central.ajustar_lancamento_do_campo(%L, %L, %L, 'o aparelho somou errado', %L::jsonb, 'd12c0000-0000-0000-0000-0000000000b4'::uuid, ARRAY[]::text[], '{}'::jsonb,
      (SELECT coalesce(max(a.sequencia), 0) FROM central.evento_agregado a WHERE a.fazenda_id = %L), now())) ->> 'situacao'$s$,
    :'dist_4', :'faz_a', :'ger', '{"sacos":6}', :'faz_a')));
SELECT pg_temp.confere('D-206 · ajustar a revisão de conflito grava resolução, valor ajustado e motivo', 'aceito|ajustado|' || :'ger' || '|6|o aparelho somou errado',
  (SELECT valor FROM passo WHERE nome = 'p13') || '|' ||
  (SELECT resolucao || '|' || resolvido_por || '|' || (payload_ajustado ->> 'sacos') || '|' || motivo_do_ajuste
   FROM central.evento_revisao WHERE evento_id = :'dist_4'));
SELECT pg_temp.confere('D-206 · o ajuste entra no livro como correção do original, com o valor ajustado e o decisor como autor',
  'correcao|aceito|' || :'dist_3' || '|3|' || :'adm' || '#correcao|aceito|' || :'dist_4' || '|6|' || :'ger',
  (SELECT string_agg(tipo || '|' || situacao || '|' || corrige_evento_id || '|' || (payload ->> 'sacos') || '|' || autor_id, '#' ORDER BY id)
   FROM central.evento WHERE id IN ('d12c0000-0000-0000-0000-0000000000b3', 'd12c0000-0000-0000-0000-0000000000b4')));
SELECT pg_temp.confere('D-206 · o original ajustado fica intacto no histórico', '5|7',
  (SELECT string_agg(payload ->> 'sacos', '|' ORDER BY id) FROM central.evento WHERE id IN (:'dist_3', :'dist_4')));
SELECT pg_temp.confere('D-206 · o banco recusa ajuste sem valor ajustado e valor ajustado fora do ajuste', '23514|23514',
  pg_temp.tenta(format($s$INSERT INTO central.evento_aprovacao (fazenda_id, evento_id, decidido_por, decisao, motivo, decidido_em)
    VALUES (%L, %L, %L, 'ajustado', 'motivo', now())$s$, :'faz_a', :'dist_5', :'adm')) || '|' ||
  pg_temp.tenta(format($s$INSERT INTO central.evento_aprovacao (fazenda_id, evento_id, decidido_por, decisao, motivo, decidido_em, payload_ajustado)
    VALUES (%L, %L, %L, 'aprovado', NULL, now(), '{"sacos":1}'::jsonb)$s$, :'faz_a', :'dist_5', :'adm')));

\ir replica_local/fim.sql
