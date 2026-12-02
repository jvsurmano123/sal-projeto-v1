# @central/contratos

Formato de tudo o que **entra** pelas bordas da Central Máxima: esquemas Zod dos comandos das Edge Functions, dos payloads de evento (por `payload_versao`) e da API pública `/v1`, mais os tipos gerados do banco (`banco.gerado.ts`, por `supabase gen types`). Só formato, nunca regra de negócio.

Hoje o `src/index.ts` expõe o tipo `Database` dos tipos gerados (usado pelo cliente do Supabase em `apps/central/src/plataforma/`) e o **contrato da resposta das Edge Functions** (`respostaDaFuncao.ts`, ENG-156): `esquemaDeRespostaDaFuncao(esquemaDosDados)`, `esquemaDeFalhaDaFuncao` e `errosDaEntradaInvalida`, que transforma um erro do Zod em `[{ codigo: 'campo_invalido', campo, detalhe }]`. O app usa o mesmo esquema para ler as respostas. Os comandos dos padrões Máxima (#344) ficam em `padroes.ts`: `esquemaDeEditarPadrao`, `esquemaDePublicarPadrao`, `esquemaDeAjustarPadraoDaFazenda` e os esquemas das respostas (`esquemaDoRascunhoDoPadrao`, `esquemaDaVersaoPublicadaDoPadrao`, `esquemaDoAjusteDaFazendaRegistrado`). Eles conferem o formato e as casas decimais das colunas do banco; a regra (faixas, soma da curva, campo ajustável) é do domínio. As **regras das variáveis de ambiente** (`ambiente.ts`, D-731, ENG-170) também moram aqui, para o app e as Edge Functions validarem igual: `regraDaUrlDoSupabase` (`https://<projeto>.supabase.co` ou host local), `regraDaChavePublicaDoSupabase` (recusa `sb_secret_…` e JWT `service_role`), `regraDoEnderecoWeb` e `lerVariaveisDeAmbiente`, que devolve as variáveis lidas ou a lista de problemas, sempre pelo nome da variável e nunca pelo valor. Os tipos do schema `central` ficam em `src/banco.gerado.ts`; esse arquivo nunca é editado à mão: `pnpm banco:tipos` o regenera do banco local e o job `banco` do CI falha se ele não bater com as migrations (`pnpm banco:tipos:conferir`, ENG-076). Ele fica fora do verificador de comentários e do ESLint por configuração (ENG-124). Ver `docs/supabase-local.md`.
Hoje o `src/index.ts` expõe o tipo `Database` dos tipos gerados (usado pelo cliente do Supabase em `apps/central/src/plataforma/`) e o **contrato da resposta das Edge Functions** (`respostaDaFuncao.ts`, ENG-156): `esquemaDeRespostaDaFuncao(esquemaDosDados)`, `esquemaDeFalhaDaFuncao` e `errosDaEntradaInvalida`, que transforma um erro do Zod em `[{ codigo: 'campo_invalido', campo, detalhe }]`. O app usa o mesmo esquema para ler as respostas. Os comandos dos padrões Máxima (#344) ficam em `padroes.ts`: `esquemaDeEditarPadrao`, `esquemaDePublicarPadrao`, `esquemaDeAjustarPadraoDaFazenda` e os esquemas das respostas (`esquemaDoRascunhoDoPadrao`, `esquemaDaVersaoPublicadaDoPadrao`, `esquemaDoAjusteDaFazendaRegistrado`). Eles conferem o formato e as casas decimais das colunas do banco; a regra (faixas, soma da curva, campo ajustável) é do domínio. Os comandos do cadastro do núcleo (issue 342) ficam em `cadastroDoNucleo.ts`: `esquemaDeAjustarPasto`, `esquemaDeRegistrarVedacao`, `esquemaDeCorrigirCategoriaDoLote` (todos com a `chave` de idempotência), os esquemas das respostas e o payload do evento `mudanca_categoria` (`esquemaDoPayloadDaMudancaDeCategoria`). A lista de categorias vem do domínio (`CATEGORIAS_ANIMAIS`), e `decimal.ts` é o validador de casas decimais comum aos dois arquivos. Os tipos do schema `central` ficam em `src/banco.gerado.ts`; esse arquivo nunca é editado à mão: `pnpm banco:tipos` o regenera do banco local e o job `banco` do CI falha se ele não bater com as migrations (`pnpm banco:tipos:conferir`, ENG-076). Ele fica fora do verificador de comentários e do ESLint por configuração (ENG-124). Ver `docs/supabase-local.md`.

## Decisões

D-700, D-703, D-731, D-742 · ADR 0010 (seção 4) · ENG-010, ENG-012, ENG-025, ENG-076, ENG-156. Não cobre telas.

## O que pode e o que não pode importar

- Pode: `@central/dominio` e `zod` (versão exata, ENG-206; a mesma do `supabase/functions/deno.json`).
- Imports relativos sempre com `.ts` (o edge-runtime não aceita sem extensão; `pnpm extensoes:ts`).
- Não pode: `@central/aplicacao`, `@central/ui`, `apps/*`, `supabase/functions/*`, `react`.
- Quem usa os contratos importa só de `@central/contratos`.

## Testes

Cada esquema terá teste de entrada válida e inválida por versão (ENG-093, ENG-103). O contrato da resposta e as regras de ambiente são testados no Deno, nos testes de contrato de `supabase/functions/_compartilhado/` (`deno task testar`); as regras de ambiente também no Vitest do `apps/central`, com a paridade com o `scripts/verificar-env.mjs`. A estrutura do monorepo é conferida por `pnpm test:run` (`src/__tests__/monorepoCentral.test.ts`).

## Métricas e alertas

Nenhum.
