# Funcionalidade · padrões

Padrões Máxima do Núcleo para a diretoria técnica (T-600, T-602 e parâmetros de manejo) e o ajuste local da fazenda para o consultor (T-281). Tarefa #353, épico #309; pranchetas da #312 (diário `docs/produto/central-maxima/prototipos/nucleo-312.md`).

## Telas e pranchetas (Paper)

| Arquivo                            | Prancheta                                                                                          | O que mostra                                                                                                                                                                                                                                                                                                                                                                                             |
| ---------------------------------- | -------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `telas/TelaPadroes.tsx`            | T-600 · Padrões · visão geral e versões (página 09)                                                | Regra das versões, tabela com Forrageiras e Parâmetros de manejo (versão em uso, data, rascunho) e o painel do que mudou em cada versão                                                                                                                                                                                                                                                                  |
| `telas/TelaForrageiras.tsx`        | T-602 · Forrageiras · publicado (leitura) e T-602 · Forrageiras · editor (rascunho v5) (página 09) | Tabela por forrageira (produção, diferimento, densidade, safra, alturas) com o suporte águas · seca calculado e o bloco "Como vira suporte". "Criar rascunho vN" abre o editor (issue 411): estados alterado (•), editando ("recalcula ao sair da célula"), inválido ("Acima da produção (máx. 9.000)"), "+ Nova forrageira", Publicar vN desligado com célula inválida e o suporte recalculado na linha |
| `telas/TelaParametrosDeManejo.tsx` | Parâmetros de manejo · editor (rascunho v3) (página 09)                                            | OF, consumo, mês de início das águas, faixas de lotação, tamanho máximo de lote e curvas de ganho com soma de 100%; estados alterado (•), editando, inválido e publicado; sem sinal fica só leitura                                                                                                                                                                                                      |
| `telas/TelaAjustesLocais.tsx`      | T-281 · Ajustes locais · manejo de pastagem (página 07), na aba "Ajustes locais" da fazenda        | Ajustes em vigor com o Padrão Máxima (e a versão) ao lado do valor da fazenda e a justificativa; "Novo ajuste" com justificativa obrigatória, só para o consultor                                                                                                                                                                                                                                        |

## Regras

- Só a diretoria técnica abre o editor e as telas de padrões; o menu "Padrões Máxima" só aparece para ela (D-046, D-058). O consultor vê só o ajuste local da fazenda da carteira (D-048).
- Publicar gera a versão nova; a versão publicada não muda; os cálculos vivos usam a nova e os planos mantêm a deles (D-047, D-722). Publicar fica desligado enquanto houver item inválido.
- A validação é a do domínio (`criarParametrosDeManejo`, `criarTamanhoMaximoDeLote`, `validarCurvaDeGanho`, `errosDaTabelaDeForrageiras`); a tela só marca onde está o erro.
- A forrageira nova ganha o código pelo nome (`codigoDaForrageira`) e nunca reaproveita o código de uma forrageira da versão base; o código é o que liga o pasto à forrageira entre as versões.
- O ajuste local é um só por fazenda, com uma justificativa, e vale para OF nas águas, OF na seca, consumo e mês de início das águas (`AjusteLocalDaFazenda`). O ajuste por pasto (produção e diferimento) é da tela do pasto (#349).

## Caminho (ENG-217)

Camadas completas: (a) validação e cálculo do suporte no domínio. Casos de uso em `@central/aplicacao` (`consultarPadraoDeManejo`, `editarPadraoDeManejo`, `publicarPadrao`, `consultarForrageiras`, `editarForrageiras`, `publicarForrageiras`, `consultarPadraoDeManejoDaFazenda`, `ajustarPadraoDaFazenda`, `lerUsuarioDaSessao`).

Enquanto a leitura real (#341) e as Edge Functions (#343/#344) não estão ligadas no app, `app/composicao.ts` usa as versões em memória com os padrões fictícios da Fazenda Exemplo (`plataforma/memoria/`), atrás da flag `VITE_FLAG_NUCLEO`. A troca para os adaptadores reais é a linha `...ligarPadroesEmMemoria(papeis, carteira)` da composição.

## Testes

- `telas/TelaParametrosDeManejo.test.tsx`: editor, estados alterado / inválido / publicado, salvar, sem permissão, carregando, vazio, sem sinal e erro.
- `telas/TelaForrageiras.test.tsx`: tabela por forrageira com o suporte (caso dourado CD-03: braquiarão 600 · 605) e o editor: alterado, editando, inválido, alturas novas, forrageira nova, nome repetido, salvar e publicar a v5.
- `telas/TelaPadroes.test.tsx`: versões em uso e o que mudou.
- `telas/TelaAjustesLocais.test.tsx`: justificativa obrigatória, padrão ao lado, salvar, diretoria técnica sem ajuste e sem sinal.
