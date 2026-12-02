# Funcionalidade · pastos

Lista de pastos por retiro (T-230, sem mapa) e cadastro e ajuste do pasto (T-231), na aba **Pastos** da página da fazenda (D-841). Tarefa #349, épico #306. Atrás da flag `VITE_FLAG_NUCLEO` (ENG-017).

## Telas e pranchetas (Paper, página 06 · Cliente · Pastagem, diário `nucleo-311.md`)

| Arquivo                | Rota                                   | Prancheta                                                 | O que mostra                                                                                                                                                                                                                                                                                                                    |
| ---------------------- | -------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `telas/TelaPastos.tsx` | `/fazendas/:fazendaId/pastos`          | T-230 · Pastos · lista por retiro, sem mapa · PC · núcleo | Pastos agrupados por retiro com o resumo e a faixa do retiro; cada pasto com forrageira, área, AEE %, lotes e cabeças, carga ÷ suporte da época de hoje (faixa D-912 com cor, ícone e palavra) e saldo em cabeças; busca, filtro por retiro e por faixa (no endereço); aviso de pasto a revisar e de lote em pasto desconhecido |
| `telas/TelaPasto.tsx`  | `/fazendas/:fazendaId/pastos/:pastoId` | T-231 · Pasto · cadastro e ajuste · PC · núcleo           | Cadastro (retiro, forrageira, área formada, AEE %), suporte nas águas e na seca e carga de hoje com a conta, produção de capim com o padrão Máxima ao lado do ajuste e o motivo, vedação com início, fim e motivo                                                                                                               |

Estados (ENG-059, prancheta "Estados e diálogos · aba Pastagem"): carregando (esqueleto), vazio, busca sem resultado, sem sinal, erro com "Tentar de novo", sem permissão e pasto não encontrado.

## Regras

- Os números vêm de `consultarPastos` (época do dia da fazenda, lotação da #336) e, no detalhe, de `conferirAjusteDoPasto` (suporte novo antes de salvar), `ajustarParametrosDoPasto` e `registrarVedacao` (#337). Depois de salvar, a tela lê de novo e a lotação recalcula.
- Ajuste local só com motivo (D-048, D-913): cada parâmetro ajustado tem o seu motivo; os motivos viram a justificativa única do ajuste. Sem motivo, o erro aparece no campo do motivo.
- Pasto vedado aparece como "vedado até dd/mm" (D-917); pasto sem parâmetros aparece "a revisar" e lote em pasto desconhecido vira aviso (#336).
- O usuário da tela vem de `lerUsuarioNaFazenda` (vínculos na fazenda, D-714).

## Caminho (ENG-217)

Camadas completas: (a) regra de lotação, época e ajuste no domínio. Até a leitura real (#341) e as Edge Functions (#342/#343), a composição liga os casos de uso às versões em memória da Fazenda Exemplo (`criarPastosDaFazendaExemploEmMemoria`, dados fictícios); a troca é uma linha em `src/app/composicao.ts`.

## Fora desta entrega

Mapa (épico #306), "Importar KML/KMZ", "Novo pasto", seleção e "Excluir selecionados", coluna de cochos e troca de retiro ou de área formada: dependem de casos de uso que ainda não existem.

## Testes

- `telas/TelaPastos.test.tsx` e `telas/TelaPasto.test.tsx`: cada critério da #349 com as portas em memória, com a decisão no nome do teste.
