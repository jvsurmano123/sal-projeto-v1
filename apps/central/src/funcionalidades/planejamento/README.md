# Planejamento forrageiro (aba da fazenda)

Tela **T-234 · Planejamento forrageiro · 2 épocas · PC · núcleo** (Paper, página `06 · Cliente · Pastagem`), com a barra do documento e a publicação (D-349, D-724). Fica em `/fazendas/:fazendaId/planejamento-forrageiro`, atrás da flag `VITE_FLAG_NUCLEO`.

## O que a tela faz

- **Oferta × demanda por época** (D-911, DESIGN.md seção 2.2): para águas e seca, a oferta é a série 1 em área (verde a 18% com a linha no topo), a demanda é a linha em `--foreground` e, no déficit, a faixa `--status-danger-soft` completa a oferta até a demanda. O saldo sai escrito em t MS com "Sobra capim" ou "Falta capim" (cor, ícone e palavra). Demanda com peso estimado leva "≈" (D-043).
- **Silagem equivalente** (spec 0006, BF-05): no déficit, as t de silagem e os ha de milho, com a conta escrita. É só referência (D-106).
- **Decisão do consultor**: a recomendação escrita, obrigatória para publicar.
- **Premissas da fazenda** com a origem do valor (padrão Máxima ou ajuste da fazenda): oferta de forragem, consumo, início das águas, silagem de referência e pastos na conta. "Editar parâmetros de manejo" ajusta a oferta de forragem e o consumo da fazenda com justificativa (`ajustarPadraoDaFazenda`, D-915).
- **Peso projetado de cada lote** (D-140, spec 0006 F-04): curva de ganho (grupo) e peso de venda por lote, peso de hoje e o mês em que o lote sai da conta. Mudar a premissa pede salvar o rascunho para recalcular.
- **Salvar rascunho e publicar** a versão do ano; a versão publicada fica só leitura até "Fazer nova versão". Só o consultor responsável publica (D-714).
- Estados: carregando, vazio (sem pastos com parâmetros ou sem lotes), sem sinal, erro e sem permissão.

## Como está ligada

`dados/usePlanejamentoDaFazenda.ts` chama só os casos de uso de `@central/aplicacao` (`lerUsuarioNaFazenda`, `consultarPlanejamentoForrageiro`, `abrirDocumentoDoPlanejamentoForrageiro`, `salvarRascunhoDoPlanejamentoForrageiro`, `publicarPlanejamentoForrageiro` e `ajustarPadraoDaFazenda`). O ano do planejamento vem do Relógio no fuso da fazenda. Enquanto a leitura real (issue 341) e as Edge Functions (issues 342 e 343) não existem, `app/composicao.ts` liga a Fazenda Exemplo em memória (`criarPlanejamentoDaFazendaExemploEmMemoria`); a troca é a linha `planejamento:` da composição, que também entrega à lotação o mesmo leitor de ajuste da fazenda.
