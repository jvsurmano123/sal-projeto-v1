BEGIN;

\set vaq     'f0000000-0000-0000-0000-00000000c0a1'
\set adm     'f0000000-0000-0000-0000-00000000c0a2'
\set adm_b   'f0000000-0000-0000-0000-00000000c0b1'
\set ex      'f0000000-0000-0000-0000-00000000c0e1'
\set outro   'f0000000-0000-0000-0000-00000000c0a3'
\set cons    'f0000000-0000-0000-0000-00000000c0d1'
\set cli_a   'f1000000-0000-0000-0000-00000000c0a1'
\set cli_b   'f1000000-0000-0000-0000-00000000c0b1'
\set faz_a   'f2000000-0000-0000-0000-00000000c0a1'
\set faz_b   'f2000000-0000-0000-0000-00000000c0b1'
\set ret_a   'f3000000-0000-0000-0000-00000000c0a1'
\set ret_b   'f3000000-0000-0000-0000-00000000c0b1'
\set ret_c   'f3000000-0000-0000-0000-00000000c0c1'
\set pas_a   'f4000000-0000-0000-0000-00000000c0a1'
\set ev_1    'f6000000-0000-0000-0000-00000000c001'
\set ev_2    'f6000000-0000-0000-0000-00000000c002'
\set ev_3    'f6000000-0000-0000-0000-00000000c003'
\set ev_4    'f6000000-0000-0000-0000-00000000c004'
\set ev_5    'f6000000-0000-0000-0000-00000000c005'
\set ev_6    'f6000000-0000-0000-0000-00000000c006'
\set ev_7    'f6000000-0000-0000-0000-00000000c007'
\set ev_8    'f6000000-0000-0000-0000-00000000c008'
\set ev_9    'f6000000-0000-0000-0000-00000000c009'
\set ev_10   'f6000000-0000-0000-0000-00000000c010'
\set ev_11   'f6000000-0000-0000-0000-00000000c011'
\set ev_12   'f6000000-0000-0000-0000-00000000c012'
\set ev_13   'f6000000-0000-0000-0000-00000000c013'
\set ev_14   'f6000000-0000-0000-0000-00000000c014'
\set ev_15   'f6000000-0000-0000-0000-00000000c015'
\set ev_16   'f6000000-0000-0000-0000-00000000c016'
\set ev_17   'f6000000-0000-0000-0000-00000000c017'
\set acao_avulsa 'f6000000-0000-0000-0000-00000000c0f1'
\set ev_18   'f6000000-0000-0000-0000-00000000c018'
\set ev_19   'f6000000-0000-0000-0000-00000000c019'
\set segredo_hash 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'
\set segredo_errado 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;

CREATE FUNCTION pg_temp.como(p_uid uuid) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'session_id', p_uid, 'role', 'authenticated')::text, true);
$$;

CREATE FUNCTION pg_temp.tenta(p_sql text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE p_sql;
  RETURN 'ok';
EXCEPTION WHEN others THEN
  RETURN SQLSTATE;
END $$;

CREATE FUNCTION pg_temp.chuva(
  p_id uuid, p_fazenda uuid, p_mm numeric, p_versoes jsonb DEFAULT '{}',
  p_dia date DEFAULT (now() AT TIME ZONE 'America/Cuiaba')::date,
  p_registrado_em timestamptz DEFAULT now()
) RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_object('id', p_id, 'fazendaId', p_fazenda, 'tipo', 'chuva', 'diaFato', p_dia,
    'registradoEm', to_char(p_registrado_em AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'payloadVersao', 3, 'regraVersao', '1', 'versoesConhecidas', p_versoes,
    'payload', jsonb_build_object('retiroId', p_fazenda, 'leituras', jsonb_build_array(jsonb_build_object('pluviometroId', p_fazenda, 'milimetros', p_mm))));
$$;

CREATE FUNCTION pg_temp.seq(p_fazenda uuid) RETURNS bigint LANGUAGE sql AS $$
  SELECT coalesce(max(a.sequencia), 0) FROM central.evento_agregado a WHERE a.fazenda_id = p_fazenda;
$$;

GRANT EXECUTE ON FUNCTION pg_temp.confere(text, text, text), pg_temp.como(uuid), pg_temp.tenta(text),
  pg_temp.chuva(uuid, uuid, numeric, jsonb, date, timestamptz), pg_temp.seq(uuid) TO authenticated, service_role;

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES
  (:'vaq', 'vaq@campo.teste', now()),
  (:'adm', 'adm@campo.teste', now()),
  (:'adm_b', 'admb@campo.teste', now()),
  (:'outro', 'outro@campo.teste', now()),
  (:'ex', 'ex@campo.teste', now()),
  (:'cons', 'cons@campo.teste', now());
INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'vaq', 'Vaqueiro da Boa Vista', 'fazenda', false),
  (:'adm', 'Admin da Boa Vista', 'fazenda', false),
  (:'adm_b', 'Admin da Santa Rita', 'fazenda', false),
  (:'outro', 'Outro Capataz da Boa Vista', 'fazenda', false),
  (:'ex', 'Sem Vínculo', 'fazenda', false),
  (:'cons', 'Consultor de outra carteira', 'maxima', false);

INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli_a', 'Agropecuária Boa Vista Ltda', '11222333000181', 'juridica'),
  (:'cli_b', 'João da Silva', '12345678909', 'fisica');
INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso) VALUES
  (:'faz_a', :'cli_a', 'Fazenda Boa Vista', 'Cáceres', 'MT', 'America/Cuiaba'),
  (:'faz_b', :'cli_b', 'Fazenda Santa Rita', 'Rio Verde', 'GO', 'America/Sao_Paulo');
INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil) VALUES
  (gen_random_uuid(), :'vaq', :'faz_a', 'vaqueiro'),
  (gen_random_uuid(), :'adm', :'faz_a', 'admin'),
  (gen_random_uuid(), :'adm_b', :'faz_b', 'admin'),
  (gen_random_uuid(), :'outro', :'faz_a', 'capataz');
INSERT INTO central.equipe_maxima (id, usuario_id, papel, ativo)
VALUES (gen_random_uuid(), :'cons', 'consultor', true);
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem) VALUES
  (gen_random_uuid(), :'vaq', :'faz_a', 'usuario_fazenda', 'usuario_fazenda'),
  (gen_random_uuid(), :'adm', :'faz_a', 'usuario_fazenda', 'usuario_fazenda'),
  (gen_random_uuid(), :'adm_b', :'faz_b', 'usuario_fazenda', 'usuario_fazenda'),
  (gen_random_uuid(), :'outro', :'faz_a', 'usuario_fazenda', 'usuario_fazenda'),
  (gen_random_uuid(), :'cons', :'faz_b', 'consultor_responsavel', 'atribuicao_cliente');
INSERT INTO central.retiro (id, fazenda_id, nome) VALUES (:'ret_a', :'faz_a', 'Sede'), (:'ret_c', :'faz_a', 'Retiro C'), (:'ret_b', :'faz_b', 'Córrego');

INSERT INTO central.acao_do_plano (id, fazenda_id, versao, titulo, detalhe, area, prioridade, origem, prazo, responsavel_id,
  situacao, criada_por)
VALUES (:'acao_avulsa', :'faz_a', 1, 'Ação avulsa', '', 'pastagem', 'media', 'avulsa', current_date, :'vaq', 'aberta', :'vaq');
SELECT pg_temp.confere('D-955 · ação avulsa fica sem retiro', '-', (SELECT coalesce(retiro_id::text, '-') FROM central.acao_do_plano WHERE id = :'acao_avulsa'));

INSERT INTO central.acao_do_plano (id, fazenda_id, versao, titulo, detalhe, area, prioridade, origem, prazo, responsavel_id,
  situacao, criada_por, retiro_id)
VALUES (gen_random_uuid(), :'faz_a', 1, 'Ação do retiro', '', 'pastagem', 'media', 'avulsa', current_date, :'vaq', 'aberta', :'vaq', :'ret_a');

UPDATE central.usuario_fazenda SET retiros = ARRAY[:'ret_a']::uuid[]
WHERE usuario_id = :'outro' AND fazenda_id = :'faz_a';

INSERT INTO central.acao_do_plano (id, fazenda_id, versao, titulo, detalhe, area, prioridade, origem, prazo, responsavel_id,
  situacao, criada_por, retiro_id)
VALUES (gen_random_uuid(), :'faz_a', 1, 'Ação do capataz', '', 'pastagem', 'media', 'avulsa', current_date, :'outro', 'aberta', :'vaq', :'ret_a'),
  (gen_random_uuid(), :'faz_a', 1, 'Ação de outro retiro', '', 'pastagem', 'media', 'avulsa', current_date, :'vaq', 'aberta', :'vaq', :'ret_c');
SELECT pg_temp.confere('D-955 · ação guarda o retiro quando a origem tem retiro', :'ret_a',
  (SELECT retiro_id::text FROM central.acao_do_plano WHERE titulo = 'Ação do retiro'));

SELECT pg_temp.como(:'adm');
SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('D-955 · o pacote do campo leva o retiro da ação', :'ret_a',
  (SELECT a ->> 'retiroId' FROM jsonb_array_elements(central.acoes_do_campo(:'faz_a', 'America/Cuiaba')) a
   WHERE a ->> 'titulo' = 'Ação do retiro'));
RESET ROLE;
SET LOCAL ROLE service_role;

SELECT pg_temp.confere('D-955 · ação com retiro inexistente é recusada', '23503', pg_temp.tenta(format($s$
  INSERT INTO central.acao_do_plano (id, fazenda_id, versao, titulo, detalhe, area, prioridade, origem, prazo, responsavel_id,
    situacao, criada_por, retiro_id)
  VALUES (gen_random_uuid(), %L, 1, 'Ação sem retiro', '', 'pastagem', 'media', 'avulsa', current_date, %L, 'aberta', %L, gen_random_uuid())
$s$, :'faz_a', :'vaq', :'vaq')));
INSERT INTO central.pasto (id, fazenda_id, retiro_id, nome, area_oficial_ha) VALUES
  (:'pas_a', :'faz_a', :'ret_a', 'Pasto da Aroeira', 40);

SET LOCAL ROLE service_role;

SELECT pg_temp.confere('D-713 · primeiro envio grava o lançamento aceito', 'aceito|false',
  (SELECT r ->> 'situacao' || '|' || (r ->> 'repetido') FROM central.gravar_lancamento_do_campo(
    pg_temp.chuva(:'ev_1', :'faz_a', 12), :'vaq', 'aparelho-a', 'aceito', NULL, ARRAY['retiro:' || :'ret_a'], '{}', pg_temp.seq(:'faz_a')) r));

SELECT pg_temp.confere('D-897 · reenvio do mesmo lançamento não duplica', 'aceito|true|1',
  (SELECT r ->> 'situacao' || '|' || (r ->> 'repetido') FROM central.gravar_lancamento_do_campo(
    pg_temp.chuva(:'ev_1', :'faz_a', 12), :'vaq', 'aparelho-a', 'aceito', NULL, ARRAY['retiro:' || :'ret_a'], '{}', pg_temp.seq(:'faz_a')) r)
  || '|' || (SELECT count(*)::text FROM central.evento WHERE id = :'ev_1'));

SELECT pg_temp.confere('ENG-090 · mesma chave com outro conteúdo é recusada', '23505',
  pg_temp.tenta(format($s$SELECT central.gravar_lancamento_do_campo(pg_temp.chuva(%L, %L, 99), %L, 'aparelho-a', 'aceito',
    NULL, ARRAY['retiro:' || %L], '{}', 1)$s$, :'ev_1', :'faz_a', :'vaq', :'ret_a')));

SELECT pg_temp.confere('sequência velha pede para refazer com a foto nova', 'refazer|0',
  (SELECT r ->> 'situacao' FROM central.gravar_lancamento_do_campo(
    pg_temp.chuva(:'ev_2', :'faz_a', 5), :'vaq', 'aparelho-b', 'aceito', NULL, ARRAY['retiro:' || :'ret_a'], '{}', pg_temp.seq(:'faz_a') - 1) r)
  || '|' || (SELECT count(*)::text FROM central.evento WHERE id = :'ev_2'));

CREATE TEMP TABLE passo (nome text, r jsonb) ON COMMIT DROP;
GRANT ALL ON passo TO authenticated, service_role;

INSERT INTO passo SELECT 'revisao', central.gravar_lancamento_do_campo(
  pg_temp.chuva(:'ev_2', :'faz_a', 5), :'vaq', 'aparelho-b', 'aceito', NULL, ARRAY['retiro:' || :'ret_a'], '{}', pg_temp.seq(:'faz_a'));
SELECT pg_temp.confere('D-206 · outro aparelho que não conhecia a versão vai para revisão', 'em_revisao|1',
  (SELECT r ->> 'situacao' FROM passo WHERE nome = 'revisao')
  || '|' || (SELECT count(*)::text FROM central.evento_revisao WHERE evento_id = :'ev_2'));

SELECT pg_temp.confere('D-206 · quem conhecia a versão atual entra direto', 'aceito',
  (SELECT r ->> 'situacao' FROM central.gravar_lancamento_do_campo(
    pg_temp.chuva(:'ev_3', :'faz_a', 7, jsonb_build_object('retiro:' || :'ret_a', 1)), :'vaq', 'aparelho-b', 'aceito', NULL,
    ARRAY['retiro:' || :'ret_a'], '{}', pg_temp.seq(:'faz_a')) r));

INSERT INTO passo SELECT 'decisao', central.decidir_lancamento_do_campo(:'ev_2', :'faz_a', :'adm', 'aprovado', NULL,
  ARRAY['retiro:' || :'ret_a'], '{}', pg_temp.seq(:'faz_a'), now());
SELECT pg_temp.confere('D-206 · decidir a revisão aceita o lançamento e fecha a revisão', 'aceito|aceito|aceito',
  (SELECT r ->> 'situacao' FROM passo WHERE nome = 'decisao')
  || '|' || (SELECT situacao FROM central.evento WHERE id = :'ev_2')
  || '|' || (SELECT resolucao FROM central.evento_revisao WHERE evento_id = :'ev_2'));

SELECT pg_temp.confere('decidir de novo não reaplica', 'true',
  (SELECT r ->> 'repetido' FROM central.decidir_lancamento_do_campo(:'ev_2', :'faz_a', :'adm', 'aprovado', NULL,
    ARRAY['retiro:' || :'ret_a'], '{}', pg_temp.seq(:'faz_a'), now()) r));

INSERT INTO central.aparelho_da_pessoa (aparelho_id, usuario_id, fazenda_id, registrado_em, segredo_hash) VALUES
  ('aparelho-x', :'outro', :'faz_a', now() - interval '1 hour', :'segredo_hash'),
  ('aparelho-x', :'adm', :'faz_a', now() - interval '1 hour', :'segredo_hash'),
  ('aparelho-z', :'outro', :'faz_a', now() + interval '1 hour', :'segredo_hash'),
  ('aparelho-z', :'adm', :'faz_a', now() - interval '1 hour', :'segredo_hash'),
  ('aparelho-w', :'outro', :'faz_a', now() - interval '1 hour', :'segredo_hash'),
  ('aparelho-w', :'adm', :'faz_a', now() - interval '1 hour', :'segredo_hash'),
  ('aparelho-v', :'adm_b', :'faz_a', now() - interval '1 hour', :'segredo_hash'),
  ('aparelho-v', :'adm', :'faz_a', now() - interval '1 hour', :'segredo_hash'),
  ('aparelho-u', :'outro', :'faz_a', now() - interval '1 hour', :'segredo_hash'),
  ('aparelho-u', :'adm', :'faz_a', now() - interval '1 hour', :'segredo_hash'),
  ('aparelho-s', :'outro', :'faz_a', now() - interval '1 hour', :'segredo_hash'),
  ('aparelho-s', :'adm', :'faz_a', now() - interval '1 hour', :'segredo_hash');

INSERT INTO passo SELECT 'ev_4', central.gravar_lancamento_do_campo_em_nome(
  pg_temp.chuva(:'ev_4', :'faz_a', 4, jsonb_build_object('retiro:' || :'ret_a', 3)), :'outro', :'adm', 'aparelho-x', 'aceito', NULL,
  ARRAY['retiro:' || :'ret_a'], '{}', :'segredo_hash', pg_temp.seq(:'faz_a'));
SELECT pg_temp.confere('D-987 · o primeiro envio do autor do aparelho é aceito', 'aceito|false',
  (SELECT r ->> 'situacao' || '|' || (r ->> 'repetido') FROM passo WHERE nome = 'ev_4'));

SELECT pg_temp.confere('D-987 · autor com o par registrado antes do lançamento entra',
  'aceito|-|1|' || :'outro',
  (SELECT coalesce(r ->> 'situacao', 'nulo') || '|' || coalesce(r ->> 'erro', '-')
   FROM central.gravar_lancamento_do_campo_em_nome(
    pg_temp.chuva(:'ev_4', :'faz_a', 4, jsonb_build_object('retiro:' || :'ret_a', 3)), :'outro', :'adm', 'aparelho-x', 'aceito', NULL,
    ARRAY['retiro:' || :'ret_a'], '{}', :'segredo_hash', pg_temp.seq(:'faz_a')) r)
  || '|' || (SELECT count(*)::text FROM central.evento WHERE id = :'ev_4')
  || '|' || (SELECT coalesce(autor_id::text, '-') FROM central.evento WHERE id = :'ev_4'));

SELECT pg_temp.confere('D-987 · sem o par no aparelho o lançamento é recusado', 'recusado|autor_fora_do_aparelho|0',
  (SELECT r ->> 'situacao' || '|' || (r ->> 'erro') FROM central.gravar_lancamento_do_campo_em_nome(
    pg_temp.chuva(:'ev_5', :'faz_a', 5), :'outro', :'adm', 'aparelho-y', 'aceito', NULL,
    ARRAY['retiro:' || :'ret_a'], '{}', :'segredo_hash', pg_temp.seq(:'faz_a')) r)
  || '|' || (SELECT count(*)::text FROM central.evento WHERE id = :'ev_5'));

SELECT pg_temp.confere('D-987 · par registrado depois do lançamento não vale', 'recusado|autor_fora_do_aparelho|0',
  (SELECT r ->> 'situacao' || '|' || (r ->> 'erro') FROM central.gravar_lancamento_do_campo_em_nome(
    pg_temp.chuva(:'ev_6', :'faz_a', 6), :'outro', :'adm', 'aparelho-z', 'aceito', NULL,
    ARRAY['retiro:' || :'ret_a'], '{}', :'segredo_hash', pg_temp.seq(:'faz_a')) r)
  || '|' || (SELECT count(*)::text FROM central.evento WHERE id = :'ev_6'));

SELECT pg_temp.confere('D-987 · sem o segredo do aparelho o lançamento de outro autor é recusado', 'recusado|autor_fora_do_aparelho|0',
  (SELECT r ->> 'situacao' || '|' || (r ->> 'erro') FROM central.gravar_lancamento_do_campo_em_nome(
    pg_temp.chuva(:'ev_14', :'faz_a', 14), :'outro', :'adm', 'aparelho-u', 'aceito', NULL,
    ARRAY['retiro:' || :'ret_a'], '{}', NULL, pg_temp.seq(:'faz_a')) r)
  || '|' || (SELECT count(*)::text FROM central.evento WHERE id = :'ev_14'));

SELECT pg_temp.confere('D-987 · com o segredo errado o lançamento de outro autor é recusado', 'recusado|autor_fora_do_aparelho|0',
  (SELECT r ->> 'situacao' || '|' || (r ->> 'erro') FROM central.gravar_lancamento_do_campo_em_nome(
    pg_temp.chuva(:'ev_15', :'faz_a', 15), :'outro', :'adm', 'aparelho-s', 'aceito', NULL,
    ARRAY['retiro:' || :'ret_a'], '{}', :'segredo_errado', pg_temp.seq(:'faz_a')) r)
  || '|' || (SELECT count(*)::text FROM central.evento WHERE id = :'ev_15'));

UPDATE central.usuario SET ativo = false WHERE id = :'outro';
INSERT INTO passo SELECT 'ev_7', central.gravar_lancamento_do_campo_em_nome(
  pg_temp.chuva(:'ev_7', :'faz_a', 7), :'outro', :'adm', 'aparelho-w', 'aceito', NULL,
  ARRAY['retiro:' || :'ret_a'], '{}', :'segredo_hash', pg_temp.seq(:'faz_a'));
SELECT pg_temp.confere('D-986 · o primeiro envio do autor desativado vai para revisão', 'em_revisao|false',
  (SELECT r ->> 'situacao' || '|' || (r ->> 'repetido') FROM passo WHERE nome = 'ev_7'));
SELECT pg_temp.confere('D-986 · autor desativado com par válido vai para a revisão', 'em_revisao|-|1|invalido_no_servidor|autor_desativado',
  (SELECT coalesce(r ->> 'situacao', 'nulo') || '|' || coalesce(r ->> 'erro', '-')
   FROM central.gravar_lancamento_do_campo_em_nome(
    pg_temp.chuva(:'ev_7', :'faz_a', 7), :'outro', :'adm', 'aparelho-w', 'aceito', NULL,
    ARRAY['retiro:' || :'ret_a'], '{}', :'segredo_hash', pg_temp.seq(:'faz_a')) r)
  || '|' || (SELECT count(*)::text FROM central.evento WHERE id = :'ev_7')
  || '|' || (SELECT coalesce(motivo, '-') || '|' || coalesce(detalhe ->> 'motivo', '-') FROM central.evento_revisao WHERE evento_id = :'ev_7'));

INSERT INTO passo SELECT 'ev_17', central.gravar_lancamento_do_campo_em_nome(
  pg_temp.chuva(:'ev_17', :'faz_a', 17), :'outro', :'adm', 'aparelho-q', 'aceito', NULL,
  ARRAY['retiro:' || :'ret_a'], '{}', :'segredo_hash', pg_temp.seq(:'faz_a'));
SELECT pg_temp.confere('D-987 · autor desativado sem par vai para revisão em nome da sessão, com o autor declarado',
  'em_revisao|-|1|' || :'adm' || '|invalido_no_servidor|' || :'outro',
  (SELECT r ->> 'situacao' || '|' || coalesce(r ->> 'erro', '-') FROM passo WHERE nome = 'ev_17')
  || '|' || (SELECT count(*)::text FROM central.evento WHERE id = :'ev_17')
  || '|' || (SELECT autor_id::text FROM central.evento WHERE id = :'ev_17')
  || '|' || (SELECT coalesce(motivo, '-') FROM central.evento_revisao WHERE evento_id = :'ev_17')
  || '|' || (SELECT coalesce(detalhe ->> 'autor_declarado', '-') FROM central.evento_revisao WHERE evento_id = :'ev_17'));

SELECT pg_temp.confere('D-987 · autor inexistente sem par é recusado, não vai para revisão', 'recusado|autor_de_outra_fazenda|0',
  (SELECT r ->> 'situacao' || '|' || (r ->> 'erro') FROM central.gravar_lancamento_do_campo_em_nome(
    pg_temp.chuva(:'ev_18', :'faz_a', 18), 'f0000000-0000-4000-8000-0000000000ff', :'adm', 'aparelho-q', 'aceito', NULL,
    ARRAY['retiro:' || :'ret_a'], '{}', :'segredo_hash', pg_temp.seq(:'faz_a')) r)
  || '|' || (SELECT count(*)::text FROM central.evento WHERE id = :'ev_18'));

SELECT pg_temp.confere('D-987 · reenvio por outra pessoa com o mesmo autor declarado é repetido', 'em_revisao|true|1',
  (SELECT r ->> 'situacao' || '|' || (r ->> 'repetido') FROM central.gravar_lancamento_do_campo_em_nome(
    pg_temp.chuva(:'ev_17', :'faz_a', 17), :'outro', :'vaq', 'aparelho-q', 'aceito',
    jsonb_build_object('autor_declarado', :'outro'), ARRAY['retiro:' || :'ret_a'], '{}', :'segredo_hash', pg_temp.seq(:'faz_a')) r)
  || '|' || (SELECT count(*)::text FROM central.evento WHERE id = :'ev_17'));

SELECT pg_temp.confere('D-987 · reenvio com outro autor declarado é chave reutilizada', '23505',
  pg_temp.tenta(format($s$SELECT central.gravar_lancamento_do_campo_em_nome(%L::jsonb, %L, %L, 'aparelho-q', 'aceito', %L::jsonb, ARRAY['retiro:' || %L], '{}', %L, %s)$s$,
    pg_temp.chuva(:'ev_17', :'faz_a', 17)::text, :'adm', :'vaq', jsonb_build_object('autor_declarado', :'adm')::text, :'ret_a', :'segredo_hash', pg_temp.seq(:'faz_a'))));

UPDATE central.usuario SET ativo = false WHERE id = :'adm_b';
SELECT pg_temp.confere('D-987 · autor desativado de outra fazenda é recusado antes da troca', 'recusado|autor_de_outra_fazenda|0',
  (SELECT r ->> 'situacao' || '|' || (r ->> 'erro') FROM central.gravar_lancamento_do_campo_em_nome(
    pg_temp.chuva(:'ev_19', :'faz_a', 19), :'adm_b', :'adm', 'aparelho-q', 'aceito',
    jsonb_build_object('autor_declarado', :'adm_b'), ARRAY['retiro:' || :'ret_a'], '{}', :'segredo_hash', pg_temp.seq(:'faz_a')) r)
  || '|' || (SELECT count(*)::text FROM central.evento WHERE id = :'ev_19'));
UPDATE central.usuario SET ativo = true WHERE id = :'adm_b';

UPDATE central.usuario SET ativo = true WHERE id = :'outro';

INSERT INTO central.aparelho_da_pessoa (aparelho_id, usuario_id, fazenda_id, registrado_em, segredo_hash)
VALUES ('aparelho-t', :'outro', :'faz_a', now() - interval '1 hour', :'segredo_hash'),
  ('aparelho-t', :'adm', :'faz_a', now() - interval '1 hour', :'segredo_hash');
UPDATE central.usuario SET ativo = false WHERE id = :'outro';
INSERT INTO passo SELECT 'ev_13', central.gravar_lancamento_do_campo_em_nome(
  pg_temp.chuva(:'ev_13', :'faz_a', 13, '{}', (now() AT TIME ZONE 'America/Cuiaba')::date - 70),
  :'outro', :'adm', 'aparelho-t', 'aceito', NULL, ARRAY['retiro:' || :'ret_a'], '{}', :'segredo_hash', pg_temp.seq(:'faz_a'));
SELECT pg_temp.confere('D-986 · o primeiro envio do autor desativado fora da janela vai para revisão', 'em_revisao|false',
  (SELECT r ->> 'situacao' || '|' || (r ->> 'repetido') FROM passo WHERE nome = 'ev_13'));
SELECT pg_temp.confere('D-986 · autor desativado vai para revisão mesmo com o dia fora da janela', 'em_revisao|-|1|invalido_no_servidor|autor_desativado',
  (SELECT coalesce(r ->> 'situacao', 'nulo') || '|' || coalesce(r ->> 'erro', '-')
   FROM central.gravar_lancamento_do_campo_em_nome(
    pg_temp.chuva(:'ev_13', :'faz_a', 13, '{}', (now() AT TIME ZONE 'America/Cuiaba')::date - 70),
    :'outro', :'adm', 'aparelho-t', 'aceito', NULL, ARRAY['retiro:' || :'ret_a'], '{}', :'segredo_hash', pg_temp.seq(:'faz_a')) r)
  || '|' || (SELECT count(*)::text FROM central.evento WHERE id = :'ev_13')
  || '|' || (SELECT coalesce(motivo, '-') || '|' || coalesce(detalhe ->> 'motivo', '-') FROM central.evento_revisao WHERE evento_id = :'ev_13'));
UPDATE central.usuario SET ativo = true WHERE id = :'outro';
-- Quem foi desativado e voltou entra de novo: a sessão antiga não volta.
RESET ROLE;
INSERT INTO auth.sessions (id, user_id, created_at, updated_at)
VALUES (:'outro', :'outro', now(), now()), (:'adm_b', :'adm_b', now(), now());
SET LOCAL ROLE service_role;

SELECT pg_temp.confere('D-987 · autor com par no aparelho mas de outra fazenda é recusado',
  'recusado|autor_de_outra_fazenda',
  (SELECT r ->> 'situacao' || '|' || (r ->> 'erro') FROM central.gravar_lancamento_do_campo_em_nome(
    pg_temp.chuva(:'ev_8', :'faz_a', 8), :'adm_b', :'adm', 'aparelho-v', 'aceito', NULL,
    ARRAY['retiro:' || :'ret_a'], '{}', :'segredo_hash', pg_temp.seq(:'faz_a')) r));

SELECT pg_temp.confere('D-995 · o lançamento de 62 dias entra', 'aceito',
  (SELECT r ->> 'situacao' FROM central.gravar_lancamento_do_campo_em_nome(
    pg_temp.chuva(:'ev_9', :'faz_a', 9, jsonb_build_object('retiro:' || :'ret_a', 4), (now() AT TIME ZONE 'America/Cuiaba')::date - 62),
    :'vaq', :'vaq', 'aparelho-y', 'aceito', NULL, ARRAY['retiro:' || :'ret_a'], '{}', :'segredo_hash', pg_temp.seq(:'faz_a')) r));

SELECT pg_temp.confere('D-995 · registro de 70 dias com o dia do próprio registro entra', 'aceito',
  (SELECT r ->> 'situacao' FROM central.gravar_lancamento_do_campo_em_nome(
    pg_temp.chuva(:'ev_16', :'faz_a', 16, jsonb_build_object('retiro:' || :'ret_a', 5), (now() AT TIME ZONE 'America/Cuiaba')::date - 70, now() - interval '70 days'),
    :'vaq', :'vaq', 'aparelho-y', 'aceito', NULL, ARRAY['retiro:' || :'ret_a'], '{}', NULL, pg_temp.seq(:'faz_a')) r));

SELECT pg_temp.confere('D-995 · o lançamento de 63 dias é recusado e não fica no livro', 'recusado|fora_da_janela_do_campo|0',
  (SELECT r ->> 'situacao' || '|' || (r ->> 'erro') FROM central.gravar_lancamento_do_campo_em_nome(
    pg_temp.chuva(:'ev_10', :'faz_a', 10, '{}', (now() AT TIME ZONE 'America/Cuiaba')::date - 63),
    :'vaq', :'vaq', 'aparelho-y', 'aceito', NULL, ARRAY['retiro:' || :'ret_a'], '{}', :'segredo_hash', pg_temp.seq(:'faz_a')) r)
  || '|' || (SELECT count(*)::text FROM central.evento WHERE id = :'ev_10'));

INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao,
  situacao, regra_versao) VALUES
  (:'ev_11', :'faz_a', 'chuva', (now() AT TIME ZONE 'America/Cuiaba')::date - 70, now() - interval '70 days', :'vaq',
   'app_campo', '{}', 3, 'em_revisao', '1'),
  (:'ev_12', :'faz_a', 'chuva', (now() AT TIME ZONE 'America/Cuiaba')::date - 63, now() - interval '63 days', :'vaq',
   'app_campo', '{}', 3, 'aceito', '1');

RESET ROLE;
SET LOCAL ROLE authenticated;

SELECT pg_temp.como(:'vaq');
SELECT pg_temp.confere('ADR 0009 · vaqueiro baixa o pacote da própria fazenda', 'Fazenda Boa Vista|2',
  (SELECT central.pacote_do_campo(:'faz_a') ->> 'nome')
  || '|' || (SELECT jsonb_array_length(central.pacote_do_campo(:'faz_a') -> 'retiros')::text));
SELECT pg_temp.confere('D-995 · o pacote corta em 62 dias e mantém o pendente antigo', 'true|false|true',
  (EXISTS (SELECT 1 FROM jsonb_array_elements(central.pacote_do_campo(:'faz_a') -> 'eventos') e WHERE e ->> 'id' = :'ev_9'))::text
  || '|' || (EXISTS (SELECT 1 FROM jsonb_array_elements(central.pacote_do_campo(:'faz_a') -> 'eventos') e WHERE e ->> 'id' = :'ev_12'))::text
  || '|' || (EXISTS (SELECT 1 FROM jsonb_array_elements(central.pacote_do_campo(:'faz_a') -> 'eventos') e WHERE e ->> 'id' = :'ev_11'))::text);
SELECT pg_temp.confere('ADR 0009 · vaqueiro não grava direto: só a função do servidor grava', '42501|42501',
  pg_temp.tenta(format($s$SELECT central.gravar_lancamento_do_campo(pg_temp.chuva(gen_random_uuid(), %L, 1), %L, 'x', 'aceito',
    NULL, ARRAY[]::text[], '{}', 0)$s$, :'faz_a', :'vaq'))
  || '|' || pg_temp.tenta(format($s$SELECT central.decidir_lancamento_do_campo(%L, %L, %L, 'aprovado', NULL, ARRAY[]::text[],
    '{}', 0, now())$s$, :'ev_2', :'faz_a', :'vaq')));

SELECT pg_temp.confere('D-987 · authenticated não lê nem escreve o aparelho da pessoa e não executa as RPCs',
  '42501|42501|42501|42501',
  pg_temp.tenta('SELECT * FROM central.aparelho_da_pessoa')
  || '|' || pg_temp.tenta(format($s$INSERT INTO central.aparelho_da_pessoa (aparelho_id, usuario_id, fazenda_id, segredo_hash)
    VALUES ('x', %L, %L, 'h')$s$, :'vaq', :'faz_a'))
  || '|' || pg_temp.tenta(format($s$SELECT central.registrar_aparelho_da_pessoa('x', %L, 'h')$s$, :'vaq'))
  || '|' || pg_temp.tenta(format($s$SELECT central.gravar_lancamento_do_campo_em_nome(
    pg_temp.chuva(gen_random_uuid(), %L, 1), %L, %L, 'x', 'aceito', NULL, ARRAY[]::text[], '{}', 'h', 0)$s$,
    :'faz_a', :'vaq', :'vaq')));

SELECT pg_temp.como(:'adm_b');
SELECT pg_temp.confere('ADR 0009 · admin de outra fazenda não vê nada do pacote da Boa Vista', '0|0',
  (SELECT coalesce(jsonb_array_length(central.pacote_do_campo(:'faz_a') -> 'retiros'), 0)::text)
  || '|' || (SELECT coalesce(jsonb_array_length(central.pacote_do_campo(:'faz_a') -> 'eventos'), 0)::text));

SELECT pg_temp.como(:'ex');
SELECT pg_temp.confere('ADR 0009 · sem vínculo não lê eventos do campo', '0',
  (SELECT count(*)::text FROM central.evento WHERE fazenda_id = :'faz_a'));

SELECT pg_temp.como(:'outro');
SELECT pg_temp.confere('D-955 · capataz vê só as ações do retiro dele e as atribuídas a ele',
  '2|Ação do capataz|Ação do retiro',
  (SELECT count(*)::text FROM jsonb_array_elements(central.acoes_do_campo(:'faz_a', 'America/Cuiaba')))
  || '|' || (SELECT string_agg(a ->> 'titulo', '|' ORDER BY a ->> 'titulo')
    FROM jsonb_array_elements(central.acoes_do_campo(:'faz_a', 'America/Cuiaba')) a));
SELECT pg_temp.confere('D-955 · a RLS do capataz devolve as mesmas 2', '2',
  (SELECT count(*)::text FROM central.acao_do_plano));
SELECT pg_temp.como(:'vaq');
SELECT pg_temp.confere('D-955 · vaqueiro vê só as ações atribuídas a ele',
  '3|Ação avulsa|Ação de outro retiro|Ação do retiro',
  (SELECT count(*)::text FROM jsonb_array_elements(central.acoes_do_campo(:'faz_a', 'America/Cuiaba')))
  || '|' || (SELECT string_agg(a ->> 'titulo', '|' ORDER BY a ->> 'titulo')
    FROM jsonb_array_elements(central.acoes_do_campo(:'faz_a', 'America/Cuiaba')) a));
SELECT pg_temp.confere('D-955 · a RLS do vaqueiro devolve as mesmas 3', '3',
  (SELECT count(*)::text FROM central.acao_do_plano));

RESET ROLE;
SET LOCAL ROLE service_role;
UPDATE central.usuario_fazenda SET ativo = false WHERE usuario_id = :'vaq' AND fazenda_id = :'faz_a';
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT pg_temp.como(:'vaq');
SELECT pg_temp.confere('D-955 · responsável desligado não vê a ação', '0',
  (SELECT count(*)::text FROM jsonb_array_elements(central.acoes_do_campo(:'faz_a', 'America/Cuiaba'))));
SELECT pg_temp.confere('D-955 · a RLS do responsável desligado devolve 0', '0',
  (SELECT count(*)::text FROM central.acao_do_plano));
RESET ROLE;
SET LOCAL ROLE service_role;
UPDATE central.usuario_fazenda SET ativo = true WHERE usuario_id = :'vaq' AND fazenda_id = :'faz_a';
RESET ROLE;
SET LOCAL ROLE authenticated;

SELECT pg_temp.como(:'cons');
SELECT pg_temp.confere('D-955 · consultor de outra carteira não vê as ações da fazenda', '0',
  (SELECT count(*)::text FROM jsonb_array_elements(central.acoes_do_campo(:'faz_a', 'America/Cuiaba'))));
SELECT pg_temp.confere('D-955 · a RLS do consultor de outra carteira devolve 0', '0',
  (SELECT count(*)::text FROM central.acao_do_plano));

SELECT set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
RESET ROLE;
SET LOCAL ROLE service_role;
SELECT pg_temp.confere('D-955 · o serviço vê todas as ações do pacote', '4',
  (SELECT count(*)::text FROM jsonb_array_elements(central.acoes_do_campo(:'faz_a', 'America/Cuiaba'))));

RESET ROLE;
SET LOCAL ROLE anon;
SELECT pg_temp.confere('ADR 0009 · anônimo não baixa o pacote', '42501',
  pg_temp.tenta(format('SELECT central.pacote_do_campo(%L)', :'faz_a')));

\ir replica_local/fim.sql
