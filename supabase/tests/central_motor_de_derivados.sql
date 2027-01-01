BEGIN;

\set cli   'cf000000-0000-0000-0000-0000000000c1'
\set cons  'cf000000-0000-0000-0000-0000000000c2'
\set dono  'cf000000-0000-0000-0000-0000000000d1'
\set ger   'cf000000-0000-0000-0000-0000000000d2'
\set fora  'cf000000-0000-0000-0000-0000000000e1'
\set faz_a 'cf100000-0000-0000-0000-0000000000a1'
\set faz_b 'cf100000-0000-0000-0000-0000000000b1'
\set faz_i 'cf100000-0000-0000-0000-0000000000c1'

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

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'p' || right(u, 4) || '@motor.teste', now()
FROM unnest(ARRAY[:'cli', :'cons', :'dono', :'ger', :'fora']) AS u;
INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'cli', 'Cliente', 'fazenda', false),
  (:'cons', 'Consultor', 'maxima', true),
  (:'dono', 'Dono', 'fazenda', false),
  (:'ger', 'Gerente', 'fazenda', false),
  (:'fora', 'Fora', 'fazenda', false);
INSERT INTO central.equipe_maxima (id, usuario_id, papel) VALUES (gen_random_uuid(), :'cons', 'consultor');
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli', 'Cliente do motor', '12345678901', 'fisica');
INSERT INTO central.fazenda (id, cliente_id, nome, uf, fuso, ativa) VALUES
  (:'faz_a', :'cli', 'Fazenda A', 'MT', 'America/Cuiaba', true),
  (:'faz_b', :'cli', 'Fazenda B', 'MT', 'America/Cuiaba', true),
  (:'faz_i', :'cli', 'Fazenda inativa', 'MT', 'America/Cuiaba', false);
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem) VALUES
  (gen_random_uuid(), :'cons', :'faz_a', 'consultor_responsavel', 'atribuicao_cliente'),
  (gen_random_uuid(), :'dono', :'faz_a', 'dono_cliente', 'cliente_socio'),
  (gen_random_uuid(), :'ger', :'faz_a', 'usuario_fazenda', 'usuario_fazenda');
INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil) VALUES
  (gen_random_uuid(), :'ger', :'faz_a', 'gerente');

SELECT pg_temp.confere('D-993 · o job antigo passa a chamar o motor do servidor', '1|true|SELECT central.enfileirar_recalculo_das_fazendas()',
  (SELECT count(*)::text || '|' || bool_or(command = 'SELECT central.enfileirar_recalculo_das_fazendas()')::text || '|' || min(command)
   FROM cron.job WHERE jobname = 'central_atualiza_alertas_da_fazenda'));
SELECT pg_temp.confere('D-993 · nenhum job antigo chama mais o SQL de alertas', '0',
  (SELECT count(*)::text FROM cron.job WHERE command LIKE '%central.atualizar_alertas_da_fazenda%'));

SELECT vault.update_secret(s.id, 'https://central.teste', 'central_url', 'teste do motor')
FROM vault.secrets s WHERE s.name = 'central_url';
SELECT vault.create_secret('https://central.teste', 'central_url', 'teste do motor')
WHERE NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'central_url');
SELECT vault.update_secret(s.id, 'chave-teste', 'central_chave_secreta', 'teste do motor')
FROM vault.secrets s WHERE s.name = 'central_chave_secreta';
SELECT vault.create_secret('chave-teste', 'central_chave_secreta', 'teste do motor')
WHERE NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'central_chave_secreta');

SELECT pg_temp.confere('D-993 · o agendamento enfileira uma chamada por fazenda ativa', '2',
  (SELECT central.enfileirar_recalculo_das_fazendas()::text));
SELECT pg_temp.confere('D-993 · a fila do pg_net recebe uma chamada por fazenda ativa, e nenhuma da inativa', :'faz_a' || ',' || :'faz_b',
  (SELECT string_agg(convert_from(body, 'UTF8')::jsonb ->> 'fazendaId', ',' ORDER BY convert_from(body, 'UTF8')::jsonb ->> 'fazendaId')
   FROM net.http_request_queue WHERE url = 'https://central.teste/functions/v1/recalcular-derivados'));
SELECT pg_temp.confere('D-993 · a chamada leva a chave do Vault no cabeçalho', 'Bearer chave-teste',
  (SELECT headers ->> 'Authorization' FROM net.http_request_queue
   WHERE url = 'https://central.teste/functions/v1/recalcular-derivados' LIMIT 1));

SELECT pg_temp.confere('D-993 · a primeira abertura grava um alerta', '1',
  central.abrir_alertas_do_motor(:'faz_a', now(), jsonb_build_array(jsonb_build_object(
     'tipo', 'acao_vencida', 'origem_id', 'cf200000-0000-0000-0000-0000000000a1', 'gravidade', 'atencao',
     'titulo', 'Ação vencida · Revisar sal', 'detalhe', 'Venceu em 08/12/2026')))::text);
SELECT pg_temp.confere('D-993 · a primeira abertura grava uma auditoria', '1',
  (SELECT count(*)::text FROM central.auditoria WHERE tabela = 'alerta_da_fazenda'));
SELECT pg_temp.confere('D-993 · abrir o mesmo alerta de novo não grava', '0',
  central.abrir_alertas_do_motor(:'faz_a', now(), jsonb_build_array(jsonb_build_object(
     'tipo', 'acao_vencida', 'origem_id', 'cf200000-0000-0000-0000-0000000000a1', 'gravidade', 'atencao',
     'titulo', 'Ação vencida · Revisar sal', 'detalhe', 'Venceu em 08/12/2026')))::text);
SELECT pg_temp.confere('D-993 · abrir o mesmo alerta de novo não audita', '1',
  (SELECT count(*)::text FROM central.auditoria WHERE tabela = 'alerta_da_fazenda'));

SELECT pg_temp.confere('D-192 · fechar o alerta uma vez', '1',
  central.fechar_alertas_do_motor(ARRAY[(SELECT id FROM central.alerta_da_fazenda WHERE fazenda_id = :'faz_a')])::text);
SELECT pg_temp.confere('D-192 · fechar o alerta uma vez grava a segunda auditoria', '2',
  (SELECT count(*)::text FROM central.auditoria WHERE tabela = 'alerta_da_fazenda'));
SELECT pg_temp.confere('D-192 · fechar de novo não muda a linha', '0',
  central.fechar_alertas_do_motor(ARRAY[(SELECT id FROM central.alerta_da_fazenda WHERE fazenda_id = :'faz_a')])::text);
SELECT pg_temp.confere('D-192 · fechar de novo não duplica a auditoria e a versão para em 2', '2|fechado|2',
  (SELECT count(*)::text FROM central.auditoria WHERE tabela = 'alerta_da_fazenda') || '|' ||
   (SELECT situacao || '|' || versao::text FROM central.alerta_da_fazenda WHERE fazenda_id = :'faz_a'));

INSERT INTO central.alerta_da_fazenda (id, fazenda_id, versao, tipo, origem_id, gravidade, titulo, detalhe, aberto_em, situacao)
VALUES ('cf300000-0000-0000-0000-0000000000a1', :'faz_i', 1, 'acao_vencida',
  'cf300000-0000-0000-0000-0000000000a2', 'atencao', 'Ação vencida', 'Fazenda inativa', now(), 'aberto');
SELECT central.enfileirar_recalculo_das_fazendas();
SELECT pg_temp.confere('D-993 · fazenda inativa tem o alerta do motor fechado', 'fechado',
  (SELECT situacao FROM central.alerta_da_fazenda
   WHERE fazenda_id = :'faz_i' AND tipo = 'acao_vencida' AND origem_id = 'cf300000-0000-0000-0000-0000000000a2'));

INSERT INTO central.fato_de_aviso (fazenda_id, tipo, ocorrencia, papeis_destinatarios, perfis_destinatarios, gravidade, titulo, texto)
VALUES (:'faz_a', 'transferencia_sem_resposta', 'transferencia:evento-1', ARRAY['dono_cliente'], ARRAY['gerente'],
  'atencao', 'Transferência sem resposta', 'Sem resposta do capataz em 2 dias.')
ON CONFLICT (tipo, ocorrencia) DO NOTHING;
INSERT INTO central.fato_de_aviso (fazenda_id, tipo, ocorrencia, papeis_destinatarios, perfis_destinatarios, gravidade, titulo, texto)
VALUES (:'faz_a', 'transferencia_sem_resposta', 'transferencia:evento-1', ARRAY['dono_cliente'], ARRAY['gerente'],
  'atencao', 'Transferência sem resposta', 'Sem resposta do capataz em 2 dias.')
ON CONFLICT (tipo, ocorrencia) DO NOTHING;
SELECT pg_temp.confere('D-969 · o fato do gancho tem uma linha só por ocorrência', '1',
  (SELECT count(*)::text FROM central.fato_de_aviso WHERE fazenda_id = :'faz_a'));

INSERT INTO central.fato_de_aviso (fazenda_id, tipo, ocorrencia, papeis_destinatarios, perfis_destinatarios, gravidade, titulo, texto)
VALUES (:'faz_b', 'nps_sem_resposta', 'nps:' || :'cli' || ':2026-T4', ARRAY['dono_cliente'], ARRAY[]::text[],
  'atencao', 'NPS do trimestre sem resposta', 'O NPS de 2026-T4 ainda não foi respondido.')
ON CONFLICT (tipo, ocorrencia) DO NOTHING;
INSERT INTO central.fato_de_aviso (fazenda_id, tipo, ocorrencia, papeis_destinatarios, perfis_destinatarios, gravidade, titulo, texto)
VALUES (:'faz_a', 'nps_sem_resposta', 'nps:' || :'cli' || ':2026-T4', ARRAY['dono_cliente'], ARRAY[]::text[],
  'atencao', 'NPS do trimestre sem resposta', 'O NPS de 2026-T4 ainda não foi respondido.')
ON CONFLICT (tipo, ocorrencia) DO NOTHING;
SELECT pg_temp.confere('D-964 · o lembrete do NPS é único por cliente e trimestre, mesmo com duas fazendas', '1',
  (SELECT count(*)::text FROM central.fato_de_aviso WHERE tipo = 'nps_sem_resposta'));

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub', :'cons', 'session_id', :'cons', 'role', 'authenticated', 'aal', 'aal2')::text, true);
SELECT pg_temp.confere('D-993 · o consultor com segundo fator lê o fato da fazenda', '1',
  (SELECT count(*)::text FROM central.fato_de_aviso WHERE fazenda_id = :'faz_a'));
SELECT set_config('request.jwt.claims', json_build_object('sub', :'cons', 'session_id', :'cons', 'role', 'authenticated', 'aal', 'aal1')::text, true);
SELECT pg_temp.confere('D-740 · sem o segundo fator o fato não aparece', '0',
  (SELECT count(*)::text FROM central.fato_de_aviso WHERE fazenda_id = :'faz_a'));
SELECT set_config('request.jwt.claims', json_build_object('sub', :'dono', 'session_id', :'dono', 'role', 'authenticated', 'aal', 'aal2')::text, true);
SELECT pg_temp.confere('D-993 · o dono não lê a tabela interna de fatos', '0',
  (SELECT count(*)::text FROM central.fato_de_aviso WHERE fazenda_id = :'faz_a'));
RESET ROLE;

ALTER SCHEMA net RENAME TO net_guardado_do_motor;
SELECT pg_temp.confere('D-993 · sem pg_net, a criação do motor é recusada', '3F000',
  pg_temp.tenta($sql$CREATE FUNCTION central.prova_sem_pg_net() RETURNS bigint LANGUAGE sql
    AS $$ SELECT net.http_post(url := 'https://x') $$$sql$));
ALTER SCHEMA net_guardado_do_motor RENAME TO net;

ALTER SCHEMA cron RENAME TO cron_guardado_do_motor;
SELECT pg_temp.confere('D-993 · sem pg_cron, o agendamento é recusado', '3F000',
  pg_temp.tenta($sql$SELECT cron.schedule('prova', '0 * * * *', 'SELECT 1')$sql$));
ALTER SCHEMA cron_guardado_do_motor RENAME TO cron;

CREATE TEMP TABLE alertas_antes_do_desligamento ON COMMIT DROP AS
  SELECT id, situacao FROM central.alerta_da_fazenda;
CREATE FUNCTION pg_temp.erro(p_sql text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE p_sql;
  RETURN 'ok';
EXCEPTION WHEN others THEN
  RETURN SQLERRM;
END $$;
SELECT pg_temp.confere('D1.1.2.1 · a função antiga recusa e aponta o motor',
  'central.atualizar_alertas_da_fazenda foi substituída pelo motor de derivados (D-993)',
  pg_temp.erro('SELECT central.atualizar_alertas_da_fazenda(''2026-12-09T12:00:00Z'')'));
SELECT pg_temp.confere('D1.1.2.1 · a chamada recusada não muda alerta nenhum', '0',
  (SELECT count(*)::text FROM (
    (SELECT id, situacao FROM central.alerta_da_fazenda
     EXCEPT SELECT id, situacao FROM alertas_antes_do_desligamento)
    UNION ALL
    (SELECT id, situacao FROM alertas_antes_do_desligamento
     EXCEPT SELECT id, situacao FROM central.alerta_da_fazenda)
  ) AS mudancas));

INSERT INTO central.insumo_fazenda (id, fazenda_id, nome, tipo)
VALUES ('cf500000-0000-0000-0000-000000000001', :'faz_a', 'Vacina D2.4', 'sanidade');
INSERT INTO central.documento (id, fazenda_id, tipo, ano, estado)
VALUES ('cf500000-0000-0000-0000-000000000002', :'faz_a', 'calendario_sanitario', 2026, 'rascunho');
INSERT INTO central.documento_versao (id, fazenda_id, documento_id, numero, estado, regra_versao)
VALUES ('cf500000-0000-0000-0000-000000000003', :'faz_a', 'cf500000-0000-0000-0000-000000000002', 1, 'rascunho', 'contrato');
INSERT INTO central.calendario_sanitario_item (id, fazenda_id, documento_versao_id, categoria_id, mes, produto_id,
  dose, unidade_dose, obrigatorio)
VALUES ('cf500000-0000-0000-0000-000000000005', :'faz_a', 'cf500000-0000-0000-0000-000000000003',
  (SELECT id FROM central.categoria_animal_vigente WHERE codigo = 'garrote'), 11,
  'cf500000-0000-0000-0000-000000000001', 5, 'ml', true);
UPDATE central.documento_versao
SET estado = 'publicada', vigente_desde = '2026-01-01', publicado_por = :'cons', publicado_em = now()
WHERE id = 'cf500000-0000-0000-0000-000000000003';
UPDATE central.documento
SET estado = 'publicado', versao_publicada_id = 'cf500000-0000-0000-0000-000000000003'
WHERE id = 'cf500000-0000-0000-0000-000000000002';
INSERT INTO central.documento_versao (id, fazenda_id, documento_id, numero, estado, regra_versao)
VALUES ('cf500000-0000-0000-0000-000000000004', :'faz_a', 'cf500000-0000-0000-0000-000000000002', 2, 'rascunho', 'contrato');
INSERT INTO central.calendario_sanitario_item (id, fazenda_id, documento_versao_id, categoria_id, mes, produto_id,
  dose, unidade_dose, obrigatorio) VALUES
  ('cf500000-0000-0000-0000-000000000006', :'faz_a', 'cf500000-0000-0000-0000-000000000004',
    (SELECT id FROM central.categoria_animal_vigente WHERE codigo = 'garrote'), 11,
    'cf500000-0000-0000-0000-000000000001', 5, 'ml', true),
  ('cf500000-0000-0000-0000-000000000007', :'faz_a', 'cf500000-0000-0000-0000-000000000004',
    (SELECT id FROM central.categoria_animal_vigente WHERE codigo = 'garrote'), 10,
    'cf500000-0000-0000-0000-000000000001', 5, 'ml', true);
INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, sincronizado_em, autor_id, origem,
  payload, payload_versao, situacao, regra_versao)
VALUES ('cf500000-0000-0000-0000-000000000008', :'faz_a', 'aplicacao_sanitaria', '2026-11-15',
  '2026-11-15T12:00:00Z', '2026-11-15T12:00:00Z', :'cons', 'app_campo',
  '{"itemId": "cf500000-0000-0000-0000-000000000005"}'::jsonb, 1, 'aceito', 'contrato');
SELECT pg_temp.confere('D2.4 · a aplicação da v1 casa com a chave natural da v2', '1',
  (SELECT count(*)::text FROM central.chaves_sanitarias_aplicadas(:'faz_a', 2026) a
   WHERE a.categoria_id = (SELECT id FROM central.categoria_animal_vigente WHERE codigo = 'garrote')
     AND a.produto_id = 'cf500000-0000-0000-0000-000000000001' AND a.mes = 11));
SELECT pg_temp.confere('D2.4 · o item novo ou mudado de mês não herda a aplicação', '0',
  (SELECT count(*)::text FROM central.chaves_sanitarias_aplicadas(:'faz_a', 2026) a
   WHERE a.categoria_id = (SELECT id FROM central.categoria_animal_vigente WHERE codigo = 'garrote')
     AND a.produto_id = 'cf500000-0000-0000-0000-000000000001' AND a.mes = 10));
INSERT INTO central.padrao_versao (id, tipo, numero)
VALUES ('cf400000-0000-0000-0000-000000000001', 'alertas',
  (SELECT coalesce(max(numero), 0) + 1 FROM central.padrao_versao WHERE tipo = 'alertas'));
INSERT INTO central.padrao_documento (id, padrao_versao_id, padrao_tipo, conteudo)
VALUES ('cf400000-0000-0000-0000-000000000002', 'cf400000-0000-0000-0000-000000000001', 'alertas',
  '{"tipo": "alertas", "itens": [{"id": "mortalidade", "limite": "> 100 % ao ano (12 meses)"},
    {"id": "estoque", "limite": "dura < 1000 dias"}]}'::jsonb);
UPDATE central.padrao_versao
SET estado = 'publicada', vigente_desde = (current_date + interval '1 year')::date, publicado_por = :'cons', publicado_em = now()
WHERE id = 'cf400000-0000-0000-0000-000000000001';
SELECT central.registrar_ajuste_dos_alertas_da_fazenda(:'faz_a', '{"mortalidade.percentual": 1000}',
  'Contrato D2.3', :'cons');
SELECT pg_temp.confere('D2.3 · o ajuste usa a versão vigente, não a publicada futura',
  (SELECT id::text FROM central.padrao_versao_vigente WHERE tipo = 'alertas'),
  (SELECT padrao_versao_id::text FROM central.padrao_ajuste_fazenda
   WHERE fazenda_id = :'faz_a' AND chave = 'mortalidade.percentual' AND ativo));

INSERT INTO central.padrao_versao (id, tipo, numero)
VALUES ('cf400000-0000-0000-0000-000000000003', 'alertas',
  (SELECT coalesce(max(numero), 0) + 1 FROM central.padrao_versao WHERE tipo = 'alertas'));
INSERT INTO central.padrao_documento (id, padrao_versao_id, padrao_tipo, conteudo)
VALUES ('cf400000-0000-0000-0000-000000000004', 'cf400000-0000-0000-0000-000000000003', 'alertas',
  '{"tipo": "alertas", "itens": [{"id": "mortalidade", "limite": "> 100 % ao ano (12 meses)"},
    {"id": "estoque", "limite": "dura < 10 dias"}]}'::jsonb);
UPDATE central.padrao_versao
SET estado = 'publicada', vigente_desde = (now() AT TIME ZONE 'America/Cuiaba')::date,
  publicado_por = :'cons', publicado_em = now()
WHERE id = 'cf400000-0000-0000-0000-000000000003';
SELECT pg_temp.confere('D2.3.1 · a versão que começa hoje é a vigente',
  'cf400000-0000-0000-0000-000000000003',
  (SELECT id::text FROM central.padrao_versao_vigente WHERE tipo = 'alertas'));
SELECT central.registrar_ajuste_dos_alertas_da_fazenda(:'faz_a', '{"mortalidade.percentual": 0.1}',
  'Contrato D2.3.1', :'cons');
SELECT pg_temp.confere('D2.3.1 · o ajuste novo usa a versão que começou hoje',
  'cf400000-0000-0000-0000-000000000003',
  (SELECT padrao_versao_id::text FROM central.padrao_ajuste_fazenda
   WHERE fazenda_id = :'faz_a' AND chave = 'mortalidade.percentual' AND ativo));

\ir replica_local/fim.sql
