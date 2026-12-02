## Modo rápido (decisão do dono, 02/12) — SUBSTITUI as regras de PR, revisão e merge acima
- **Sem PR e sem revisão de agente.** Trabalhe numa branch local a partir da origin/main e suba DIRETO na main.
- **Testes básicos antes de subir:** `pnpm exec tsc -b`, `pnpm exec eslint --cache --max-warnings 0 <o que você mexeu>`, `pnpm exec vitest run --changed origin/main --maxWorkers=2`. Com migration: o banco (dentro do cadeado do banco). Com supabase/functions: `deno task verificar`.
- **Subir:**
```
flock /var/lock/central-merge.lock bash -c 'git fetch origin && git merge --no-edit origin/main && pnpm exec tsc -b && git push origin HEAD:main'
```
  (migration provisória 99999999999999_*: renomeie para versão maior que a última da main antes do push). Commit com `Closes #N` fecha a issue.
- Suba **pequeno e frequente** (a cada etapa que passa nos testes básicos), e siga codando.
- Um guardião roda a bateria completa na main a cada 30 min. Se apontar um commit seu, consertar é a prioridade número 1.
- PR já aberto seu: faça o merge dele pelo mesmo cadeado (`gh pr merge N --merge` no lugar do push) e daí em diante suba direto.
