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

Branch `claude/central-gestao-87a054`, tudo na `main` por merge (sem force, rebase ou squash). Blocos: cascas e back-end da gestão (`38fe1c7`), telas conforme o Paper (`943edbf`), equipe e carteira reais com segundo fator (`570df0bc`), as cinco frentes ligadas ao banco e, por último, previsão de núcleo, trilha do consultor, configurações da fazenda, preferências e canais de aviso (`8d711f14` e este merge).

## Conferido antes do último merge

- Banco local do zero (`banco:derrubar && banco:subir && banco:testar`): todos os testes SQL verdes, incluindo os novos `central_gestao_regional`, `central_consultor`, `central_fazenda_do_dono`, `central_acesso` e `central_padroes_documentais` (já na lista de `replica_local/montar.sh`). `banco:tipos:conferir` bate; `banco:semear` ok.
- `tsc -b`, eslint por pasta (packages, supabase/functions, apps/central) sem erro, prettier, `verificar:comentarios`, `pnpm arquitetura` sem violações.
- Vitest: Central 719, domínio 1556, aplicação 438, raiz 2276. Integração (Supabase local, com segundo fator pelo autenticador): 6.
- Deno: `verificar` ok e `testar` 95 testes.
- Navegador (Playwright, banco local semeado, flags `nucleo` e `centralCompleta` ligadas): consultor, gestor, diretoria técnica, dono e gerente, todas as rotas da área; termo de uso aceito pelos cinco; sem erro de console. Achado e corrigido: a tela de Estoque do dono quebrava porque o banco devolve o custo do saldo como registro único (`saldosDoEstoque.ts`, vindo da `main`).
- `packages/ui` (Vitest no navegador) não roda neste ambiente; não foi alterado.

### Rodada de previsão, trilha, configurações e preferências

- Banco do zero (`banco:derrubar && banco:subir && banco:testar`, rede `central-gestao`): todos os testes SQL verdes, incluindo `central_trilha_do_consultor` (15 cenários) e `central_configuracao_e_preferencias` (27). `banco:tipos:conferir` bate e `banco:semear` ok.
- `tsc -b` = 0; eslint de `packages`, `supabase/functions` e `apps/central` sem erro; prettier e `verificar:comentarios` (1944 arquivos) ok; `pnpm arquitetura` sem violação (o `salvar-configuracao-fazenda` passou a compor por `composicao.ts`).
- Vitest: central 745, aplicação 459, domínio 1590, raiz 2276 (3 expected fail). Integração: 6. Deno 2.1.4: `verificar` ok e `testar` 101 testes.
- Navegador (Playwright, banco local semeado, flags `nucleo` e `centralCompleta` ligadas, `pnpm test:e2e:passeio`): consultor (22 rotas), gestor (11), diretoria técnica (20), dono (21) e gerente (16) — as 90 rotas abrem sem "Página não encontrada", sem "sem permissão" e sem erro de página ou de console; o termo foi aceito pelos cinco e o segundo fator foi ligado e usado. O spec abre um contexto novo por rota: no servidor de desenvolvimento, acumular cerca de 15 navegações no mesmo contexto travava o Playwright, e cada rota isolada abre em ~2 s (não é falha do app).

## Migrations desta área

`20261203300000` a `20261203300400` (visita, ação, alerta, aprovação, contrato, equipe da região), `300500`/`300510` (padrões documentais e v1 provisória), `300600` a `300630` (satisfação, pedido de entrega, capacidade, distribuição da carteira), `300700` a `300730` (despesa, aviso, cliente novo, implantação e progresso da trilha), `300800` (leitura da entrega), `300850` (configuração da fazenda: peso do saco e capacidade do veículo), `300860` (preferência do usuário: tema, fotos no wi-fi e canais por tipo de aviso), `300900` (convite e termo de uso). Edge Functions novas: `gerir-padrao-documental`, `responder-satisfacao`, `distribuir-carteira`, `registrar-despesa`, `cadastrar-cliente`, `implantar-fazenda`, `gerir-convite`, `aceitar-convite` (pública, token de uso único guardado só como hash) e `salvar-configuracao-fazenda`.

## Tela × situação

"Real" = lê do banco com a flag `nucleo` ligada; com a flag desligada todas mostram o exemplo.

| Telas | Situação |
|---|---|
| S-01, S-02, S-03 (cascas e menus por papel) | real |
| T-001 a T-003 (e-mail e 2º fator) | real; entrar por celular (SMS) é exemplo: não há provedor |
| T-005, T-006, T-009 (convite, termo de uso), recuperar senha | real |
| T-007, T-008 | real: perfil (nome e papéis), preferências (tema e fotos no wi-fi) e canais por tipo de aviso guardados; o canal é só guardado, não há provedor de envio |
| T-100 a T-107 | real |
| T-108 Despesas, T-111 Busca, T-112 Notificações, T-120 Novo cliente, T-121 Implantação | real |
| T-109 Conhecimento (trilha) | real: artigos vêm do padrão documental tipo `trilha` (versão vigente) e a conclusão por artigo é gravada; materiais, casos e certificado seguem exemplo |
| T-110 Assistente, agentes | exemplo: sem serviço de IA |
| T-113 Previsão de núcleo (consultor) | real: lê o PAN publicado de cada fazenda da carteira; a regra da janela de 12 meses segue como dúvida |
| T-300 a T-308 | real (horas de escritório, custo, margem, saúde e entregas em dia: "sem base") |
| T-309 Custo de IA | exemplo: não há medição de uso de IA |
| T-600, T-602, T-603, T-605 a T-611, T-613 | real (lê e publica vN) |
| T-601 Categorias, T-604 Insumos, T-612 Causas e raças | exemplo: versionar quebra os vínculos da v1 (dúvida abaixo) |
| T-401, T-402, T-403, T-404, T-405, T-406, T-407, T-408, T-409, T-411, notificações da fazenda | real |
| T-400 Início da fazenda | exemplo: PBC, tempo e cotações dependem de serviços inexistentes |
| T-410 Ajuda | conteúdo fixo |
| Configurações da fazenda | real: peso do saco e capacidade do veículo versionados (só admin da fazenda e consultor responsável) |

## Falta (serviço, dado ou decisão)

- Serviços inexistentes: IA (assistente, agentes, rascunho de relatório, custo), SMS, envio de e-mail/push/WhatsApp, mapa, GPS, rotas, voz, upload de mídia (foto do recibo, POP, cofre de documentos), geração de PDF/planilha (dossiê, relatório gerencial, reembolso, exportar).
- O servidor local de Edge Functions não sobe nesta nuvem (o contêiner não confia no certificado do proxy); as funções são cobertas por testes Deno, não pelo navegador.
- Componentes comuns de `packages/ui` (`TabelaDensa`, `Abas`) não foram alterados.

## Acerto pendente com a sessão Campo

- Aprovações: proposta do Campo é a T-403 listar também os eventos `aguardando_aprovacao` e chamar `decidir-lancamento`; `pedido_de_aprovacao` fica para pedidos que não vêm do campo. A T-404 do dono já usa `decidir-lancamento`.
- Acesso: `/campo` tem portão próprio; o portão do termo de uso só vale com `centralCompleta` ligada.

## Dúvidas para o dono

Em todas foi aplicada a opção mais segura; mudar é uma migration ou uma regra pequena.

### Gerais (rodadas anteriores)

- Aprovações: o gerente decide transferência e estoque, só o dono decide compra/venda e abate, ninguém decide o próprio pedido. Um admin sozinho fica sem quem aprove o pedido dele.
- Alertas automáticos são só "fazenda sem lançamentos" (5 dias) e "ação vencida". Há outros?
- Aprovar um pedido ainda não altera rebanho nem estoque. Deve alterar?
- Aviso de renovação de contrato: aplicado 90 dias; o protótipo cita 60 na T-607.
- A flag nasce desligada em produção.

### Fazenda do dono
1. Ciência da entrega (D-174) registrada por pessoa (dono e gerente separados); consultor abrir não conta.
2. Revisão de sincronização: só o admin da fazenda e o consultor decidem; gerente e dono_cliente não.
3. Linha do tempo: dono e gerente não veem visitas nem alertas (RLS). O dono deveria ver ao menos as visitas concluídas?
4. Cofre de documentos (licenças, CAR, GTA com validade) não tem tabela nem bucket; hoje mostra os documentos técnicos.
5. Notificações da fazenda não guardam "lida"; somem quando a pendência é resolvida.
6. Estoque: compras e duração ficam "sem base" sem consumo planejado. A projeção deve vir do PAN?
### Acesso
1. Convite por e-mail e link para copiar, não por celular (D-878), porque não há SMS nem envio de e-mail.
2. Quem convida: dono convida a equipe da fazenda, menos admin; gestor só consultor da região; diretoria convida consultor e gestor; diretoria não entra por convite.
3. Convite vale 7 dias; e-mail que já tem conta recusa o convite.
4. Termo exigido de todos quando a Central completa está ligada; o aceite inclui o uso de dados sem o nome da fazenda (D-215).
5. "Esqueci a senha" responde igual exista a conta ou não; envio de e-mail não testado (SMTP local desligado).
### Gestão regional
1. Diretoria técnica vê satisfação e margem? Hoje não vê.
2. Quem cadastra a capacidade-alvo de cada consultor? Sem cadastro a carga fica "sem base".
3. De onde vem o custo-hora e as horas de escritório? Custo e margem ficam "sem base".
4. Despesas e km na T-303 dependem das despesas do consultor.
5. Quem responde o NPS: dono (admin), dono_cliente e gerente; um por pessoa, cliente e trimestre. O gerente deve responder?
6. Taxa de resposta da T-306 usa os clientes visíveis como denominador. Certo?
7. Núcleo usa o PAN publicado mais recente de cada fazenda na janela de 12 meses, ou só o PAN do ano de cada mês?
8. Gestor não passa cliente a consultor de fora da região; troca não começa antes de ontem. Certo?
9. Nota rápida 1 a 5 de visitas e entregas ainda não é coletada.
10. Exportar planilha/PDF do relatório continua só como aviso.
### Rotina do consultor
1. Cliente novo fica provisório; sócios e frequência de visita não são gravados; CPF/CNPJ repetido é bloqueado sem dizer de quem é.
2. Fazenda nova usa fuso America/Cuiaba e a região do consultor (quando ele tem só uma). Qual a regra?
3. Lote da implantação: era estimada pela idade mínima da categoria.
4. Quem recebe avisos: pedido de aprovação → dono e admin (gerente também, menos compra/venda e abate), não quem pediu; decisão → quem pediu; entrega → dono, admin e gerente; alerta → consultores da fazenda.
5. Despesas: valor por km, quem aprova o mês e prazo, bucket da foto do recibo; gestor só vê despesas de consultores com região.
6. Preferências e canais de aviso: guardados por pessoa (tema, fotos só no wi-fi, canais por tipo de aviso). O canal escolhido não dispara envio; falta provedor.
7. Trilha lê o padrão documental tipo `trilha` (versão vigente) e grava a conclusão por artigo; previsão de núcleo lê o PAN publicado da carteira. Materiais, casos, certificado e a janela de 12 meses do Núcleo (item 7 de "Gestão regional") seguem em aberto.

### Configurações da fazenda e preferências
1. Quem edita a configuração da fazenda: hoje só o admin da fazenda e o consultor responsável. O gerente e o dono_cliente ficam de fora; certo?
2. Limites aceitos: peso do saco de 1 a 100 kg e capacidade do veículo de 1 a 100.000 kg. São os valores certos?
3. A configuração é versionada com concorrência otimista (quem grava com versão vencida recebe conflito e recarrega). Manter?
4. Preferências: tema, fotos só no wi-fi e canais por tipo de aviso, um registro por pessoa. Falta decidir se o gestor pode ver as preferências de outro alguém (hoje não).
### Padrões Máxima
1. Quem edita: hoje só a diretoria técnica (D-046); a D-338 fala em diretoria e diretoria técnica. A diretoria também edita?
2. A v1 dos 9 padrões documentais é provisória (valores do Paper); a diretoria técnica precisa revisar e publicar a v2.
3. Categorias, raças e causas de morte: como manter o vínculo de lotes e PANs com a v1 ao publicar uma v2? Até decidir, T-601 e T-612 ficam com exemplo.
4. Insumos (T-604): viram padrão versionado ou ficam como catálogo editável?
5. Prévia da nota de saúde fica "sem base" até existir o cálculo.
6. Mídia do POP fica de fora até existir o serviço de mídia.
7. Função nova gerir-padrao-documental em vez de estender editar-padrao/publicar-padrao.
8. T-605, T-607 e T-610 só editam linhas existentes. Incluir e retirar linhas deve entrar?

## Dados que só existiam na VPS

Nada essencial: banco isolado só com a semente do projeto e arquivos temporários. Na nuvem a rede docker própria é desnecessária e o banco é recriado pelos comandos do projeto (`docs/supabase-local.md`).
O protótipo fica no Paper, arquivo Central Máxima (`01M8P3HZYJBMDDT4JM5XRG7KFN`), se o MCP estiver disponível na nuvem.
