BEGIN;

CREATE TEMP TABLE resultado (n serial, teste text, esperado text, obtido text) ON COMMIT DROP;

CREATE FUNCTION pg_temp.confere(p_teste text, p_esperado text, p_obtido text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO resultado (teste, esperado, obtido) VALUES (p_teste, p_esperado, p_obtido);
$$;

CREATE FUNCTION pg_temp.tem_a_politica_do_segundo_fator(p_tabela oid) RETURNS boolean LANGUAGE sql AS $$
  SELECT EXISTS (
    SELECT 1 FROM pg_policy p
    WHERE p.polrelid = p_tabela
      AND p.polname = 'exige_segundo_fator_da_equipe_maxima'
      AND NOT p.polpermissive
      AND p.polcmd IN ('r', '*')
      AND 'authenticated'::regrole = ANY (p.polroles)
      AND pg_get_expr(p.polqual, p.polrelid) LIKE '%central.sessao_cumpre_o_segundo_fator()%'
  )
$$;

CREATE FUNCTION pg_temp.tabelas_sem_o_segundo_fator() RETURNS text LANGUAGE sql AS $$
  SELECT coalesce(string_agg(c.oid::regclass::text, ',' ORDER BY c.oid::regclass::text), '')
  FROM pg_class c
  WHERE c.relkind IN ('r', 'p')
    AND (
      (c.relnamespace = 'central'::regnamespace AND c.oid <> 'central.equipe_maxima'::regclass)
      OR (c.relnamespace IN ('migracao'::regnamespace, 'seguranca'::regnamespace)
          AND (has_table_privilege('authenticated', c.oid, 'SELECT')
               OR EXISTS (SELECT 1 FROM pg_policy p WHERE p.polrelid = c.oid AND p.polpermissive
                          AND ('authenticated'::regrole = ANY (p.polroles) OR 0::oid = ANY (p.polroles)))))
    )
    AND NOT pg_temp.tem_a_politica_do_segundo_fator(c.oid)
$$;

SELECT pg_temp.confere('D-740 · ENG-178 · toda tabela do central exige o segundo fator da equipe Máxima, menos a própria linha da equipe',
  '', pg_temp.tabelas_sem_o_segundo_fator());

SELECT pg_temp.confere('D-740 · toda tabela do central tem RLS ligado, sem o qual a política restritiva não vale', '',
  (SELECT coalesce(string_agg(c.relname, ',' ORDER BY c.relname), '') FROM pg_class c
   WHERE c.relnamespace = 'central'::regnamespace AND c.relkind IN ('r', 'p') AND NOT c.relrowsecurity));

SELECT pg_temp.confere('D-740 · a única exceção é equipe_maxima: sem o segundo fator só a própria linha; a da região passa pela função que exige o fator',
  '(usuario_id IN ( SELECT central.pessoas_da_equipe_que_vejo() AS pessoas_da_equipe_que_vejo)),(usuario_id = ( SELECT auth.uid() AS uid))',
  (SELECT string_agg(pg_get_expr(p.polqual, p.polrelid), ',' ORDER BY p.polname) FROM pg_policy p
   WHERE p.polrelid = 'central.equipe_maxima'::regclass AND p.polpermissive));

SELECT pg_temp.confere('D-740 · nenhuma view nos schemas da Central passa por cima do RLS (security_invoker)', '',
  (SELECT coalesce(string_agg(c.oid::regclass::text, ',' ORDER BY 1), '') FROM pg_class c
   WHERE c.relkind IN ('v', 'm')
     AND c.relnamespace IN ('central'::regnamespace, 'migracao'::regnamespace, 'seguranca'::regnamespace)
     AND (c.relkind = 'm' OR NOT coalesce('security_invoker=true' = ANY (c.reloptions), false))
     AND has_table_privilege('authenticated', c.oid, 'SELECT')));

CREATE TABLE central.tabela_nova_sem_a_politica (id uuid PRIMARY KEY, fazenda_id uuid NOT NULL);
ALTER TABLE central.tabela_nova_sem_a_politica ENABLE ROW LEVEL SECURITY;
CREATE POLICY le_por_vinculo ON central.tabela_nova_sem_a_politica FOR SELECT TO authenticated USING (true);
CREATE TABLE migracao.tabela_nova_lida_pela_equipe (id uuid PRIMARY KEY);
GRANT SELECT ON migracao.tabela_nova_lida_pela_equipe TO authenticated;
CREATE TABLE central.tabela_nova_com_politica_errada (id uuid PRIMARY KEY);
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.tabela_nova_com_politica_errada
  FOR SELECT TO authenticated USING (true);

SELECT pg_temp.confere('D-740 · tabela criada depois sem a política, ou com a política de mesmo nome mas permissiva e sem a regra, quebra o teste',
  'central.tabela_nova_com_politica_errada,central.tabela_nova_sem_a_politica,migracao.tabela_nova_lida_pela_equipe',
  pg_temp.tabelas_sem_o_segundo_fator());

DROP POLICY exige_segundo_fator_da_equipe_maxima ON central.tabela_nova_com_politica_errada;
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.tabela_nova_com_politica_errada
  AS RESTRICTIVE FOR SELECT TO authenticated USING ((SELECT central.sessao_cumpre_o_segundo_fator()));

SELECT pg_temp.confere('D-740 · com a política restritiva certa a tabela nova sai da lista',
  'central.tabela_nova_sem_a_politica,migracao.tabela_nova_lida_pela_equipe',
  pg_temp.tabelas_sem_o_segundo_fator());

\ir replica_local/fim.sql
