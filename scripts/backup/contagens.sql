SELECT format('%s.%s', n.nspname, c.relname) || E'\t' ||
       (xpath('/row/total/text()',
              query_to_xml(format('SELECT count(*) AS total FROM %I.%I', n.nspname, c.relname), false, true, '')))[1]::text
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE c.relkind IN ('r', 'p')
  AND n.nspname = ANY (string_to_array(:'esquemas', ' '))
ORDER BY 1;
