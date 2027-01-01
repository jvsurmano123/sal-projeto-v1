BEGIN;

\set max 'e1410000-0000-0000-0000-0000000000a1'
\set cli 'e1410000-0000-0000-0000-0000000000a2'
\set faz 'e1410000-0000-0000-0000-0000000000a3'
\set vacina 'e1410000-0000-0000-0000-0000000000a4'
\set cat1 'e1410000-0000-0000-0000-0000000000b1'
\set cat2 'e1410000-0000-0000-0000-0000000000b2'
\set garrote1 'e1410000-0000-0000-0000-0000000000c1'
\set vaca1 'e1410000-0000-0000-0000-0000000000c2'
\set garrote2 'e1410000-0000-0000-0000-0000000000c3'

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

CREATE FUNCTION pg_temp.itens(p_categoria text, p_produto text) RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_object('itens', jsonb_build_array(
    jsonb_build_object('categoriaId', p_categoria, 'mes', 3, 'produtoId', p_produto, 'dose', 2, 'unidadeDose', 'ml',
      'obrigatorio', true),
    jsonb_build_object('categoriaId', p_categoria, 'mes', 5, 'produtoId', p_produto, 'dose', 1, 'unidadeDose', 'ml',
      'obrigatorio', false)))
$$;

GRANT EXECUTE ON FUNCTION pg_temp.confere(text, text, text), pg_temp.tenta(text), pg_temp.itens(text, text)
  TO authenticated, service_role;

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (:'max', 'max@e1411.teste', now());
INSERT INTO central.usuario (id, nome, tipo) VALUES (:'max', 'Consultor Máxima', 'maxima');
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES (:'cli', 'Cliente E14.1.1', '12345678901', 'fisica');
INSERT INTO central.fazenda (id, cliente_id, nome, fuso) VALUES (:'faz', :'cli', 'Fazenda E14.1.1', 'America/Cuiaba');
INSERT INTO central.insumo_fazenda (id, fazenda_id, nome, tipo, custo_kg, ativo)
  VALUES (:'vacina', :'faz', 'Vacina contra aftosa', 'sanidade', 12, true);

INSERT INTO central.padrao_versao (id, tipo, numero) VALUES (:'cat1', 'categorias', 91);
INSERT INTO central.categoria_animal (id, padrao_versao_id, codigo, nome, sexo, ua_referencia, classe_tamanho_lote, ordem)
  VALUES
  (:'garrote1', :'cat1', 'garrote', 'Garrote da v91', 'macho', 1, 'garrotes', 5),
  (:'vaca1', :'cat1', 'vaca', 'Vaca da v91', 'femea', 1, 'novilhas_vacas', 6);
UPDATE central.padrao_versao SET estado = 'publicada', vigente_desde = '2026-12-01',
  publicado_por = :'max', publicado_em = now() WHERE id = :'cat1';

SET LOCAL ROLE service_role;
SELECT central.salvar_rascunho_de_documento(:'faz', 'calendario_sanitario', pg_temp.itens(:'garrote1', :'vacina'),
  :'max', 2027);
SELECT pg_temp.confere('D-722 · o calendário v1 publica com as categorias da v91', 'ok',
  pg_temp.tenta(format($s$SELECT central.publicar_documento(%L, 'calendario_sanitario', 1, '2027-01-10',
    '{"categorias": 91}', '1', %L, %L, %L, 2027)$s$, :'faz', pg_temp.itens(:'garrote1', :'vacina'),
    pg_temp.itens(:'garrote1', :'vacina'), :'max')));
RESET ROLE;

INSERT INTO central.padrao_versao (id, tipo, numero) VALUES (:'cat2', 'categorias', 92);
INSERT INTO central.categoria_animal (id, padrao_versao_id, codigo, nome, sexo, ua_referencia, classe_tamanho_lote, ordem)
  VALUES (:'garrote2', :'cat2', 'garrote', 'Garrote da v92', 'macho', 1, 'garrotes', 5);
UPDATE central.padrao_versao SET estado = 'publicada', vigente_desde = '2026-12-02',
  publicado_por = :'max', publicado_em = now() WHERE id = :'cat2';

SET LOCAL ROLE service_role;
SELECT central.salvar_rascunho_de_documento(:'faz', 'calendario_sanitario', pg_temp.itens(:'garrote1', :'vacina'),
  :'max', 2027);
SELECT pg_temp.confere('ENG-111 · o rascunho com os ids da v91 é recusado depois que o padrão foi para a v92 (D-722)',
  '23503',
  pg_temp.tenta(format($s$SELECT central.publicar_documento(%L, 'calendario_sanitario', 2, '2027-02-01',
    '{"categorias": 92}', '1', %L, %L, %L, 2027)$s$, :'faz', pg_temp.itens(:'garrote1', :'vacina'),
    pg_temp.itens(:'garrote1', :'vacina'), :'max')));
SELECT pg_temp.confere('D-896 · o rascunho guarda os itens da v91 inteiros enquanto ninguém os remapeia', '2',
  (SELECT jsonb_array_length(v.entrada -> 'itens')::text FROM central.documento_versao v
   JOIN central.documento d ON d.id = v.documento_id
   WHERE d.fazenda_id = :'faz' AND d.tipo = 'calendario_sanitario' AND v.estado <> 'publicada'));
RESET ROLE;

SELECT set_config('request.jwt.claims',
  json_build_object('sub', :'max', 'session_id', :'max', 'role', 'authenticated', 'aal', 'aal2')::text, true);
SET LOCAL ROLE authenticated;
SELECT pg_temp.confere('E14.1.1 · o consultor lê o código das categorias da v91 pelo id, para remapear o rascunho',
  'garrote|vaca',
  (SELECT string_agg(codigo, '|' ORDER BY codigo) FROM central.categoria_animal
   WHERE id IN (:'garrote1', :'vaca1')));
RESET ROLE;

SET LOCAL ROLE service_role;
SELECT central.salvar_rascunho_de_documento(:'faz', 'calendario_sanitario', pg_temp.itens(:'garrote2', :'vacina'),
  :'max', 2027);
SELECT pg_temp.confere('E14.1.1 · remapeado pelo código para a v92, o calendário v2 publica', 'ok',
  pg_temp.tenta(format($s$SELECT central.publicar_documento(%L, 'calendario_sanitario', 2, '2027-02-01',
    '{"categorias": 92}', '1', %L, %L, %L, 2027)$s$, :'faz', pg_temp.itens(:'garrote2', :'vacina'),
    pg_temp.itens(:'garrote2', :'vacina'), :'max')));
SELECT pg_temp.confere('D-896 · a v2 publicada leva os dois itens na categoria da v92', '2',
  (SELECT count(*)::text FROM central.calendario_sanitario_item i
   JOIN central.documento_versao v ON v.id = i.documento_versao_id
   WHERE v.fazenda_id = :'faz' AND v.numero = 2 AND i.categoria_id = :'garrote2'));
SELECT pg_temp.confere('D-047 · a v1 publicada continua com os itens nas categorias da v91', '2',
  (SELECT count(*)::text FROM central.calendario_sanitario_item i
   JOIN central.documento_versao v ON v.id = i.documento_versao_id
   WHERE v.fazenda_id = :'faz' AND v.numero = 1 AND i.categoria_id = :'garrote1'));

\ir replica_local/fim.sql
