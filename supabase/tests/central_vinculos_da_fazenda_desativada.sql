-- Fazenda desativada não ganha nem mantém vínculo da equipe Máxima; reativada, os vínculos voltam.
BEGIN;

\set dir  'c5f00000-0000-0000-0000-0000000000d1'
\set tec  'c5f00000-0000-0000-0000-0000000000d2'
\set ges  'c5f00000-0000-0000-0000-0000000000d3'
\set cons 'c5f00000-0000-0000-0000-0000000000d4'
\set sec  'c5f00000-0000-0000-0000-0000000000d5'
\set dono 'c5f00000-0000-0000-0000-0000000000a1'
\set reg  'c5f01000-0000-0000-0000-0000000000a1'
\set cli  'c5f02000-0000-0000-0000-0000000000a1'
\set faz  'c5f03000-0000-0000-0000-0000000000a1'
\set faz2 'c5f03000-0000-0000-0000-0000000000a2'
\set faz3 'c5f03000-0000-0000-0000-0000000000a3'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;

CREATE FUNCTION pg_temp.papeis(p_fazenda text) RETURNS text LANGUAGE sql AS $$
  SELECT coalesce(string_agg(papel_vinculo, ',' ORDER BY papel_vinculo), 'nenhum')
  FROM central.vinculo_fazenda WHERE fazenda_id = p_fazenda::uuid AND usuario_id::text LIKE 'c5f0%';
$$;

INSERT INTO auth.users (id, email) SELECT id::uuid, left(md5(id), 8) || '@desativada.test'
FROM unnest(ARRAY[:'dir', :'tec', :'ges', :'cons', :'sec', :'dono']) id;
INSERT INTO central.usuario (id, nome, tipo, ativo) VALUES
  (:'dir', 'Diretoria', 'maxima', true), (:'tec', 'Diretoria técnica', 'maxima', true), (:'ges', 'Gestor', 'maxima', true),
  (:'cons', 'Consultor', 'maxima', true), (:'sec', 'Consultor secundário', 'maxima', true), (:'dono', 'Dono', 'fazenda', true);
INSERT INTO central.regiao (id, nome) VALUES (:'reg', 'Região da fazenda desativada');
INSERT INTO central.cliente (id, nome, provisorio) VALUES (:'cli', 'Cliente da desativada', true);
INSERT INTO central.fazenda (id, cliente_id, nome, uf, fuso, regiao_id) VALUES
  (:'faz', :'cli', 'Fazenda 1', 'MT', 'America/Cuiaba', :'reg'), (:'faz2', :'cli', 'Fazenda 2', 'MT', 'America/Cuiaba', :'reg');
INSERT INTO central.equipe_maxima (id, usuario_id, papel, regiao_id) VALUES
  (gen_random_uuid(), :'dir', 'diretoria', NULL), (gen_random_uuid(), :'tec', 'diretoria_tecnica', NULL),
  (gen_random_uuid(), :'ges', 'gestor', :'reg'), (gen_random_uuid(), :'cons', 'consultor', :'reg'),
  (gen_random_uuid(), :'sec', 'consultor', :'reg');
INSERT INTO central.atribuicao_cliente (id, cliente_id, consultor_id, tipo, inicio) VALUES
  (gen_random_uuid(), :'cli', :'cons', 'responsavel', '2026-01-01'), (gen_random_uuid(), :'cli', :'sec', 'secundario', '2026-01-01');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem) VALUES
  (gen_random_uuid(), :'dono', :'faz', 'dono_cliente', 'cliente_socio');

\set equipe 'consultor_responsavel,consultor_secundario,diretoria,diretoria_tecnica'
SELECT pg_temp.confere('fazenda ativa tem a equipe toda', :'equipe' || ',dono_cliente,gestor_regiao', pg_temp.papeis(:'faz'));
UPDATE central.fazenda SET ativa = false WHERE id = :'faz';
SELECT pg_temp.confere('desativar tira a equipe na hora e mantém o dono', 'dono_cliente', pg_temp.papeis(:'faz'));
SELECT pg_temp.confere('a outra fazenda do cliente não muda', :'equipe' || ',gestor_regiao', pg_temp.papeis(:'faz2'));
SELECT central.recalcular_vinculos_da_equipe_maxima();
SELECT pg_temp.confere('o recálculo agendado não devolve o vínculo', 'dono_cliente', pg_temp.papeis(:'faz'));
UPDATE central.usuario SET ativo = false WHERE id = :'dir';
UPDATE central.usuario SET ativo = true WHERE id = :'dir';
SELECT pg_temp.confere('mudança na equipe não devolve o vínculo', 'dono_cliente', pg_temp.papeis(:'faz'));
INSERT INTO central.fazenda (id, cliente_id, nome, uf, fuso, regiao_id, ativa) VALUES
  (:'faz3', :'cli', 'Fazenda 3', 'MT', 'America/Cuiaba', :'reg', false);
SELECT pg_temp.confere('fazenda que nasce desativada não ganha vínculo', 'nenhum', pg_temp.papeis(:'faz3'));
UPDATE central.fazenda SET ativa = true WHERE id = :'faz';
SELECT pg_temp.confere('reativar devolve a equipe toda', :'equipe' || ',dono_cliente,gestor_regiao', pg_temp.papeis(:'faz'));

\ir replica_local/fim.sql
