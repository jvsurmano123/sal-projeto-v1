BEGIN;

\set dt     'b9000000-0000-0000-0000-0000000000e1'
\set cli    'b9100000-0000-0000-0000-0000000000e1'
\set faz    'b9200000-0000-0000-0000-0000000000e1'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;

SELECT (now() AT TIME ZONE 'America/Cuiaba')::date AS hoje \gset

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (:'dt', 'dt@pacote.teste', now());
INSERT INTO central.usuario (id, nome, tipo, dois_fatores_obrigatorio)
  VALUES (:'dt', 'Diretoria técnica', 'maxima', true);
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa)
  VALUES (:'cli', 'Cliente do pacote', '12345678901', 'fisica');
INSERT INTO central.fazenda (id, cliente_id, nome, fuso)
  VALUES (:'faz', :'cli', 'Fazenda do pacote', 'America/Cuiaba');

SELECT central.publicar_padrao_de_tabela_com_chave('categorias',
  '{"categorias":[{"codigo":"vaca_teste","nome":"Vaca teste","sexo":"femea","uaReferencia":1,"classeTamanhoLote":"novilhas_vacas","tecnica":false},{"codigo":"boi_teste","nome":"Boi teste","sexo":"macho","uaReferencia":1.2,"classeTamanhoLote":"engorda","tecnica":false}]}',
  :'dt', NULL);
SELECT central.publicar_padrao_de_tabela_com_chave('racas',
  '{"racas":[{"codigo":"nelore_teste","nome":"Nelore teste"}]}', :'dt', NULL);
SELECT central.publicar_padrao_de_tabela_com_chave('causas_morte',
  '{"causasMorte":[{"codigo":"causa_teste","nome":"Causa teste","grupo":"outros"}]}', :'dt', NULL);

SELECT pg_temp.confere('D-929 · a vigente de raças é a versão publicada no teste', '2',
  (SELECT central.padrao_vigente_numero('racas'))::text);
SELECT pg_temp.confere('D-929 · a versão vigente de raças tem a raça publicada', '1',
  (SELECT count(*) FROM central.raca r JOIN central.padrao_versao v ON v.id = r.padrao_versao_id
   WHERE v.tipo = 'racas' AND v.numero = central.padrao_vigente_numero('racas'))::text);
SELECT pg_temp.confere('D-929 · a vigente de causas é a versão publicada no teste', '2',
  (SELECT central.padrao_vigente_numero('causas_morte'))::text);
SELECT pg_temp.confere('D-929 · a versão vigente de causas tem a causa publicada', '1',
  (SELECT count(*) FROM central.causa_morte c JOIN central.padrao_versao v ON v.id = c.padrao_versao_id
   WHERE v.tipo = 'causas_morte' AND v.numero = central.padrao_vigente_numero('causas_morte'))::text);
SELECT pg_temp.confere('D-929 · o pacote leva as categorias da versão vigente', 'boi_teste,vaca_teste',
  (SELECT string_agg(x ->> 'codigo', ',' ORDER BY x ->> 'codigo')
   FROM jsonb_array_elements(central.pacote_do_campo(:'faz') -> 'categorias') x));
SELECT pg_temp.confere('D-929 · o pacote leva as raças da versão vigente', 'nelore_teste',
  (SELECT string_agg(x ->> 'codigo', ',' ORDER BY x ->> 'codigo')
   FROM jsonb_array_elements(central.pacote_do_campo(:'faz') -> 'racas') x));
SELECT pg_temp.confere('D-929 · o pacote leva as causas da versão vigente', 'causa_teste',
  (SELECT string_agg(x ->> 'codigo', ',' ORDER BY x ->> 'codigo')
   FROM jsonb_array_elements(central.pacote_do_campo(:'faz') -> 'causasDeMorte') x));
SELECT pg_temp.confere('E8 · o pacote mantém currais, sistemas, capatazes e cochos', 'array|array|array|array',
  (SELECT string_agg(jsonb_typeof(central.pacote_do_campo(:'faz') -> chave), '|' ORDER BY ordem)
   FROM unnest(ARRAY['currais', 'sistemasDeTerminacao', 'capatazes', 'cochos']) WITH ORDINALITY AS k (chave, ordem)));

CREATE TEMP TABLE versoes (id uuid) ON COMMIT DROP;
INSERT INTO versoes VALUES (central.publicar_padrao_de_tabela_com_chave('categorias',
  '{"categorias":[{"codigo":"vaca_teste","nome":"Vaca teste","sexo":"femea","uaReferencia":1,"classeTamanhoLote":"novilhas_vacas","tecnica":false},{"codigo":"boi_teste","nome":"Boi teste","sexo":"macho","uaReferencia":1.2,"classeTamanhoLote":"engorda","tecnica":false}]}',
  :'dt', 'pedido-1'));
INSERT INTO versoes VALUES (central.publicar_padrao_de_tabela_com_chave('categorias',
  '{"categorias":[{"codigo":"vaca_teste","nome":"Vaca teste","sexo":"femea","uaReferencia":1,"classeTamanhoLote":"novilhas_vacas","tecnica":false},{"codigo":"boi_teste","nome":"Boi teste","sexo":"macho","uaReferencia":1.2,"classeTamanhoLote":"engorda","tecnica":false}]}',
  :'dt', 'pedido-1'));

SELECT pg_temp.confere('C1 · a mesma chave de pedido devolve a mesma versão', '2|1',
  (SELECT count(*)::text FROM versoes) || '|' || (SELECT count(DISTINCT id)::text FROM versoes));
SELECT pg_temp.confere('C1 · a mesma chave não cria outra versão', '3',
  (SELECT count(*)::text FROM central.padrao_versao WHERE tipo = 'categorias' AND estado = 'publicada'));

\ir replica_local/fim.sql
