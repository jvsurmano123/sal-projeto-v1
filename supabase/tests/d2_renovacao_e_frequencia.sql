BEGIN;

\set consultor 'b9300000-0000-0000-0000-000000000001'
\set gerente   'b9300000-0000-0000-0000-000000000002'
\set cliente   'b9300000-0000-0000-0000-000000000003'
\set fazenda   'b9300000-0000-0000-0000-000000000004'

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
  (:'consultor', 'consultor@renovacao.teste', now()),
  (:'gerente', 'gerente@renovacao.teste', now());
INSERT INTO central.usuario (id, nome, tipo, ativo) VALUES
  (:'consultor', 'Consultor da fazenda', 'maxima', true),
  (:'gerente', 'Gerente da fazenda', 'fazenda', true);
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cliente', 'Cliente da renovação', '11222333000181', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso) VALUES
  (:'fazenda', :'cliente', 'Fazenda da renovação', 'Cáceres', 'MT', 'America/Cuiaba');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem) VALUES
  ('b9300000-0000-0000-0000-000000000011', :'consultor', :'fazenda', 'consultor_responsavel', 'atribuicao_cliente'),
  ('b9300000-0000-0000-0000-000000000012', :'gerente', :'fazenda', 'usuario_fazenda', 'usuario_fazenda');

SELECT pg_temp.confere('D-1035 · o padrão de alertas vigente traz os prazos de renovação e de frequência',
  'faltam 90 dias|tolerância de 7 dias',
  (SELECT concat_ws('|',
     (SELECT i ->> 'limite' FROM jsonb_array_elements(d.conteudo -> 'itens') i WHERE i ->> 'id' = 'renovacao'),
     (SELECT i ->> 'limite' FROM jsonb_array_elements(d.conteudo -> 'itens') i
       WHERE i ->> 'id' = 'visita-fora-da-frequencia'))
   FROM central.padrao_versao_vigente v JOIN central.padrao_documento d ON d.padrao_versao_id = v.id
   WHERE v.tipo = 'alertas'));

SELECT pg_temp.confere('D-1035 · a v2 mantém os limites de mortalidade e estoque da v1', '> 2 % ao ano (12 meses)|dura < 10 dias',
  (SELECT concat_ws('|',
     (SELECT i ->> 'limite' FROM jsonb_array_elements(d.conteudo -> 'itens') i WHERE i ->> 'id' = 'mortalidade'),
     (SELECT i ->> 'limite' FROM jsonb_array_elements(d.conteudo -> 'itens') i WHERE i ->> 'id' = 'estoque'))
   FROM central.padrao_versao_vigente v JOIN central.padrao_documento d ON d.padrao_versao_id = v.id
   WHERE v.tipo = 'alertas'));

SELECT pg_temp.confere('D-1035 · a publicação da v2 fica na auditoria', '1',
  (SELECT count(*)::text FROM central.auditoria a JOIN central.padrao_versao_vigente v ON v.id = a.registro_id
   WHERE a.tabela = 'padrao_versao' AND v.tipo = 'alertas' AND a.operacao = 'insert'));

SELECT pg_temp.confere('D-624 · a tabela aceita o alerta de renovação próxima', 'ok',
  pg_temp.tenta(format($q$INSERT INTO central.alerta_da_fazenda (id, fazenda_id, versao, tipo, origem_id, gravidade,
    titulo, detalhe, aberto_em, situacao) VALUES (gen_random_uuid(), %L, 1, 'renovacao_proxima', gen_random_uuid(),
    'atencao', 'Renovação de contrato próxima', 'Fim do contrato', now(), 'aberto')$q$, :'fazenda')));

SELECT pg_temp.confere('D-191 · a tabela aceita o alerta de visita fora da frequência', 'ok',
  pg_temp.tenta(format($q$INSERT INTO central.alerta_da_fazenda (id, fazenda_id, versao, tipo, origem_id, gravidade,
    titulo, detalhe, aberto_em, situacao) VALUES (gen_random_uuid(), %L, 1, 'visita_fora_da_frequencia',
    gen_random_uuid(), 'atencao', 'Visita fora da frequência contratada', 'Última visita', now(), 'aberto')$q$,
    :'fazenda')));

SELECT pg_temp.confere('D-151 · tipo fora da lista continua recusado', '23514',
  pg_temp.tenta(format($q$INSERT INTO central.alerta_da_fazenda (id, fazenda_id, versao, tipo, origem_id, gravidade,
    titulo, detalhe, aberto_em, situacao) VALUES (gen_random_uuid(), %L, 1, 'inventado', NULL, 'atencao', 't', 'd',
    now(), 'aberto')$q$, :'fazenda')));

SELECT pg_temp.confere('D-193 · o consultor ajusta os prazos da rotina para o cliente', 'ok',
  pg_temp.tenta(format($q$SELECT central.registrar_ajuste_dos_alertas_da_fazenda(%L,
    '{"renovacao.dias": 60, "frequencia.tolerancia_dias": 3}'::jsonb, 'Cliente renova com antecedência', %L)$q$,
    :'fazenda', :'consultor')));

SELECT pg_temp.confere('D-193 · os dois ajustes ficam ativos e a auditoria guarda o autor', '2|2',
  (SELECT count(*)::text FROM central.padrao_ajuste_fazenda WHERE fazenda_id = :'fazenda' AND padrao_tipo = 'alertas'
    AND chave IN ('renovacao.dias', 'frequencia.tolerancia_dias') AND ativo) || '|' ||
  (SELECT count(*)::text FROM central.auditoria a JOIN central.padrao_ajuste_fazenda p ON p.id = a.registro_id
    WHERE a.tabela = 'padrao_ajuste_fazenda' AND p.fazenda_id = :'fazenda' AND a.operacao = 'insert'
      AND a.autor_id = :'consultor' AND p.chave IN ('renovacao.dias', 'frequencia.tolerancia_dias')));

SELECT pg_temp.confere('D-193 · quem não é consultor da fazenda não ajusta os prazos da rotina', '42501',
  pg_temp.tenta(format($q$SELECT central.registrar_ajuste_dos_alertas_da_fazenda(%L, '{"renovacao.dias": 30}'::jsonb,
    'Tentativa do gerente', %L)$q$, :'fazenda', :'gerente')));

SELECT vault.update_secret(s.id, 'https://central.teste', 'central_url', 'teste da renovação')
FROM vault.secrets s WHERE s.name = 'central_url';
SELECT vault.create_secret('https://central.teste', 'central_url', 'teste da renovação')
WHERE NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'central_url');
SELECT vault.update_secret(s.id, 'chave-teste', 'central_chave_secreta', 'teste da renovação')
FROM vault.secrets s WHERE s.name = 'central_chave_secreta';
SELECT vault.create_secret('chave-teste', 'central_chave_secreta', 'teste da renovação')
WHERE NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'central_chave_secreta');

UPDATE central.fazenda SET ativa = false WHERE id = :'fazenda';
SELECT central.enfileirar_recalculo_das_fazendas();
SELECT pg_temp.confere('D-192 · fazenda inativa tem os alertas de renovação e frequência fechados pelo motor', '0',
  (SELECT count(*)::text FROM central.alerta_da_fazenda WHERE fazenda_id = :'fazenda' AND situacao <> 'fechado'));

\ir replica_local/fim.sql
