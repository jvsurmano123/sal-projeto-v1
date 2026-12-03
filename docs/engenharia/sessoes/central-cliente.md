Você é dona da área CLIENTE E PLANOS. Entregue em ordem, subindo à `main` a cada bloco:

1) NÚCLEO DE VERDADE. Hoje, com a flag `VITE_FLAG_NUCLEO=ligada`, só os leitores de pastagem, padrões, rebanho e nutrição usam Supabase; `apps/central/src/app/composicao*.ts` ainda usa memória em vínculos, cadastro de pastos, documentos da lotação, PAN, planejamento, ajustes, importação, forrageiras e resumo da entrega. Ligue tudo às leituras com RLS e às Edge Functions já prontas (`ajustar-pasto`, `registrar-vedacao`, `corrigir-categoria-lote`, `salvar-rascunho`, `publicar-documento`, `entregar-documento`, `editar/publicar-forrageiras`, `editar/publicar-padrao`, `ajustar-padrao-fazenda`, `concluir-revisao-importacao`). Crie a função que faltar (ex.: cadastrar/alterar/inativar pasto). A tela envia a `revisao` que leu; em conflito avisa, não sobrescreve. O PAN (`usePanDaFazenda`) não deve reler a revisão logo antes de salvar.
2) PÁGINA DO CLIENTE completa em abas (D-841): T-200, T-201, T-210 a T-216, T-220 a T-224, T-230 a T-236, T-240 a T-242, T-250 a T-252, T-260 a T-265, T-270 a T-273, T-280 a T-284 e T-290 a T-294 (inclua paridade, seção 11). PC e, onde houver prancheta, celular. Todas navegáveis; o que tiver back-end pronto ou simples fica real; o resto funciona com dados de exemplo atrás de porta, marcado claramente como "dados de exemplo" e listado no relatório.

Áreas das outras sessões: Campo T-500 a T-592; Consultor/gestão/dono T-001 a T-121, T-300 a T-411, T-600 a T-613 e cascas.
Migrations: versões 20261203100000 a 20261203199999. Banco próprio: crie a rede docker `central-cliente` (subnet 172.29.55.0/24, opção com.docker.network.bridge.host_binding_ipv4=127.0.0.1) e use `CENTRAL_BANCO_PROJETO=central-cliente CENTRAL_BANCO_DESLOCAMENTO=4000` com `pnpm banco:subir --network-id central-cliente` (ver `docs/supabase-local.md`); derrube quando não usar. `banco.gerado.ts` em conflito: regenere com `pnpm banco:tipos`, nunca à mão.

Pronto quando: todas as telas acima abrem por navegação; o fluxo real pasto → lotação → planejamento → PAN → publicar → PDF funciona no navegador contra o banco isolado com consultor, e é negado para gerente e para consultor de outra fazenda; testes verdes; tudo na `main`. Termine com uma tabela tela × (real | dados de exemplo | falta), dúvidas para o dono e o que não validou.

# Contexto e regras

Repo `jvsurmano123/sal-projeto-v1`. Central Máxima (`apps/central`, `packages/*`, `supabase/*`) é a reconstrução do app Sal (`src/`, em produção com 15 fazendas). O dono quer HOJE (03/12/2026) todas as telas navegáveis, tudo codado, e o back-end validado. O modelo antigo (uma issue pequena por PR) foi abandonado: 3 sessões, cada uma dona de uma área inteira, integrando direto na `main`. Toda a base anterior (PRs do Núcleo e do Campo) já está na `main` (f96255ad), com banco, Deno, telas e builds testados.

Leia antes: `AGENTS.md`, `docs/engenharia/manual.md`, ADR 0010, `DESIGN.md`, `GLOSSARY.md`, `docs/produto/central-maxima/inventario-de-telas.md`, as D-xxx citadas em `decisoes-de-produto.md` e o diário da sua área em `docs/produto/central-maxima/prototipos/`. Visual: pranchetas aprovadas no Paper (MCP `paper`, arquivo Central Máxima; carregue `get_guide` primeiro). Se o MCP não abrir, use o diário + DESIGN.md e anote no final quais telas ficaram sem conferência. As issues do GitHub servem só de consulta de regra e critério de aceite; não mova quadro, não abra PR por tarefa.

Regras do repo: camadas domínio/aplicação/adaptador; nenhum comentário no código; sem skip/only; sem relaxar lint; arquivos até 250 linhas; regra de negócio com teste; valores sem base aparecem como "sem pesagem"/"estimado"; R$ só para quem pode ver. Nunca invente regra: se faltar decisão, use a proposta do protótipo e registre a dúvida no relatório final.

Integração: trabalhe na branch do seu worktree e suba à `main` a cada bloco que funcione: `flock /var/lock/central-merge.lock bash -c 'git fetch origin && git merge --no-edit origin/main && pnpm exec tsc -b && git push origin HEAD:main'`. Nunca force, rebase ou squash. O CI está desligado: antes do push rode tsc, eslint do que mexeu, `vitest run --changed origin/main --maxWorkers=2`, prettier; com Edge Function, os testes Deno (`npm i deno@2.1.4` em pasta temporária e `deno task verificar|testar` em `supabase/functions`); com migration, o banco. Commit como `jvsurmano123 <fastdropbrasil+perfect@gmail.com>` com a linha Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>. Para não conflitar com as outras sessões: coloque suas rotas, composição de casos de uso e barrels em arquivos próprios da área, e em `rotas.tsx`, `composicao.ts` e `index.ts` acrescente só uma linha; não mexa na área das outras.

Proibido: tocar produção (Supabase remoto é só leitura e nem é necessário; Vercel não), `src/` do app Sal, dados reais, rodar workflows, containers ou bancos de outros projetos, `docker prune`, `pkill` por nome, bancos fora de 127.0.0.1. Nunca exiba ou commite chaves. A VPS tem 4 vCPU e 15 GB: no máximo 2 subagentes seus ao mesmo tempo (Sonnet para telas; o modelo da sessão para cálculo, permissão e banco), `--maxWorkers=2`, e revise você mesmo o que o subagente entregar.

## Estado na migração (03/12/2026)

Branch `claude/central-cliente-17a72b`, a partir de `f96255ad`. Nada desta área foi enviado à `main`.

### Feito

- Servidor: funções novas `guardar-pasto` e `inativar-pastos`, ação `preencher_com_uso_atual` do PAN, migration `20261203100000` e o teste `supabase/tests/central_cadastro_dos_pastos.sql`.
- Navegador com a flag ligada: leituras por RLS e gravações por função, em `apps/central/src/plataforma/supabase/nucleo/`. As telas mandam a revisão ou versão que leram e avisam em caso de conflito.
- Esqueleto das abas do cliente, rotas em `app/rotasDoCliente.tsx` e porta `paginaDoCliente` com dados de exemplo.
- Telas com dados de exemplo escritas: Visão (T-200, T-201), Rebanho (T-210 a T-216), Pastagem (T-230, T-233, T-235, T-236) e Planos (T-240 a T-242).

### Incompleto, sem revisão (subagentes parados no meio)

- Nutrição: `TelaFechamento` (T-221) e `TelaFormulas` (T-222) escritas; diálogos de documento (publicar, entregar, histórico, aprovação). `rotas.tsx` ainda não liga nada. Faltam T-223, T-224 e conferir T-291 a T-294.
- Rotina: visitas, ações, alertas, revisões e sugestões escritas, sem rotas. Falta distribuições (T-265).
- Estoque, Documentos e Cadastro: tipos e dados de exemplo podem existir; faltam as telas e as rotas.

### Falta

- Revisar o código de todos os subagentes e ligar as rotas.
- Pranchetas de celular e estados (vazio, offline, sem permissão) de Pastagem e Planos; visão de uma categoria por vez no calendário sanitário.
- Tornar real o que for simples: entregas, estrutura e saldos.
- Atualizar `docs/specs/0003-modelo-de-dados-central/modelo.md` com as funções novas.
- `apps/central/tests/nucleo/casca.spec.ts` ainda espera a aba Pastos como a primeira.
- Validar no navegador: pasto → lotação → planejamento → PAN → publicar → PDF com o consultor; negar para gerente e consultora B.
- eslint, tsc, testes, banco e push à `main` por blocos. Tabela final tela × situação.

### Testes

- Deno: 76 passaram. Teste SQL novo: 12 de 12.
- `tsc` do app: o último erro visto, em `useRascunhoDoPlano.ts`, foi corrigido e não rodou de novo. Depois disso entraram arquivos sem checagem.
- vitest: rodada interrompida. Falhas vistas, sem causa confirmada: revisão da importação ("vazio: fazenda que não veio do app atual") e PAN ("colar do Excel", talvez lentidão).
- Rebanho e Visão: 12 passaram segundo o subagente. Pastagem e Planos: nunca rodaram.
- eslint completo e `banco:testar` completo: não terminados depois das últimas mudanças.

### Recados das outras sessões

- Campo: cria `central.acao`, `evento_revisao` e `evento_aprovacao` em `20261203202000`. Não temos tabela de ações.
- Campo (issue 439): usuário logado não lê mais `custo_kg` de `insumo_fazenda` nem de `pan_suplemento`; quem vê R$ lê `central.insumo_custo` e `central.pan_suplemento_custo`. Conferir `repositorioDoPan.ts` e os leitores da nutrição.
- Gestão: sobe a flag `centralCompleta` (`VITE_FLAG_CENTRAL_COMPLETA`); não criamos flag parecida.

### Dúvidas para o dono

- Pasto não tem `revisao`: duas pessoas alterando o mesmo pasto não geram aviso.
- Início das épocas e fuso do ano do plano estão fixos (novembro, 150 dias; America/Cuiaba).
- O nome de quem publicou aparece como "Equipe Máxima" quando o RLS não deixa ler.
- "Registrar nascimento" pede o lote ou abre de dentro dele? "Ver como o cliente" mostra só as entregas recebidas?
- Regra real de validação do calendário sanitário e da ocupação acima de 100% em meses futuros.

### Só existe na VPS

- Banco `central-cliente` e servidor de funções (recriáveis pelos comandos do projeto). O `supabase functions serve` é necessário para o banco enxergar funções novas.
- Guia dos subagentes e logs em pasta temporária (dispensáveis).
