## Regras de uso da VPS (decisão do dono, 02/12) — valem para TODO agente
1. **Teste só o que mudou** enquanto trabalha: `pnpm exec vitest run --changed origin/main --maxWorkers=2` (ou os arquivos de teste da sua pasta), `pnpm exec eslint --cache --max-warnings 0 <arquivos/pastas que você mexeu>`, `pnpm exec tsc -b` (incremental). Nunca rode a suíte inteira sem `--maxWorkers=2`. Antes do PR, rode a bateria da SUA área uma vez; a bateria completa é da fila de merge.
2. **Banco: um Supabase de agente por vez na VPS.** Tudo que sobe banco roda dentro do cadeado e derruba no fim, mesmo com falha:
   `flock /var/lock/central-banco-agentes.lock bash -c 'export CENTRAL_BANCO_PROJETO=<seu-nome> CENTRAL_BANCO_DESLOCAMENTO=<3000..9000, único>; pnpm banco:subir && pnpm banco:testar && pnpm banco:tipos:conferir; r=$?; pnpm banco:derrubar; exit $r'`
   Junte tudo o que precisa do banco (testar, tipos, semear, seus testes) numa só ida ao cadeado. Nunca deixe o Supabase ligado enquanto coda.
3. **Instalação:** `pnpm install --frozen-lockfile --prefer-offline` (reaproveita o cache do pnpm; não baixa de novo).
