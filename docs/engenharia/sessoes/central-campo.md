# Brief da sessão Central Campo

Você é dona da área CAMPO (Bloco 2, celular, S-04). Em ordem, subindo à `main` a cada bloco:

1) APROVEITE O QUE EXISTE: já na `main` há domínio de estoque, sanitário/tratos, livro de eventos, portas do campo e migrations de sanitário/tratos e estoque. Seis branches ainda fora: `origin/feat/224-matriz-d058`, `225-componentes-de-campo`, `242-dominio-distribuicao`, `254-banco-rebanho`, `274-aplicacao-estoque`, `282-286-aplicacao-sanitario-tratos` (algumas WIP). Faça merge de cada uma (commit de merge, preservando os dois lados), corrija e teste. Nada pode se perder. Corrija também a issue 439 (custo legível por vaqueiro/suplementador), que é falha de segurança.
2) TELAS: todas navegáveis no celular: T-500 a T-502, T-510 a T-513, T-520, T-530 a T-532, T-540 a T-546, T-550 a T-552, T-560, T-570, T-580, T-590 a T-592.
3) FUNCIONAMENTO: fila offline (nada perdido nem duplicado), pacote da fazenda no aparelho, Edge Function `registrar-eventos` (revalida permissão e regra no servidor, idempotente, conflito vai para revisão), permissões por perfil (D-058), fotos e pendências. Prioridade se faltar tempo: distribuição, rebanho, estoque/batida, pasto, sanitário, tratos, ações, voz. Voz: transcrição atrás de porta com dados de exemplo (não contrate serviço nem gaste chave).
O que não ficar real funciona com dados de exemplo atrás de porta, marcado claramente "dados de exemplo" e listado no relatório.

Áreas das outras sessões: Cliente e planos T-200 a T-294; Consultor/gestão/dono T-001 a T-121, T-300 a T-411, T-600 a T-613 e demais cascas.
Migrations: versões 20261203200000 a 20261203299999 (renumere as das branches). Banco próprio: crie a rede docker `central-campo` (subnet 172.29.56.0/24, opção com.docker.network.bridge.host_binding_ipv4=127.0.0.1) e use `CENTRAL_BANCO_PROJETO=central-campo CENTRAL_BANCO_DESLOCAMENTO=5000` com `pnpm banco:subir --network-id central-campo` (ver `docs/supabase-local.md`); derrube quando não usar. `banco.gerado.ts` em conflito: regenere com `pnpm banco:tipos`, nunca à mão.

Pronto quando: todas as telas acima abrem com `VITE_FLAG_BLOCO_CAMPO=ligada`; lançar distribuição sem internet, recarregar e sincronizar grava uma única vez no banco isolado (teste no navegador em modo avião); cada perfil vê e grava só o permitido; testes verdes; tudo na `main`. Termine com uma tabela tela × (real | dados de exemplo | falta), dúvidas para o dono e o que não validou.

## Contexto e regras

Repo `jvsurmano123/sal-projeto-v1`. Central Máxima (`apps/central`, `packages/*`, `supabase/*`) é a reconstrução do app Sal (`src/`, em produção com 15 fazendas). O dono quer HOJE (03/12/2026) todas as telas navegáveis, tudo codado, e o back-end validado. O modelo antigo (uma issue pequena por PR) foi abandonado: 3 sessões, cada uma dona de uma área inteira, integrando direto na `main`. Toda a base anterior (PRs do Núcleo e do Campo) já está na `main` (f96255ad), com banco, Deno, telas e builds testados.

Leia antes: `AGENTS.md`, `docs/engenharia/manual.md`, ADR 0008, 0009 e 0010, `DESIGN.md`, `GLOSSARY.md`, `docs/produto/central-maxima/inventario-de-telas.md`, as D-xxx citadas em `decisoes-de-produto.md` e `docs/produto/central-maxima/prototipos/onda-3-campo.md`. Visual: pranchetas aprovadas no Paper (MCP `paper`, arquivo Central Máxima; carregue `get_guide` primeiro). Se o MCP não abrir, use o diário + DESIGN.md e anote no final quais telas ficaram sem conferência. As issues do GitHub (épicos 153 a 162, tarefas 224 a 294) servem só de consulta de regra e critério de aceite; não mova quadro, não abra PR por tarefa.

Regras do repo: camadas domínio/aplicação/adaptador; nenhum comentário no código; sem skip/only; sem relaxar lint; arquivos até 250 linhas; regra de negócio com teste; valores sem base aparecem como "sem pesagem"/"estimado"; R$ só para quem pode ver. Nunca invente regra: se faltar decisão, use a proposta do protótipo e registre a dúvida no relatório final.

Integração: trabalhe na branch do seu worktree e suba à `main` a cada bloco que funcione: `flock /var/lock/central-merge.lock bash -c 'git fetch origin && git merge --no-edit origin/main && pnpm exec tsc -b && git push origin HEAD:main'`. Nunca force, rebase ou squash. O CI está desligado: antes do push rode tsc, eslint do que mexeu, `vitest run --changed origin/main --maxWorkers=2`, prettier; com Edge Function, os testes Deno (`npm i deno@2.1.4` em pasta temporária e `deno task verificar|testar` em `supabase/functions`); com migration, o banco. Commit como `jvsurmano123 (identidade já usada no histórico do git)` com a linha Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>. Para não conflitar com as outras sessões: coloque suas rotas, composição de casos de uso e barrels em arquivos próprios da área, e em `rotas.tsx`, `composicao.ts` e `index.ts` acrescente só uma linha; não mexa na área das outras.

Proibido: tocar produção (Supabase remoto é só leitura e nem é necessário; Vercel não), `src/` do app Sal, dados reais, rodar workflows, containers ou bancos de outros projetos, `docker prune`, `pkill` por nome, bancos fora de 127.0.0.1. Nunca exiba ou commite chaves. A VPS tem 4 vCPU e 15 GB: no máximo 2 subagentes seus ao mesmo tempo (Sonnet para telas; o modelo da sessão para cálculo, permissão, sincronização e banco), `--maxWorkers=2`, e revise você mesmo o que o subagente entregar.

## Estado na migração

Registro de 03/12/2026, com o código do commit `b557a407` mais a troca da tabela de ações, da branch `claude/central-campo-fb0631`. Nada da área Campo desta sessão foi enviado à `main`.

### Feito

- As seis branches (224, 225, 242, 254, 274, 282-286) estão mescladas na branch.
- Issue 439: a migration `20261203201000` protege o custo do insumo. O ciclo do banco fechou com os testes, os tipos e o seed verdes.
- Migrations `20261203202000` (revisão, aprovação, fotos, aparelho, pluviômetro) e `20261203203000` (pacote do campo e gravação dos lançamentos).
- Domínio em `packages/dominio/src/campo`, contratos em `packages/contratos/src/campo`, aplicação em `packages/aplicacao/src/campo/{servidor,aparelho}`.
- Edge Functions `registrar-eventos` e `decidir-lancamento`, com testes em Deno: `verificar` sem erro e 7 passos verdes.
- Ninguém decide o próprio pedido; rejeitar exige motivo.

### Em andamento

- Troca de `central.acao` por `central.acao_do_plano` (D-184): feita nas migrations `20261203202000` e `20261203203000`. `central.acoes_do_campo` devolve lista vazia enquanto a tabela da gestão não existir; `central.marcar_acao_do_campo` grava `feita`, `feita_por`, `feita_em` e soma 1 à `versao`.
- Ciclo do banco depois da troca, em 03/12/2026: `testar` exit 0, tipos regenerados, seed ok. Ler e marcar ação com a tabela da gestão presente não foi testado; o ciclo rodou sem ela. Também não foi confirmado se a função de servidor tenta de novo quando `marcar_acao_do_campo` levanta `serialization_failure`.
- Depois de regenerar os tipos, `tsc -b` não foi rodado de novo.
- Pergunta pendente à gestão, enviada e sem resposta: quando a migration `20261203300000` entra na `main`? Na mesma mensagem foram a explicação do portão (`/campo` fora do `PortaoDeAcesso`, portão próprio que abre sem internet) e a proposta de a T-403 listar também os eventos em `aguardando_aprovacao` e chamar `decidir-lancamento`.

### Próximo passo

1. Mesclar a `main` quando a migration da gestão entrar, refazer o ciclo do banco (`derrubar`, `subir`, `testar`, `tipos`, `semear`) e testar as ações; `banco:testar` só roda uma vez por banco.
2. Conferir `tsc -b`, eslint, prettier e todos os testes; mesclar a `main` e subir o bloco 1.
3. Criar `supabase/tests/central_campo.sql` (permissão por perfil, repetição, conflito, aprovação, revisão), incluir em `TESTES_ESTADO_FINAL` de `supabase/tests/replica_local/montar.sh`; seed de pluviômetros e ações; `modelo.md`.
4. Plataforma do aparelho em `apps/central/src/plataforma/campo`: cofre Dexie, envio, sessão sem internet, fotos com a função `guardar-foto`, voz atrás de porta. Acrescentar `dexie` e `fake-indexeddb` em `apps/central/package.json`.
5. Portão, casca S-04 e telas T-500 a T-592. Nenhuma tela foi codada nesta sessão.
6. Teste no navegador em modo avião e por perfil.
7. Tabela final tela × (real | dados de exemplo | falta).

### Não validado

- `tsc -b` e eslint de contratos e domínio do campo passaram em `b557a407`; o eslint dos demais arquivos não foi conferido.
- Testes completos de todos os pacotes depois de `b557a407`.
- As três migrations contra um banco real, além do ciclo da suíte existente: ainda não há teste SQL próprio do campo.
- Nenhuma tela conferida no Paper.

### Dúvidas para o dono

1. Sanitário em `ml` ou `dose` não baixa estoque em kg.
2. Distribuição sem sacos prontos é recusada quando há fórmula.
3. Trato e sanitário sem saldo são recusados.
4. Intervalo padrão da rota: 1 dia.
5. Sugestões de categoria ignoram tourinho e touro.
6. Transferência de lote inteiro também pede aprovação.
7. Chuva conflita por retiro.
8. Juntar linhas com uma sem pesagem deixa o resultado "sem pesagem".
9. Decidir o próprio pedido foi bloqueado; a matriz deixa gerente aprovar e a D-055 fala em admin.
10. Aprovações do campo e `pedido_de_aprovacao` se sobrepõem.

### Dados que só existem na VPS

- Banco local `central-campo`: só seed, recriado por `pnpm banco:subir`, `pnpm banco:testar` (opcional) e `pnpm banco:semear`.
- Deno 2.1.4 em pasta temporária: reinstalar com `npm i deno@2.1.4`.
- Scripts auxiliares de ciclo e de lint em pasta temporária: só encadeiam comandos do projeto.

### Na nuvem

A rede docker própria é desnecessária e o banco é recriado pelos comandos do projeto, com `CENTRAL_BANCO_PROJETO=central-campo`.
