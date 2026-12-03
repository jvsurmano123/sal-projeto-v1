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

Registro de 03/12/2026. O bloco do campo está na `main` (merges `7e44da4d`, `947a19ba`, `dbe66b7e` e `a49b920b`), atrás da flag `VITE_FLAG_BLOCO_CAMPO` (desligada por padrão). As migrations do campo (`202612032xxxxx`) estão na `main`, mas só chegam à produção pelo workflow, com aprovação do dono. A cobertura do pacote `dominio` na `main` está em 89,4% de branches (limite 90%), abaixo do limite antes desta sessão; não é regressão do campo.

### Feito

- Banco: migrations `20261203201000`, `20261203202000` e `20261203203000`; teste `supabase/tests/central_campo.sql` com 13 cenários (envio aceito, reenvio sem duplicar, mesma chave com outro conteúdo, sequência velha, outro aparelho vira revisão, decidir aprova e fecha a revisão, decidir de novo, vaqueiro baixa o pacote, vaqueiro não chama função de servidor, admin de outra fazenda e sem vínculo não veem nada, anônimo recusado). `banco:testar` verde com a gestão junto (67 tabelas no schema `central`).
- Edge Functions `registrar-eventos`, `decidir-lancamento` e `guardar-foto` (bucket privado `campo-fotos`), com a composição em `_compartilhado/composicao.ts`. Deno: 103 testes, 0 falhas.
- Aparelho (`apps/central/src/plataforma/campo`): cofre Dexie (IndexedDB) idempotente, perfil guardado para abrir sem internet, envio automático (ao abrir, ao voltar o sinal e a cada 60 s), id do aparelho e leitura do perfil com prazo de 5 s.
- Fotos do campo (D-729): captura pelo celular com JPEG comprimido (lado máximo 1600 px), localização opcional pelo `navigator.geolocation`, cofre Dexie próprio e envio só no Wi-Fi depois que o evento é aceito. A tela mostra "N fotos aguardando · só no Wi-Fi · Enviar agora" e a sincronização envia as fotos sozinha quando o aparelho está no Wi-Fi.
- Portão do campo fora do `PortaoDeAcesso`: `/campo` abre sem internet com o último perfil guardado.
- Telas e componentes do campo, com 94 testes de tela que conferem o payload na fila (776 no app inteiro).
- Conferido no navegador (build com service worker, banco local, Playwright, 360 px): com o capataz, lançar distribuição sem sinal, recarregar sem sinal (continua "1 no aparelho"), voltar o sinal (enviado em 1 s, "Tudo enviado") e recarregar de novo: **1 evento** no banco.

### Telas

| Tela | Situação | Observação |
|---|---|---|
| T-500 Grade de módulos | real | Módulos pela matriz D-058; contador de cochos a fazer e ações atrasadas |
| T-501 Faixa de sincronização | real | Tudo enviado, enviando, sem sinal, envio falhou, com problema, conflito, muitos acumulados, aviso forte de 5 dias |
| T-502 Pronto para o campo | real | |
| T-510 Cochos do retiro | real | Escolha de retiro; capataz sem retiro vê aviso |
| T-511 Lançar distribuição | real | Com a linha "PAN g/cab/dia" (média das linhas com plano) |
| T-512 Rota do dia | real | |
| T-513 Retroativo | real | Só admin, por permissão |
| T-520 Batida | real | Falta o PDF da ficha da batida |
| T-530 Entrada de estoque | real | Sem preço (D-870); dia só leitura |
| T-531 Baixa de estoque | real | Motivo obrigatório (D-890) |
| T-532 Contagem | real | Gerente vai para aprovação |
| T-540 Rebanho | real | |
| T-541 Nascimento | real | Falta "ao pé · era" no total |
| T-542 Morte | real | Foto opcional com localização (D-729) |
| T-543 Transferência | real | Falta a tela "aprovar e alocar" do outro retiro e o botão de voz |
| T-544 Pesagem | real | Amostra por linha, não um campo único |
| T-545 Compra, venda e abate | real | Foto do romaneio na venda e no abate (D-729) |
| T-546 Desmama e categoria | real | |
| T-550 Avaliação de pasto | real | Fotos com localização (D-729) |
| T-551 Chuva | real | |
| T-552 Vedação | real | Só o consultor salva (matriz D-058) |
| T-560 Sanitário | real | |
| T-570 Tratos | real | |
| T-580 Ações | real | Usa `acao_do_plano` da gestão; mostra só as da pessoa |
| T-590 Voz | dados de exemplo | Cronômetro simulado e transcrição de exemplo; Confirmar bloqueado com o selo |
| T-591 Como fazer | dados de exemplo | Guias de exemplo, sem vídeo e sem "Li e entendi" |
| T-592 Pendências | real | Descartar só o que o servidor recusou e só o próprio |

### Falta

1. Voz real (gravação e transcrição) e o conteúdo real do "Como fazer".
2. PDF da batida e "aprovar e alocar" da transferência.
3. Corrigir lançamento recusado: feito para a distribuição (cocho e sacos, caso A). Os outros tipos só têm tentar de novo e descartar. O caso B (ajuste com o lote mudado) é decisão do gerente na revisão.
4. O que o Paper pede e o domínio ainda não tem: apartação e lote novo na desmama; pasto bloqueado por transferência pendente; estado "envio não confirmado" na transferência; capim, tipo e % de área na avaliação; motivo "Outro" na vedação; época do ano no subtítulo; "cocho 1 de 2" no lançar; agrupar paradas na rota.
5. Tela de tablet da distribuição (T-510 + T-511 lado a lado, 1024 px).

Telas conferidas no Paper em 03/12: grade, faixa, menu, pronto, pendências, distribuição, estoque, rebanho e rotina. Onde o Paper usa 13 a 15 px, o código usa 16 px (regra do campo no `DESIGN.md`); ver dúvida 15.

### Não validado

- Teste por perfil no navegador além do capataz (os perfis estão cobertos nos testes de tela e no SQL).
- O runtime de funções do Supabase local não sobe nesta VPS (o contêiner não confia no certificado do proxy e não baixa os pacotes npm). No teste do navegador, a função `registrar-eventos` rodou com o Deno da máquina atrás de um proxy local; o código é o mesmo.
- Marcar ação do campo com `serialization_failure` (nova tentativa) não foi testado.

### Dúvidas para o dono

Adotada a opção segura em cada uma:

1. Vedação no campo: a matriz deixa só o consultor registrar. A fazenda deve poder vedar?
2. Ações: cada pessoa vê só as suas. Admin e gerente devem ver as de todos?
3. Cocho já lançado hoje: avisa e deixa lançar de novo. Bloquear ou virar edição?
4. Contagem: um `estoque_ajuste` por insumo divergente. O certo é um por insumo ou um lote?
5. Aviso de fórmula nova na batida: vale até a primeira batida com a nova versão. Ou por X dias?
6. Falha de envio na rota conta como "faltam", não como "feito".
7. Transferência com várias linhas: a primeira linha enche primeiro (alternativa: proporcional).
8. Sanitário em `ml` ou `dose` não baixa estoque em kg.
9. Distribuição sem sacos prontos é recusada quando há fórmula.
10. Trato e sanitário sem saldo são recusados.
11. Intervalo padrão da rota: 1 dia.
12. Transferência de lote inteiro também pede aprovação.
13. Decidir o próprio pedido é bloqueado; a matriz deixa o gerente aprovar e a D-055 fala em admin.
14. Aprovações do campo e `pedido_de_aprovacao` da gestão se sobrepõem.
15. O Paper usa 13 a 15 px em vários textos do campo, e o `DESIGN.md` manda nada abaixo de 16 px no campo. Opção segura adotada: 16 px. Se o Paper deve prevalecer, a regra muda no `DESIGN.md`.
16. No resultado da transferência com sinal, o Paper diz "Transferência concluída", mas o lançamento só garante que foi salvo no aparelho; o envio vem depois. Confirmar o texto.

### Dados que só existem na VPS

- Banco local `central-campo`: só seed, recriado por `pnpm banco:derrubar`, `pnpm banco:subir`, `pnpm banco:testar` e `pnpm banco:semear` (com `CENTRAL_BANCO_PROJETO=central-campo`).
- Deno 2.1.4 em pasta temporária: reinstalar com `npm i deno@2.1.4`.
- `apps/central/.env.production.local` (não versionado) aponta o build para o banco local, com a chave anônima local.

### Na nuvem

A rede docker própria é desnecessária e o banco é recriado pelos comandos do projeto.
