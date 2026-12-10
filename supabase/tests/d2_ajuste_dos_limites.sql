BEGIN;

\set consultor 'b9200000-0000-0000-0000-000000000001'
\set gerente   'b9200000-0000-0000-0000-000000000002'
\set cliente   'b9200000-0000-0000-0000-000000000003'
\set fazenda   'b9200000-0000-0000-0000-000000000004'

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

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES
  (:'consultor', 'consultor@alertas.teste', now()),
  (:'gerente', 'gerente@alertas.teste', now());
INSERT INTO central.usuario (id, nome, tipo, ativo) VALUES
  (:'consultor', 'Consultor da fazenda', 'maxima', true),
  (:'gerente', 'Gerente da fazenda', 'fazenda', true);
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cliente', 'Cliente dos alertas', '11222333000181', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso) VALUES
  (:'fazenda', :'cliente', 'Fazenda dos alertas', 'Cáceres', 'MT', 'America/Cuiaba');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem) VALUES
  ('b9200000-0000-0000-0000-000000000011', :'consultor', :'fazenda', 'consultor_responsavel', 'atribuicao_cliente'),
  ('b9200000-0000-0000-0000-000000000012', :'gerente', :'fazenda', 'usuario_fazenda', 'usuario_fazenda');

SELECT pg_temp.confere('D-193 · o consultor grava o ajuste do limite', 'ok',
  pg_temp.tenta(format($q$SELECT central.registrar_ajuste_dos_alertas_da_fazenda(%L, '{"mortalidade.percentual": 3}'::jsonb,
    'Mortalidade alta no pasto', %L)$q$, :'fazenda', :'consultor')));

SELECT pg_temp.confere('D-193 · o ajuste fica ativo e a auditoria guarda o autor', '3.0000|1',
  (SELECT valor::text FROM central.padrao_ajuste_fazenda WHERE fazenda_id = :'fazenda' AND padrao_tipo = 'alertas'
    AND chave = 'mortalidade.percentual' AND ativo) || '|' ||
  (SELECT count(*)::text FROM central.auditoria a JOIN central.padrao_ajuste_fazenda p ON p.id = a.registro_id
    WHERE a.tabela = 'padrao_ajuste_fazenda' AND p.fazenda_id = :'fazenda' AND p.chave = 'mortalidade.percentual'
      AND a.operacao = 'insert' AND a.autor_id = :'consultor'));

SELECT pg_temp.confere('D-193 · quem não é consultor da fazenda não grava o ajuste', '42501',
  pg_temp.tenta(format($q$SELECT central.registrar_ajuste_dos_alertas_da_fazenda(%L, '{"estoque.dias": 7}'::jsonb,
    'Tentativa do gerente', %L)$q$, :'fazenda', :'gerente')));

SELECT pg_temp.confere('D-193 · ajustar de novo é aceito', 'ok',
  pg_temp.tenta(format($q$SELECT central.registrar_ajuste_dos_alertas_da_fazenda(%L,
    '{"mortalidade.percentual": 2.5, "estoque.dias": 7}'::jsonb, 'Revisão do limite', %L)$q$, :'fazenda', :'consultor')));

SELECT pg_temp.confere('D-193 · o ajuste anterior é desativado e os novos ficam ativos', '2|1',
  (SELECT count(*)::text FROM central.padrao_ajuste_fazenda WHERE fazenda_id = :'fazenda' AND padrao_tipo = 'alertas' AND ativo) || '|' ||
  (SELECT count(*)::text FROM central.auditoria a JOIN central.padrao_ajuste_fazenda p ON p.id = a.registro_id
    WHERE a.tabela = 'padrao_ajuste_fazenda' AND p.fazenda_id = :'fazenda' AND a.operacao = 'update'));

SELECT pg_temp.confere('D-048 · ajuste sem justificativa é recusado', '23514',
  pg_temp.tenta(format($q$SELECT central.registrar_ajuste_dos_alertas_da_fazenda(%L, '{"estoque.dias": 7}'::jsonb,
    '   ', %L)$q$, :'fazenda', :'consultor')));

SELECT pg_temp.confere('D-048 · ajuste vazio é recusado', '23514',
  pg_temp.tenta(format($q$SELECT central.registrar_ajuste_dos_alertas_da_fazenda(%L, '{}'::jsonb,
    'Sem valor', %L)$q$, :'fazenda', :'consultor')));

\ir replica_local/fim.sql
