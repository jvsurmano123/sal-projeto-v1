BEGIN;

\set autor 'd9200000-0000-0000-0000-000000000001'
\set cliente 'd9200000-0000-0000-0000-000000000002'
\set fazenda 'd9200000-0000-0000-0000-000000000003'
\set evento 'd9200000-0000-0000-0000-000000000004'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (:'autor', 'autor@pacote.teste', now());
INSERT INTO central.usuario (id, nome, tipo, ativo) VALUES (:'autor', 'Autor do pacote', 'maxima', true);
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cliente', 'Cliente do pacote', '11222333000181', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso) VALUES
  (:'fazenda', :'cliente', 'Fazenda do pacote', 'Cáceres', 'MT', 'America/Cuiaba');
INSERT INTO central.retiro (id, fazenda_id, nome) VALUES (gen_random_uuid(), :'fazenda', 'Sede');
INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, sincronizado_em, autor_id, origem, payload,
  payload_versao, situacao, regra_versao) VALUES
  (:'evento', :'fazenda', 'transferencia', current_date, '2026-12-01 10:00:00+00', '2026-12-01 09:00:00+00', :'autor',
   'api', '{}'::jsonb, 1, 'aguardando_aprovacao', '1');

SELECT pg_temp.confere('C4.1 · o pacote do campo leva o sincronizadoEm do evento e mantém o PAN', 'true|true|true',
  ((central.pacote_do_campo(:'fazenda') -> 'eventos' -> 0 ->> 'sincronizadoEm') IS NOT NULL)::text || '|' ||
  (((central.pacote_do_campo(:'fazenda') -> 'eventos' -> 0 ->> 'sincronizadoEm')::timestamptz =
    '2026-12-01 09:00:00+00'::timestamptz))::text || '|' ||
  ((central.pacote_do_campo(:'fazenda') ? 'pan'))::text);

\ir replica_local/fim.sql
