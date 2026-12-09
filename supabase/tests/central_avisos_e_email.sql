BEGIN;

\set u1    'f9000000-0000-0000-0000-0000000000a1'
\set u2    'f9000000-0000-0000-0000-0000000000a2'
\set cons  'f9000000-0000-0000-0000-0000000000c1'
\set u3    'f9000000-0000-0000-0000-0000000000a3'
\set cli   'f9100000-0000-0000-0000-0000000000a1'
\set faz   'f9200000-0000-0000-0000-0000000000a1'
\set acao  'f9300000-0000-0000-0000-0000000000a1'
\set fato  'f9400000-0000-0000-0000-0000000000a1'
\set padrao 'f9500000-0000-0000-0000-0000000000a1'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;

CREATE FUNCTION pg_temp.como(p_uid uuid) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
$$;

GRANT EXECUTE ON FUNCTION pg_temp.confere(text, text, text), pg_temp.como(uuid) TO authenticated, service_role;

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES
  (:'u1', 'u1@avisos.teste', now()),
  (:'u2', 'u2@avisos.teste', now()),
  (:'cons', 'cons@avisos.teste', now()),
  (:'u3', 'u3@avisos.teste', now());
INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'u1', 'Pessoa da fazenda', 'fazenda', false),
  (:'u2', 'Outra pessoa da fazenda', 'fazenda', false),
  (:'cons', 'Consultora', 'maxima', false),
  (:'u3', 'Pessoa da carga', 'fazenda', false);
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli', 'Cliente dos avisos', '11222333000181', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso) VALUES
  (:'faz', :'cli', 'Fazenda dos avisos', 'Cáceres', 'MT', 'America/Cuiaba');
INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil) VALUES
  (gen_random_uuid(), :'u1', :'faz', 'vaqueiro'),
  (gen_random_uuid(), :'u2', :'faz', 'vaqueiro');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem) VALUES
  (gen_random_uuid(), :'u1', :'faz', 'usuario_fazenda', 'usuario_fazenda'),
  (gen_random_uuid(), :'u2', :'faz', 'usuario_fazenda', 'usuario_fazenda'),
  (gen_random_uuid(), :'cons', :'faz', 'consultor_responsavel', 'atribuicao_cliente');
INSERT INTO central.equipe_maxima (id, usuario_id, papel, ativo) VALUES
  (gen_random_uuid(), :'cons', 'consultor', true);
INSERT INTO central.preferencia_do_usuario (id, usuario_id, versao, tema, fotos_so_no_wifi, canais) VALUES
  (:'u1', :'u1', 1, 'aparelho', true, '{"alerta": ["central", "email"]}'::jsonb);

SELECT central.avisar_com_ocorrencia(ARRAY[:'u1']::uuid[], :'faz', 'lembrete_do_dia', :'acao', '2026-12-09', 'info',
  'Lembrete do dia', 'Distribuição de hoje', 'lembrete');
SELECT central.avisar_com_ocorrencia(ARRAY[:'u1']::uuid[], :'faz', 'lembrete_do_dia', :'acao', '2026-12-09', 'info',
  'Lembrete do dia', 'Distribuição de hoje', 'lembrete');
SELECT central.avisar_com_ocorrencia(ARRAY[:'u1']::uuid[], :'faz', 'lembrete_do_dia', :'acao', '2026-12-10', 'info',
  'Lembrete do dia', 'Distribuição de hoje', 'lembrete');
SELECT pg_temp.confere('D-194 · o lembrete do dia se repete em dias diferentes e não duplica no mesmo dia', '2',
  (SELECT count(*)::text FROM central.aviso_do_usuario WHERE usuario_id = :'u1' AND origem = 'lembrete_do_dia'));

SELECT central.avisar_com_ocorrencia(ARRAY[:'u1']::uuid[], :'faz', 'alerta', :'fato', 'aberto', 'danger',
  'Mortalidade acima do normal', '6 mortes em 10 dias', 'alerta');
SELECT central.avisar_com_ocorrencia(ARRAY[:'u1']::uuid[], :'faz', 'alerta', :'fato', 'reaberto', 'danger',
  'Mortalidade acima do normal', '6 mortes em 10 dias', 'alerta');
SELECT pg_temp.confere('D-192 · o alerta reaberto cria um aviso novo', '2',
  (SELECT count(*)::text FROM central.aviso_do_usuario WHERE usuario_id = :'u1' AND origem = 'alerta'));

SELECT central.avisar_com_ocorrencia(ARRAY[:'u1']::uuid[], :'faz', 'nps', :'fato', 'nps:1', 'info', 'NPS', 'Responda', 'nps');
SELECT central.avisar_com_ocorrencia(ARRAY[:'u1']::uuid[], :'faz', 'transferencia_a_receber', :'fato', 'tr:1', 'warning',
  'Transferência', 'Receba o lote', 'transferencia');
SELECT central.avisar_com_ocorrencia(ARRAY[:'u1']::uuid[], :'faz', 'extrato_de_despesas', :'fato', 'ex:1', 'info',
  'Extrato', 'Extrato do mês', 'extrato');
SELECT central.avisar_com_ocorrencia(ARRAY[:'u1']::uuid[], :'faz', 'resposta_do_suporte', :'fato', 'su:1', 'info',
  'Resposta do suporte', 'Chamado respondido', 'suporte');
SELECT central.avisar_com_ocorrencia(ARRAY[:'u1']::uuid[], :'faz', 'acao_atribuida_ou_vencendo', :'fato', 'ac:1', 'info',
  'Ação atribuída', 'Reformar cocho', 'acao');
SELECT central.avisar_com_ocorrencia(ARRAY[:'u1']::uuid[], :'faz', 'codigo_provisorio', :'fato', 'cp:1', 'warning',
  'Código provisório', 'Cinco erros seguidos', 'codigo');
SELECT pg_temp.confere('D-194 · os tipos novos do CHECK são aceitos', '6',
  (SELECT count(*)::text FROM central.aviso_do_usuario
   WHERE usuario_id = :'u1' AND origem IN ('nps', 'transferencia_a_receber', 'extrato_de_despesas',
     'resposta_do_suporte', 'acao_atribuida_ou_vencendo', 'codigo_provisorio')));

SELECT pg_temp.confere('debug · cons existe', 'true',
  (SELECT (count(*) = 1)::text FROM central.usuario WHERE id = :'cons'));
SELECT pg_temp.confere('debug · vínculos do cons (todos)', '1',
  (SELECT count(*)::text FROM central.vinculo_fazenda WHERE usuario_id = :'cons'));
SELECT pg_temp.confere('debug · vínculo do cons', '1',
  (SELECT count(*)::text FROM central.vinculo_fazenda
   WHERE usuario_id = :'cons' AND fazenda_id = :'faz' AND papel_vinculo = 'consultor_responsavel'));
SELECT pg_temp.confere('debug · pessoas do papel', '1',
  (SELECT count(*)::text FROM unnest(central.pessoas_da_fazenda_com_papel(:'faz', ARRAY['consultor_responsavel'], '{}'))));
INSERT INTO central.fato_de_aviso (id, fazenda_id, tipo, ocorrencia, origem_id, papeis_destinatarios, perfis_destinatarios,
  gravidade, titulo, texto)
VALUES (:'fato', :'faz', 'transferencia_sem_resposta', 'transferencia:2026-12-09', :'acao',
  ARRAY['consultor_responsavel'], '{}', 'atencao', 'Transferência sem resposta', 'Responda a transferência');
SELECT pg_temp.confere('D-151 · o fato de transferência vira aviso para o consultor', '1|transferencia_a_receber',
  (SELECT count(*)::text || '|' || min(origem) FROM central.aviso_do_usuario
   WHERE usuario_id = :'cons' AND origem = 'transferencia_a_receber'));

INSERT INTO central.padrao_versao (id, tipo, numero, estado, vigente_desde, publicado_em, publicado_por)
VALUES (:'padrao', 'categorias', 999, 'publicada', current_date, now(), :'cons');
SELECT pg_temp.confere('D-047 · publicar um padrão cria o aviso para os consultores', '1|padrao_publicado',
  (SELECT count(*)::text || '|' || min(origem) FROM central.aviso_do_usuario
   WHERE usuario_id = :'cons' AND origem = 'padrao_publicado'));

INSERT INTO central.entrega_do_aviso (id, aviso_id, canal, situacao, enviado_em)
SELECT gen_random_uuid(), a.id, 'email', 'entregue', now() FROM central.aviso_do_usuario a
WHERE a.usuario_id = :'u1' AND a.origem = 'alerta' LIMIT 1;

INSERT INTO central.aviso_do_usuario (usuario_id, origem, origem_id, ocorrencia, gravidade, titulo, texto, assunto)
SELECT :'u3', 'nps', gen_random_uuid(), 'carga:' || g, 'info', 'Carga ' || g, 'texto', 'nps'
FROM generate_series(1, 200) g;
INSERT INTO central.entrega_do_aviso (aviso_id, canal, situacao, tentativas, enviado_em)
SELECT a.id, c.canal, 'entregue', 1, now()
FROM central.aviso_do_usuario a CROSS JOIN (VALUES ('central'), ('email')) c(canal)
WHERE a.usuario_id = :'u3';
INSERT INTO central.aviso_do_usuario (usuario_id, origem, origem_id, ocorrencia, gravidade, titulo, texto, assunto)
VALUES (:'u3', 'nps', gen_random_uuid(), 'novo', 'info', 'Aviso novo', 'texto', 'nps');
SELECT pg_temp.confere(
  'D-194 · mais de 200 avisos entregues não escondem o aviso novo',
  'true|false|1',
  (EXISTS (SELECT 1 FROM central.avisos_pendentes(1000) j WHERE j ->> 'titulo' = 'Aviso novo'))::text
  || '|' || (EXISTS (SELECT 1 FROM central.avisos_pendentes(1000) j WHERE j ->> 'titulo' LIKE 'Carga %'))::text
  || '|' || (SELECT count(*)::text FROM central.avisos_pendentes(1000) j WHERE j ->> 'usuario_id' = :'u3'));

RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'u1');
SELECT pg_temp.confere('T-112 · a RLS mostra a cada pessoa só os próprios avisos', '10|0',
  (SELECT count(*)::text FROM central.aviso_do_usuario WHERE usuario_id = :'u1')
  || '|' || (SELECT count(*)::text FROM central.aviso_do_usuario WHERE usuario_id = :'u2'));

SELECT pg_temp.confere('D-194 · a entrega por canal fica registrada e visível para o dono do aviso', '1',
  (SELECT count(*)::text FROM central.entrega_do_aviso));

RESET ROLE;
\ir replica_local/fim.sql
