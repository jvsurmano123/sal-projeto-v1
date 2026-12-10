# Regras essenciais · modo entrega

**Única leitura obrigatória, junto com o ticket do seu módulo (D-1024 e D-1025, 10/12/2026).** O [`manual.md`](manual.md), o [`checklist-revisao.md`](checklist-revisao.md) e o [`backlog-e-tarefas.md`](backlog-e-tarefas.md) servem só de consulta. Até a primeira entrega, este texto vale quando eles disserem o contrário.

## 1. Um agente por módulo, de ponta a ponta

- O ticket da frente (E2, E3, … G8) é o contrato inteiro: banco, functions, domínio, leitores, telas e testes.
- Faça um PR por módulo, ou poucos PRs grandes. Não há tickets filhos.
- Use subagentes para entender o código em paralelo e para codar partes independentes do módulo, cada um em arquivos diferentes. No máximo 2 subagentes por agente, e só o agente principal roda comando pesado. Você revisa e junta tudo.
- Decida os detalhes sozinho. Só pergunte ao coordenador o que muda uma regra de negócio, pelo `traycer_send_message` com `expectReply: true`. Nunca pergunte ao dono.

## 2. Telas

- O Paper não trava, e a ENG-161 está suspensa.
- Se existir prancheta no Paper, use como referência. Se não existir, siga o `DESIGN.md` e o padrão das telas que já existem no app.
- Use só os tokens do `DESIGN.md`, nunca hex nem cor crua do Tailwind. Use `rounded-none`, e só o badge leva `rounded-[3px]`.

## 3. Segurança (não muda)

- **Migration:**
  - só pelo pipeline e só acrescentando: `CREATE`, `ADD COLUMN` anulável ou com padrão, `GRANT`, RLS e `INSERT … ON CONFLICT DO NOTHING`;
  - nada de `UPDATE`, `DELETE`, `DO`, `DROP` solto, `RENAME` ou `ALTER COLUMN TYPE`;
  - toda tabela nova leva RLS e a política `exige_segundo_fator_da_equipe_maxima`.
- **Versão da migration:** `20261211` + o horário (`HHMMSS`) do último push. Se, na hora do merge, a `main` tiver uma versão maior, faça `git mv` para o horário atual, sem mudar o conteúdo.
- **Nenhum segredo literal, nem em teste.** Gere em tempo de execução. Antes de cada push, rode:

  `gitleaks git --config .gitleaks.toml --redact --log-opts="origin/main..HEAD" .`
- **Produção nunca.** Nunca toque em `ayilvxvjutisbaukhmyw`, `vyqhrmmhimrrmdufnzdn` nem `omnbwnwskhckqgekqidx`. Nenhum dado de negócio em log ou PR.

## 4. Código e testes

- Código sem comentários. Siga as camadas da ADR 0010: a regra fica no domínio, e o fornecedor fica só dentro de um adaptador.
- **Nada simulado** no caminho real. Sem base, a tela mostra "sem base" ou "≈", nunca um número inventado.
- O valor esperado do teste vem da decisão D-xxx, e não do código testado.

## 5. Na VPS, só o leve

- **Comando pesado só com `pesado`.** Todo `tsc`, `vitest`, `deno test`, `eslint` ou build roda assim: `pesado <comando>` (`/usr/local/bin/pesado`). São 2 vagas na VPS inteira, e quem chega depois espera. Às 12:10 de 10/12/2026, vários `tsc` em paralelo, de 1,3 GB cada, encheram a swap de 6 GB.
- **Prova local antes do push (D-1027):** o `tsc` do pacote mexido e os testes dos arquivos mexidos, verdes, com `pesado`. Faça um push só, com todas as correções juntas.
- **Na VPS:** o `tsc` do pacote, o `eslint` e o `prettier` dos arquivos mexidos, e o arquivo de teste que você mexeu.
- **Só no CI:** a suíte inteira, o Playwright, o pgTAP e qualquer coisa com banco.
- Nunca rode `supabase start` nem `banco:subir` na VPS, e não deixe processo em segundo plano.

## 6. Pronto = CI verde

- **A publicação está parada até o dono mandar:** o Publicar só roda manualmente. O CI é a prova de que o código publica.
- **Para entrar:** faça merge da `origin/main` no seu ramo, sem rebase, e deixe o CI verde. O PR entra com o CI verde.
- **Quando o revisor segura:** só se o PR mexe em migration, RLS, auth ou Edge Function, e só por segurança ou perda de dado, numa rodada.
- **Os outros PRs:** o revisor lê depois do merge e abre uma correção se achar algo grave.
- **Commit:** termina com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **PR:**
  - cita "Ticket no Traycer: \<título> · Decisões \<D-xxx>";
  - não usa `Closes #N`;
  - termina com "🤖 Generated with [Claude Code](https://claude.com/claude-code)".
- **Relatório ao coordenador** (`expectReply: true`):
  - o PR, o SHA e o CI;
  - o que entregou e o que ficou de fora;
  - as decisões que você tomou sozinho.
