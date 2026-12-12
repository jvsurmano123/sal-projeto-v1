BEGIN;

\set adm1  'b4a00000-0000-0000-0000-0000000000a1'
\set adm2  'b4a00000-0000-0000-0000-0000000000a2'
\set dono  'b4a00000-0000-0000-0000-0000000000a3'
\set ger   'b4a00000-0000-0000-0000-0000000000a4'
\set dire  'b4a00000-0000-0000-0000-0000000000a5'
\set cli   'b4a10000-0000-0000-0000-000000000001'
\set faz   'b4a20000-0000-0000-0000-000000000001'
\set faz_o 'b4a20000-0000-0000-0000-000000000002'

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
CREATE FUNCTION pg_temp.mudar(p_autor text, p_usuario text, p_perfil text, p_ativo boolean, p_fazenda text DEFAULT NULL)
RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.tenta(format('SELECT central.guardar_usuario_fazenda(gen_random_uuid(), %L, %s, %L, %L)', p_autor, uf.versao,
    '{"tipo":"ajustar"}',
    jsonb_build_object('id', uf.id, 'fazenda_id', coalesce(p_fazenda::uuid, uf.fazenda_id), 'usuario_id', uf.usuario_id,
      'versao', uf.versao + 1, 'perfil', p_perfil, 'retiros', '[]'::jsonb, 'excecoes', '[]'::jsonb, 'ativo', p_ativo)::text))
  FROM central.usuario_fazenda uf
  WHERE uf.usuario_id = p_usuario::uuid AND uf.fazenda_id = 'b4a20000-0000-0000-0000-000000000001'
$$;
CREATE FUNCTION pg_temp.admins_ativos() RETURNS text LANGUAGE sql AS $$
  SELECT count(*)::text FROM central.usuario_fazenda
  WHERE fazenda_id = 'b4a20000-0000-0000-0000-000000000001' AND perfil = 'admin' AND ativo
$$;

INSERT INTO auth.users (id, email, email_confirmed_at)
SELECT u::uuid, 'b4a' || right(u, 4) || '@ultimo-admin.teste', now()
FROM unnest(ARRAY[:'adm1', :'adm2', :'dono', :'ger', :'dire']) AS u;
INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio) VALUES
  (:'adm1', 'Admin Um', 'fazenda', false), (:'adm2', 'Admin Dois', 'fazenda', false),
  (:'dono', 'Dono sem perfil', 'fazenda', false), (:'ger', 'Gerente', 'fazenda', false),
  (:'dire', 'Diretoria', 'maxima', true);
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES (:'cli', 'Cliente do último admin', '73915028000146', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, uf, fuso) VALUES
  (:'faz', :'cli', 'Fazenda do último admin', 'MT', 'America/Cuiaba'),
  (:'faz_o', :'cli', 'Outra fazenda', 'MT', 'America/Cuiaba');
INSERT INTO central.equipe_maxima (id, usuario_id, papel, regiao_id) VALUES (gen_random_uuid(), :'dire', 'diretoria', NULL);
INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil) VALUES
  (gen_random_uuid(), :'adm1', :'faz', 'admin'), (gen_random_uuid(), :'adm2', :'faz', 'admin'),
  (gen_random_uuid(), :'ger', :'faz', 'gerente');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem)
SELECT gen_random_uuid(), uf.usuario_id, uf.fazenda_id, 'usuario_fazenda', 'usuario_fazenda'
FROM central.usuario_fazenda uf WHERE uf.fazenda_id = :'faz';
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem) VALUES
  (gen_random_uuid(), :'adm1', :'faz', 'dono_cliente', 'cliente_socio'),
  (gen_random_uuid(), :'adm2', :'faz', 'dono_cliente', 'cliente_socio'),
  (gen_random_uuid(), :'dono', :'faz', 'dono_cliente', 'cliente_socio');

SET ROLE service_role;
SELECT pg_temp.confere('B4 · o gerente não rebaixa o admin (o banco confere quem rebaixa)', '42501',
  pg_temp.mudar(:'ger', :'adm2', 'gerente', true));
SELECT pg_temp.confere('B4 · o gerente não desativa o admin (o banco confere quem desativa)', '42501',
  pg_temp.mudar(:'ger', :'adm2', 'admin', false));
SELECT pg_temp.confere('B4 · a fazenda da pessoa não muda pela gestão da equipe', '23514',
  pg_temp.mudar(:'dire', :'adm1', 'gerente', true, :'faz_o'));
SELECT pg_temp.confere('B4 · o pedido sem fazenda_id não escapa da fila nem da trava: recusado', '23514',
  (SELECT pg_temp.tenta(format('SELECT central.guardar_usuario_fazenda(gen_random_uuid(), %L, %s, %L, %L)', :'dire', uf.versao,
    '{"tipo":"ajustar"}',
    (jsonb_build_object('id', uf.id, 'usuario_id', uf.usuario_id, 'versao', uf.versao + 1, 'perfil', 'gerente',
      'retiros', '[]'::jsonb, 'excecoes', '[]'::jsonb, 'ativo', true))::text))
   FROM central.usuario_fazenda uf WHERE uf.usuario_id = :'adm1' AND uf.fazenda_id = :'faz'));
SELECT pg_temp.confere('B4 · o pedido sem fazenda_id não rebaixou ninguém', '2', pg_temp.admins_ativos());
SELECT pg_temp.confere('B4 · com outro admin ativo, o primeiro rebaixamento passa', 'ok',
  pg_temp.mudar(:'dire', :'adm1', 'gerente', true));
SELECT pg_temp.confere('B4 · o segundo rebaixamento em sequência deixaria a fazenda sem admin: recusado', '23514',
  pg_temp.mudar(:'dire', :'adm2', 'gerente', true));
SELECT pg_temp.confere('B4 · o dono que não é admin não rebaixa o único admin', '23514',
  pg_temp.mudar(:'dono', :'adm2', 'leitura', true));
SELECT pg_temp.confere('B4 · o dono que não é admin não desativa o único admin', '23514',
  pg_temp.mudar(:'dono', :'adm2', 'admin', false));
RESET ROLE;
SELECT pg_temp.confere('B4 · a fazenda segue com um admin ativo, que continua dono', '1|1',
  concat_ws('|', pg_temp.admins_ativos(),
    (SELECT count(*)::text FROM central.vinculo_fazenda
     WHERE usuario_id = :'adm2' AND fazenda_id = :'faz' AND papel_vinculo = 'dono_cliente')));

SET ROLE service_role;
SELECT pg_temp.confere('B4 · o dono promove outro admin', 'ok', pg_temp.mudar(:'dono', :'ger', 'admin', true));
SELECT pg_temp.confere('B4 · com dois admins de novo, o dono rebaixa um deles', 'ok',
  pg_temp.mudar(:'dono', :'adm2', 'gerente', true));
RESET ROLE;
SELECT pg_temp.confere('B4 · sobra exatamente um admin ativo', '1', pg_temp.admins_ativos());

\ir replica_local/fim.sql
