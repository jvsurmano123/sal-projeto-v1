# @central/dominio

Camada de **domínio** da Central Máxima: entidades, objetos de valor, eventos e a aplicação deles na foto atual, cálculos, validações de regra, autorização e datas do dia da fazenda. É código puro, que roda igual no celular offline, nas Edge Functions (Deno) e nos testes.

As pastas de contexto (`autorizacao`, `rebanho`, `nutricao`…) nascem com a primeira regra de cada uma, sempre com o teste primeiro (ENG-101). Hoje existem `compartilhado`, `pastagem`, `planejamento` e `rebanho`.

## O que já existe

| Arquivo                                  | O que é                                                                                                                                                                                                                                                                                            | Sai no `index.ts`?           |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| `src/compartilhado/resultado.ts`         | `Resultado<T, E>`, `sucesso`, `falha`: erro de regra é valor, não exceção (ENG-024)                                                                                                                                                                                                                | sim                          |
| `src/compartilhado/marca.ts`             | `Marca` e `marcar`: só as construtoras do domínio marcam um valor, **depois** de validar (ENG-037)                                                                                                                                                                                                 | **não**                      |
| `src/compartilhado/erroInterno.ts`       | `ErroInterno`: a única exceção, para defeito de programação (ENG-024)                                                                                                                                                                                                                              | sim                          |
| `src/compartilhado/ids.ts`               | `IdDeEvento` (uuid v7, minúsculo) e `paraIdDeEvento` (ENG-020, ADR 0007)                                                                                                                                                                                                                           | sim                          |
| `src/compartilhado/datas.ts`             | Módulo único de datas (D-710, D-730, ENG-026): `Instante`, `DiaDaFazenda`, `Fuso`, `paraInstante`, `criarDiaDaFazenda`, `criarFuso`, `paraDiaDaFazenda`, `ehDepoisDe`, `contarDiasEntre`                                                                                                           | sim                          |
| `src/compartilhado/numeroMarcado.ts`     | Regras de faixa (`ehFracao`, `ehNaoNegativo`, `ehPositivo`, `ehInteiroNaoNegativo`) e `criarNumeroMarcado`, usados pelas construtoras de número abaixo                                                                                                                                             | **não**                      |
| `src/compartilhado/fracao.ts`            | `Fracao` e `criarFracao`: de 0 a 1 (AEE, produção efetiva, OF, consumo % PV)                                                                                                                                                                                                                       | sim                          |
| `src/compartilhado/hectares.ts`          | `Hectares` e `criarHectares`: maior que zero                                                                                                                                                                                                                                                       | sim                          |
| `src/compartilhado/cabecas.ts`           | `Cabecas` e `criarCabecas`: inteiro maior ou igual a zero                                                                                                                                                                                                                                          | sim                          |
| `src/compartilhado/dias.ts`              | `Dias` e `criarDias`: inteiro maior ou igual a zero                                                                                                                                                                                                                                                | sim                          |
| `src/pastagem/kgMsPorHa.ts`              | `KgMsPorHa` e `criarKgMsPorHa`: kg de matéria seca por hectare, maior ou igual a zero                                                                                                                                                                                                              | sim                          |
| `src/pastagem/kgPvPorHa.ts`              | `KgPvPorHa` e `criarKgPvPorHa`: kg de peso vivo por hectare de área efetiva, maior ou igual a zero                                                                                                                                                                                                 | sim                          |
| `src/pastagem/uaPorHectare.ts`           | `UaPorHectare`, `criarUaPorHectare` e `paraUaPorHectare` (kg PV/ha ÷ 450, D-140)                                                                                                                                                                                                                   | sim                          |
| `src/pastagem/epoca.ts`                  | `Epoca` (`aguas` ou `seca`) e `criarEpoca` (D-911)                                                                                                                                                                                                                                                 | sim                          |
| `src/rebanho/pesoMedio.ts`               | `PesoMedio` (quilos > 0 e origem `pesagem` ou `estimado`), `criarPesoMedio` e `origemDaConta` (D-043, D-140)                                                                                                                                                                                       | sim                          |
| `src/rebanho/arrobas.ts`                 | `arrobasDePesoVivo(cabecas, pesoMedio)`: @ por cabeça e do lote, com 30 kg por arroba (D-915)                                                                                                                                                                                                      | sim                          |
| `src/compartilhado/mesDoAno.ts`          | `MesDoAno` e `criarMesDoAno`: inteiro de 1 (janeiro) a 12 (dezembro) (D-919)                                                                                                                                                                                                                       | sim                          |
| `src/compartilhado/ajusteLocal.ts`       | `AjusteLocal` (justificativa + valores trocados) e `validarAjusteLocal`: recusa justificativa vazia, ajuste sem valor e campo que não é ajustável naquele nível (D-048)                                                                                                                            | só os tipos                  |
| `src/pastagem/parametrosDaForrageira.ts` | `ParametrosDaForrageira` e `criarParametrosDaForrageira`: produção potencial, diferimento, densidade, dias de safra e alturas da tabela padrão (D-913)                                                                                                                                             | sim                          |
| `src/pastagem/faixasDeLotacao.ts`        | `FaixasDeLotacao` e `criarFaixasDeLotacao`: limite do verde e do amarelo na relação carga:suporte (D-912)                                                                                                                                                                                          | sim                          |
| `src/pastagem/parametrosDeManejo.ts`     | `ParametrosDeManejo` e `criarParametrosDeManejo`: OF nas águas e na seca, consumo % PV, faixas, mês de início das águas e silagem (D-916, D-919, spec 0006 F-01 e F-05)                                                                                                                            | sim                          |
| `src/pastagem/manejoDaFazenda.ts`        | `parametrosDeManejoDaFazenda(padrao, ajuste?)`: OF, consumo e mês de início das águas ajustáveis por fazenda (D-916, D-919, D-048)                                                                                                                                                                 | sim                          |
| `src/pastagem/parametrosDoPasto.ts`      | `parametrosEfetivosDoPasto(padrao, ajuste?)`: forrageira + OF da fazenda, com ajuste de produção, diferimento e OF por pasto (D-913, D-048)                                                                                                                                                        | sim                          |
| `src/pastagem/areaEfetiva.ts`            | `areaEfetiva(areaFormada, fracaoEfetiva)`: área formada × fração efetiva; 0% é recusado (`area_efetiva_zerada`) (D-098, CD-01)                                                                                                                                                                     | sim                          |
| `src/pastagem/capacidadeDeSuporte.ts`    | `producaoEfetiva`, `capacidadeDeSuporteDoPasto` (águas, seca e média do ano, em kg PV/ha de área efetiva), `suporteNaEpoca` e `VERSAO_REGRA_DA_CAPACIDADE_DE_SUPORTE` (D-911, CD-03 a CD-05)                                                                                                       | sim                          |
| `src/pastagem/balancoDeForragem.ts`      | `balancoDeForragemDoAno`: forragem consumida no ano e resíduo final da seca em kg MS/ha e em cm (CD-03, CD-04)                                                                                                                                                                                     | sim                          |
| `src/pastagem/suporteDaFazenda.ts`       | `capacidadeDeSuporteDaFazenda`: média dos pastos ponderada pela área efetiva; fazenda sem pasto é erro (D-911, CD-18)                                                                                                                                                                              | sim                          |
| `src/testes/pastosDosCasosDourados.ts`   | Pastos 01 e 17 da spec 0005 e o manejo da fazenda exemplo, usados só pelos testes do pacote                                                                                                                                                                                                        | não                          |
| `src/planejamento/curvaDeGanho.ts`       | `CurvaDeGanho` e `validarCurvaDeGanho`: ganho anual em @, peso de saída e as 12 frações do ano somando 1 (D-915, spec 0005 4.3)                                                                                                                                                                    | sim                          |
| `src/rebanho/tamanhoMaximoDeLote.ts`     | `TamanhoMaximoDeLote` e `criarTamanhoMaximoDeLote`: máximo de cabeças por classe (D-918, spec 0005 4.4)                                                                                                                                                                                            | sim                          |
| `src/testes/index.ts`                    | Fábricas de teste: `diaDeTeste`, `instanteDeTeste`, `fusoDeTeste`, `idDeEventoDeTeste`, `cabecasDeTeste`, `kgPvPorHaDeTeste`, `pesoMedioDeTeste`, `parametrosDaForrageiraDeTeste`, `parametrosDeManejoDeTeste`, `fracaoDeTeste`, `hectaresDeTeste`, `kgMsPorHaDeTeste`, `parametrosDoPastoDeTeste` | em `@central/dominio/testes` |

Regras do módulo de datas:

- `Instante` é o instante técnico em milissegundos UTC (registro, sincronização). Valor fora do intervalo dos anos 1000 a 9999, fração de milissegundo ou `NaN` é defeito de programação e lança `ErroInterno`.
- `DiaDaFazenda` é o texto `AAAA-MM-DD`, sem hora. `paraDiaDaFazenda(instante, fuso)` usa **o fuso da fazenda**, nunca o do aparelho: 28/11/2026 23:30 em `America/Cuiaba` é dia 28/11 mesmo com o aparelho em UTC.
- `Fuso` é um nome IANA conhecido (`America/Cuiaba`, `UTC`). Sigla (`BRT`) e deslocamento fixo (`-04:00`) são recusados.
- A conversão usa o `Intl` do JavaScript, sem biblioteca externa (ENG-011).

Regras dos objetos de valor de pastagem e rebanho (spec 0005, seção 7.1):

- Toda construtora recusa `NaN` e infinito com `Resultado` de erro (código em snake_case com o valor informado), nunca com exceção.
- `paraUaPorHectare` divide por `KG_POR_UA = 450` (D-140): 448,92 kg PV/ha = 0,998 UA/ha (CD-15).
- `arrobasDePesoVivo` divide por `QUILOS_DE_PESO_VIVO_POR_ARROBA = 30` (D-915), e não pelos 30,42 da planilha: 111 cab × 240 kg = 888 @ e 8 @/cab (CD-25).
- Peso médio zero é recusado: sem pesagem não há número (D-043). Quem não tem pesagem usa um peso `estimado` e o resultado sai estimado: `origemDaConta` devolve `estimado` se qualquer peso da conta for estimado, e `arrobasDePesoVivo` carrega a origem do peso.

Regras dos padrões de manejo (spec 0005, seções 4 e 7.3; D-046 a D-048):

- Os padrões Máxima são **dados versionados** que chegam por parâmetro (D-047, ENG-228); o domínio não lê o banco nem guarda os valores. As construtoras só validam: OF, consumo e matéria seca da silagem entre 0 (exclusive) e 1; diferimento até a produção potencial; 1 a 364 dias de safra; altura de entrada acima da de saída; limite do amarelo acima do verde (D-912); limite de lote inteiro maior que zero; curva com 12 frações de 0 a 1 que somam 1 (tolerância de 1e-9 para o ponto flutuante).
- **Valor efetivo** = padrão ou ajuste local. Sem ajuste, devolve o padrão. Com ajuste, só os campos ajustados mudam, a justificativa é obrigatória, campo fora da lista do nível é recusado (`campo_nao_ajustavel`) e o resultado passa pela **mesma validação** do padrão (D-048).
- Por fazenda (D-916, D-919): OF nas águas e na seca, consumo % PV e mês de início das águas. Por pasto (D-913): produção potencial, diferimento e OF nas águas e na seca; a OF do padrão do pasto é a do manejo **já ajustado** da fazenda.

Regras da capacidade de suporte (spec 0005, seções 3.1, 3.2 e 7.2; D-911):

- Produção efetiva = produção potencial × fração do ano. Nas águas: (produção efetiva − diferimento) ÷ dias de águas ÷ OF das águas. Na seca: diferimento ÷ (365 − dias de águas) ÷ OF da seca. Média do ano: as duas ponderadas pelos dias.
- As contas recebem os **parâmetros efetivos do pasto** (`parametrosEfetivosDoPasto`): o ajuste local de um pasto muda só aquele pasto (D-913, D-916).
- Diferimento acima da produção efetiva é recusado (`diferimento_acima_da_producao_efetiva`): o suporte das águas ficaria negativo. Sem diferimento, a seca tem suporte 0.
- Resíduo final da seca = produção efetiva − cobertura morta desejada − forragem consumida (suporte médio × 365 × consumo % PV); em cm, divide pela densidade. Sai negativo quando falta palhada, sem esconder.
- A média da fazenda é ponderada pela área efetiva e conta cada pasto uma vez (D-914: sem módulo no núcleo, longe do defeito P-01/P-02 da planilha).
- Nenhuma dessas contas usa peso do gado, por isso não carregam origem `pesagem`/`estimado` (D-043); a origem entra na carga e no suporte em cabeças.

## Decisões

D-043, D-046, D-047, D-048, D-097, D-098, D-140, D-700, D-703, D-710, D-730, D-911, D-912, D-913, D-915, D-916, D-918, D-919 · spec 0005 (seções 3.1, 3.2, 4, 7.1, 7.2 e 7.3) · spec 0006 (F-01, F-05) · ADR 0006, ADR 0007, ADR 0010 (seções 1, 4 e 8) · ENG-010, ENG-011, ENG-020 a ENG-026, ENG-037, ENG-092, ENG-101, ENG-210, ENG-219, ENG-220, ENG-228. Não cobre telas.

## O que pode e o que não pode importar

- Pode: só arquivos do próprio pacote. Os testes (`*.test.ts`) e o `vitest.config.ts` podem importar também o `vitest`.
- Não pode: nenhum outro pacote, `react`, `@supabase/*`, `dexie`, `zod`, `node:*`, `Deno`, `window`, `document`, `localStorage`, `fetch`, `indexedDB` nem `Date.now()`.
- O `package.json` não tem `dependencies` (ENG-011).
- Quem usa o domínio importa só de `@central/dominio` (o `index.ts`), nunca de um caminho interno (ENG-014). As fábricas de teste ficam em `@central/dominio/testes`, só para testes.

## Testes

Vitest, com a decisão no nome do `describe` (`describe('D-730 · …', …)`). Rodam com `pnpm test:dominio` (passo do CI), que exige cobertura ≥ 90% de linhas, ramos, funções e comandos (D-734, ENG-100; limites em `packages/dominio/vitest.config.ts`). A estrutura do monorepo é conferida por `pnpm test:run` (`src/__tests__/monorepoCentral.test.ts`).

## Métricas e alertas

Nenhum.
