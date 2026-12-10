# Checklist de revisão · Central Máxima

> Derivado do [manual de engenharia](manual.md). Cole no PR e marque. Item que não se aplica: risque (`~~item~~`). Item não cumprido: explique no PR, com a regra ENG citada.

```markdown
### Checklist (docs/engenharia/checklist-revisao.md)

**Todo PR**
- [ ] Faz uma coisa só (sem limite de linhas), em commits legíveis, e a descrição diz onde o dono deve focar (ENG-132, ENG-133, ENG-134)
- [ ] Commits no formato `tipo(escopo): descrição em pt-BR` (ENG-131)
- [ ] A descrição cita o ticket do Traycer (ENG-139)
- [ ] Cita as decisões D-xxx / ADR / T-xxx que cobre no PR, nos commits e no nome dos testes (ENG-005, ENG-134)
- [ ] CI verde, sem `skip`, `only`, `--no-verify`, `eslint-disable`, `@ts-ignore` nem `@ts-expect-error`; regra que não serve mudou na configuração do lint, com motivo no PR (ENG-120, ENG-123)
- [ ] **Nenhum comentário no código** (TS, TSX, SQL, CSS, configs); o porquê está no nome do teste, no commit, no PR, na ADR ou no registro D-xxx (ENG-199)
- [ ] Li o meu próprio diff inteiro antes de pedir revisão (ENG-136)
- [ ] Termos do glossário; termo novo já está no `GLOSSARY.md` (ENG-003, ENG-196)
- [ ] Simples: nenhuma abstração, opção ou dependência sem uso hoje (ENG-001)
- [ ] Nenhum segredo, dado pessoal real ou dado de produção (ENG-170, ENG-176)
- [ ] Docs, README e glossário atualizados junto (ENG-198, ENG-200)

**Ticket e prova** (ENG-145, ENG-146, D-1018)
- [ ] Cada critério de aceite do ticket está listado no PR com a sua prova: arquivo e nome do teste, ou o job do CI
- [ ] O que ficou para depois virou ticket filho, com o que falta e o porquê. Filho **grave** (segurança, perda de dado ou quebra): o ticket não foi marcado como concluído. Filho **menor** (acessibilidade, teste extra de reforço, aviso de texto, limpeza, nota de parecer): foi para o backlog "depois do dia D" e não segura o ticket (D-1018)
- [ ] Critério circular ("testes passam", "CI verde", "revisor aprova"), que depende de decisão "a confirmar" ou que contradiz uma decisão foi devolvido ao coordenador antes do código

**Testes provam a decisão** (ENG-113 a ENG-115)
- [ ] O esperado de cada teste vem da decisão, da fórmula ou de conta feita à parte, nunca de constante, função ou fixture do módulo testado; o teste falharia com a regra quebrada (ENG-113)
- [ ] Regra que também existe em SQL, RLS ou tela tem teste de paridade com os mesmos casos; a tela chama a função do domínio em vez de copiar a regra (ENG-114)
- [ ] O que a tela, o aparelho ou o PDF mostram "igual ao servidor" é provado com o leitor real no banco local do CI, sem campo injetado que o banco não emite nem fixture marcada como real (ENG-115)

**Revisor** (ENG-234)
- [ ] O parecer traz a tabela comportamento esperado × teste × veredito, montada a partir das decisões D-xxx e dos critérios de aceite antes de olhar os testes
- [ ] APPROVE quando cada critério de aceite está coberto ou virou ticket filho registrado, e cada divergência entre decisão e código foi corrigida ou virou ticket filho. REQUEST_CHANGES fica para segurança, perda de dado ou quebra.

**Arquitetura (ADR 0010)**
- [ ] O PR diz o caminho: `camadas completas (a/b/c)` ou `direto`, e o critério confere (ENG-217)
- [ ] A regra de negócio está no domínio? O caso de uso só orquestra (se eu apagar o caso de uso, nenhuma regra some) (ENG-211)
- [ ] O caso de uso depende só de portas e do domínio, nunca de `apps/`, `supabase/`, Supabase, Dexie, Zod ou React (ENG-210, ENG-225)
- [ ] A tela, o componente ou o formulário chama o banco, o Supabase ou `plataforma/` direto? (tem de ser não; leitura só por `dados/` → `plataforma/leitura/`) (ENG-214, ENG-015)
- [ ] Portas pequenas (até 5 operações), com tipos do domínio, nome do glossário e versão em memória em `testes/` (ENG-212, ENG-224)
- [ ] Adaptador novo do app passa na suíte de contrato da porta, contra o dublê e contra o adaptador real; adaptador alterado ou das Edge Functions sem suíte vira nota com ticket filho (alvo); o dublê não aceita nem devolve o que o banco não aceita ou não devolve; o adaptador não tem regra (ENG-213, ENG-223)
- [ ] Adaptadores ligados só em `app/composicao.ts`, `app/composicaoDeExemplo.ts` (testes e Storybook) ou `_compartilhado/composicao.ts`; a composição de produção não importa exemplo; sem framework de DI (ENG-214, ENG-215)
- [ ] Hora e id só pelas portas `Relogio` e `GeradorDeId` (ENG-216)
- [ ] Alguma interface, classe abstrata ou porta tem uma implementação só, sem motivo de ENG-217? (tem de ser não) (ENG-218)
- [ ] Invariantes do agregado ficam no módulo dele, com teste (ENG-219)
- [ ] SOLID: um motivo para mudar por arquivo; variação nova por união + `switch` exaustivo; portas do tamanho do uso (ENG-221 a ENG-225)

**Código (TypeScript e código limpo)**
- [ ] Sem `any`; asserção (`as`/`!`) só nas funções de conversão da lista do lint; `switch` exaustivo (ENG-036, ENG-037, ENG-039)
- [ ] Respeita a direção das dependências; importa só pelo `index.ts` público (ENG-012, ENG-014)
- [ ] Supabase e banco local só em `plataforma/`; escrita só por Edge Function (ENG-015, ENG-016)
- [ ] Nomes: verbo para função, substantivo para tipo, termos do glossário, sem abreviação (ENG-226)
- [ ] Funções dentro dos limites do lint; sem número mágico; sem parâmetro booleano; retorno antecipado (ENG-227 a ENG-230)
- [ ] Sem mutação de parâmetro, sem código morto, sem terceira cópia de código (ENG-231 a ENG-233)
- [ ] Código novo atrás da flag do bloco (ENG-017)

**Regra de negócio (domínio)** — aprovação do coordenador (D-924, ENG-135); o dono pode pedir para revisar
- [ ] Teste escrito primeiro: casos normais, limite, "sem dado" e erro (ENG-101, ENG-031)
- [ ] Função pura; hora, fuso e ids injetados; sem plataforma (ENG-011, ENG-023)
- [ ] Erro de regra devolvido como `Resultado`, com código tipado (ENG-024)
- [ ] Datas só pelo módulo do dia da fazenda (ENG-026)
- [ ] `VERSAO_REGRA` subiu se a saída mudou (ENG-027)
- [ ] Permissão só por `autorizar` (ENG-028)

**Banco (migration)**
- [ ] Um assunto, sem comentário, porquê no nome do arquivo (`*_central_<assunto>.sql`) e no PR, migration antiga não editada (ENG-070, ENG-199)
- [ ] `SECURITY DEFINER` só com linha em `supabase/SEGURANCA.md` e `search_path` vazio (ENG-078)
- [ ] Mudança só por migration versionada aplicada pelo pipeline; MCP do Supabase usado só para consultar (ENG-070, D-731)
- [ ] RLS ligado, leitura por vínculo, escrita direta negada, DELETE bloqueado (ENG-071 a ENG-073)
- [ ] Tabela nova com a política restritiva `exige_segundo_fator_da_equipe_maxima` (ENG-084)
- [ ] Nomes em português singular; índices de FK e RLS (ENG-074, ENG-075)
- [ ] Testes de RLS perfil a perfil; advisors sem alerta novo (ENG-104)
- [ ] Tipos gerados e seeds atualizados (ENG-076, ENG-081)

**Offline e Edge Functions**
- [ ] Evento idempotente pelo id, com `versoes_conhecidas` e `dia_fato` no fuso da fazenda (ENG-090 a ENG-092)
- [ ] Nova `payload_versao` se o formato mudou, com teste de cada versão (ENG-093)
- [ ] Migração do banco local sem perda de pendências, testada (ENG-094, ENG-095)
- [ ] Function: valida (Zod) → autentica/autoriza → aplica (domínio) → grava → audita → loga (ENG-025, ENG-171, ENG-080, ENG-150)
- [ ] Testes de contrato: 200, 400, 401, 403, idempotência (ENG-103)

**Pipeline (D-1004)** — aprovação do coordenador; passa pelo revisor dedicado com este checklist
- [ ] `uses:` de terceiro fixado pelo SHA, com a tag no comentário; `pnpm verificar:actions` verde (ENG-120)
- [ ] Sequência: banco → funções → site, no mesmo SHA, com a homologação inteira antes da produção; `needs` entre os jobs, sem passo pulado por engano (D-998)
- [ ] Classificação: todo comando novo cai na lista de permitidos do `scripts/classificar-comandos.mjs` ou desvia para o environment `producao-destrutiva`; troca `DROP`+`CREATE` só com o mesmo nome e a mesma tabela; o que o classificador não reconhece desvia (falha fechada)
- [ ] Environments: `homologacao` e `producao` só leem os nomes combinados (`SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF`, `BANCO_URL`, `SUPABASE_SECRET_KEY`, `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`); `producao-destrutiva` não tem segredo; o projeto do app antigo é recusado como destino (D-1002)
- [ ] SHA fixo: o checkout e o site usam o SHA da execução (`workflow_run.head_sha`, `--meta sha_da_execucao`), e o deploy pelo Git continua desligado no `apps/central/vercel.json`
- [ ] Resumo sem dados: a execução mostra nomes de passo, códigos e totais, nunca nome de fazenda, pessoa ou valor; segredo não aparece em log, nem em erro do banco
- [ ] Segredos: gitleaks verde no diff e no histórico; nenhum segredo em log, PR ou exemplo (ENG-170)
- [ ] Dependências: `pnpm auditar:dependencias` verde; exceção nova tem pacote, advisory e motivo em `scripts/auditoria-excecoes.json` (ENG-208)
- [ ] Migrations: versão posterior à última da `main`; `pnpm verificar:migrations` verde (ENG-070)
- [ ] Functions: pasta nova entrou no `config.toml` com `import_map`; só `aceitar-convite` tem `verify_jwt = false` (D-998)

**Tela e componente** — aprovação do coordenador (D-924, ENG-135); o dono pode pedir para revisar
- [ ] Prancheta T-xxx aprovada no Paper (pelo coordenador e o revisor; pelo dono só se muda regra de negócio, D-1017), citada no PR e no metadado `export const prancheta` da tela; componente de `@central/ui` exporta `noPaper` (ENG-161, ENG-166)
- [ ] Valores extraídos do Paper (`get_computed_styles`/`get_jsx`), nunca de screenshot (ENG-163)
- [ ] Capturas lado a lado com o Paper: celular e PC, claro e escuro; é a garantia visual, sem regressão automática (ENG-107, ENG-165)
- [ ] Só tokens semânticos; nenhum hex, cor do Tailwind ou `style` fixo (ENG-054, ENG-055)
- [ ] Os cinco estados: carregando, vazio, offline, erro, sem permissão (ENG-059)
- [ ] Teclado, leitor de tela, alvos ≥ 44 px, axe sem violação (ENG-053)
- [ ] Componente novo existe no Paper e está no Storybook com todos os estados (ENG-056, ENG-058)
- [ ] R$ só para quem pode; todo número abre o detalhe (ENG-060, ENG-061)
- [ ] Mensagens de erro em pt-BR com o que fazer (ENG-154)
- [ ] Linha da tabela de paridade coberta (ENG-006)
- [ ] Dentro do orçamento: JS inicial ≤ 250 KB, listas > 100 linhas virtualizadas (ENG-185, ENG-188)

**Dependência nova**
- [ ] Responde aos 8 critérios e consultou o Context7 (ENG-205)
- [ ] Versão exata, lockfile atualizado, sem vulnerabilidade alta (ENG-206, ENG-208)
```
