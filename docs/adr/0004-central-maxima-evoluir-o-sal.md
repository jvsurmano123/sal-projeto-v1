# ADR 0004 · Central Máxima: evoluir o Sal por módulo novo (não reescrever)

> Autor: Arquiteto · Data: 23/11/2026 · Status: **aceita** em 23/11/2026 pelo dono (@jvsurmano123) · Issue: #120
> **Revisada em 27/11/2026 pela [ADR 0005](0005-central-maxima-reconstrucao-no-monorepo.md)**: a refatoração completa foi liberada (D-002), e a Central será reconstruída no mesmo repositório com schema novo. O contexto e o diagnóstico abaixo continuam válidos.
> Base: [`docs/arquitetura.md`](../arquitetura.md) e [`docs/arquitetura-painel.md`](../arquitetura-painel.md)
> Número `0002` reservado a outra branch (`supabase/migrations/README.md:13`).

## Contexto
A Central Máxima precisa reunir **todos os produtos de consultoria** dos clientes ativos ("entrega" fica só para suplemento, por [decisão do dono na #120](https://github.com/jvsurmano123/sal-projeto-v1/issues/120#issuecomment-7108620176); o glossário ainda será atualizado pelo Guardião), usada pelo consultor no campo (celular, às vezes sem sinal) e no escritório, com 1ª versão em 30 dias contados **depois** do mapa e da spec (#120). Ela nasce do `sal-projeto-v1` e absorve o Painel. O prazo **não** é critério deste ADR: a escolha é pelo custo e pelo risco técnico.

Fatos que pesam:
1. **O domínio da Central não existe em nenhum dos dois sistemas.** Não há consultor, cliente nem produto de consultoria no código ou no banco (`docs/arquitetura.md` §1). Esse núcleo é código novo em qualquer opção.
2. **O ativo caro do Sal é o offline**: outbox idempotente, pacote de campo, Dexie e service worker, ~10 mil linhas em `src/lib/` e 34 arquivos de teste só da outbox (`docs/arquitetura.md` §4). É exatamente o cenário "campo sem sinal" e levou meses para ficar estável (ver o histórico de `fix:` em `git log`).
3. **A tenancy do Sal é 1 usuário ↔ 1 fazenda** (`profiles.farm_id`; `get_user_farm_id` em `supabase/migrations/0039_ajustes_revisao_2.sql:86-99`; 132 leituras de `profile.farm_id` no código). Um consultor atende **várias** fazendas, e mudar isso em tudo toca 30 tabelas, 37 funções `SECURITY DEFINER` e o escopo do banco local.
4. **O Painel não tem o que reaproveitar como código**: `strict: false`, 0 testes, sem CI, React 18, parado desde jan/2026. O banco dele está num projeto Supabase que o time não enxerga (`miscreleiftjmzkmtyyh`, **não** é o `maxima-agro-intel`), acessado com chave pública fixa no código e com RLS desconhecida (`docs/arquitetura-painel.md`, Riscos). O que ele ensina é o **modelo de uso do consultor**: um usuário que troca entre várias fazendas (`FarmSelector`). É isso que a tenancy da Central precisa suportar, com vínculo e RLS de verdade. Confinamento, reposição e avaliação de pasto **já têm tabela no banco do Sal** com os mesmos campos, mas **vazias** (0 linhas): os dados do Painel nunca foram migrados (`docs/arquitetura-painel.md`).
5. **O Sal está em uso real:** 434 distribuições de sal nos últimos 30 dias, vindas de 3 fazendas (5 desde o início), e transferências em 2 fazendas nos últimos 30 dias (7 desde o início) (`docs/arquitetura.md` §6.1). Reescrever significa migrar gente que usa o app todo dia ou manter dois apps.
6. O Sal está abaixo do padrão do manual 03 (154 `any`, 44 arquivos com mais de 300 linhas, lint sem bloquear o CI, cobertura de 62%), mas compila em strict, passa 1.689 testes e gera o build (`docs/arquitetura.md` §6.1).

## Opções consideradas
| Opção | Prós | Contras | Custo | Risco |
|---|---|---|---|---|
| **A. Evoluir o Sal por módulo novo** (contexto `consultoria` isolado, no padrão do manual 03, reusando a casca: auth, layout, PWA, outbox, design system) | Reusa o offline pronto e testado; não mexe nas telas de quem já usa; o código novo nasce limpo; entrega cedo e de forma incremental | Convive com o código legado fora do padrão; o lint estrito vale só nas pastas novas no início | Médio | Médio |
| B. Evoluir o Sal mudando a tenancy inteira para N fazendas antes | Modelo único e "certo" | Mexe em RLS e RPC de tudo que está em produção (30 tabelas, 37 funções), com usuários no campo, antes de entregar qualquer valor da consultoria | Alto | **Alto** |
| C. Reescrever do zero (repo e banco novos) | Padrão 100% desde o início, sem legado | Refazer o offline (outbox, pacote, SW), que é a área que mais quebrou (22 `fix(outbox)` desde out/2026) e só ficou estável depois de ~50 issues; migrar os usuários ativos; dois apps no ar no meio-tempo | **Alto** | **Alto** |
| D. Evoluir o Painel | — | Sem testes, sem strict, sem offline e com banco inacessível | Alto | Alto |

## Decisão
**Opção A.** Na prática:
1. **Novo contexto `consultoria`** em `src/features/consultoria/` com `domain/` (regra pura), `adapters/` (Supabase) e `ui/`, seguindo o manual 03 desde o 1º commit. O ESLint estrito (pacote da Máxima) vale **só nessa pasta** até o legado ser limpo pela regra do escoteiro.
2. **Tenancy do consultor sem mexer na do Sal:** uma tabela de vínculo consultor ↔ fazendas atendidas, com RLS própria por operação. As tabelas novas da consultoria filtram por esse vínculo. Leitura de dados operacionais das fazendas dos clientes, se a spec pedir, **só por RPC de leitura** que confere o vínculo, sem alterar as policies existentes. O desenho fino vai no `design.md`.
3. **Offline:** os produtos de consultoria entram na outbox como novos tipos de item e no pacote de campo como um escopo do consultor. Os detalhes vão no `design.md`.
4. **Painel:** reimplementar na Central só o que a spec mantiver na v1. Confinamento, reposição e avaliação de pasto já têm tabela; metas, plano de ação e escala tática são novos. **Nenhum código do Painel é copiado.** Os dados migram só depois de ter acesso ao projeto dele.
5. **Pré-requisitos antes do 1º PR de schema:** a #48 resolvida (backups e baseline, conforme `docs/arquitetura.md` §7.1) e o pacote de configuração da Máxima instalado neste repo.
6. Revisitar a opção B num ADR próprio **depois** da v1, se a Central precisar que o consultor opere (e não só consulte) as telas operacionais de várias fazendas.

## Consequências
- **Mais fácil:** entregar offline cedo; manter o Sal funcionando para quem já usa; medir a qualidade do código novo separado do legado.
- **Mais difícil:** dois modelos de acesso convivendo (usuário da fazenda e consultor multifazenda); será preciso testar a RLS dos dois juntos.
- **Vigiar:** o tamanho do bundle e do pacote offline com o escopo do consultor; o crescimento de RPCs `SECURITY DEFINER` (o advisor já aponta 31); que o código novo não importe o legado sem passar por porta (interface).
- **Prazo (aviso para a spec, não critério da decisão):** os 30 dias da v1 **cabem** só se ela for o núcleo: cadastro de clientes e fazendas atendidas, produtos de consultoria com anexo, acesso do consultor a várias fazendas e uso offline. **Não cabem** junto: migrar todas as funções do Painel (metas, plano de ação, escala, KPIs), trocar a tenancy inteira (opção B) e zerar a dívida do lint do legado.

## Explicação para o dono
Em vez de jogar o Sal fora, vamos construir a Central **dentro dele**, como um módulo novo e bem-feito, aproveitando a parte que mais deu trabalho: funcionar sem internet no campo. O consultor ganha acesso a várias fazendas sem que mudemos nada do que os peões já usam hoje, o que reduz o risco de quebrar a operação. Do Painel aproveitamos as ideias e as contas dos indicadores, não o código, que não tem testes. Reescrever do zero custaria refazer justamente a parte mais difícil (o offline) e migrar quem já usa o Sal todo dia. Para a 1ª versão caber em 30 dias, ela precisa ser só o essencial dos produtos de consultoria; o resto do Painel vem depois.

## Aceite
Registro do dono na #120 (23/11/2026): *"**Caminho:** evoluir o app de Sal (ADR 0004 aceito). Mas, **antes da spec**, o dono quer desenhar tudo o que é de produto e vai montar um time de produto para isso."* Fonte: https://github.com/jvsurmano123/sal-projeto-v1/issues/120

## Perguntas abertas
1. **Banco do Painel** (`miscreleiftjmzkmtyyh`): é do dono, mas está fora da organização Supabase do time. Pendência do dono: transferir o projeto ou liberar o acesso (#120). Até lá, a migração de dados e a avaliação da RLS ficam paradas, e o risco continua alto.
2. **Linhas que só existem nos backups da #48:** levantamento só com leitura publicado na #48. A decisão é do dono.
3. **Escopo do consultor na v1** (só consultar e registrar produtos de consultoria, ou também lançar nas telas operacionais de várias fazendas): fica **para a spec**, que aguarda o desenho de produto. Se a resposta for "lançar", abre-se um ADR novo para a opção B.
