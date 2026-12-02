# Tarefa: issue #216 · [Fase 0 · Design system] Campo de texto e número com unidade

Implemente a issue #216 do repositório jvsurmano123/sal-projeto-v1 (leia com `gh issue view 216` e o épico #147). Já estão na main o tema e o Storybook do `@central/ui` (#214), o **SeloDeStatus (#217)** e os **botões (#215, PR #372: Botao, BotaoIcone, BotaoDeCampo, tokens de hover, storybook-addon-pseudo-states, teste de raiz title = noPaper)** — siga exatamente o mesmo padrão. **Você tem o MCP do Paper**: o campo de texto e o número com unidade devem ser iguais aos da página "01 · Design system" (get_guide primeiro, depois get_jsx/get_computed_styles; só leitura). O dono delegou todas as aprovações (D-924): decida os detalhes pela proposta mais coerente com o Paper e o DESIGN.md e registre no PR. Esta tarefa destrava a tela de entrar do núcleo (#345).

Em paralelo: #314, #328, #329, #347. Mexa só no que a sua tarefa exige e integre a main antes de abrir o PR.

## Regras comuns (leia antes de tudo)
- Responda e escreva em **português do Brasil**.
- Leia `AGENTS.md`, `docs/engenharia/manual.md`, `docs/engenharia/checklist-revisao.md`, `docs/engenharia/backlog-e-tarefas.md` e a `docs/adr/0010-central-maxima-arquitetura-em-camadas-e-portas.md`. Siga as regras ENG à risca, em especial: **nenhum comentário em nenhum arquivo novo** (ENG-199, inclusive JSON/tsconfig/YAML quando possível), sem `eslint-disable`/`@ts-ignore`, versões exatas de dependências (ENG-206), Context7 antes de instalar qualquer dependência (AGENTS.md), **somente pnpm**.
- A tarefa é a issue do GitHub indicada (`gh issue view N`). Os critérios de aceite dela são o contrato. Se um critério for impossível ou contraditório, use `ask` antes de inventar.
- **Não altere o app atual** (`src/`, `public/`, configs da raiz que o app atual usa) além do mínimo que a tarefa exige; o app atual precisa continuar passando em `pnpm build`, `pnpm test:run` e no CI.
- Banco: **nunca** toque no Supabase de produção. Use só local/Docker. A VPS é compartilhada (4 CPUs, ~8 GB livres, outros serviços rodando): suba containers só para testar e derrube em seguida.
- Git: crie uma branch `feat/<numero>-<slug>` a partir de `origin/main`. Conventional Commits em pt-BR; toda mensagem de commit termina com a linha `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. A autoria git já está configurada (jvsurmano123); não a altere.
- Ao terminar: rode lint/tipos/testes localmente, faça push e abra **um PR** para `main` com o modelo do manual (ENG-134: O que muda, Por quê, Onde focar na revisão, Como verifiquei, Riscos, Checklist), com `Closes #N` (ENG-139), e a descrição terminando com a linha `🤖 Generated with [Claude Code](https://claude.com/claude-code)`. Use `--body-file`. **Não faça merge.**
- Quadro do projeto: mova a issue para "Fazendo" ao começar e para "Revisão" ao abrir o PR: `gh project item-list 1 --owner jvsurmano123 --limit 300 --format json` para achar o item; projeto `PVT_kwHOC7H8Dc4BuGJc`, campo Status `PVTSSF_lAHOC7H8Dc4BuGJczhsMPkg` (pegue os ids das opções com `gh project field-list 1 --owner jvsurmano123 --format json`).
- Espere o CI do PR terminar (`gh pr checks <n> --watch`). Se falhar por causa sua, corrija e faça push de novo.
- `worker_done` com: número e link do PR, resultado do CI, o que foi verificado (comandos e saídas resumidas), desvios dos critérios e riscos.
