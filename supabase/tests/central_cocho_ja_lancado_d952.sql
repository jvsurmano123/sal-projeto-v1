BEGIN;

\set autor 'd9520000-0000-4000-8000-000000000001'
\set cliente 'd9520000-0000-4000-8000-000000000002'
\set fazenda 'd9520000-0000-4000-8000-000000000003'
\set cocho 'd9520000-0000-4000-8000-000000000004'
\set anterior 'd9520000-0000-4000-8000-000000000005'
\set correcao 'd9520000-0000-4000-8000-000000000006'
\set orfa 'd9520000-0000-4000-8000-000000000007'
\set inexistente 'd9520000-0000-4000-8000-000000000008'
\set estranho 'd9520000-0000-4000-8000-000000000011'
\set adiantada 'd9520000-0000-4000-8000-000000000012'

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;
GRANT ALL ON resultado TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE resultado_n_seq TO anon, authenticated, service_role;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;
CREATE FUNCTION pg_temp.como(p_uid text, p_nivel text DEFAULT 'aal2') RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_uid, 'session_id', p_uid, 'role', 'authenticated', 'aal', p_nivel)::text, true);
$$;

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (:'autor', 'joao@cocho.teste', now());
INSERT INTO central.usuario (id, nome, email, tipo, ativo) VALUES (:'autor', 'João do cocho', 'joao@cocho.teste', 'fazenda', true);
INSERT INTO central.cliente (id, nome, cpf_cnpj, tipo_pessoa) VALUES
  (:'cliente', 'Cliente do cocho', '11222333000181', 'juridica');
INSERT INTO central.fazenda (id, cliente_id, nome, municipio, uf, fuso) VALUES
  (:'fazenda', :'cliente', 'Fazenda do cocho', 'Cáceres', 'MT', 'America/Cuiaba');
INSERT INTO central.vinculo_fazenda (id, usuario_id, fazenda_id, papel_vinculo, origem) VALUES
  (gen_random_uuid(), :'autor', :'fazenda', 'usuario_fazenda', 'usuario_fazenda');
INSERT INTO central.usuario_fazenda (id, usuario_id, fazenda_id, perfil, retiros, ativo) VALUES
  (gen_random_uuid(), :'autor', :'fazenda', 'capataz', '{}', true);
INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (:'estranho', 'estranho@cocho.teste', now());
INSERT INTO central.usuario (id, nome, email, tipo, ativo) VALUES
  (:'estranho', 'Pessoa de fora', 'estranho@cocho.teste', 'fazenda', true);

CREATE FUNCTION pg_temp.evento(p_id uuid, p_sacos integer, p_corrige uuid) RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_object(
    'id', p_id, 'fazendaId', 'd9520000-0000-4000-8000-000000000003', 'tipo', 'distribuicao',
    'diaFato', (now() AT TIME ZONE 'America/Cuiaba')::date, 'registradoEm', now() - interval '1 minute',
    'payload', jsonb_build_object('cochoId', 'd9520000-0000-4000-8000-000000000004',
      'loteId', 'd9520000-0000-4000-8000-000000000009', 'suplementoId', 'd9520000-0000-4000-8000-000000000010',
      'sacos', p_sacos, 'instrucaoSacos', null, 'modo', 'hoje',
      'detalhes', jsonb_build_object('cochoRuim', false, 'reservatorio', null, 'observacao', null, 'local', null))
      || CASE WHEN p_corrige IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('corrigeLancamentoId', p_corrige) END,
    'payloadVersao', 3, 'regraVersao', '2', 'versoesConhecidas', '{}'::jsonb)
$$;

CREATE FUNCTION pg_temp.gravar(p_evento jsonb) RETURNS jsonb LANGUAGE sql AS $$
  SELECT central.gravar_lancamento_do_campo_em_nome(
    p_evento, 'd9520000-0000-4000-8000-000000000001', 'd9520000-0000-4000-8000-000000000001', 'celular-d952',
    'aceito', '{}'::jsonb, ARRAY['suplemento:d9520000-0000-4000-8000-000000000010'], '{}'::jsonb, NULL,
    coalesce((SELECT max(a.sequencia) FROM central.evento_agregado a
      WHERE a.fazenda_id = 'd9520000-0000-4000-8000-000000000003'), 0))
$$;

SELECT pg_temp.gravar(pg_temp.evento(:'anterior', 9, NULL));
SELECT pg_temp.gravar(pg_temp.evento(:'correcao', 7, :'anterior'));

SELECT pg_temp.confere('D-952 · gravar com corrigeLancamentoId grava tipo correcao apontando para o anterior',
  'correcao|' || :'anterior' || '|aceito',
  (SELECT e.tipo || '|' || e.corrige_evento_id || '|' || e.situacao FROM central.evento e WHERE e.id = :'correcao'));

SELECT pg_temp.confere('D-952 · distribuicao_valendo mostra os sacos corrigidos do anterior', '7|1',
  (SELECT (d.payload ->> 'sacos') || '|' || (count(*) OVER ())::text
   FROM central.distribuicao_valendo d
   WHERE d.fazenda_id = :'fazenda' AND d.payload ->> 'cochoId' = :'cocho'));

SELECT pg_temp.confere('D-952 · o reenvio idêntico da correção é idempotente', 'aceito|true|1',
  (WITH r AS (SELECT pg_temp.gravar(pg_temp.evento(:'correcao', 7, :'anterior')) AS j)
   SELECT (SELECT j ->> 'situacao' FROM r) || '|' || (SELECT j ->> 'repetido' FROM r) || '|' ||
     (SELECT count(*)::text FROM central.evento e WHERE e.corrige_evento_id = :'anterior')));

SELECT pg_temp.gravar(pg_temp.evento(:'orfa', 5, :'inexistente'));
SELECT pg_temp.confere('D-952 · correção de lançamento que não existe vai para revisão sem apontar para nada',
  'distribuicao|em_revisao|sem anterior|invalido_no_servidor|lancamento_anterior_nao_encontrado',
  (SELECT e.tipo || '|' || e.situacao || '|' || coalesce(e.corrige_evento_id::text, 'sem anterior') || '|' ||
     er.motivo || '|' || (er.detalhe ->> 'codigo')
   FROM central.evento e JOIN central.evento_revisao er ON er.evento_id = e.id
   WHERE e.id = :'orfa'));

INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, sincronizado_em, autor_id, origem, aparelho_id,
  payload, payload_versao, situacao, corrige_evento_id, regra_versao)
SELECT :'adiantada', e.fazenda_id, 'correcao', e.dia_fato, now(), now() - interval '1 hour', e.autor_id,
  'app_campo', 'celular-adiantado', jsonb_set(e.payload, '{sacos}', '4'), e.payload_versao, 'aceito', :'anterior', e.regra_versao
FROM central.evento e WHERE e.id = :'correcao';

SELECT pg_temp.confere('D-952 · vale a correção que chegou por último ao servidor, não a do relógio do aparelho', '7',
  (SELECT d.payload ->> 'sacos' FROM central.distribuicao_valendo d WHERE d.id = :'anterior'));

SET ROLE authenticated;
SELECT pg_temp.como(:'estranho');
SELECT pg_temp.confere('D-952 · quem não tem vínculo com a fazenda não recebe os nomes das pessoas', '[]',
  central.pessoas_do_pacote_do_campo(:'fazenda')::text);
SELECT pg_temp.como(:'autor');
SELECT pg_temp.confere('D-952 · o pacote do campo traz as pessoas da fazenda com o nome',
  :'autor' || '|João do cocho',
  (SELECT string_agg((p ->> 'usuarioId') || '|' || (p ->> 'nome'), ',')
   FROM jsonb_array_elements(central.pacote_do_campo(:'fazenda') -> 'pessoas') p));
SELECT pg_temp.confere('D-952 · o pacote do campo traz o payload vigente e não traz a correção solta',
  '7|0|["' || :'adiantada' || '", "' || :'correcao' || '"]|0',
  (WITH eventos AS (SELECT jsonb_array_elements(central.pacote_do_campo(:'fazenda') -> 'eventos') AS e)
   SELECT (SELECT e -> 'payload' ->> 'sacos' FROM eventos WHERE e ->> 'id' = :'anterior') || '|' ||
     (SELECT count(*)::text FROM eventos WHERE e ->> 'tipo' = 'correcao') || '|' ||
     (SELECT (e -> 'correcoes')::text FROM eventos WHERE e ->> 'id' = :'anterior') || '|' ||
     (SELECT count(*)::text FROM eventos WHERE e ->> 'id' = :'anterior' AND e -> 'payload' ? 'corrigeLancamentoId')));
RESET ROLE;
SELECT set_config('request.jwt.claims', '', true);

SELECT pg_temp.confere('D-952 · sem sessão de pessoa o pacote não expõe nomes', '0',
  jsonb_array_length(central.pacote_do_campo(:'fazenda') -> 'pessoas')::text);

\ir replica_local/fim.sql
