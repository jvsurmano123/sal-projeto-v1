## Regras comuns (leia antes de tudo)
- Responda e escreva em **português do Brasil**.
- Leia `AGENTS.md`, `docs/engenharia/manual.md`, `docs/engenharia/checklist-revisao.md`, `docs/engenharia/backlog-e-tarefas.md` e a `docs/adr/0010-central-maxima-arquitetura-em-camadas-e-portas.md`. Siga as regras ENG à risca, em especial: **nenhum comentário em nenhum arquivo novo** (ENG-199, inclusive JSON/tsconfig/YAML quando possível), sem `eslint-disable`/`@ts-ignore`, versões exatas de dependências (ENG-206), Context7 antes de instalar qualquer dependência (AGENTS.md), **somente pnpm**.
- A tarefa é a issue do GitHub indicada (`gh issue view N`). Os critérios de aceite dela são o contrato. Se um critério for impossível ou contraditório, use `ask` antes de inventar.
- **Não altere o app atual** (`src/`, `public/`, configs da raiz que o app atual usa) além do mínimo que a tarefa exige; o app atual precisa continuar passando em `pnpm build`, `pnpm test:run` e no CI.
- Banco: **nunca** toque no Supabase de produção. Use só local/Docker. A VPS é compartilhada (4 CPUs, ~8 GB livres, outros serviços rodando): suba containers só para testar e derrube em seguida.
- Git: crie uma branch `feat/<numero>-<slug>` a partir de `origin/main`. Conventional Commits em pt-BR; toda mensagem de commit termina com a linha `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. A autoria git já está configurada (jvsurmano123); não a altere.
- Ao terminar: rode lint/tipos/testes localmente, faça push e abra **um PR** para `main` com o modelo do manual (ENG-134: O que muda, Por quê, Onde focar na revisão, Como verifiquei, Riscos, Checklist), com `Closes #N` (ENG-139), e a descrição terminando com a linha `🤖 Generated with [Claude Code](https://claude.com/claude-code)`. Use `--body-file`. 
- Quadro do projeto: mova a issue para "Fazendo" ao começar e para "Revisão" ao abrir o PR: `gh project item-list 1 --owner jvsurmano123 --limit 300 --format json` para achar o item; projeto `PVT_kwHOC7H8Dc4BuGJc`, campo Status `PVTSSF_lAHOC7H8Dc4BuGJczhsMPkg` (pegue os ids das opções com `gh project field-list 1 --owner jvsurmano123 --format json`).
- O CI roda num runner próprio da VPS (fila única e lenta): **NÃO espere o CI**. Depois do push e de abrir o PR, termine com `worker_done`; o coordenador acompanha o CI e devolve a tarefa se falhar por causa do seu PR. Se o seu PR foi criado antes do PR #408 (CI na VPS) entrar, integre a main para usar o CI novo.
- `worker_done` com: número e link do PR, o último commit, o que foi verificado (comandos e saídas resumidas), desvios dos critérios e riscos.
- Não escreva "#123" (número de issue/PR) em arquivo .ts/.tsx/.css: o temaCentral.test.ts (ENG-054) lê como cor hex e o CI falha. Escreva "PR 123" ou "issue 123". Rode `pnpm exec vitest run src/__tests__/temaCentral.test.ts` antes do push.

## Processo novo (02/12, decisão do dono)
- **CI do GitHub desligado.** A validação é a sua: rode TODA a bateria da sua área localmente antes do PR (tsc -b, lint:central, formatar:conferir, verificar:comentarios, arquitetura, vitest das áreas tocadas, temaCentral e versaoDasMigrations; com migration: banco:subir/testar/tipos:conferir/derrubar com CENTRAL_BANCO_PROJETO próprio; com supabase/functions: deno task verificar e testar com /opt/actions-runner/_work/_tool/deno/2.1.4/x64/deno). Não diga "fica com o CI": não há CI.
- **Branch sempre a partir da origin/main**, PR pequeno (uma issue ou menos), atrás da flag do bloco. Não empilhe em branch de outro PR aberto; se depender de algo não mergeado, use `ask`.
- **Revisão independente obrigatória (ENG-135) antes do worker_done:** rode a skill de code review (ou um subagente revisor sem o seu contexto) no diff do seu PR, focando em bug, segurança, concorrência e regra de negócio; corrija o que for grave e liste o resto no PR em "Revisão de agente".

## Regras de uso da VPS (decisão do dono, 02/12) — valem para TODO agente
1. **Teste só o que mudou** enquanto trabalha: `pnpm exec vitest run --changed origin/main --maxWorkers=2` (ou os arquivos de teste da sua pasta), `pnpm exec eslint --cache --max-warnings 0 <arquivos/pastas que você mexeu>`, `pnpm exec tsc -b` (incremental). Nunca rode a suíte inteira sem `--maxWorkers=2`. Antes do PR, rode a bateria da SUA área uma vez; a bateria completa é da fila de merge.
2. **Banco: um Supabase de agente por vez na VPS.** Tudo que sobe banco roda dentro do cadeado e derruba no fim, mesmo com falha:
   `flock /var/lock/central-banco-agentes.lock bash -c 'export CENTRAL_BANCO_PROJETO=<seu-nome> CENTRAL_BANCO_DESLOCAMENTO=<3000..9000, único>; pnpm banco:subir && pnpm banco:testar && pnpm banco:tipos:conferir; r=$?; pnpm banco:derrubar; exit $r'`
   Junte tudo o que precisa do banco (testar, tipos, semear, seus testes) numa só ida ao cadeado. Nunca deixe o Supabase ligado enquanto coda.
3. **Instalação:** `pnpm install --frozen-lockfile --prefer-offline` (reaproveita o cache do pnpm; não baixa de novo).

## Merge pelo próprio agente (decisão do dono, 02/12) — substitui "não faça merge"
Você faz o merge do seu PR assim que ele estiver pronto, sem esperar ninguém:
```
flock /var/lock/central-merge.lock bash -c '
  git fetch origin && git merge --no-edit origin/main || exit 1
  # se tiver migration 99999999999999_*.sql: git mv para uma versão maior que a última de origin/main (formato AAAAMMDDHHMMSS) e ajuste referências
  # rode a bateria da SUA área + tsc -b + temaCentral + versaoDasMigrations; com migration, também o banco (dentro do cadeado do banco)
  git push && gh pr merge <N> --merge
'
```
- Se a bateria falhar por causa do merge com a main, conserte e tente de novo. Não force nada.
- Depois do merge: `bash /tmp/claude-0/-root-orca-workspaces-sal-projeto-v1-transformar-central-maxima/cae3e6a1-70b8-4317-81c3-a0c614c67171/scratchpad/quadro-sync.sh` e siga para a próxima etapa. Sem limite de PRs abertos.
- Se você quebrar a main, consertar é a sua prioridade número 1.
- Seu PR depende de outro que ainda não entrou? Faça merge depois dele (pergunte ao coordenador só se travar).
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
