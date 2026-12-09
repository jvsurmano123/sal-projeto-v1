BEGIN;

\set max 'e1400000-0000-0000-0000-0000000000a1'
\set cli 'e1400000-0000-0000-0000-0000000000a2'
\set faz 'e1400000-0000-0000-0000-0000000000a3'
\set cat1 'e1400000-0000-0000-0000-0000000000b1'
\set cat2 'e1400000-0000-0000-0000-0000000000b2'
\set docPan 'e1400000-0000-0000-0000-0000000000c1'
\set verPan 'e1400000-0000-0000-0000-0000000000c2'
\set docSan 'e1400000-0000-0000-0000-0000000000d1'
\set verSan 'e1400000-0000-0000-0000-0000000000d2'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (:'max', 'max@e14.teste', now());
INSERT INTO central.usuario (id, nome, tipo) VALUES (:'max', 'Consultor Máxima', 'maxima');
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES (:'cli', 'Cliente E14', '12345678901', 'fisica');
INSERT INTO central.fazenda (id, cliente_id, nome, fuso) VALUES (:'faz', :'cli', 'Fazenda E14', 'America/Cuiaba');

INSERT INTO central.padrao_versao (id, tipo, numero) VALUES (:'cat1', 'categorias', 91);
INSERT INTO central.categoria_animal (id, padrao_versao_id, codigo, nome, sexo, ua_referencia, classe_tamanho_lote, ordem)
  VALUES
  (gen_random_uuid(), :'cat1', 'garrote', 'Garrote da v1', 'macho', 1, 'garrotes', 5),
  (gen_random_uuid(), :'cat1', 'vaca', 'Vaca da v1', 'femea', 1, 'novilhas_vacas', 6);
UPDATE central.padrao_versao SET estado = 'publicada', vigente_desde = '2026-12-01',
  publicado_por = :'max', publicado_em = now() WHERE id = :'cat1';

INSERT INTO central.padrao_versao (id, tipo, numero) VALUES (:'cat2', 'categorias', 92);
INSERT INTO central.categoria_animal (id, padrao_versao_id, codigo, nome, sexo, ua_referencia, classe_tamanho_lote, ordem)
  VALUES
  (gen_random_uuid(), :'cat2', 'garrote', 'Garrote da v2', 'macho', 1, 'garrotes', 5);
UPDATE central.padrao_versao SET estado = 'publicada', vigente_desde = '2026-12-02',
  publicado_por = :'max', publicado_em = now() WHERE id = :'cat2';

INSERT INTO central.documento (id, fazenda_id, tipo, ano) VALUES (:'docPan', :'faz', 'pan', 2027);
INSERT INTO central.documento_versao (id, fazenda_id, documento_id, numero, entrada)
  VALUES (:'verPan', :'faz', :'docPan', 1, '{}'::jsonb);
UPDATE central.documento_versao SET estado = 'publicada', vigente_desde = '2027-01-10',
  publicado_por = :'max', publicado_em = now(), padrao_versoes = '{"categorias": 91}', regra_versao = '1'
  WHERE id = :'verPan';
UPDATE central.documento SET estado = 'publicado', versao_publicada_id = :'verPan' WHERE id = :'docPan';

INSERT INTO central.documento (id, fazenda_id, tipo, ano) VALUES (:'docSan', :'faz', 'calendario_sanitario', 2027);
INSERT INTO central.documento_versao (id, fazenda_id, documento_id, numero, entrada)
  VALUES (:'verSan', :'faz', :'docSan', 1, '{}'::jsonb);
UPDATE central.documento_versao SET estado = 'publicada', vigente_desde = '2027-01-10',
  publicado_por = :'max', publicado_em = now(), padrao_versoes = '{"categorias": 91}', regra_versao = '1'
  WHERE id = :'verSan';
UPDATE central.documento SET estado = 'publicado', versao_publicada_id = :'verSan' WHERE id = :'docSan';

SELECT pg_temp.confere('D-047 · o PAN publicado lê as categorias da versão 91, com a retirada ainda presente',
  'garrote|Garrote da v1|5#vaca|Vaca da v1|6',
  (SELECT string_agg(codigo || '|' || nome || '|' || ordem, '#' ORDER BY ordem)
   FROM central.categorias_da_versao_do_documento(:'verPan')));

SELECT pg_temp.confere('D-047 · o calendário sanitário publicado lê as categorias da versão 91',
  'garrote|Garrote da v1|5#vaca|Vaca da v1|6',
  (SELECT string_agg(codigo || '|' || nome || '|' || ordem, '#' ORDER BY ordem)
   FROM central.categorias_da_versao_do_documento(:'verSan')));

SELECT pg_temp.confere('D-047 · a leitura viva continua na versão 92, com o garrote renomeado e sem a vaca',
  '92|garrote|Garrote da v2|0',
  (SELECT central.padrao_vigente_numero('categorias') || '|' ||
    (SELECT string_agg(codigo || '|' || nome, '#' ORDER BY ordem) FROM central.categoria_animal_vigente
      WHERE codigo = 'garrote') || '|' ||
    (SELECT count(*)::text FROM central.categoria_animal_vigente WHERE codigo = 'vaca')));

\ir replica_local/fim.sql
