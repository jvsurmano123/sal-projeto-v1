Você é dona da área CONSULTOR, GESTÃO E DONO. Em ordem, subindo à `main` a cada bloco:

1) CASCAS E NAVEGAÇÃO: S-01 (PC, já existe em `apps/central/src/funcionalidades/casca`), S-02 (celular da Máxima) e S-03 (fazenda), com menus por papel (inventário 1.2) e cada pessoa vendo só o que o papel permite. Suba isto primeiro e cedo, porque as outras sessões navegam por essas cascas. S-04 (campo) é da sessão Campo.
2) ACESSO: T-001 a T-009. Entrar por e-mail e 2º fator já são reais; celular por SMS fica atrás de porta com exemplo.
3) ROTINA DO CONSULTOR: T-100 a T-113, T-120, T-121 (carteira já é real).
4) FAZENDA (dono/gerente): T-400 a T-411.
5) GESTÃO E DIRETORIA: T-300 a T-309. PADRÕES: T-600 a T-613 (T-600, T-602 e parâmetros de manejo já existem; não refaça).
Inclua as telas de paridade (seção 11). PC e, onde houver prancheta, celular. Todas navegáveis; back-end real (migration + RLS + Edge Function + testes) na ordem: agenda/visitas, ações, alertas, equipe e permissões da fazenda, aprovações, contratos. O que não ficar real funciona com dados de exemplo atrás de porta, marcado claramente "dados de exemplo" e listado no relatório. IA, previsão do tempo e cotações: atrás de porta com exemplo, sem contratar nem gastar chave.

Áreas das outras sessões: Cliente e planos T-200 a T-294; Campo T-500 a T-592 e S-04.
Migrations: versões 20261203300000 a 20261203399999 (toda tabela com RLS e a política restritiva `exige_segundo_fator_da_equipe_maxima`). Banco próprio: crie a rede docker `central-gestao` (subnet 172.29.57.0/24, opção com.docker.network.bridge.host_binding_ipv4=127.0.0.1) e use `CENTRAL_BANCO_PROJETO=central-gestao CENTRAL_BANCO_DESLOCAMENTO=6000` com `pnpm banco:subir --network-id central-gestao` (ver `docs/supabase-local.md`); derrube quando não usar. `banco.gerado.ts` em conflito: regenere com `pnpm banco:tipos`, nunca à mão.

Pronto quando: todas as telas acima abrem por navegação com consultor, gestor, diretoria, dono e gerente, e as proibidas são negadas; testes verdes; conferido no navegador contra o banco isolado; tudo na `main`. Termine com uma tabela tela × (real | dados de exemplo | falta), dúvidas para o dono e o que não validou.

# Contexto e regras

Repo `jvsurmano123/sal-projeto-v1`. Central Máxima (`apps/central`, `packages/*`, `supabase/*`) é a reconstrução do app Sal (`src/`, em produção com 15 fazendas). O dono quer HOJE (03/12/2026) todas as telas navegáveis, tudo codado, e o back-end validado. O modelo antigo (uma issue pequena por PR) foi abandonado: 3 sessões, cada uma dona de uma área inteira, integrando direto na `main`. Toda a base anterior (PRs do Núcleo e do Campo) já está na `main` (f96255ad), com banco, Deno, telas e builds testados.

Leia antes: `AGENTS.md`, `docs/engenharia/manual.md`, ADR 0010, `DESIGN.md`, `GLOSSARY.md`, `docs/produto/central-maxima/inventario-de-telas.md`, as D-xxx citadas em `decisoes-de-produto.md` e, em `docs/produto/central-maxima/prototipos/`, `onda-2-cascas.md`, `onda-3-consultor.md`, `onda-4-fazenda.md` e `onda-4-gestao.md`. Visual: pranchetas aprovadas no Paper (MCP `paper`, arquivo Central Máxima; carregue `get_guide` primeiro). Se o MCP não abrir, use o diário + DESIGN.md e anote no final quais telas ficaram sem conferência. As issues do GitHub (épicos 149 a 152, 163 a 190) servem só de consulta de regra; não mova quadro, não abra PR por tarefa.

Regras do repo: camadas domínio/aplicação/adaptador; nenhum comentário no código; sem skip/only; sem relaxar lint; arquivos até 250 linhas; regra de negócio com teste; valores sem base aparecem como "sem pesagem"/"estimado"; R$ só para quem pode ver. Nunca invente regra: se faltar decisão, use a proposta do protótipo e registre a dúvida no relatório final.

Integração: trabalhe na branch do seu worktree e suba à `main` a cada bloco que funcione: `flock /var/lock/central-merge.lock bash -c 'git fetch origin && git merge --no-edit origin/main && pnpm exec tsc -b && git push origin HEAD:main'`. Nunca force, rebase ou squash. O CI está desligado: antes do push rode tsc, eslint do que mexeu, `vitest run --changed origin/main --maxWorkers=2`, prettier; com Edge Function, os testes Deno (`npm i deno@2.1.4` em pasta temporária e `deno task verificar|testar` em `supabase/functions`); com migration, o banco. Commit como `jvsurmano123 <fastdropbrasil+perfect@gmail.com>` com a linha Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>. Para não conflitar com as outras sessões: coloque suas rotas, composição de casos de uso e barrels em arquivos próprios da área, e em `rotas.tsx`, `composicao.ts` e `index.ts` acrescente só uma linha; não mexa na área das outras.

Proibido: tocar produção (Supabase remoto é só leitura e nem é necessário; Vercel não), `src/` do app Sal, dados reais, rodar workflows, containers ou bancos de outros projetos, `docker prune`, `pkill` por nome, bancos fora de 127.0.0.1. Nunca exiba ou commite chaves; não envie SMS, WhatsApp ou e-mail. A VPS tem 4 vCPU e 15 GB: no máximo 2 subagentes seus ao mesmo tempo (Sonnet para telas; o modelo da sessão para cálculo, permissão e banco), `--maxWorkers=2`, e revise você mesmo o que o subagente entregar.

# Estado na migração (03/12/2026, sessão na nuvem)

Branch `claude/central-gestao-87a054`. **Primeiro bloco na `main`** (merge `38fe1c7`): cascas S-01 a S-03, back-end da gestão (migrations `20261203300000` a `20261203300300`, seis Edge Functions, `supabase/tests/central_gestao.sql`) e as telas de consultor, fazenda, gestão e padrões. O Campo já pode mesclar a `main` e testar `central.acao_do_plano`.

## Conferido antes do merge

- `tsc -b`, `pnpm lint:central` (0 erros), prettier, `verificar:comentarios`, `pnpm arquitetura` sem violações.
- Vitest: Central 498, domínio 1332, aplicação 363, regras das migrations 18.
- Deno: `verificar` ok e `testar` 79 testes (332 passos).
- Banco local (`CENTRAL_BANCO_PROJETO=central-gestao`): `banco:testar` verde, `central_gestao` com 31 cenários; `banco:tipos:conferir` bate.
- Navegador (Playwright contra o banco local, com 2º fator pelo autenticador): consultor, gestor, diretoria técnica, dono e gerente. Consultor é barrado em gestão, diretoria e padrões; gestor é barrado em diretoria e padrões; diretoria abre tudo; dono e gerente caem na fazenda deles, não abrem a fazenda de outro cliente nem as áreas da Máxima; gerente é barrado em Equipe e Configurações.

## Paper

O MCP do Paper conectou nesta sessão (só leitura). Correções visuais: títulos de cartão em Inter (o CSS global punha Newsreader em todo `h2`), ações do cabeçalho do Meu dia, HTML inválido e texto de 11 px na prévia do relatório gerencial. Comparação por prancheta em andamento (ver relatório final).

## Acerto pendente com a sessão Campo

- Ações: o Campo tira `central.acao` da migration dele e passa a ler e gravar `central.acao_do_plano` (marcar feita: `situacao`, `feita_por`, `feita_em` e `versao + 1`). Ele precisa saber quando a migration 20261203300000 entra na `main`; ainda sem resposta.
- Aprovações: no campo, o pedido é o próprio evento em `aguardando_aprovacao`, e `decidir-lancamento` aplica a mudança no rebanho ou no estoque. Proposta do Campo: a T-403 lista também esses eventos e chama `decidir-lancamento`; `pedido_de_aprovacao` fica para pedidos que não vêm do campo. Ainda sem resposta; minha recomendação é aceitar, e a sobreposição é dúvida para o dono.
- Acesso: o Campo não mexeu em `PortaoDeAcesso` nem em `decidirAcessoACentral`; `/campo` terá portão próprio sem internet. Ele deve acrescentar uma linha em `TelaEntrar`.
- Cliente: sem flag nova; rotas em `app/rotasDoCliente.tsx`, página `/fazendas/:fazendaId`. Pode subir `centralCompleta`.

## Dúvidas para o dono

- Aprovações: aplicado que o gerente decide transferência e estoque, só o dono decide compra/venda e abate, e ninguém decide o próprio pedido. Um admin sozinho fica sem quem aprove o pedido dele.
- A diretoria técnica vê margem e custo de IA?
- Alertas automáticos são só "fazenda sem lançamentos" (5 dias) e "ação vencida". Há outros?
- Aprovar um pedido ainda não altera rebanho nem estoque. Deve alterar?
- Aviso de renovação de contrato: aplicado 90 dias; o protótipo cita 60 na T-607.
- A flag nasce desligada em produção.

Lacunas conhecidas: roteiro sem mapa, sem GPS e sem foto do odômetro; relatório de visita sem IA e sem PDF; contrato sem PDF e sem nota de saúde; Meu dia sem entregas e cliente em risco; SMS e convite por celular são exemplo.

## Dados que só existiam na VPS

Nada essencial: banco isolado só com a semente do projeto e arquivos temporários. Na nuvem a rede docker própria é desnecessária e o banco é recriado pelos comandos do projeto (`docs/supabase-local.md`).
O protótipo fica no Paper, arquivo Central Máxima (`01M8P3HZYJBMDDT4JM5XRG7KFN`), se o MCP estiver disponível na nuvem.
