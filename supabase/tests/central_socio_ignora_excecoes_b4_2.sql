BEGIN;

\set adm_socio   'b4200000-0000-0000-0000-0000000000a1'
\set adm_nao     'b4200000-0000-0000-0000-0000000000a2'
\set ger_socio   'b4200000-0000-0000-0000-0000000000a3'
\set cons        'b4200000-0000-0000-0000-0000000000a4'
\set cons_outro  'b4200000-0000-0000-0000-0000000000a5'
\set de_fora     'b4200000-0000-0000-0000-0000000000a6'
\set cli         'b4210000-0000-0000-0000-0000000000a1'
\set cli_outro   'b4210000-0000-0000-0000-0000000000a2'
\set faz         'b4220000-0000-0000-0000-0000000000a1'
\set faz_outra   'b4220000-0000-0000-0000-0000000000a2'
\set socio_1     'b4230000-0000-0000-0000-0000000000a1'
\set socio_2     'b4230000-0000-0000-0000-0000000000a2'
\set socio_3     'b4230000-0000-0000-0000-0000000000a3'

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

CREATE FUNCTION pg_temp.como(p_uid text, p_aal text DEFAULT 'aal2') RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'session_id', p_uid, 'role', 'authenticated', 'aal', p_aal)::text, true);
$$;

CREATE FUNCTION pg_temp.o_que_ve(p_fazenda uuid) RETURNS text LANGUAGE sql AS $$
  SELECT concat_ws('|',
    central.ve_valores_em_reais(p_fazenda)::text,
    central.ve_pbc_e_entregas(p_fazenda)::text,
    central.ve_pedido_de_aprovacao(p_fazenda, 'compra_venda')::text)
$$;

CREATE FUNCTION pg_temp.liga(p_socio uuid, p_usuario uuid) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.tenta(format('SELECT central.ligar_socio_do_cliente(%L, %L)', p_socio, p_usuario))
$$;

GRANT EXECUTE ON FUNCTION pg_temp.confere(text, text, text), pg_temp.tenta(text), pg_temp.como(text, text),
  pg_temp.o_que_ve(uuid), pg_temp.liga(uuid, uuid) TO authenticated;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'b42' || right(u, 4) || '@socio.teste', now()
FROM unnest(ARRAY[:'adm_socio', :'adm_nao', :'ger_socio', :'cons', :'cons_outro', :'de_fora']) AS u;

INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'adm_socio', 'Helena, admin e sócia', 'fazenda', false),
  (:'adm_nao', 'Rui, admin sem ser sócio', 'fazenda', false),
  (:'ger_socio', 'Marcos, gerente e sócio', 'fazenda', false),
  (:'cons', 'Consultora Responsável', 'maxima', true),
  (:'cons_outro', 'Consultor de outro cliente', 'maxima', true),
  (:'de_fora', 'Pessoa de outro cliente', 'fazenda', false);

INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cli', 'Agropecuária dos Sócios Ltda', '11222333000181', 'juridica'),
  (:'cli_outro', 'Pecuária Vizinha Ltda', '27195834000100', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, uf, fuso) VALUES
  (:'faz', :'cli', 'Fazenda dos Sócios', 'MT', 'America/Cuiaba'),
  (:'faz_outra', :'cli_outro', 'Fazenda Vizinha', 'MT', 'America/Cuiaba');

INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil, excecoes)
SELECT gen_random_uuid(), u.id::uuid, u.fazenda::uuid, u.perfil, u.excecoes::jsonb
FROM (VALUES
  (:'adm_socio', :'faz', 'admin', '[{"permissao":"ver_valores","estado":"desliga"},{"permissao":"ver_pbc","estado":"desliga"},{"permissao":"aprovar","estado":"desliga"}]'),
  (:'adm_nao', :'faz', 'admin', '[{"permissao":"ver_valores","estado":"desliga"},{"permissao":"ver_pbc","estado":"desliga"},{"permissao":"aprovar","estado":"desliga"}]'),
  (:'ger_socio', :'faz', 'gerente', '[{"permissao":"ver_valores","estado":"desliga"},{"permissao":"ver_pbc","estado":"desliga"},{"permissao":"aprovar","estado":"desliga"}]'),
  (:'de_fora', :'faz_outra', 'gerente', '[]')) AS u(id, fazenda, perfil, excecoes);

INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
SELECT gen_random_uuid(), u.id::uuid, u.fazenda::uuid, u.papel, u.origem
FROM (VALUES (:'adm_socio', :'faz', 'usuario_fazenda', 'usuario_fazenda'), (:'adm_socio', :'faz', 'dono_cliente', 'cliente_socio'),
             (:'adm_nao', :'faz', 'usuario_fazenda', 'usuario_fazenda'), (:'adm_nao', :'faz', 'dono_cliente', 'cliente_socio'),
             (:'ger_socio', :'faz', 'usuario_fazenda', 'usuario_fazenda'),
             (:'de_fora', :'faz_outra', 'usuario_fazenda', 'usuario_fazenda'),
             (:'cons', :'faz', 'consultor_responsavel', 'equipe_maxima'),
             (:'cons_outro', :'faz_outra', 'consultor_responsavel', 'equipe_maxima')) AS u(id, fazenda, papel, origem);

INSERT INTO central.socio_do_cliente (id, cliente_id, nome) VALUES
  (:'socio_1', :'cli', 'Helena Prado'),
  (:'socio_2', :'cli', 'Marcos Vieira'),
  (:'socio_3', :'cli', 'Rui Teixeira');

SET LOCAL ROLE authenticated;

SELECT pg_temp.como(:'adm_socio');
SELECT pg_temp.confere('D-1042 · antes da ligação, a admin com tudo desligado não vê R$, PBC nem pedido', 'false|false|false',
  pg_temp.o_que_ve(:'faz'));
SELECT pg_temp.confere('D-1042 · o admin da fazenda não se declara sócio nem lê a lista', '42501|42501',
  pg_temp.liga(:'socio_1', :'adm_socio') || '|' || pg_temp.tenta(format('SELECT central.socios_do_cliente_da_fazenda(%L)', :'faz')));

SELECT pg_temp.como(:'cons_outro');
SELECT pg_temp.confere('D-1042 · o consultor de outro cliente não liga o sócio', '42501', pg_temp.liga(:'socio_1', :'adm_socio'));

SELECT pg_temp.como(:'cons', 'aal1');
SELECT pg_temp.confere('D-740 · a consultora responsável sem o segundo fator não liga o sócio', '42501',
  pg_temp.liga(:'socio_1', :'adm_socio'));

SELECT pg_temp.como(:'cons');
SELECT pg_temp.confere('D-1042 · a consultora responsável não liga pessoa de fora do cliente nem da Máxima', '23514|23514',
  pg_temp.liga(:'socio_1', :'de_fora') || '|' || pg_temp.liga(:'socio_1', :'cons'));
SELECT pg_temp.confere('D-1042 · a consultora responsável vê os três sócios e as três pessoas que podem ser ligadas', '3|3',
  (SELECT jsonb_array_length(r -> 'socios') || '|' || jsonb_array_length(r -> 'pessoas')
   FROM central.socios_do_cliente_da_fazenda(:'faz') AS r));
SELECT pg_temp.confere('D-1042 · a consultora responsável liga a admin e o gerente como sócios', 'ok|ok',
  pg_temp.liga(:'socio_1', :'adm_socio') || '|' || pg_temp.liga(:'socio_2', :'ger_socio'));
SELECT pg_temp.confere('D-1042 · quem já é sócio sai da lista de quem pode ser ligado', '1',
  (SELECT jsonb_array_length(r -> 'pessoas')::text FROM central.socios_do_cliente_da_fazenda(:'faz') AS r));

RESET ROLE;
SELECT pg_temp.confere('D-1042 · a ligação fica na auditoria com quem ligou', '2',
  (SELECT count(*)::text FROM central.auditoria
   WHERE tabela = 'socio_do_cliente' AND operacao = 'update' AND autor_id = :'cons'::uuid AND via = 'app'));
SELECT pg_temp.confere('D-1042 · o sócio decide compra e abate mesmo com aprovar desligado; o admin não sócio, não', 'true|false',
  central.decide_compra_e_abate(:'adm_socio', :'faz') || '|' || central.decide_compra_e_abate(:'adm_nao', :'faz'));
SET LOCAL ROLE authenticated;

SELECT pg_temp.como(:'adm_socio');
SELECT pg_temp.confere('D-1042 · a admin sócia com ver valores, ver PBC e aprovar desligados continua vendo tudo', 'true|true|true',
  pg_temp.o_que_ve(:'faz'));

SELECT pg_temp.como(:'ger_socio');
SELECT pg_temp.confere('D-1042 · o gerente sócio com as três exceções desligadas continua vendo tudo', 'true|true|true',
  pg_temp.o_que_ve(:'faz'));

SELECT pg_temp.como(:'adm_nao');
SELECT pg_temp.confere('D-1037 · o admin que não é sócio, com as mesmas exceções, não vê R$, PBC nem pedido', 'false|false|false',
  pg_temp.o_que_ve(:'faz'));

SELECT pg_temp.como(:'cons');
SELECT pg_temp.confere('D-1042 · a consultora desliga a sócia', 'ok', pg_temp.liga(:'socio_1', NULL));

SELECT pg_temp.como(:'adm_socio');
SELECT pg_temp.confere('D-1042 · desligada do sócio, a admin volta a seguir as próprias exceções', 'false|false|false',
  pg_temp.o_que_ve(:'faz'));

\ir replica_local/fim.sql
