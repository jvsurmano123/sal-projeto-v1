
## Como trabalhar sendo dono do módulo
Você é o **dono deste módulo inteiro** (domínio → aplicação → banco → Edge Functions → telas do campo), na ordem das camadas da ADR 0010. Não espere outro agente: decida você (o dono delegou as aprovações, D-924) e registre as decisões no PR.
- **Plano vivo:** no primeiro PR, escreva na descrição a lista de issues do módulo com checkboxes e a ordem; atualize a cada etapa. Se o seu contexto for reiniciado, retome por ela.
- **Entregue em etapas:** cada camada (ou issue) vira um PR a partir da origin/main, com `Closes #N`. Depois de abrir um PR, **siga para a próxima etapa sem esperar o merge**: crie a branch seguinte a partir da branch anterior e, quando a anterior entrar na main, integre a main. 
- **Integre a origin/main todo dia** (commit de merge, sem force-push).
- **Fique na sua pasta:** `packages/dominio/src/<contexto>/`, `packages/aplicacao/src/<contexto>/`, `supabase/functions/<funcao>/`, `apps/central/src/funcionalidades/<modulo>/`. Arquivo compartilhado (rotas, composição, índices) só o mínimo, uma linha.
- **Telas do campo** dependem da casca S-04 e dos componentes de campo (issues 225, 226, 228), que são do dono da Base do campo. Até eles entrarem na main, faça as camadas de baixo; depois, as telas, seguindo o Paper (get_jsx/get_screenshot) e o DESIGN.md (densidade campo).
- Migrations: antes de criar, confira as versões que já existem em origin/main e nos PRs abertos (`gh pr list` + `git ls-remote`) e use uma versão maior e única.
- Ao terminar cada etapa, mande uma mensagem curta ao coordenador (worker_done só quando o módulo inteiro acabar, ou se travar).

## Pastas (regra anti-conflito)
Regra nova para evitar conflito entre agentes (decisão do dono): (1) mexa SÓ nas pastas do seu módulo (dominio/<contexto>, aplicacao/<contexto>, supabase/functions/<suas funções>, apps/central/src/funcionalidades/<módulo>, migrations e testes SQL seus). (2) NÃO edite arquivos compartilhados (packages/ui, contratos comuns, autorizar, casca, composicao.ts, rotas.tsx, packages/*/src/index.ts raiz, testes/index.ts, READMEs da raiz/pacote, banco.gerado.ts à mão): se precisar, use 'ask' dizendo o que precisa; o coordenador faz ou passa ao dono da plataforma. (3) NÃO copie código de outro módulo/PR: peça para virar compartilhado. (4) Migration: nome provisório 99999999999999_<nome>.sql; a fila de merge dá a versão final. (5) Por enquanto fique em domínio, aplicação, banco e Edge Functions; telas só depois da reorganização (vou avisar).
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
